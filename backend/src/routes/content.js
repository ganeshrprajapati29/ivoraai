// App-side content the admin console manages: home banners, word of the day, daily challenge, badges,
// FAQ, pages (privacy/terms…), and help-desk tickets.
const express = require('express');
const mongoose = require('mongoose');
const { requireAuth } = require('../middleware/auth');
const { asyncH, istDay } = require('../utils');
const C = require('../models/Content');
const content = require('../services/content');
const voice = require('../services/voice');
const cache = require('../cache');

const router = express.Router();
const fail = (status, msg) => Object.assign(new Error(msg), { status, expose: true });

// ---------- public ----------
router.get(
  '/content/pages/:slug',
  asyncH(async (req, res) => {
    const p = await C.Page.findOne({ slug: String(req.params.slug).toLowerCase(), active: true }).lean();
    if (!p) throw fail(404, 'Page not found');
    res.setHeader('Cache-Control', 'public, max-age=120');
    res.json({ slug: p.slug, title: p.title, body: p.body, updatedAt: p.updatedAt });
  })
);
router.get(
  '/content/pages',
  asyncH(async (req, res) => res.json({ pages: await C.Page.find({ active: true }).select('slug title').sort({ slug: 1 }).lean() }))
);
router.get(
  '/content/faq',
  asyncH(async (req, res) => {
    const items = await C.Faq.find({ active: true }).sort({ category: 1, order: 1 }).lean();
    const groups = {};
    for (const f of items) (groups[f.category] = groups[f.category] || []).push({ id: f._id, q: f.question, a: f.answer });
    res.json({ groups: Object.entries(groups).map(([title, items]) => ({ title, items })) });
  })
);

// ---------- signed in ----------
router.use(['/content', '/support'], requireAuth);

router.get(
  '/content/home',
  asyncH(async (req, res) => {
    const u = req.user;
    const [banners, word, challenge, done] = await Promise.all([
      content.bannersFor(u),
      content.wordOfDay(u.level),
      content.challengeOfDay(u.level),
      C.ChallengeDone.findOne({ user: u._id, day: istDay() }).lean(),
    ]);
    res.json({
      banners,
      wordOfDay: word ? { id: word._id, word: word.word, meaning: word.meaning || '', hindi: word.hindi || '', example: word.example || '', pronunciation: word.pronunciation || '' } : null,
      challenge: challenge
        ? { id: challenge._id, title: challenge.title, prompt: challenge.prompt || '', sentence: challenge.sentence, hint: challenge.hint || '', xp: challenge.xp, done: !!done, score: done?.score ?? null }
        : null,
    });
  })
);
router.post(
  '/content/banners/:id/click',
  asyncH(async (req, res) => {
    if (mongoose.isValidObjectId(req.params.id) && (await cache.hit(`bclick:${req.user._id}:${req.params.id}`, 3600)) <= 1) {
      await C.Banner.updateOne({ _id: req.params.id }, { $inc: { clicks: 1 } });
    }
    res.json({ ok: true });
  })
);

// POST /api/content/challenge { heard } — the learner said today's sentence (heard = speech-to-text from /api/voice/check)
router.post(
  '/content/challenge',
  asyncH(async (req, res) => {
    const u = req.user;
    const ch = await content.challengeOfDay(u.level);
    if (!ch) throw fail(404, 'No challenge today');
    const day = istDay();
    const prev = await C.ChallengeDone.findOne({ user: u._id, day });
    const r = voice.compare(ch.sentence, String(req.body?.heard || '').slice(0, 600));
    const score = r.score || 0;
    const passed = score >= 60;
    let xp = 0;
    if (passed && !prev) {
      try {
        await C.ChallengeDone.create({ user: u._id, challenge: ch._id, day, score });
        await C.Challenge.updateOne({ _id: ch._id }, { $inc: { completions: 1 } });
        xp = ch.xp || 30;
        u.addXp(xp);
        u.markPractice();
        await u.save();
      } catch (e) {
        if (e.code !== 11000) throw e;
      }
    } else if (passed && prev && score > (prev.score || 0)) {
      prev.score = score;
      await prev.save();
    }
    const newBadges = xp ? await content.checkBadges(u) : [];
    res.json({ score, passed, words: r.words || [], heard: r.heard, xpEarned: xp, alreadyDone: !!prev, user: u.toPublic(), newBadges: newBadges.map((b) => ({ key: b.key, title: b.title, description: b.description, icon: b.icon, xpReward: b.xpReward })) });
  })
);

