// Quiz zone. Three algorithms work together:
//  1. Spaced repetition (Leitner boxes): a question you got wrong comes back in ~10 minutes, right answers come back
//     after 1 → 3 → 7 → 16 → 35 days.
//  2. Adaptive difficulty: your last 20 answers decide the level of new questions (≥80% right → one level up,
//     <50% → one level down).
//  3. Fresh questions: when you have seen the whole bank for a topic and level, the AI writes new ones (saved for
//     everybody, editable in the admin console).
const express = require('express');
const mongoose = require('mongoose');
const { requireAuth } = require('../middleware/auth');
const { asyncH, istDay } = require('../utils');
const { QuizQuestion, QuizProgress } = require('../models/Quiz');
const { TOPICS, seedDocs } = require('../services/quizBank');
const { settingsNow } = require('../services/settings');
const llm = require('../services/llm');
const cache = require('../cache');

const router = express.Router();
router.use('/quiz', requireAuth);
const fail = (status, msg, code) => Object.assign(new Error(msg), { status, expose: true, code });

const LEVELS = ['beginner', 'elementary', 'intermediate', 'advanced'];
const BOX_DAYS = [0, 1, 3, 7, 16, 35];
const DAY = 86400000;

let seeded = false;
async function ensureBank() {
  if (seeded || mongoose.connection.readyState !== 1) return;
  seeded = true;
  try {
    if ((await QuizQuestion.estimatedDocumentCount()) === 0) await QuizQuestion.insertMany(seedDocs(), { ordered: false });
  } catch (e) {
    console.warn('[quiz] seed', e.message);
  }
}

const shuffle = (a) => {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
};

/** Question as sent to the app: options shuffled (answer index remapped), "order" words shuffled. */
function present(q, box) {
  const base = { id: q._id, type: q.type, level: q.level, topic: q.topic, question: q.question, explain: q.explain || '', review: box != null };
  if (q.type === 'order') {
    const words = String(q.sentence || '').trim().split(/\s+/).filter(Boolean);
    let mixed = shuffle(words);
    if (words.length > 1 && mixed.join(' ') === words.join(' ')) mixed = [...words.slice(1), words[0]];
    return { ...base, sentence: words.join(' '), words: mixed, options: [], answer: 0 };
  }
  const idx = shuffle(q.options.map((_, i) => i));
  return { ...base, options: idx.map((i) => q.options[i]), answer: idx.indexOf(q.answer) };
}

/** Recent accuracy → level to use for new questions. */
async function adaptiveLevel(user) {
  const base = Math.max(0, LEVELS.indexOf(user.level));
  const recent = await QuizProgress.find({ user: user._id, lastAt: { $ne: null } }).sort({ lastAt: -1 }).limit(20).select('right wrong lastRight').lean();
  if (recent.length < 8) return { level: LEVELS[base], accuracy: null };
  const ok = recent.filter((r) => r.lastRight).length / recent.length;
  let i = base;
  if (ok >= 0.8) i = Math.min(3, base + 1);
  else if (ok < 0.5) i = Math.max(0, base - 1);
  return { level: LEVELS[i], accuracy: Math.round(ok * 100) };
}

async function aiQuestions(topic, level, n) {
  const t = TOPICS[topic] || TOPICS.grammar;
  const d = await llm.chat({
    system: 'You write English quiz questions for Indian learners (Hindi speakers). Reply only with JSON.',
    user: `Write ${n} NEW multiple-choice questions. Topic: ${t.title}. Level: ${level} (CEFR ${{ beginner: 'A1', elementary: 'A2', intermediate: 'B1-B2', advanced: 'C1' }[level]}).
Mix styles: fill in the blank (use ___), choose the correct sentence, meaning of a word/idiom, and Hindi→English (Hindi in Devanagari inside quotes).
Each has exactly 4 options and one clearly correct answer. "explain" = one short line (can include a Hindi word).
JSON: {"questions":[{"type":"mcq|fill|translate","question":"…","options":["…","…","…","…"],"answer":0,"explain":"…"}]}`,
    json: true,
    temperature: 0.9,
    fast: true,
    timeoutMs: 20000,
    maxTokens: 1800,
  });
  const qs = (d.questions || [])
    .filter((q) => q && q.question && Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4)
    .map((q) => ({
      type: ['mcq', 'fill', 'translate'].includes(q.type) ? q.type : 'mcq',
      level, topic,
      question: String(q.question).slice(0, 300),
      options: q.options.map((o) => String(o).slice(0, 160)),
      answer: q.answer,
      explain: String(q.explain || '').slice(0, 300),
      ai: true,
    }));
  if (!qs.length) return [];
  // skip ones we already have
  const have = new Set((await QuizQuestion.find({ question: { $in: qs.map((q) => q.question) } }).select('question').lean()).map((q) => q.question));
  const fresh = qs.filter((q) => !have.has(q.question));
  return fresh.length ? QuizQuestion.insertMany(fresh) : [];
}

