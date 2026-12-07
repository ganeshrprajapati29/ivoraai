// Text chat with the AI tutor: talk about anything, get gentle corrections, Hindi help and reply ideas.
const express = require('express');
const mongoose = require('mongoose');
const { requireAuth } = require('../middleware/auth');
const { asyncH, istDay } = require('../utils');
const { ChatThread, ChatMessage } = require('../models/Chat');
const { getTutor } = require('../services/tutors');
const { getScenario } = require('../services/scenarios');
const { settingsNow } = require('../services/settings');
const { persona, LEVEL_STYLE } = require('../services/openai');
const llm = require('../services/llm');
const mistakes = require('../services/mistakes');
const cache = require('../cache');

const router = express.Router();
router.use('/chat', requireAuth);
const fail = (status, msg, code) => Object.assign(new Error(msg), { status, expose: true, code });

const MODES = {
  free: { title: 'Chat about anything', emoji: '💬', desc: 'Your day, cricket, movies, food — anything you like', rule: 'Have a friendly, natural chat about whatever the learner wants. Show interest in their life and ask follow-up questions.' },
  grammar: { title: 'Grammar doubts', emoji: '📘', desc: 'Ask any grammar question, get simple answers', rule: 'Answer the learner’s grammar questions simply with 2 short examples, then give them one sentence to try.' },
  translate: { title: 'Hindi → English', emoji: '🔁', desc: 'Type in Hindi or Hinglish, learn the English', rule: 'The learner writes in Hindi/Hinglish. Give the natural English for it, then ask them to type the English themselves. Praise good attempts.' },
  interview: { title: 'Job interview practice', emoji: '💼', desc: 'Real interview questions, one at a time', rule: 'You are a friendly HR interviewer at an Indian company. Ask one interview question at a time (start with "Tell me about yourself"). After each answer give one quick tip, then the next question.' },
  vocab: { title: 'Learn new words', emoji: '🧠', desc: 'Useful words with Hindi meaning and practice', rule: 'Teach one useful everyday word at a time with its Hindi meaning and an example, then ask the learner to make their own sentence with it. Check it kindly.' },
  roleplay: { title: 'Role-play', emoji: '🎭', desc: 'Practise a real-life situation', rule: '' },
};

function greeting(mode, tutor, user, scenario) {
  const name = user.name ? ` ${user.name.split(' ')[0]}` : '';
  switch (mode) {
    case 'grammar': return `Hi${name}! I'm ${tutor.name}. Ask me any grammar doubt — for example “When do I use has and have?” 😊`;
    case 'translate': return `Hi${name}! Type anything in Hindi or Hinglish, and I'll show you how to say it in English.`;
    case 'interview': return `Hello${name}, welcome to your interview practice. Let's begin: please tell me about yourself.`;
    case 'vocab': return `Hi${name}! Let's learn a useful word today: “confident” (आत्मविश्वासी). Can you make a sentence with it?`;
    case 'roleplay': return `Hi${name}! Let's practise: ${scenario?.title || 'a real-life situation'}. I'll start — ${scenario?.subtitle || 'are you ready?'}`;
    default: return `Hi${name}! I'm ${tutor.name}. How is your day going? You can type in English, Hindi or Hinglish.`;
  }
}

function systemPrompt(user, thread, tutor, focus = [], repeated = false) {
  const native = user.nativeLanguage || 'Hindi';
  const mode = MODES[thread.mode] || MODES.free;
  const scenario = thread.mode === 'roleplay' ? getScenario(thread.scenario) : null;
  return [
    ...persona(tutor),
    'This is a TEXT chat in the Ivora AI app (like WhatsApp). Keep every reply short: 1–3 simple sentences, friendly, with at most one emoji.',
    LEVEL_STYLE[user.level] || LEVEL_STYLE.beginner,
    `Learner: ${user.name || 'the learner'}, home language ${native}, level ${user.level}, goal: ${user.goal || 'daily conversation'}, interests: ${(user.interests || []).join(', ') || 'not shared'}.`,
    `Mode: ${mode.title}. ${scenario ? `Role-play: ${scenario.title}. ${scenario.brief || ''}` : mode.rule}`,
    `If the learner writes in ${native}, Hindi or Hinglish, understand it and help them say it in English.`,
    ...mistakes.tutorRules(native, focus, false),
    thread.pendingFix?.better
      ? repeated
        ? `The learner has just typed your corrected sentence correctly ("${thread.pendingFix.better}"). Praise them in a few words (e.g. "Perfect! 👏") and continue the chat.`
        : `You asked the learner to type this corrected sentence: "${thread.pendingFix.better}". If their new message is not that sentence, don't insist — just continue naturally.`
      : '',
    'Almost always end with a question so the chat continues. Never write long paragraphs or lists.',
    `Reply ONLY with JSON:
{"reply": "your chat reply",
 "correction": {"needed": true/false, "better": "the learner's last message rewritten in correct, natural English (only if it had a real mistake or was not English)", "explain": "why it was wrong, one short simple line in ${native}"},
 "suggestions": ["two short replies the learner could send next, at their level"],
 "words": [{"word": "useful word or phrase from this turn", "meaning": "meaning in ${native}"}]}
Correct only real mistakes (not capital letters or missing full stops). When correction.needed is true, your "reply" must follow the correction steps above (say it was almost right, give the right sentence, ask them to type it again). "words" can be empty; at most 2.`,
  ].join('\n');
}

