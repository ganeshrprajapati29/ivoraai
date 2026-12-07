const express = require('express');
const crypto = require('crypto');
const { requireAuth } = require('../middleware/auth');
const { asyncH, istDay, previousDay } = require('../utils');
const { config } = require('../config');
const mistakes = require('../services/mistakes');
const CallSession = require('../models/CallSession');
const { allScenarios, getScenario } = require('../services/scenarios');
const { createRealtimeClientSecret, analyseTranscript, suggestReplies, buildTutorInstructions } = require('../services/openai');
const simliAuto = require('../services/simliAuto');
const { lessonIndex } = require('../services/curriculum');
const { getLessonContent } = require('../services/lessonContent');
const cache = require('../cache');
const { getTutor, publicRoster } = require('../services/tutors');
const { notify } = require('../services/notify');
const { createSimliSessionToken } = require('../services/simli');
const did = require('../services/did');
const { settingsNow } = require('../services/settings');
const { todayUsage } = require('./user');
const { saveWords } = require('../models/Vocab');
const { confidenceFor } = require('../services/confidence');
const { getAudience, publicAudiences } = require('../services/audiences');

const router = express.Router();

// GET /api/scenarios (public list)
router.get('/scenarios', (req, res) => {
  res.json({ scenarios: allScenarios().map(({ brief, ...s }) => s) });
});

// GET /api/voice/audiences (public) — the Voice Chat modes (Kids, Ghar, Students, Office, Everyday)
router.get('/voice/audiences', (req, res) => res.json({ audiences: publicAudiences() }));

router.use('/calls', requireAuth);

