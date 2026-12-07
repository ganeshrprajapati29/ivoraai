const { providerError, markOk } = require('./providers');
// Generates a lesson's teaching content + quiz with AI, once per (lesson, native language), then caches it.
const mongoose = require('mongoose');
const { config } = require('../config');
const cache = require('../cache');
const { lessonIndex } = require('./curriculum');
const { builtinContent } = require('./lessonBank');

const LessonContent =
  mongoose.models.LessonContent ||
  mongoose.model(
    'LessonContent',
    new mongoose.Schema(
      {
        key: { type: String, unique: true, index: true }, // lessonId|language
        data: { type: Object, required: true },
      },
      { timestamps: true }
    )
  );

const VERSION = 'v2'; // v2: + translate, word order and match-the-pairs quizzes
const inflight = new Map();

function validate(d) {
  const arr = (a) => (Array.isArray(a) ? a : []);
  const str = (s) => String(s ?? '').trim();
  const phrases = arr(d.phrases)
    .map((p) => ({ en: str(p.en), native: str(p.native), example: str(p.example) }))
    .filter((p) => p.en)
    .slice(0, 6);
  const quiz = arr(d.quiz)
    .map((q) => {
      const type = ['mcq', 'listen', 'speak', 'fill', 'translate', 'order', 'match'].includes(q.type) ? q.type : 'mcq';
      const options = arr(q.options).map(str).filter(Boolean).slice(0, 4);
      const answer = Number.isInteger(q.answer) ? q.answer : Number(q.answer);
      const base = { type, question: str(q.question), explanation: str(q.explanation) };
      if (type === 'speak') return { ...base, text: str(q.text) };
      if (type === 'order') {
        const sentence = str(q.sentence || arr(q.words).join(' '));
        const words = sentence.split(/\s+/).filter(Boolean);
        return { ...base, question: base.question || 'Put the words in the right order', sentence, words };
      }
      if (type === 'match') {
        const pairs = arr(q.pairs).map((p) => ({ en: str(p.en), native: str(p.native) })).filter((p) => p.en && p.native).slice(0, 4);
        return { ...base, question: base.question || 'Match the pairs', pairs };
      }
      if (type === 'listen') return { ...base, audioText: str(q.audioText), options, answer };
      return { ...base, options, answer };
    })
    .filter((q) =>
      q.type === 'speak'
        ? q.text
        : q.type === 'order'
          ? q.words.length >= 3 && q.words.length <= 12
          : q.type === 'match'
            ? q.pairs.length >= 3
            : q.question && q.options.length >= 2 && q.answer >= 0 && q.answer < q.options.length && (q.type !== 'listen' || q.audioText)
    )
    .slice(0, 10);
  if (phrases.length < 3 || quiz.length < 4) throw new Error('Lesson content incomplete');
  return {
    version: VERSION,
    intro: str(d.intro),
    introNative: str(d.introNative),
    phrases,
    grammar: {
      title: str(d.grammar?.title),
      explanation: str(d.grammar?.explanation),
      examples: arr(d.grammar?.examples).map(str).filter(Boolean).slice(0, 4),
    },
    practicePrompt: str(d.practicePrompt),
    quiz,
  };
}

async function generate(lesson, language) {
  const system = `You write short, friendly English-speaking lessons for learners in India whose native language is ${language}.
Return STRICT JSON:
{
 "intro": "2-3 short sentences Ivora (the AI tutor) says aloud to open the lesson, simple English, warm tone",
 "introNative": "the same intro in ${language} (natural, not word-for-word)",
 "phrases": [{"en": "useful phrase", "native": "meaning in ${language}", "example": "short example sentence"}],   // exactly 5
 "grammar": {"title": "short name", "explanation": "2-3 sentences explaining it simply in ${language}", "examples": ["English example", "..."]},
 "practicePrompt": "one question Ivora will ask to start a speaking practice about this lesson",
 "quiz": [
   {"type": "mcq", "question": "...", "options": ["a","b","c","d"], "answer": 0, "explanation": "short reason in ${language}"},
   {"type": "fill", "question": "Sentence with ___ blank", "options": ["...","...","...","..."], "answer": 2, "explanation": "..."},
   {"type": "listen", "audioText": "an English sentence the learner will hear", "question": "What did Ivora say? / What does it mean?", "options": ["...","...","...","..."], "answer": 1, "explanation": "..."},
   {"type": "translate", "question": "a short sentence in ${language} (in its own script)", "options": ["correct English translation","...","...","..."], "answer": 0, "explanation": "..."},
   {"type": "order", "question": "Put the words in the right order", "sentence": "a correct English sentence of 4-8 words from the lesson"},
   {"type": "match", "question": "Match the English with its meaning", "pairs": [{"en": "phrase", "native": "meaning in ${language}"}]},   // 4 pairs
   {"type": "speak", "question": "Say this sentence", "text": "a natural sentence using the lesson phrases (6-12 words)"}
 ]  // 8 items total, in this order: mcq, fill, translate, listen, order, match, speak, speak. Vary the correct answer position.
}
Keep it practical, culturally relatable for India, and exactly at the lesson's level. No markdown.`;
  const user = `Level: ${lesson.levelTitle}\nUnit: ${lesson.unitTitle}\nLesson: ${lesson.title}\nGoal: ${lesson.goal}\nGrammar focus: ${lesson.grammar}`;

  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const d = await require('./llm').chat({ system, user, json: true, temperature: 0.6, timeoutMs: 60000 });
      return validate(d);
    } catch (e) {
      lastErr = e;
      if (e.fatal || e.code === 'AI_UNAVAILABLE') break;
    }
  }
  throw lastErr;
}

async function getLessonContent(lessonId, language = 'Hindi') {
  const lesson = lessonIndex[lessonId];
  if (!lesson) {
    const e = new Error('Lesson not found');
    e.status = 404;
    e.expose = true;
    throw e;
  }
  const key = `${lessonId}|${language}|${VERSION}`;
  const cached = await cache.get(`lesson:${key}`);
  if (cached) return { lesson, content: cached };

  const doc = await LessonContent.findOne({ key }).lean();
  if (doc) {
    await cache.set(`lesson:${key}`, doc.data, 86400);
    return { lesson, content: doc.data };
  }

  // No AI version yet: serve the built-in lesson instantly (works with no AI at all),
  // and let the AI write a personalised version in the background for next time.
  const builtin = builtinContent(lessonId);
  if (builtin) {
    upgradeInBackground(key, lesson, language);
    return { lesson, content: builtin };
  }

  if (!inflight.has(key)) inflight.set(key, makeAi(key, lesson, language));
  const content = await inflight.get(key);
  return { lesson, content };
}

let aiFailedAt = 0;
function makeAi(key, lesson, language) {
  return generate(lesson, language)
    .then(async (data) => {
      await LessonContent.updateOne({ key }, { key, data }, { upsert: true });
      await cache.set(`lesson:${key}`, data, 86400);
      return data;
    })
    .catch((e) => {
      aiFailedAt = Date.now();
      throw e;
    })
    .finally(() => inflight.delete(key));
}

function upgradeInBackground(key, lesson, language) {
  if (inflight.has(key) || Date.now() - aiFailedAt < 30 * 60000) return;
  inflight.set(key, makeAi(key, lesson, language));
  inflight.get(key).catch(() => {});
}

module.exports = { getLessonContent, validate };