router.get(
  '/content/badges',
  asyncH(async (req, res) => {
    await content.checkBadges(req.user);
    const badges = await content.badgesFor(req.user);
    res.json({ badges, earned: badges.filter((b) => b.earned).length, total: badges.length });
  })
);

// ---------- help desk ----------
const TICKET_CATS = ['Payment', 'Calls & tutor', 'Lessons', 'Account', 'Suggestion', 'Other'];
const ticketOut = (t, full) => ({
  id: t._id,
  subject: t.subject,
  category: t.category,
  status: t.status,
  unread: !!t.unreadByUser,
  updatedAt: t.updatedAt,
  createdAt: t.createdAt,
  last: t.messages?.length ? t.messages[t.messages.length - 1].text.slice(0, 120) : '',
  ...(full ? { messages: (t.messages || []).map((m) => ({ from: m.from, by: m.from === 'admin' ? m.by || 'Ivora support' : 'You', text: m.text, at: m.at })) } : {}),
});
router.get('/support/categories', (req, res) => res.json({ categories: TICKET_CATS }));
router.get(
  '/support/tickets',
  asyncH(async (req, res) => {
    const items = await C.Ticket.find({ user: req.user._id }).sort({ updatedAt: -1 }).limit(50).lean();
    res.json({ tickets: items.map((t) => ticketOut(t)) });
  })
);
router.post(
  '/support/tickets',
  asyncH(async (req, res) => {
    const subject = String(req.body?.subject || '').trim().slice(0, 120);
    const text = String(req.body?.message || '').trim().slice(0, 4000);
    if (subject.length < 3) throw fail(400, 'Please write a short subject');
    if (text.length < 5) throw fail(400, 'Please tell us a little more');
    if ((await cache.hit(`ticket:${req.user._id}`, 3600)) > 5) throw fail(429, 'You have opened many requests. Please wait for our reply.');
    const category = TICKET_CATS.includes(req.body?.category) ? req.body.category : 'Other';
    const t = await C.Ticket.create({ user: req.user._id, subject, category, priority: category === 'Payment' ? 'high' : 'normal', messages: [{ from: 'user', text }] });
    res.json({ ticket: ticketOut(t, true) });
  })
);
router.get(
  '/support/tickets/:id',
  asyncH(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw fail(404, 'Not found');
    const t = await C.Ticket.findOne({ _id: req.params.id, user: req.user._id });
    if (!t) throw fail(404, 'Not found');
    if (t.unreadByUser) {
      t.unreadByUser = false;
      await t.save();
    }
    res.json({ ticket: ticketOut(t, true) });
  })
);
router.post(
  '/support/tickets/:id/reply',
  asyncH(async (req, res) => {
    const text = String(req.body?.message || '').trim().slice(0, 4000);
    if (!text) throw fail(400, 'Write a message');
    const t = await C.Ticket.findOne({ _id: req.params.id, user: req.user._id });
    if (!t) throw fail(404, 'Not found');
    t.messages.push({ from: 'user', text });
    t.status = 'open';
    await t.save();
    res.json({ ticket: ticketOut(t, true) });
  })
);
router.post(
  '/support/tickets/:id/close',
  asyncH(async (req, res) => {
    const t = await C.Ticket.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { status: 'closed' }, { new: true });
    if (!t) throw fail(404, 'Not found');
    res.json({ ticket: ticketOut(t, true) });
  })
);

module.exports = router;
