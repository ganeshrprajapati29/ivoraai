const express = require('express');
const crypto = require('crypto');
const { requireAuth } = require('../middleware/auth');
const { asyncH } = require('../utils');
const { levels, lessonIndex, unitIndex, order, firstLessonOfLevel } = require('../services/curriculum');
const { getLessonContent } = require('../services/lessonContent');
const placement = require('../services/placement');
const { LessonProgress, Certificate } = require('../models/Learning');
const { notify } = require('../services/notify');
const { saveWords } = require('../models/Vocab');

const router = express.Router();
router.use('/learn', requireAuth);

const LEVEL_RANK = { beginner: 0, elementary: 1, intermediate: 2, advanced: 3 };

/** Lessons unlock in order, starting from the learner's level. Earlier levels stay open for revision. */
function buildPath(user, progressMap, certs) {
  const startIdx = order.indexOf(firstLessonOfLevel(user.level));
  let nextLessonId = null;
  const out = levels.map((lv) => ({
    id: lv.id,
    title: lv.title,
    subtitle: lv.subtitle,
    current: lv.id === user.level,
    units: lv.units.map((u) => {
      const lessons = u.lessons.map((l) => {
        const p = progressMap[l.id];
        const idx = order.indexOf(l.id);
        const prevDone = idx === 0 || progressMap[order[idx - 1]]?.status === 'completed';
        const unlocked = idx <= startIdx || prevDone || !!p;
        const status = p?.status === 'completed' ? 'completed' : unlocked ? 'open' : 'locked';
        if (!nextLessonId && status === 'open' && idx >= startIdx) nextLessonId = l.id;
        return { id: l.id, title: l.title, emoji: l.emoji, goal: l.goal, grammar: l.grammar, place: l.place, status, bestScore: p?.bestScore || 0 };
      });
      const done = lessons.filter((l) => l.status === 'completed').length;
      return {
        id: u.id,
        title: u.title,
        emoji: u.emoji,
        area: u.area,
        done,
        total: lessons.length,
        certificate: certs[u.id] ? { code: certs[u.id].code } : null,
        lessons,
      };
    }),
  }));
  return { levels: out, nextLessonId };
}

// GET /api/learn — the whole course path with progress
router.get(
  '/learn',
  asyncH(async (req, res) => {
    const [progress, certs] = await Promise.all([
      LessonProgress.find({ user: req.user._id }).lean(),
      Certificate.find({ user: req.user._id }).lean(),
    ]);
    const pm = Object.fromEntries(progress.map((p) => [p.lessonId, p]));
    const cm = Object.fromEntries(certs.map((c) => [c.refId, c]));
    const path = buildPath(req.user, pm, cm);
    const next = path.nextLessonId ? lessonIndex[path.nextLessonId] : null;
    res.json({
      ...path,
      next: next ? { id: next.id, title: next.title, emoji: next.emoji, place: next.place, unitTitle: next.unitTitle, levelTitle: next.levelTitle } : null,
      placementDone: req.user.placementDone,
    });
  })
);

// GET /api/learn/lessons/:id — lesson content (AI generated once, then cached)
router.get(
  '/learn/lessons/:id',
  asyncH(async (req, res) => {
    const { lesson, content } = await getLessonContent(req.params.id, req.user.nativeLanguage);
    // Hide quiz answers from the client? Answers are needed for instant feedback; the score is re-checked on submit.
    await LessonProgress.updateOne(
      { user: req.user._id, lessonId: lesson.id },
      { $setOnInsert: { status: 'started' } },
      { upsert: true }
    );
    res.json({
      lesson: { id: lesson.id, title: lesson.title, emoji: lesson.emoji, goal: lesson.goal, grammar: lesson.grammar, unitTitle: lesson.unitTitle, levelTitle: lesson.levelTitle },
      content,
    });
  })
);