const out = (m) => ({ id: m._id, role: m.role, text: m.text, fixed: !!m.fixed, correction: m.correction?.better ? m.correction : null, suggestions: m.suggestions || [], words: m.words || [], at: m.createdAt });

router.get('/chat/modes', (req, res) =>
  res.json({ modes: Object.entries(MODES).filter(([k]) => k !== 'roleplay').map(([id, m]) => ({ id, title: m.title, emoji: m.emoji, desc: m.desc })) })
);

router.get(
  '/chat/threads',
  asyncH(async (req, res) => {
    const list = await ChatThread.find({ user: req.user._id }).sort({ lastAt: -1 }).limit(50).lean();
    const used = Number((await cache.get(`chat:${req.user._id}:${istDay()}`)) || 0);
    const lim = settingsNow().limits;
    res.json({
      threads: list.map((t) => ({ id: t._id, mode: t.mode, title: t.title, lastText: t.lastText || '', lastAt: t.lastAt, count: t.count, tutorId: t.tutorId, emoji: MODES[t.mode]?.emoji || '💬' })),
      usage: { used, limit: req.user.isPremium() ? lim.chatPremiumDaily : lim.chatFreeDaily },
    });
  })
);

router.post(
  '/chat/threads',
  asyncH(async (req, res) => {
    const mode = MODES[req.body?.mode] ? req.body.mode : 'free';
    const tutor = getTutor(req.body?.tutorId || req.user.tutorId);
    const scenario = mode === 'roleplay' ? getScenario(req.body?.scenarioId) : null;
    if (scenario?.premium && !req.user.isPremium()) throw fail(402, 'This role-play is for Premium members.', 'PREMIUM_REQUIRED');
    const text = greeting(mode, tutor, req.user, scenario);
    const t = await ChatThread.create({
      user: req.user._id, mode, scenario: scenario?.id, tutorId: tutor.id,
      title: scenario ? scenario.title : MODES[mode].title, lastText: text,
    });
    const m = await ChatMessage.create({ thread: t._id, user: req.user._id, role: 'tutor', text });
    res.json({ thread: { id: t._id, mode, title: t.title, tutorId: tutor.id, tutorName: tutor.name }, messages: [out(m)] });
  })
);

router.get(
  '/chat/threads/:id',
  asyncH(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw fail(404, 'Chat not found');
    const t = await ChatThread.findOne({ _id: req.params.id, user: req.user._id }).lean();
    if (!t) throw fail(404, 'Chat not found');
    const msgs = await ChatMessage.find({ thread: t._id }).sort({ createdAt: -1 }).limit(120).lean();
    res.json({ thread: { id: t._id, mode: t.mode, title: t.title, tutorId: t.tutorId, tutorName: getTutor(t.tutorId).name }, messages: msgs.reverse().map(out) });
  })
);

