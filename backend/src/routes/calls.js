const express = require('express');
const crypto = require('crypto');
const { requireAuth } = require('../middleware/auth');
const { asyncH, istDay, previousDay } = require('../utils');
const { config } = require('../config');
const CallSession = require('../models/CallSession');
const { scenarios, getScenario } = require('../services/scenarios');
const { createRealtimeClientSecret, analyseTranscript, suggestReplies } = require('../services/openai');
const { lessonIndex } = require('../services/curriculum');
const { getLessonContent } = require('../services/lessonContent');
const cache = require('../cache');
const { createSimliSessionToken } = require('../services/simli');
const { todayUsage } = require('./user');

const router = express.Router();

// GET /api/scenarios (public list)
router.get('/scenarios', (req, res) => {
  res.json({ scenarios: scenarios.map(({ brief, ...s }) => s) });
});

router.use('/calls', requireAuth);

// POST /api/calls/start { scenarioId }
// Returns everything the call page needs: Simli token + OpenAI ephemeral key.
router.post(
  '/calls/start',
  asyncH(async (req, res) => {
    const user = req.user;
    const usage = todayUsage(user);
    if (usage.remainingSeconds < 20) {
      return res.status(402).json({
        error: user.isPremium()
          ? 'You have reached today\'s practice limit. Come back tomorrow!'
          : 'Your free minutes for today are over. Upgrade to Premium for more practice.',
        code: 'LIMIT_REACHED',
      });
    }

    // Close any call that was left open (app killed etc.)
    await CallSession.updateMany({ user: user._id, status: 'active' }, { status: 'ended', endedAt: new Date() });

    const lesson = lessonIndex[req.body?.lessonId] || null;
    const scenario = getScenario(req.body?.scenarioId);
    const allowedSeconds = Math.min(usage.remainingSeconds, config.plans.maxCallSeconds);
    const safetyId = crypto.createHash('sha256').update(String(user._id)).digest('hex');

    // Memory: what the learner shared in recent calls
    const recent = await CallSession.find({ user: user._id, 'feedback.memory': { $nin: [null, ''] } })
      .sort({ createdAt: -1 })
      .limit(4)
      .select('feedback.memory')
      .lean();
    const memories = recent.map((c) => c.feedback.memory).filter(Boolean);
    let lessonContent = null;
    if (lesson) {
      try {
        lessonContent = (await getLessonContent(lesson.id, user.nativeLanguage)).content;
      } catch {
        lessonContent = null;
      }
    }

    const [simliToken, openai] = await Promise.all([
      createSimliSessionToken({ maxSessionLength: allowedSeconds + 15 }),
      createRealtimeClientSecret({ user, scenario, safetyId, extra: { memories, lesson, lessonContent } }),
    ]);

    const call = await CallSession.create({
      user: user._id,
      scenarioId: lesson ? 'lesson' : scenario.id,
      lessonId: lesson?.id,
      allowedSeconds,
    });

    res.json({
      callId: call._id,
      allowedSeconds,
      scenario: lesson
        ? { id: 'lesson', title: lesson.title, emoji: lesson.emoji }
        : { id: scenario.id, title: scenario.title, emoji: scenario.emoji },
      lessonId: lesson?.id || null,
      simli: { sessionToken: simliToken },
      openai: { clientSecret: openai.value, model: openai.model },
      tutorName: 'Ivora',
    });
  })
);

