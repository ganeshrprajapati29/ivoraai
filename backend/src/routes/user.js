const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { asyncH, istDay } = require('../utils');
const { config } = require('../config');
const User = require('../models/User');
const CallSession = require('../models/CallSession');
const { lessonIndex } = require('../services/curriculum');
const { LessonProgress, Certificate } = require('../models/Learning');
const { Notification } = require('../services/notify');

const router = express.Router();
router.use(requireAuth);

function todayUsage(user) {
  const today = istDay();
  const usedSeconds = user.usage?.day === today ? user.usage.seconds : 0;
  const lim = require('../services/settings').settingsNow().limits;
  const limitMinutes = user.isPremium() ? lim.premiumDailyMinutes : lim.freeDailyMinutes;
  return { usedSeconds, limitSeconds: limitMinutes * 60, remainingSeconds: Math.max(0, limitMinutes * 60 - usedSeconds) };
}

// GET /api/me
router.get(
  '/me',
  asyncH(async (req, res) => {
    res.json({ user: req.user.toPublic(), usage: todayUsage(req.user) });
  })
);

const LEVELS = ['beginner', 'elementary', 'intermediate', 'advanced'];

// PATCH /api/me  — onboarding + profile edits
router.patch(
  '/me',
  asyncH(async (req, res) => {
    const u = req.user;
    const b = req.body || {};
    if (typeof b.name === 'string') u.name = b.name.trim().slice(0, 60);
    if (typeof b.nativeLanguage === 'string') u.nativeLanguage = b.nativeLanguage.slice(0, 30);
    if (LEVELS.includes(b.level)) u.level = b.level;
    if (typeof b.goal === 'string') u.goal = b.goal.slice(0, 80);
    if (Array.isArray(b.interests)) u.interests = b.interests.map(String).slice(0, 10);
    if ([5, 10, 15, 20, 30].includes(Number(b.dailyGoalMinutes))) u.dailyGoalMinutes = Number(b.dailyGoalMinutes);
    if (b.onboarded === true) u.onboarded = true;
    if (require('../services/tutors').tutorIds.includes(b.tutorId)) u.tutorId = b.tutorId;
    if (typeof b.notify === 'boolean') u.notify = b.notify;
    if (typeof b.city === 'string') u.city = b.city.trim().replace(/\s+/g, ' ').slice(0, 40) || undefined;
    if (Number.isInteger(b.reminderHour) && b.reminderHour >= 0 && b.reminderHour <= 23) u.reminderHour = b.reminderHour;
    if (Number.isInteger(b.reminderMinute) && b.reminderMinute >= 0 && b.reminderMinute <= 59) u.reminderMinute = b.reminderMinute;
    await u.save();
    res.json({ user: u.toPublic(), usage: todayUsage(u) });
  })
);

// POST /api/me/fcm { token } — register this phone for push notifications
router.post(
  '/me/fcm',
  asyncH(async (req, res) => {
    const token = String(req.body?.token || '').trim();
    if (token.length < 20) return res.status(400).json({ error: 'Invalid token' });
    await User.updateOne({ _id: req.user._id }, { $addToSet: { fcmTokens: token } });
    await User.updateOne({ _id: req.user._id }, { $push: { fcmTokens: { $each: [], $slice: -5 } } });
    res.json({ ok: true });
  })
);

// GET /api/notifications — in-app inbox
router.get(
  '/notifications',
  asyncH(async (req, res) => {
    const items = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50).lean();
    res.json({
      unread: items.filter((n) => !n.read).length,
      items: items.map((n) => ({ id: n._id, type: n.type, title: n.title, body: n.body, link: n.link || '', read: n.read, date: n.createdAt })),
    });
  })
);

// POST /api/notifications/read — mark all read
router.post(
  '/notifications/read',
  asyncH(async (req, res) => {
    await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
    res.json({ ok: true });
  })
);

// DELETE /api/me — account deletion (required by Play Store policy)
router.delete(
  '/me',
  asyncH(async (req, res) => {
    await CallSession.deleteMany({ user: req.user._id });
    await LessonProgress.deleteMany({ user: req.user._id });
    await Certificate.deleteMany({ user: req.user._id });
    await Notification.deleteMany({ user: req.user._id });
    await require('../models/Vocab').Vocab.deleteMany({ user: req.user._id });
    const C = require('../models/Content');
    await Promise.all([C.UserBadge, C.ChallengeDone, C.Ticket].map((M) => M.deleteMany({ user: req.user._id })));
    await User.deleteOne({ _id: req.user._id });
    res.json({ ok: true });
  })
);

// GET /api/progress — stats for the progress screen
router.get(
  '/progress',
  asyncH(async (req, res) => {
    const calls = await CallSession.find({ user: req.user._id, status: 'ended', 'feedback.overallScore': { $exists: true } })
      .sort({ createdAt: -1 })
      .limit(30)
      .select('scenarioId lessonId createdAt durationSeconds feedback.overallScore feedback.fluencyScore feedback.grammarScore feedback.vocabularyScore xpEarned')
      .lean();

    const avg = (k) => (calls.length ? Math.round(calls.reduce((s, c) => s + (c.feedback?.[k] || 0), 0) / calls.length) : 0);

    // Minutes practised per day for the last 7 IST days
    const since = new Date(Date.now() - 7 * 24 * 3600 * 1000);
    const recent = await CallSession.find({ user: req.user._id, status: 'ended', createdAt: { $gte: since } })
      .select('createdAt durationSeconds')
      .lean();
    const week = [];
    for (let i = 6; i >= 0; i--) {
      const day = istDay(new Date(Date.now() - i * 24 * 3600 * 1000));
      const secs = recent.filter((c) => istDay(c.createdAt) === day).reduce((s, c) => s + c.durationSeconds, 0);
      week.push({ day, minutes: Math.round(secs / 60) });
    }

    const { confidenceFor } = require('../services/confidence');
    const { Vocab } = require('../models/Vocab');
    const [confidence, vocabTotal, vocabMastered] = await Promise.all([
      confidenceFor(req.user),
      Vocab.countDocuments({ user: req.user._id }),
      Vocab.countDocuments({ user: req.user._id, mastered: true }),
    ]);
    // Score trend: oldest → newest, for the progress chart
    const trend = calls
      .slice(0, 12)
      .reverse()
      .map((c) => ({ date: c.createdAt, score: c.feedback?.overallScore || 0 }));
    res.json({
      user: req.user.toPublic(),
      usage: todayUsage(req.user),
      confidence,
      vocab: { total: vocabTotal, mastered: vocabMastered },
      trend,
      averages: {
        overall: avg('overallScore'),
        fluency: avg('fluencyScore'),
        grammar: avg('grammarScore'),
        vocabulary: avg('vocabularyScore'),
      },
      week,
      history: calls.map((c) => ({
        id: c._id,
        scenarioId: c.scenarioId,
        title: c.lessonId ? `${lessonIndex[c.lessonId]?.emoji || '📘'}  ${lessonIndex[c.lessonId]?.title || 'Lesson'}` : null,
        date: c.createdAt,
        minutes: Math.max(1, Math.round(c.durationSeconds / 60)),
        score: c.feedback?.overallScore || 0,
        xp: c.xpEarned,
      })),
    });
  })
);

module.exports = { router, todayUsage };