// POST /api/calls/start { scenarioId }
// Returns everything the call page needs: Simli token + OpenAI ephemeral key.
router.post(
  '/calls/start',
  asyncH(async (req, res) => {
    const user = req.user;
    const mode = ['onboarding', 'help', 'lesson', 'talk', 'voice'].includes(req.body?.mode) ? req.body.mode : req.body?.lessonId ? 'lesson' : 'talk';
    const onboarding = mode === 'onboarding';
    const usage = todayUsage(user);
    if (!onboarding && usage.remainingSeconds < 20) {
      return res.status(402).json({
        error: user.isPremium()
          ? 'You have reached today\'s practice limit. Come back tomorrow!'
          : 'Your free minutes for today are over. Upgrade to Premium for more practice.',
        code: 'LIMIT_REACHED',
      });
    }

    // Close any call that was left open (app killed etc.) — runs alongside the rest
    const closeOld = CallSession.updateMany({ user: user._id, status: 'active' }, { status: 'ended', endedAt: new Date() });

    const lesson = mode === 'lesson' ? lessonIndex[req.body?.lessonId] || null : null;
    const audience = mode === 'voice' ? getAudience(req.body?.audience) : null;
    const scenario = audience
      ? { id: 'voice', title: `Voice chat · ${audience.title}`, emoji: audience.emoji, brief: '' }
      : mode === 'help'
        ? { id: 'help', title: 'Ask me anything', emoji: '💡', brief: '' }
        : onboarding
          ? { id: 'onboarding', title: 'Welcome call', emoji: '👋', brief: '' }
          : getScenario(req.body?.scenarioId);
    if (scenario.premium && !user.isPremium()) {
      return res.status(402).json({ error: 'This role-play is for Premium members. Upgrade to unlock it.', code: 'PREMIUM_REQUIRED' });
    }
    const tutor = getTutor(req.body?.tutorId || user.tutorId);
    // The welcome call is free and doesn't use daily minutes
    const limits = settingsNow().limits;
    const allowedSeconds = onboarding ? limits.welcomeCallSeconds || 420 : Math.min(usage.remainingSeconds, limits.maxCallSeconds || config.plans.maxCallSeconds);
    // Which talking face: Simli (lip-sync to OpenAI's voice) or D-ID (speaks the tutor's text in an Indian-English voice)
    const avatarProvider = mode === 'voice' ? 'none' : tutor.provider === 'did' ? 'did' : 'simli';
    const safetyId = crypto.createHash('sha256').update(String(user._id)).digest('hex');

    // Memory: what the learner shared in recent calls
    const [recent] = await Promise.all([CallSession.find({ user: user._id, 'feedback.memory': { $nin: [null, ''] } })
      .sort({ createdAt: -1 })
      .limit(4)
      .select('feedback.memory')
      .lean(), closeOld]);
    const memories = recent.map((c) => c.feedback.memory).filter(Boolean);
    const focusMistakes = await mistakes.focusFor(user._id).catch(() => []);
    let lessonContent = null;
    if (lesson) {
      try {
        lessonContent = (await getLessonContent(lesson.id, user.nativeLanguage)).content;
      } catch {
        lessonContent = null;
      }
    }

    const extra = {
      memories,
      focusMistakes,
      lesson,
      lessonContent,
      tutor,
      mode,
      followUp: mode === 'talk' ? user.nextOpener || '' : '',
      recentTopics: (user.recentTopics || []).slice(-5),
      audience,
      textOnly: avatarProvider === 'did',
    };
    // Simli Auto runs the whole tutor (voice chat too — the learner just doesn't see the face)
    // If OpenAI is out of credits, Simli Auto (which has its own brain + Indian voice) takes over automatically
    const openaiDown = ['no_credits', 'invalid_key'].includes(require('../services/providers').status().openai);
    const engine = tutor.engine === 'simli_auto' || (openaiDown && config.simli.apiKey) ? 'simli_auto' : 'realtime';
    let simliToken = null;
    let openai = null;
    let auto = null;
    const t0 = Date.now();
    if (engine === 'simli_auto') {
      auto = await simliAuto.startAutoSession({
        faceId: tutor.simliAutoFaceId,
        voiceId: tutor.simliVoiceId,
        systemPrompt: (
          buildTutorInstructions(user, scenario, { ...extra, autoEngine: true }) +
          '\nYour words are spoken aloud in an Indian-English voice: write plain spoken sentences only — no emojis, lists, symbols or stage directions. Reply quickly and briefly. The learner has just joined: you speak first.'
        ).slice(0, 12000),
        firstMessage: firstLine({ user, tutor, mode, scenario, lesson, audience, followUp: extra.followUp }),
        maxSessionLength: allowedSeconds + 15,
      });
    } else {
      [simliToken, openai] = await Promise.all([
        // Voice chat is audio only: no avatar session needed (faster, cheaper)
        avatarProvider === 'simli' ? createSimliSessionToken({ maxSessionLength: allowedSeconds + 15, faceId: tutor.simliFaceId }) : Promise.resolve(null),
        createRealtimeClientSecret({ user, scenario, safetyId, extra }),
      ]);
    }
    console.log(`[calls] start mode=${mode} engine=${engine} tutor=${tutor.id} provider-ms=${Date.now() - t0}`);
    if (mode === 'talk' && user.nextOpener) {
      user.nextOpener = '';
      await user.save();
    }

    const call = await CallSession.create({
      user: user._id,
      scenarioId: lesson ? 'lesson' : scenario.id,
      lessonId: lesson?.id,
      mode,
      tutorId: tutor.id,
      audience: audience?.id,
      avatarProvider: engine === 'simli_auto' ? (mode === 'voice' ? 'none' : 'simli_auto') : avatarProvider,
      engine,
      simliSessionId: auto?.sessionId,
      allowedSeconds,
    });
    if (avatarProvider === 'did') {
      await cache.set(`did:${call._id}`, { agentId: tutor.didAgentId, voice: tutor.didVoice }, allowedSeconds + 600);
    }

    res.json({
      callId: call._id,
      allowedSeconds,
      scenario: lesson
        ? { id: 'lesson', title: lesson.title, emoji: lesson.emoji }
        : { id: scenario.id, title: scenario.title, emoji: scenario.emoji },
      lessonId: lesson?.id || null,
      simli: simliToken ? { sessionToken: simliToken } : null,
      engine,
      auto: auto ? { roomUrl: auto.roomUrl } : null,
      avatar: { provider: engine === 'simli_auto' ? 'simli_auto' : avatarProvider },
      audience: audience ? { id: audience.id, title: audience.title, emoji: audience.emoji, starters: audience.starters } : null,
      voice: openai?.voice || null,
      openai: openai ? { clientSecret: openai.value, model: openai.model } : null,
      mode,
      tutor: { id: tutor.id, name: tutor.name },
      tutorName: tutor.name,
      tutorId: tutor.id,
    });
  })
);