// POST /api/calls/:id/end { transcript: [{role, text}], durationSeconds }
router.post(
  '/calls/:id/end',
  asyncH(async (req, res) => {
    const call = await CallSession.findOne({ _id: req.params.id, user: req.user._id });
    if (!call) return res.status(404).json({ error: 'Call not found' });
    if (call.status === 'ended' && call.feedback?.overallScore !== undefined) {
      return res.json({ call: serialise(call), user: req.user.toPublic() });
    }

    // Duration is measured on the server too, so the client can't under-report usage.
    const serverSeconds = Math.round((Date.now() - call.startedAt.getTime()) / 1000);
    const reported = Math.max(0, Math.round(Number(req.body?.durationSeconds) || 0));
    const duration = Math.min(Math.max(reported, Math.min(serverSeconds, 30)), serverSeconds, call.allowedSeconds + 30);

    const transcript = (Array.isArray(req.body?.transcript) ? req.body.transcript : [])
      .filter((t) => (t.role === 'user' || t.role === 'tutor') && typeof t.text === 'string' && t.text.trim())
      .slice(-200)
      .map((t) => ({ role: t.role, text: t.text.trim().slice(0, 4000) }));

    call.transcript = transcript;
    call.durationSeconds = duration;
    call.status = 'ended';
    call.endedAt = new Date();

    const lessonMeta = call.lessonId ? lessonIndex[call.lessonId] : null;
    const scenario = lessonMeta
      ? { id: 'lesson', title: `Lesson: ${lessonMeta.title}`, brief: lessonMeta.goal }
      : getScenario(call.scenarioId);
    try {
      call.feedback = await analyseTranscript({ user: req.user, scenario, transcript });
    } catch (e) {
      call.feedback = {
        overallScore: 0, summary: 'We could not generate feedback this time. Your practice still counts!',
        corrections: [], newWords: [], tips: [],
      };
    }

    // XP: 10 per minute spoken + bonus for good score
    const spokeTurns = transcript.filter((t) => t.role === 'user').length;
    call.xpEarned = spokeTurns ? Math.round((duration / 60) * 10 + (call.feedback.overallScore || 0) / 10) : 0;
    await call.save();

    // Update user stats, usage and streak
    const user = req.user;
    const today = istDay();
    if (user.usage?.day !== today) user.usage = { day: today, seconds: 0 };
    user.usage.seconds += duration;
    user.totalSeconds += duration;
    user.totalCalls += 1;
    user.xp += call.xpEarned;
    if (spokeTurns > 0 && user.lastPracticeDay !== today) {
      user.streak = user.lastPracticeDay === previousDay(today) ? user.streak + 1 : 1;
      user.bestStreak = Math.max(user.bestStreak, user.streak);
      user.lastPracticeDay = today;
    }
    await user.save();

    res.json({ call: serialise(call), user: user.toPublic() });
  })
);

// POST /api/calls/:id/hint { tutorLine } — "Try saying…" suggestions while the learner is stuck
router.post(
  '/calls/:id/hint',
  asyncH(async (req, res) => {
    const n = await cache.hit(`hint:${req.user._id}`, 60);
    if (n > 12) return res.json({ hints: [] });
    const call = await CallSession.findOne({ _id: req.params.id, user: req.user._id }).select('lessonId').lean();
    if (!call) return res.status(404).json({ error: 'Call not found' });
    try {
      const hints = await suggestReplies({
        user: req.user,
        tutorLine: String(req.body?.tutorLine || ''),
        lessonTitle: call.lessonId ? lessonIndex[call.lessonId]?.title : null,
      });
      res.json({ hints });
    } catch {
      res.json({ hints: [] });
    }
  })
);

// GET /api/calls/:id — reopen feedback from history
router.get(
  '/calls/:id',
  asyncH(async (req, res) => {
    const call = await CallSession.findOne({ _id: req.params.id, user: req.user._id });
    if (!call) return res.status(404).json({ error: 'Call not found' });
    res.json({ call: serialise(call) });
  })
);

function serialise(call) {
  const lm = call.lessonId ? lessonIndex[call.lessonId] : null;
  const s = lm ? { id: 'lesson', title: lm.title, emoji: lm.emoji } : getScenario(call.scenarioId);
  return {
    id: call._id,
    scenario: { id: s.id, title: s.title, emoji: s.emoji },
    date: call.createdAt,
    durationSeconds: call.durationSeconds,
    xpEarned: call.xpEarned,
    feedback: call.feedback,
    transcript: call.transcript,
  };
}

module.exports = router;