router.get(
  '/quiz/topics',
  asyncH(async (req, res) => {
    await ensureBank();
    const [counts, mine, due] = await Promise.all([
      QuizQuestion.aggregate([{ $match: { active: true } }, { $group: { _id: '$topic', n: { $sum: 1 } } }]),
      QuizProgress.aggregate([
        { $match: { user: req.user._id } },
        { $lookup: { from: 'quizquestions', localField: 'q', foreignField: '_id', as: 'qq' } },
        { $unwind: '$qq' },
        { $group: { _id: '$qq.topic', seen: { $sum: 1 }, mastered: { $sum: { $cond: [{ $gte: ['$box', 3] }, 1, 0] } } } },
      ]),
      QuizProgress.countDocuments({ user: req.user._id, due: { $lte: new Date() }, box: { $lt: 5 } }),
    ]);
    const n = Object.fromEntries(counts.map((c) => [c._id, c.n]));
    const m = Object.fromEntries(mine.map((c) => [c._id, c]));
    const { level, accuracy } = await adaptiveLevel(req.user);
    res.json({
      due,
      level,
      accuracy,
      topics: [
        { id: 'mixed', title: 'Daily mix', emoji: '🎯', icon: 'target', total: Object.values(n).reduce((a, b) => a + b, 0), seen: mine.reduce((a, b) => a + b.seen, 0), mastered: mine.reduce((a, b) => a + b.mastered, 0) },
        ...Object.entries(TOPICS).map(([id, t]) => ({ id, ...t, total: n[id] || 0, seen: m[id]?.seen || 0, mastered: m[id]?.mastered || 0 })),
      ],
    });
  })
);

router.get(
  '/quiz/session',
  asyncH(async (req, res) => {
    if (settingsNow().features?.quiz === false) throw fail(403, 'Quiz is switched off right now.');
    await ensureBank();
    const n = Math.min(15, Math.max(3, Number(req.query.n) || 10));
    const topic = TOPICS[req.query.topic] ? req.query.topic : null; // null = mixed / review
    const reviewOnly = req.query.topic === 'review';
    const { level, accuracy } = await adaptiveLevel(req.user);
    const now = new Date();

    // 1) due reviews (wrong answers first)
    const dueRows = await QuizProgress.find({ user: req.user._id, due: { $lte: now }, box: { $lt: 5 } }).sort({ box: 1, due: 1 }).limit(reviewOnly ? n : 60).lean();
    let dueQs = await QuizQuestion.find({ _id: { $in: dueRows.map((r) => r.q) }, active: true, ...(topic ? { topic } : {}) }).lean();
    const boxOf = Object.fromEntries(dueRows.map((r) => [String(r.q), r.box]));
    dueQs.sort((a, b) => boxOf[a._id] - boxOf[b._id]);
    dueQs = dueQs.slice(0, reviewOnly ? n : Math.ceil(n * 0.4));

    // 2) new questions at the adaptive level, then the neighbouring levels
    const picked = [...dueQs];
    if (!reviewOnly) {
      const seenIds = await QuizProgress.distinct('q', { user: req.user._id });
      const li = LEVELS.indexOf(level);
      const tryLevels = [level, LEVELS[li - 1], LEVELS[li + 1], LEVELS[li - 2], LEVELS[li + 2]].filter(Boolean);
      for (const lv of tryLevels) {
        if (picked.length >= n) break;
        const more = await QuizQuestion.aggregate([
          { $match: { active: true, level: lv, _id: { $nin: [...seenIds, ...picked.map((p) => p._id)] }, ...(topic ? { topic } : {}) } },
          { $sample: { size: n - picked.length } },
        ]);
        picked.push(...more);
        // 3) bank used up at your level → AI writes fresh ones
        if (lv === level && picked.length < n && (await cache.hit(`quizai:${req.user._id}`, 3600)) <= 6) {
          try {
            const made = await aiQuestions(topic || shuffle(Object.keys(TOPICS))[0], level, Math.min(8, n - picked.length + 2));
            picked.push(...made.slice(0, n - picked.length).map((d) => (d.toObject ? d.toObject() : d)));
          } catch (e) {
            if (e.code !== 'AI_UNAVAILABLE') console.warn('[quiz] ai', e.message);
          }
        }
      }
      // 4) still short (you have seen everything): repeat the ones you know least
      if (picked.length < n) {
        const weak = await QuizProgress.find({ user: req.user._id, q: { $nin: picked.map((p) => p._id) } }).sort({ box: 1, lastAt: 1 }).limit(40).lean();
        const extra = await QuizQuestion.find({ _id: { $in: weak.map((w) => w.q) }, active: true, ...(topic ? { topic } : {}) }).limit(n - picked.length).lean();
        picked.push(...extra);
      }
    }
    const reviewSet = new Set(dueQs.map((q) => String(q._id)));
    res.json({
      level,
      accuracy,
      topic: req.query.topic || 'mixed',
      questions: shuffle(picked.slice(0, n)).map((q) => present(q, reviewSet.has(String(q._id)) ? boxOf[q._id] : null)),
    });
  })
);