// ---------- D-ID face (proxied so the D-ID key stays on the server) ----------
async function didState(req) {
  const call = await CallSession.findOne({ _id: req.params.id, user: req.user._id }).select('_id status').lean();
  if (!call) throw Object.assign(new Error('Call not found'), { status: 404, expose: true });
  const st = await cache.get(`did:${call._id}`);
  if (!st?.agentId) throw Object.assign(new Error('This call has no D-ID avatar'), { status: 400, expose: true });
  return { key: `did:${call._id}`, st };
}
// POST /api/calls/:id/did/stream → { offer, iceServers }
router.post(
  '/calls/:id/did/stream',
  asyncH(async (req, res) => {
    const { key, st } = await didState(req);
    const s = await did.createStream(st.agentId);
    await cache.set(key, { ...st, streamId: s.id, sessionId: s.sessionId }, 3600);
    res.json({ offer: s.offer, iceServers: s.iceServers });
  })
);
// POST /api/calls/:id/did/sdp { answer: { type, sdp } }
router.post(
  '/calls/:id/did/sdp',
  asyncH(async (req, res) => {
    const { st } = await didState(req);
    await did.sendAnswer(st.agentId, st.streamId, st.sessionId, req.body?.answer || {});
    res.json({ ok: true });
  })
);
// POST /api/calls/:id/did/ice { candidate, sdpMid, sdpMLineIndex } (empty = gathering done)
router.post(
  '/calls/:id/did/ice',
  asyncH(async (req, res) => {
    const { st } = await didState(req);
    await did.sendIce(st.agentId, st.streamId, st.sessionId, req.body || {}).catch(() => null);
    res.json({ ok: true });
  })
);
// POST /api/calls/:id/did/say { text } — the tutor's reply, spoken by the avatar
router.post(
  '/calls/:id/did/say',
  asyncH(async (req, res) => {
    const { st } = await didState(req);
    const r = await did.speak(st.agentId, st.streamId, st.sessionId, req.body?.text, st.voice);
    res.json({ ok: true, duration: r?.duration || null });
  })
);
// DELETE /api/calls/:id/did
router.delete(
  '/calls/:id/did',
  asyncH(async (req, res) => {
    const { key, st } = await didState(req).catch(() => ({}));
    if (st?.streamId) await did.close(st.agentId, st.streamId, st.sessionId);
    if (key) await cache.del(key);
    res.json({ ok: true });
  })
);

