// Confidence Meter: one easy-to-read level built from how the learner actually speaks on calls,
// plus a small boost for regular practice (lessons, streak). Shown on Home, Progress and after calls.
const CallSession = require('../models/CallSession');

const LEVELS = [
  { id: 'shy', title: 'Shy', min: 0, hint: 'Say a few full sentences on every call — short is fine.' },
  { id: 'improving', title: 'Improving', min: 30, hint: 'Answer with 2–3 sentences instead of one word.' },
  { id: 'good', title: 'Good', min: 50, hint: 'Ask your tutor questions back to keep the talk going.' },
  { id: 'strong', title: 'Strong', min: 70, hint: 'Try role-plays like interviews to stretch yourself.' },
  { id: 'super', title: 'Super', min: 85, hint: 'Keep it up — aim for natural phrases and idioms.' },
];

function levelFor(score) {
  let idx = 0;
  LEVELS.forEach((l, i) => {
    if (score >= l.min) idx = i;
  });
  const next = LEVELS[idx + 1] || null;
  return {
    score,
    index: idx,
    id: LEVELS[idx].id,
    title: LEVELS[idx].title,
    hint: LEVELS[idx].hint,
    next: next ? { title: next.title, pointsToGo: Math.max(0, next.min - score) } : null,
    levels: LEVELS.map((l) => l.title),
  };
}

async function confidenceFor(user) {
  const calls = await CallSession.find({
    user: user._id,
    status: 'ended',
    mode: { $ne: 'onboarding' },
    'feedback.overallScore': { $gt: 0 },
  })
    .sort({ createdAt: -1 })
    .limit(10)
    .select('feedback.confidenceScore feedback.fluencyScore feedback.overallScore createdAt')
    .lean();

  // Recent calls count more than old ones
  let wSum = 0;
  let speak = 0;
  calls.forEach((c, i) => {
    const w = 1 / (1 + i * 0.25);
    const f = c.feedback || {};
    speak += w * (0.5 * (f.confidenceScore || 0) + 0.3 * (f.fluencyScore || 0) + 0.2 * (f.overallScore || 0));
    wSum += w;
  });
  const speaking = wSum ? speak / wSum : 0;
  const practice = Math.min(10, (user.lessonsCompleted || 0) * 0.8) + Math.min(5, (user.streak || 0) * 0.7);
  // Few calls → hold the score back a bit so it grows as the learner shows up
  const evidence = Math.min(1, calls.length / 4);
  const score = Math.max(0, Math.min(100, Math.round(speaking * (0.6 + 0.4 * evidence) + practice)));
  return { ...levelFor(score), calls: calls.length };
}

module.exports = { confidenceFor, levelFor, LEVELS };