// POST /api/learn/lessons/:id/complete { answers: [ {index, choice} | {index, speechScore} ] }
router.post(
  '/learn/lessons/:id/complete',
  asyncH(async (req, res) => {
    const user = req.user;
    const got = await getLessonContent(req.params.id, user.nativeLanguage);
    const { lesson } = got;
    // Score against the version the learner actually saw (built-in vs AI-written)
    const content = req.body?.version === 'builtin' ? require('../services/lessonBank').builtinContent(lesson.id) || got.content : got.content;
    const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];

    // Re-score on the server
    let points = 0;
    content.quiz.forEach((q, i) => {
      const a = answers.find((x) => Number(x.index) === i) || {};
      const norm = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9' ]/g, '').replace(/\s+/g, ' ').trim();
      if (q.type === 'speak') points += Math.min(100, Math.max(0, Number(a.speechScore) || 0)) / 100;
      else if (q.type === 'order') points += norm(a.text) === norm(q.sentence) ? 1 : 0;
      else if (q.type === 'match') points += Math.max(0, Math.min(1, (Number(a.matched) || 0) / (q.pairs.length || 1)));
      else if (Number(a.choice) === q.answer) points += 1;
    });
    const score = Math.round((points / content.quiz.length) * 100);
    const passed = score >= 60;

    const prev = await LessonProgress.findOne({ user: user._id, lessonId: lesson.id });
    const firstCompletion = passed && prev?.status !== 'completed';
    const xp = passed ? (firstCompletion ? 30 : 5) + Math.round(score / 10) : 5;

    await LessonProgress.updateOne(
      { user: user._id, lessonId: lesson.id },
      {
        $set: {
          ...(passed ? { status: 'completed', completedAt: prev?.completedAt || new Date() } : {}),
          bestScore: Math.max(prev?.bestScore || 0, score),
        },
        $inc: { attempts: 1, xpEarned: xp },
      },
      { upsert: true }
    );

    user.addXp(xp);
    user.markPractice();
    let wordsSaved = 0;
    if (firstCompletion) {
      wordsSaved = await saveWords(
        user._id,
        (content.phrases || []).map((p) => ({ word: p.en, meaning: p.native, example: p.example })),
        { source: 'lesson', sourceTitle: lesson.title }
      ).catch(() => 0);
    }
    if (firstCompletion) user.lessonsCompleted += 1;

    // Unit finished? → certificate
    let certificate = null;
    if (firstCompletion) {
      const unit = unitIndex[lesson.unitId];
      const ids = unit.lessons.map((l) => l.id);
      const done = await LessonProgress.find({ user: user._id, lessonId: { $in: ids }, status: 'completed' }).lean();
      if (done.length === ids.length) {
        const existing = await Certificate.findOne({ user: user._id, refId: unit.id });
        if (!existing) {
          const avg = Math.round(done.reduce((s, d) => s + (d.bestScore || 0), 0) / done.length);
          certificate = await Certificate.create({
            user: user._id,
            code: `IV-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
            kind: 'unit',
            refId: unit.id,
            title: unit.title,
            levelTitle: unit.levelTitle,
            learnerName: user.name || 'Ivora learner',
            averageScore: avg,
          });
          user.certificates += 1;
          user.addXp(100);
        }
      }
    }
    await user.save();
    if (passed) require('../services/referral').rewardInviterIfDue(user).catch((e) => console.warn('[referral]', e.message));
    if (certificate) {
      notify(user, {
        type: 'certificate',
        title: 'You earned a certificate! 🏆',
        body: `Unit "${certificate.title}" complete. Share it with friends!`,
        link: 'certificates',
      }).catch(() => {});
    }

    const newBadges = (await require('../services/content').checkBadges(user)).map((b) => ({ key: b.key, title: b.title, description: b.description, icon: b.icon, xpReward: b.xpReward }));
    res.json({
      newBadges,
      score,
      passed,
      xpEarned: xp + (certificate ? 100 : 0),
      wordsSaved,
      certificate: certificate ? { code: certificate.code, title: certificate.title, levelTitle: certificate.levelTitle } : null,
      user: user.toPublic(),
    });
  })
);

// Placement ("Find my level")
router.get('/learn/placement', (req, res) => res.json({ questions: placement.publicQuestions() }));
router.post(
  '/learn/placement',
  asyncH(async (req, res) => {
    const r = placement.score(req.body?.answers);
    req.user.level = r.level;
    req.user.placementDone = true;
    req.user.addXp(20);
    await req.user.save();
    res.json({ ...r, user: req.user.toPublic() });
  })
);

// GET /api/learn/certificates
router.get(
  '/learn/certificates',
  asyncH(async (req, res) => {
    const certs = await Certificate.find({ user: req.user._id, revoked: { $ne: true } }).sort({ issuedAt: -1 }).lean();
    res.json({
      certificates: certs.map((c) => ({
        code: c.code,
        title: c.title,
        levelTitle: c.levelTitle,
        averageScore: c.averageScore,
        issuedAt: c.issuedAt,
        url: `/certificates/${c.code}`,
      })),
    });
  })
);

module.exports = router;
module.exports.buildPath = buildPath;