// POST /api/calls/:id/end { transcript: [{role, text}], durationSeconds }
router.post(
  '/calls/:id/end',
  asyncH(async (req, res) => {
    const call = await CallSession.findOne({ _id: req.params.id, user: req.user._id });
    if (!call) return res.status(404).json({ error: 'Call not found' });
    console.log(`[calls] end ${call._id} engine=${call.engine || '-'} mode=${call.mode} after ${Number(req.body?.durationSeconds) || 0}s reason=${String(req.body?.reason || 'user').slice(0, 40)}`);
    if (call.status === 'ended' && call.feedback?.overallScore !== undefined) {
      return res.json({ call: serialise(call), user: req.user.toPublic() });
    }

    // Duration is measured on the server too, so the client can't under-report usage.
    const serverSeconds = Math.round((Date.now() - call.startedAt.getTime()) / 1000);
    const reported = Math.max(0, Math.round(Number(req.body?.durationSeconds) || 0));
    const duration = Math.min(Math.max(reported, Math.min(serverSeconds, 30)), serverSeconds, call.allowedSeconds + 30);

    let transcript = (Array.isArray(req.body?.transcript) ? req.body.transcript : [])
      .filter((t) => (t.role === 'user' || t.role === 'tutor') && typeof t.text === 'string' && t.text.trim())
      .slice(-200)
      .map((t) => ({ role: t.role, text: t.text.trim().slice(0, 4000) }));
    // Simli Auto keeps the conversation on its side: fetch it for feedback
    if (call.engine === 'simli_auto' && call.simliSessionId && transcript.filter((t) => t.role === 'user').length < 2) {
      let fromSimli = await simliAuto.getAutoTranscript(call.simliSessionId);
      if (!fromSimli.length) {
        await new Promise((r) => setTimeout(r, 2500));
        fromSimli = await simliAuto.getAutoTranscript(call.simliSessionId);
      }
      if (fromSimli.length) transcript = fromSimli;
    }

    call.transcript = transcript;
    call.durationSeconds = duration;
    call.status = 'ended';
    call.endedAt = new Date();

    if (call.mode === 'onboarding') {
      await call.save();
      return res.json({ call: serialise(call), user: req.user.toPublic(), onboarding: true });
    }

    const lessonMeta = call.lessonId ? lessonIndex[call.lessonId] : null;
    const scenario = lessonMeta
      ? { id: 'lesson', title: `Lesson: ${lessonMeta.title}`, brief: lessonMeta.goal }
      : getScenario(call.scenarioId);
    try {
      call.feedback = await analyseTranscript({ user: req.user, scenario, transcript });
    } catch (e) {
      call.feedback = basicFeedback(transcript, duration);
    }
    addRuleCorrections(call, transcript, req.user._id);

    // XP: 10 per minute spoken + bonus for good score
    const spokeTurns = transcript.filter((t) => t.role === 'user').length;
    call.xpEarned = spokeTurns ? Math.round((duration / 60) * 10 + (call.feedback.overallScore || 0) / 10) : 0;
    try {
      call.wordsSaved = await saveWords(req.user._id, call.feedback.newWords, { source: 'call', sourceTitle: scenario.title });
    } catch {
      call.wordsSaved = 0;
    }
    await call.save();

    // Update user stats, usage and streak
    const user = req.user;
    const today = istDay();
    if (user.usage?.day !== today) user.usage = { day: today, seconds: 0 };
    user.usage.seconds += duration;
    user.totalSeconds += duration;
    user.totalCalls += 1;
    user.addXp(call.xpEarned);
    if (spokeTurns > 0) user.markPractice();
    if (call.feedback.followUp) user.nextOpener = call.feedback.followUp;
    if (call.feedback.topic) user.recentTopics = [...(user.recentTopics || []), call.feedback.topic].slice(-8);
    await user.save();
    if (spokeTurns > 0) require('../services/referral').rewardInviterIfDue(user).catch((e) => console.warn('[referral]', e.message));

    const newBadges = await require('../services/content').checkBadges(user);
    res.json({ call: serialise(call), user: user.toPublic(), confidence: await confidenceFor(user).catch(() => null), newBadges: newBadges.map(badgeOut) });
  })
);

// POST /api/calls/:id/profile — the tutor's save_profile tool result during the welcome call
const LEVELS = ['beginner', 'elementary', 'intermediate', 'advanced'];
router.post(
  '/calls/:id/profile',
  asyncH(async (req, res) => {
    const call = await CallSession.findOne({ _id: req.params.id, user: req.user._id, mode: 'onboarding' });
    if (!call) return res.status(404).json({ error: 'Call not found' });
    const b = req.body || {};
    const u = req.user;
    if (typeof b.name === 'string' && b.name.trim().length >= 2) u.name = b.name.trim().slice(0, 60);
    if (typeof b.nativeLanguage === 'string' && b.nativeLanguage.trim()) u.nativeLanguage = b.nativeLanguage.trim().slice(0, 30);
    if (LEVELS.includes(b.level)) u.level = b.level;
    if (typeof b.goal === 'string' && b.goal.trim()) u.goal = b.goal.trim().slice(0, 80);
    if (Array.isArray(b.interests)) u.interests = b.interests.map(String).slice(0, 8);
    if ([5, 10, 15, 20, 30].includes(Number(b.dailyGoalMinutes))) u.dailyGoalMinutes = Number(b.dailyGoalMinutes);
    u.onboarded = true;
    u.placementDone = true; // the tutor assessed their level in conversation
    await u.save();
    notify(u, {
      type: 'lesson',
      title: `Welcome to Ivora, ${u.name || 'friend'}! 🎉`,
      body: `Your level: ${u.level}. Your first lesson is ready.`,
      link: 'learn',
    }).catch(() => {});
    res.json({ ok: true, user: u.toPublic() });
  })
);

