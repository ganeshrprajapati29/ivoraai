// Home "today plan", vocabulary, weekly leaderboard and invite-a-friend.
const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { asyncH, istDay } = require('../utils');
const User = require('../models/User');
const { isoWeek } = require('../models/User');
const CallSession = require('../models/CallSession');
const { LessonProgress, Certificate } = require('../models/Learning');
const { Vocab, saveWords, review } = require('../models/Vocab');
const { confidenceFor } = require('../services/confidence');
const { lessonIndex } = require('../services/curriculum');
const { getScenario } = require('../services/scenarios');
const { getTutor } = require('../services/tutors');
const referral = require('../services/referral');
const { todayUsage } = require('./user');

const router = express.Router();
for (const p of ['/home', '/vocab', '/leaderboard', '/referral']) router.use(p, requireAuth);

const GOAL_ROLEPLAY = {
  'Job interview': 'job_interview',
  'Office and career': 'office_meeting',
  'Study abroad or IELTS': 'debate',
  Travel: 'travel_airport',
  'Daily conversation': 'shopping',
  'Confidence and fluency': 'introduce_yourself',
};

function openerFor(user, tutor) {
  if (user.nextOpener) return user.nextOpener;
  const h = new Date(Date.now() + 5.5 * 3600 * 1000).getUTCHours();
  const part = h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening';
  const lines = [
    `How is your ${part} going so far?`,
    `What's one thing you did today? Tell me in English!`,
    user.interests?.length ? `Shall we talk about ${user.interests[0].toLowerCase()} today?` : `What would you like to talk about today?`,
  ];
  return lines[(new Date().getDate() + (tutor?.id?.length || 0)) % lines.length];
}

/** Monday → Sunday of the current IST week, with whether the learner practised that day. */
async function weekDays(user) {
  const todayStr = istDay();
  const today = new Date(`${todayStr}T00:00:00Z`);
  const dow = (today.getUTCDay() + 6) % 7;
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - dow + i);
    days.push(d.toISOString().slice(0, 10));
  }
  const since = new Date(new Date(`${days[0]}T00:00:00Z`).getTime() - 5.5 * 3600 * 1000);
  const [calls, lessons] = await Promise.all([
    CallSession.find({ user: user._id, status: 'ended', createdAt: { $gte: since }, durationSeconds: { $gt: 20 } }).select('createdAt durationSeconds').lean(),
    LessonProgress.find({ user: user._id, updatedAt: { $gte: since } }).select('updatedAt').lean(),
  ]);
  const minutesByDay = {};
  calls.forEach((c) => {
    const k = istDay(c.createdAt);
    minutesByDay[k] = (minutesByDay[k] || 0) + c.durationSeconds / 60;
  });
  const lessonDays = new Set(lessons.map((l) => istDay(l.updatedAt)));
  return days.map((d) => ({
    day: d,
    minutes: Math.round(minutesByDay[d] || 0),
    practised: !!minutesByDay[d] || lessonDays.has(d),
    today: d === todayStr,
    future: d > todayStr,
  }));
}

// GET /api/home — everything the Home screen shows, in one call
router.get(
  '/home',
  asyncH(async (req, res) => {
    const user = req.user;
    const tutor = getTutor(user.tutorId);
    const { buildPath } = require('./learn');
    const [progress, certs, confidence, dueCount, vocabTotal, week, todayCalls] = await Promise.all([
      LessonProgress.find({ user: user._id }).lean(),
      Certificate.find({ user: user._id }).lean(),
      confidenceFor(user),
      Vocab.countDocuments({ user: user._id, mastered: false, nextReview: { $lte: new Date() } }),
      Vocab.countDocuments({ user: user._id }),
      weekDays(user),
      CallSession.find({
        user: user._id,
        status: 'ended',
        createdAt: { $gte: new Date(new Date(`${istDay()}T00:00:00Z`).getTime() - 5.5 * 3600 * 1000) },
        'feedback.overallScore': { $gt: 0 },
      })
        .select('feedback.overallScore feedback.fluencyScore')
        .lean(),
    ]);
    const pm = Object.fromEntries(progress.map((p) => [p.lessonId, p]));
    const cm = Object.fromEntries(certs.map((c) => [c.refId, c]));
    const path = buildPath(user, pm, cm);
    const next = path.nextLessonId ? lessonIndex[path.nextLessonId] : null;
    const usage = todayUsage(user);
    const today = istDay();
    const lessonDoneToday = progress.some((p) => p.status === 'completed' && p.completedAt && istDay(p.completedAt) === today);
    const minutesToday = Math.floor(usage.usedSeconds / 60);
    const roleplay = getScenario(GOAL_ROLEPLAY[user.goal] || 'introduce_yourself');
    const todayScore = todayCalls.length
      ? Math.round(todayCalls.reduce((s, c) => s + (c.feedback.fluencyScore || c.feedback.overallScore || 0), 0) / todayCalls.length)
      : null;

    const tasks = [];
    if (next) {
      tasks.push({
        type: 'lesson',
        id: next.id,
        title: next.title,
        subtitle: `${next.place} · ${next.levelTitle}`,
        emoji: next.emoji,
        done: lessonDoneToday,
      });
    }
    tasks.push({
      type: 'call',
      id: 'free_talk',
      title: `Talk with ${tutor.name}`,
      subtitle: `${Math.min(minutesToday, user.dailyGoalMinutes)} of ${user.dailyGoalMinutes} min today`,
      emoji: '🎥',
      done: minutesToday >= user.dailyGoalMinutes,
    });
    if (vocabTotal > 0) {
      tasks.push({
        type: 'vocab',
        id: 'vocab',
        title: dueCount ? `Revise ${dueCount} word${dueCount === 1 ? '' : 's'}` : 'Your words',
        subtitle: dueCount ? 'From your calls and lessons' : `${vocabTotal} saved · all revised`,
        emoji: '🔁',
        done: dueCount === 0,
      });
    }
    tasks.push({
      type: 'roleplay',
      id: roleplay.id,
      title: `Role-play: ${roleplay.title}`,
      subtitle: roleplay.subtitle,
      emoji: roleplay.emoji,
      done: false,
    });

    res.json({
      user: user.toPublic(),
      usage,
      tutor: { id: tutor.id, name: tutor.name },
      opener: openerFor(user, tutor),
      confidence,
      todayScore,
      week,
      weekPractised: week.filter((d) => d.practised).length,
      tasks,
      vocab: { due: dueCount, total: vocabTotal },
      next: next ? { id: next.id, title: next.title, emoji: next.emoji, place: next.place, levelTitle: next.levelTitle, unitTitle: next.unitTitle } : null,
    });
  })
);