router.post(
  '/chat/threads/:id/messages',
  asyncH(async (req, res) => {
    const text = String(req.body?.text || '').trim().slice(0, 1000);
    if (!text) throw fail(400, 'Type a message');
    if (!mongoose.isValidObjectId(req.params.id)) throw fail(404, 'Chat not found');
    const t = await ChatThread.findOne({ _id: req.params.id, user: req.user._id });
    if (!t) throw fail(404, 'Chat not found');
    const lim = settingsNow().limits;
    const limit = req.user.isPremium() ? lim.chatPremiumDaily : lim.chatFreeDaily;
    const key = `chat:${req.user._id}:${istDay()}`;
    const used = Number((await cache.get(key)) || 0);
    if (used >= limit) {
      throw fail(402, req.user.isPremium() ? 'You have chatted a lot today! Come back tomorrow.' : `You have used today's ${limit} free messages. Go Premium for more, or come back tomorrow.`, 'LIMIT_REACHED');
    }
    const history = (await ChatMessage.find({ thread: t._id }).sort({ createdAt: -1 }).limit(16).lean()).reverse();
    const tutor = getTutor(t.tutorId);
    // Did the learner just repeat the sentence we corrected? (word overlap ≥ 85%)
    const repeated = !!t.pendingFix?.better && mistakes.similarity(text, t.pendingFix.better) >= 0.85;
    const rules = mistakes.detect(text);
    const focus = await mistakes.focusFor(req.user._id);
    let d;
    try {
      d = await llm.chat({
        system: systemPrompt(req.user, t, tutor, focus, repeated),
        messages: [...history.map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.role === 'user' ? m.text : JSON.stringify({ reply: m.text }) })), { role: 'user', content: text }],
        json: true,
        temperature: 0.7,
        fast: true,
        timeoutMs: 25000,
        maxTokens: 500,
      });
    } catch (e) {
      // No AI right now: the rule engine still teaches the mistake it found
      if (e.code !== 'AI_UNAVAILABLE' || (!rules.found.length && !repeated)) throw e;
      d = repeated
        ? { reply: 'Perfect! 👏 That is exactly right. Tell me more!' }
        : { reply: `Almost! Small correction — we say: "${rules.better}". ${rules.found[0].tip}. Can you type it again?` };
    }
    let reply = String(d.reply || '').trim().slice(0, 1200) || 'Sorry, could you say that again?';
    const correction = repeated && !rules.found.length ? null : mistakes.mergeCorrection(text, d.correction, rules) || undefined;
    if (repeated && !correction && !/perfect|great|well done|excellent|correct|👏/i.test(reply)) reply = `Perfect! 👏 ${reply}`;
    if (correction) {
      mistakes.record(req.user._id, text, correction, rules.found, 'chat');
      t.pendingFix = { better: correction.better, rule: rules.found[0]?.rule || 'ai', at: new Date() };
    } else {
      if (repeated) {
        mistakes.markFixed(req.user._id, t.pendingFix.rule);
        t.fixes = (t.fixes || 0) + 1;
      } else mistakes.recordClean(req.user._id, text);
      t.pendingFix = undefined;
    }
    const mine = await ChatMessage.create({ thread: t._id, user: req.user._id, role: 'user', text, correction, fixed: repeated && !correction });
    const theirs = await ChatMessage.create({
      thread: t._id, user: req.user._id, role: 'tutor', text: reply,
      suggestions: (Array.isArray(d.suggestions) ? d.suggestions : []).map(String).filter(Boolean).slice(0, 2),
      words: (Array.isArray(d.words) ? d.words : []).filter((w) => w?.word).slice(0, 2).map((w) => ({ word: String(w.word).slice(0, 60), meaning: String(w.meaning || '').slice(0, 120) })),
    });
    t.count += 2;
    if (correction) t.corrections += 1;
    t.lastText = reply;
    t.lastAt = new Date();
    await t.save();
    await cache.set(key, String(used + 1), 36 * 3600);
    // A little XP for practising (max 60 a day from chat)
    const xpKey = `chatxp:${req.user._id}:${istDay()}`;
    const xpToday = Number((await cache.get(xpKey)) || 0);
    if (xpToday < 60) {
      req.user.addXp(repeated && !correction ? 4 : 2); // bonus for fixing a mistake
      req.user.markPractice();
      await req.user.save();
      await cache.set(xpKey, String(xpToday + 2), 36 * 3600);
    }
    if (theirs.words?.length) {
      try {
        await require('../models/Vocab').saveWords(req.user._id, theirs.words.map((w) => ({ word: w.word, meaning: w.meaning, example: '' })), { source: 'chat', sourceTitle: t.title });
      } catch {}
    }
    res.json({ mine: out(mine), reply: out(theirs), fixed: repeated && !correction, usage: { used: used + 1, limit } });
  })
);

router.delete(
  '/chat/threads/:id',
  asyncH(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw fail(404, 'Chat not found');
    const t = await ChatThread.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (t) await ChatMessage.deleteMany({ thread: t._id });
    res.json({ ok: true });
  })
);

module.exports = router;