// GET /api/tutors
router.get('/tutors', (req, res) => res.json({ tutors: publicRoster() }));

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
    res.json({ call: serialise(call), confidence: await confidenceFor(req.user).catch(() => null) });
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
    wordsSaved: call.wordsSaved || 0,
    feedback: call.feedback,
    transcript: call.transcript,
  };
}

// Opening line the tutor says as soon as the learner joins (Simli Auto)
function firstLine({ user, tutor, mode, scenario, lesson, audience, followUp }) {
  const name = user.name ? ` ${user.name.split(' ')[0]}` : '';
  if (mode === 'onboarding') {
    return user.name
      ? `Hello${name}! Welcome to Ivora AI. I am ${tutor.name}, your English coach. Tell me, which language do you speak at home?`
      : `Hello! Welcome to Ivora AI. I am ${tutor.name}, your English coach. What is your name?`;
  }
  if (lesson) return `Hi${name}! Today we will practise "${lesson.title}". Are you ready?`;
  if (followUp) return `Hi${name}! Good to see you again. ${followUp}`;
  if (mode === 'help') return `Hi${name}! I am ${tutor.name}. Ask me any English doubt — a word, grammar, or how to say something.`;
  if (mode === 'voice') {
    return audience?.id === 'kids'
      ? `Hello${name}! I am ${tutor.name}. Shall we play a fun English game today?`
      : `Hi${name}! I am ${tutor.name}. How is your day going?`;
  }
  if (scenario?.id && scenario.id !== 'free_talk') return `Hi${name}! Let's practise: ${scenario.title}. Shall we begin?`;
  return `Hi${name}! I am ${tutor.name}. How are you today?`;
}

// Simple feedback when the AI feedback service is unavailable
/** Rule engine over everything the learner said: logs their mistakes and adds any the AI feedback missed. */
function addRuleCorrections(call, transcript, userId) {
  try {
    const fb = call.feedback || {};
    const list = Array.isArray(fb.corrections) ? [...fb.corrections] : [];
    const seen = new Set(list.map((c) => String(c.original || '').toLowerCase().trim()));
    for (const t of transcript.filter((x) => x.role === 'user')) {
      const r = mistakes.detect(t.text);
      if (!r.found.length) {
        mistakes.recordClean(userId, t.text);
        continue;
      }
      mistakes.record(userId, t.text, { better: r.better }, r.found, 'call');
      if (list.length < 8 && !seen.has(String(t.text).toLowerCase().trim())) {
        list.push({ original: t.text, corrected: r.better, natural: r.better, explanation: r.found.map((f) => f.explain).join(' ') });
        seen.add(String(t.text).toLowerCase().trim());
      }
    }
    // AI-found corrections count as mistakes too
    for (const c of fb.corrections || []) if (c?.original && c?.corrected) mistakes.record(userId, c.original, { better: c.corrected }, [], 'call');
    call.feedback = { ...(call.feedback?.toObject ? call.feedback.toObject() : fb), corrections: list };
    if (list.length && fb.grammarScore == null) call.feedback.grammarScore = Math.max(30, 85 - list.length * 6);
  } catch (e) {
    console.warn('[mistakes]', e.message);
  }
}

function basicFeedback(transcript, duration) {
  const mine = transcript.filter((t) => t.role === 'user');
  const words = mine.reduce((n, t) => n + t.text.split(/\s+/).filter(Boolean).length, 0);
  const minutes = Math.max(1, duration / 60);
  const pace = words / minutes;
  const score = mine.length ? Math.min(85, Math.round(40 + Math.min(25, mine.length * 2) + Math.min(20, pace / 4))) : 0;
  return {
    overallScore: score,
    fluencyScore: score,
    grammarScore: score ? Math.max(30, score - 5) : 0,
    vocabularyScore: score ? Math.max(30, score - 3) : 0,
    summary: mine.length
      ? `Nice practice! You spoke ${words} words in ${mine.length} turns. Keep talking every day — confidence grows with every call.`
      : 'Your practice still counts! Next time, try to speak a little more — even short answers help.',
    corrections: [],
    newWords: [],
    tips: ['Answer in full sentences, not just one word.', 'If you get stuck, say it in Hindi — your tutor will help you say it in English.'],
  };
}

const badgeOut = (b) => ({ key: b.key, title: b.title, description: b.description, icon: b.icon, xpReward: b.xpReward });

module.exports = router;