// ---------- Vocabulary ----------
// GET /api/vocab?filter=all|due|mastered
router.get(
  '/vocab',
  asyncH(async (req, res) => {
    const filter = req.query.filter;
    const q = { user: req.user._id };
    if (filter === 'due') Object.assign(q, { mastered: false, nextReview: { $lte: new Date() } });
    if (filter === 'mastered') q.mastered = true;
    const [items, due, total, mastered] = await Promise.all([
      Vocab.find(q).sort(filter === 'due' ? { nextReview: 1 } : { createdAt: -1 }).limit(300),
      Vocab.countDocuments({ user: req.user._id, mastered: false, nextReview: { $lte: new Date() } }),
      Vocab.countDocuments({ user: req.user._id }),
      Vocab.countDocuments({ user: req.user._id, mastered: true }),
    ]);
    res.json({ items: items.map((v) => v.toPublic()), due, total, mastered });
  })
);

// POST /api/vocab { word, meaning?, example? } — save a word by hand
router.post(
  '/vocab',
  asyncH(async (req, res) => {
    const word = String(req.body?.word || '').trim();
    if (word.length < 2 || word.length > 80) return res.status(400).json({ error: 'Enter a word or short phrase' });
    const added = await saveWords(req.user._id, [{ word, meaning: req.body?.meaning, example: req.body?.example }], {
      source: req.body?.source === 'correction' ? 'correction' : 'manual',
      sourceTitle: String(req.body?.sourceTitle || ''),
    });
    // Manually saved words are reviewable right away
    if (added) await Vocab.updateOne({ user: req.user._id, key: require('../models/Vocab').keyOf(word) }, { nextReview: new Date() });
    res.json({ ok: true, added: added > 0 });
  })
);

// POST /api/vocab/:id/review { knew: boolean }
router.post(
  '/vocab/:id/review',
  asyncH(async (req, res) => {
    const v = await Vocab.findOne({ _id: req.params.id, user: req.user._id });
    if (!v) return res.status(404).json({ error: 'Word not found' });
    review(v, req.body?.knew === true);
    await v.save();
    let xp = 0;
    if (req.body?.knew === true) {
      const n = await require('../cache').hit(`vocabxp:${req.user._id}:${istDay()}`, 86400);
      if (n <= 30) {
        xp = req.user.addXp(2);
        await req.user.save();
      }
    }
    res.json({ item: v.toPublic(), xpEarned: xp });
  })
);

// DELETE /api/vocab/:id
router.delete(
  '/vocab/:id',
  asyncH(async (req, res) => {
    await Vocab.deleteOne({ _id: req.params.id, user: req.user._id });
    res.json({ ok: true });
  })
);

// ---------- Weekly leaderboard ----------
// GET /api/leaderboard?scope=city|india
router.get(
  '/leaderboard',
  asyncH(async (req, res) => {
    const me = req.user;
    const scope = req.query.scope === 'city' && me.city ? 'city' : 'india';
    const week = isoWeek();
    const base = { 'weekly.week': week, 'weekly.xp': { $gt: 0 } };
    if (scope === 'city') base.city = new RegExp(`^${me.city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    const top = await User.find(base).sort({ 'weekly.xp': -1, updatedAt: 1 }).limit(20).select('name city weekly photoUrl tutorId').lean();
    const myXp = me.weeklyXp();
    const rank = myXp > 0 ? (await User.countDocuments({ ...base, 'weekly.xp': { $gt: myXp } })) + 1 : null;
    const total = await User.countDocuments(base);
    // Days left until Monday 00:00 IST
    const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
    const daysLeft = 7 - ((ist.getUTCDay() + 6) % 7);
    const short = (n) => {
      const parts = String(n || 'Learner').trim().split(/\s+/);
      return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
    };
    res.json({
      scope,
      city: me.city || null,
      week,
      daysLeft,
      total,
      me: { rank, xp: myXp },
      rows: top.map((u, i) => ({
        rank: i + 1,
        name: short(u.name),
        city: u.city || '',
        xp: u.weekly.xp,
        photoUrl: u.photoUrl || null,
        me: String(u._id) === String(me._id),
      })),
    });
  })
);

// ---------- Invite a friend ----------
router.get('/referral', asyncH(async (req, res) => res.json(await referral.summary(req.user))));
router.post(
  '/referral/apply',
  asyncH(async (req, res) => {
    const r = await referral.applyCode(req.user, req.body?.code);
    const user = await User.findById(req.user._id);
    res.json({ ok: true, bonus: r.bonus, user: user.toPublic() });
  })
);

module.exports = router;
