// "My mistakes": check any sentence, and see the mistakes the learner repeats most (with Hindi explanations).
const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { asyncH } = require('../utils');
const mistakes = require('../services/mistakes');
const llm = require('../services/llm');

const router = express.Router();
router.use('/mistakes', requireAuth);

// GET /api/mistakes → top mistakes to work on + totals
router.get(
  '/mistakes',
  asyncH(async (req, res) => {
    const [focus, all] = await Promise.all([
      mistakes.focusFor(req.user._id, 5),
      mistakes.MistakeLog.find({ user: req.user._id }).select('rule title count fixed learned lastAt').sort({ lastAt: -1 }).limit(50).lean(),
    ]);
    res.json({
      focus,
      learned: all.filter((m) => m.learned).map((m) => ({ rule: m.rule, title: m.title })),
      total: all.reduce((n, m) => n + (m.count || 0), 0),
      fixed: all.reduce((n, m) => n + (m.fixed || 0), 0),
    });
  })
);

// POST /api/mistakes/check { text } → is it correct? if not: the right sentence + why (Hindi) + tips
router.post(
  '/mistakes/check',
  asyncH(async (req, res) => {
    const text = String(req.body?.text || '').trim().slice(0, 600);
    if (!text) return res.status(400).json({ error: 'Type a sentence' });
    const rules = mistakes.detect(text);
    let ai = null;
    try {
      ai = await llm.chat({
        system: `You are an English teacher for Indian learners. Check the learner's sentence. Reply only with JSON: {"needed": true/false, "better": "correct natural sentence", "explain": "why, one short simple line in ${req.user.nativeLanguage || 'Hindi'}"}. Only real mistakes count (not capitals or a missing full stop).`,
        user: text,
        json: true,
        fast: true,
        timeoutMs: 12000,
        maxTokens: 200,
      });
    } catch {}
    const correction = mistakes.mergeCorrection(text, ai, rules);
    if (correction) mistakes.record(req.user._id, text, correction, rules.found, 'check');
    else mistakes.recordClean(req.user._id, text);
    res.json({ correct: !correction, correction, checkedBy: ai ? 'ai+rules' : 'rules' });
  })
);

module.exports = router;
