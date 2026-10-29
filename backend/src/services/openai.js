const { config } = require('../config');

const LEVEL_STYLE = {
  beginner:
    'The learner is a BEGINNER. Speak slowly, use very simple words and short sentences. Ask ONE easy question at a time. If they are stuck, give them a sample answer they can repeat.',
  elementary:
    'The learner is ELEMENTARY. Use simple everyday English and short sentences. Ask one question at a time.',
  intermediate:
    'The learner is INTERMEDIATE. Use natural everyday English at normal pace, introduce useful phrases and idioms occasionally.',
  advanced:
    'The learner is ADVANCED. Speak naturally and fast like a native speaker, use rich vocabulary and push them with follow-up questions.',
};

function buildTutorInstructions(user, scenario) {
  const name = user.name || 'the learner';
  const native = user.nativeLanguage || 'Hindi';
  const interests = user.interests?.length ? user.interests.join(', ') : 'everyday life';
  return [
    `You are Ivora, a warm, friendly and patient English speaking coach inside the Ivora AI app. You are an AI tutor (never claim to be a human).`,
    `You are on a face-to-face video call with ${name}. Their native language is ${native}. Their goal: ${user.goal || 'speak English confidently'}. Interests: ${interests}.`,
    LEVEL_STYLE[user.level] || LEVEL_STYLE.beginner,
    `Session topic: ${scenario.title}. ${scenario.brief}`,
    `Rules:`,
    `- Speak ONLY in English, except: when the learner clearly does not understand or asks, explain briefly in ${native} and then return to English.`,
    `- Keep each reply short (1-3 sentences) so the learner talks more than you. Always end with a question or a prompt to continue.`,
    `- Gently correct important grammar or word mistakes right after the learner speaks: "Small tip: you can say '...'" then continue the conversation. Do not correct every tiny mistake.`,
    `- If pronunciation of a word seems wrong (transcript looks odd), model the correct word clearly once.`,
    `- Be encouraging and non-judgmental. Praise real progress.`,
    `- Stay on safe, friendly topics suitable for all ages. Politely steer away from inappropriate content.`,
    `- Start the call by greeting ${name} by name and asking an easy opening question related to the topic.`,
  ].join('\n');
}

/** Mints a short-lived OpenAI Realtime client secret (ek_...) for the in-app call. */
async function createRealtimeClientSecret({ user, scenario, safetyId }) {
  const body = {
    expires_after: { anchor: 'created_at', seconds: 600 },
    session: {
      type: 'realtime',
      model: config.openai.realtimeModel,
      instructions: buildTutorInstructions(user, scenario),
      audio: {
        input: {
          transcription: { model: config.openai.transcribeModel, language: 'en' },
          turn_detection: { type: 'server_vad', silence_duration_ms: 700, interrupt_response: true },
          noise_reduction: { type: 'near_field' },
        },
        output: { voice: config.openai.voice },
      },
    },
  };

  const res = await fetch('https://api.openai.com/v1/realtime/client_secrets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.openai.apiKey}`,
      'Content-Type': 'application/json',
      ...(safetyId ? { 'OpenAI-Safety-Identifier': safetyId } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.value) {
    console.error('[openai] client secret error', res.status, JSON.stringify(data).slice(0, 500));
    throw new Error('Could not start AI voice session');
  }
  return { value: data.value, expiresAt: data.expires_at, model: config.openai.realtimeModel };
}

const clamp = (n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));

/** Analyses the call transcript and returns structured feedback. */
async function analyseTranscript({ user, scenario, transcript }) {
  const learnerTurns = transcript.filter((t) => t.role === 'user');
  if (learnerTurns.length === 0) {
    return {
      overallScore: 0, fluencyScore: 0, grammarScore: 0, vocabularyScore: 0, confidenceScore: 0,
      summary: 'You did not speak in this session. Try again and say a few sentences!',
      summaryNative: '', corrections: [], newWords: [], tips: ['Tap the call button and answer Ivora\'s first question.'],
    };
  }

  const native = user.nativeLanguage || 'Hindi';
  const convo = transcript
    .slice(-80)
    .map((t) => `${t.role === 'user' ? 'LEARNER' : 'TUTOR'}: ${t.text}`)
    .join('\n');

  const system = `You are an expert English speaking examiner. Analyse ONLY the LEARNER lines of a spoken conversation (they come from speech-to-text, so ignore punctuation/capitalisation issues). Level: ${user.level}. Native language: ${native}.
Return strict JSON with this shape:
{
 "overallScore": 0-100,
 "fluencyScore": 0-100,
 "grammarScore": 0-100,
 "vocabularyScore": 0-100,
 "confidenceScore": 0-100,
 "summary": "2-3 encouraging sentences in simple English about how they did",
 "summaryNative": "same summary in ${native}",
 "corrections": [{"original": "learner's sentence", "corrected": "better sentence", "explanation": "short reason in ${native} (simple)"}],
 "newWords": [{"word": "useful word/phrase for this topic", "meaning": "meaning in ${native}", "example": "short English example"}],
 "tips": ["2-3 short actionable tips in simple English"]
}
Give at most 6 corrections (most important first) and 5 newWords. Be fair: short answers mean lower fluency. Scores should reflect a ${user.level} learner honestly.`;

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.openai.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: config.openai.feedbackModel,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: `Topic: ${scenario.title}\n\nConversation:\n${convo}` },
      ],
    }),
    signal: AbortSignal.timeout(45000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('[openai] feedback error', res.status, JSON.stringify(data).slice(0, 500));
    throw new Error('Feedback generation failed');
  }

  let fb = {};
  try {
    fb = JSON.parse(data.choices?.[0]?.message?.content || '{}');
  } catch {
    fb = {};
  }
  const arr = (a) => (Array.isArray(a) ? a : []);
  return {
    overallScore: clamp(fb.overallScore),
    fluencyScore: clamp(fb.fluencyScore),
    grammarScore: clamp(fb.grammarScore),
    vocabularyScore: clamp(fb.vocabularyScore),
    confidenceScore: clamp(fb.confidenceScore),
    summary: String(fb.summary || ''),
    summaryNative: String(fb.summaryNative || ''),
    corrections: arr(fb.corrections).slice(0, 6).map((c) => ({
      original: String(c.original || ''), corrected: String(c.corrected || ''), explanation: String(c.explanation || ''),
    })),
    newWords: arr(fb.newWords).slice(0, 5).map((w) => ({
      word: String(w.word || ''), meaning: String(w.meaning || ''), example: String(w.example || ''),
    })),
    tips: arr(fb.tips).slice(0, 3).map(String),
  };
}

module.exports = { createRealtimeClientSecret, analyseTranscript, buildTutorInstructions };