router.post(
  '/quiz/answer',
  asyncH(async (req, res) => {
    const { id } = req.body || {};
    const right = !!req.body?.correct;
    if (!mongoose.isValidObjectId(id)) throw fail(400, 'Bad question');
    const q = await QuizQuestion.findById(id).select('_id').lean();
    if (!q) throw fail(404, 'Question not found');
    const p = (await QuizProgress.findOne({ user: req.user._id, q: q._id })) || new QuizProgress({ user: req.user._id, q: q._id });
    if (right) {
      p.box = Math.min(5, (p.box || 0) + 1);
      p.right += 1;
      p.due = new Date(Date.now() + BOX_DAYS[p.box] * DAY);
    } else {
      p.box = 0;
      p.wrong += 1;
      p.due = new Date(Date.now() + 10 * 60000);
    }
    p.lastAt = new Date();
    p.lastRight = right;
    await p.save();
    QuizQuestion.updateOne({ _id: q._id }, { $inc: { asked: 1, correct: right ? 1 : 0 } }).catch(() => {});
    let xp = 0;
    if (right) {
      const key = `quizxp:${req.user._id}:${istDay()}`;
      const got = Number((await cache.get(key)) || 0);
      if (got < (settingsNow().limits?.quizXpDailyCap || 300)) {
        xp = req.user.addXp(5);
        await cache.set(key, String(got + xp), 36 * 3600);
      }
    }
    req.user.markPractice();
    await req.user.save();
    res.json({ ok: true, xp, box: p.box, nextReviewDays: right ? BOX_DAYS[p.box] : 0 });
  })
);

router.post(
  '/quiz/finish',
  asyncH(async (req, res) => {
    const total = Math.max(0, Number(req.body?.total) || 0);
    const score = Math.min(total, Math.max(0, Number(req.body?.score) || 0));
    const pct = total ? Math.round((score / total) * 100) : 0;
    let bonus = 0;
    if (total >= 5 && pct === 100) bonus = req.user.addXp(20);
    else if (total >= 5 && pct >= 80) bonus = req.user.addXp(10);
    if (bonus) await req.user.save();
    let badges = [];
    try {
      badges = (await require('../services/content').checkBadges(req.user)).map((b) => ({ key: b.key, title: b.title, icon: b.icon }));
    } catch {}
    const { level } = await adaptiveLevel(req.user);
    const msg =
      pct === 100 ? 'Perfect score! You are on fire 🔥' : pct >= 80 ? 'Excellent work! Next quiz will be a little harder.' : pct >= 50 ? 'Good effort! The ones you missed will come back for revision.' : 'Keep going — mistakes are how we learn. We will revise these soon.';
    res.json({ score, total, pct, bonus, message: msg, nextLevel: level, badges, xp: req.user.xp });
  })
);

module.exports = router;
