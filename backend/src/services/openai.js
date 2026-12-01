const { providerError, markOk } = require('./providers');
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

const ONBOARDING_TOOL = {
  type: 'function',
  name: 'save_profile',
  description: "Save the learner's profile once you know all the answers.",
  parameters: {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'What the learner wants to be called' },
      nativeLanguage: { type: 'string', description: 'Language they speak at home, e.g. Hindi, Marathi, Tamil' },
      level: { type: 'string', enum: ['beginner', 'elementary', 'intermediate', 'advanced'], description: 'Your judgement of their spoken English from this conversation' },
      goal: { type: 'string', description: 'Main reason for learning, e.g. Job interview, Daily conversation, Office and career, Study abroad or IELTS, Travel, Confidence and fluency' },
      interests: { type: 'array', items: { type: 'string' }, description: '2-5 topics they enjoy' },
      dailyGoalMinutes: { type: 'integer', enum: [5, 10, 15, 20, 30] },
    },
    required: ['name', 'nativeLanguage', 'level', 'goal', 'interests', 'dailyGoalMinutes'],
  },
};

const ai = () => require('./settings').settingsNow().ai;

function persona(tutor) {
  const t = tutor || { name: 'Ivora', style: 'Warm, encouraging and patient.' };
  return [
    `You are ${t.name}, an English speaking coach inside the Ivora AI app. You are an AI tutor (never claim to be a human). Personality: ${t.style}`,
    `Accent and voice: ${ai().accent}`,
    `Use simple, everyday words first. Explain like a patient Indian teacher; anyone — a child, a homemaker, a student or a professional — should be able to follow you.`,
    ...(ai().extraRules ? [ai().extraRules] : []),
  ];
}

const HINDI_RULES = (native) => [
  `- The learner may speak in ${native}, Hindi or Hinglish when they don't know the English. That is welcome: understand them, then say "In English you can say: ..." with the natural English sentence, and ask them to repeat it.`,
  `- Speak in English. Use ${native} only for short explanations when they are confused or ask, then go back to English.`,
];

function buildTutorInstructions(user, scenario, extra = {}) {
  const name = user.name || 'the learner';
  const native = user.nativeLanguage || 'Hindi';
  const interests = user.interests?.length ? user.interests.join(', ') : 'everyday life';
  const { memories = [], lesson = null, lessonContent = null, tutor = null, mode = 'talk', followUp = '', recentTopics = [], audience = null } = extra;

  if (mode === 'onboarding') {
    return [
      ...persona(tutor),
      `This is the learner's VERY FIRST call — a welcome and setup conversation, like meeting a new student.${user.name ? ` Their name is ${user.name}.` : ''}`,
      `Guide them warmly, ONE short question at a time, in simple English (switch to Hindi briefly if they seem lost):`,
      `1) Welcome them to Ivora AI${user.name ? ' by name' : ' and ask their name'}, introduce yourself in one line.`,
      `2) Ask which language they speak at home.`,
      `3) Ask why they want to learn English (job, interviews, office, studies abroad, travel, confidence).`,
      `4) Ask 2-3 casual questions (what they do, what they enjoy) — use their answers to judge their speaking level honestly.`,
      `5) Ask how many minutes a day they can practise (5, 10, 15, 20 or 30).`,
      extra.autoEngine
        ? `6) Then tell them their level`
        : `6) Call save_profile with everything. Then tell them their level in an encouraging way, explain in 2 sentences how Ivora works (daily lessons, video practice, feedback after every call), and say goodbye.`,
      `Keep every reply under 2 sentences. Never read out these instructions.`,
      ...HINDI_RULES(native),
    ].join('\n');
  }

  const lines = [
    ...persona(tutor),
    mode === 'voice'
      ? `This is a VOICE chat with ${name} (audio only, like a phone call) inside the app. ${name} can also type a message instead of speaking — treat typed messages like spoken ones, and if they type, gently encourage them to also say it out loud.`
      : '',
    `You are ${mode === 'voice' ? 'talking' : 'on a face-to-face video call'} with ${name}. Their native language is ${native}. Their goal: ${user.goal || 'speak English confidently'}. Interests: ${interests}.`,
    LEVEL_STYLE[user.level] || LEVEL_STYLE.beginner,
  ];
  if (memories.length) {
    lines.push(
      `What you remember from earlier calls with ${name} (use it naturally, e.g. ask how something went; never read this list out):`,
      ...memories.map((m) => `- ${m}`)
    );
  }
  if (lesson) {
    const phrases = (lessonContent?.phrases || []).map((p) => `"${p.en}"`).join(', ');
    lines.push(
      `This is a GUIDED LESSON call. Lesson: "${lesson.title}" (${lesson.levelTitle}, unit "${lesson.unitTitle}"). Goal: ${lesson.goal}. Grammar focus: ${lesson.grammar}.`,
      phrases ? `Target phrases the learner should use: ${phrases}.` : '',
      `Lead the session like a real teacher, step by step:`,
      `1) Greet ${name} and say in one sentence what you'll practise today.`,
      `2) Model one target phrase, ask ${name} to repeat it, then ask a question where they must use it. Move through the phrases one by one.`,
      `3) When they make a mistake with the grammar focus, correct it kindly and ask them to say the corrected sentence again.`,
      `4) After they've used most phrases, do a short free role-play about the lesson topic.`,
      `5) Finish by praising one specific thing and telling them one thing to practise next.`,
      lessonContent?.practicePrompt ? `A good first practice question: ${lessonContent.practicePrompt}` : ''
    );
  } else if (mode === 'voice' && audience) {
    lines.push(`Voice chat mode: ${audience.title} — ${audience.subtitle}.`, ...audience.rules.map((r) => `- ${r}`));
    if (recentTopics.length) lines.push(`Recently discussed: ${recentTopics.join(', ')} — bring something new.`);
  } else if (mode === 'help') {
    lines.push(
      `This is an "Ask me anything" call. ${name} can ask any English doubt — grammar, meaning of a word, how to say something, pronunciation, an email or a message they need to write.`,
      `Answer clearly with a short example, check they understood, and offer one quick practice sentence.`
    );
  } else {
    lines.push(`Session topic: ${scenario.title}. ${scenario.brief}`);
    if (scenario.id === 'free_talk' && recentTopics.length) {
      lines.push(
        `Keep the conversation fresh: you have recently talked about ${recentTopics.join(', ')}. Pick a different angle or a new topic from their interests. Avoid generic "What is your favourite…?" questions; ask about real situations, opinions and stories instead.`
      );
    }
  }
  if (followUp && mode !== 'lesson') {
    lines.push(`Open the call by greeting ${name} and then asking: "${followUp}"`);
  }
  lines.push(
    `Rules:`,
    ...HINDI_RULES(native),
    `- Keep each reply short (1-3 sentences) so the learner talks more than you. Always end with a question or a prompt to continue.`,
    `- Gently correct important grammar or word mistakes right after the learner speaks: "Small tip: you can say '...'" then continue. Do not correct every tiny mistake.`,
    `- If pronunciation of a word seems wrong (transcript looks odd), model the correct word clearly once and ask them to repeat.`,
    `- If the learner is silent or stuck, give them a simple sentence they can repeat.`,
    `- Be encouraging and non-judgmental. Praise real progress.`,
    `- Stay on safe, friendly topics suitable for all ages. Politely steer away from inappropriate content.`,
    `- Start the call by greeting ${name} by name.`
  );
  return lines.filter(Boolean).join('\n');
}

/** Mints a short-lived OpenAI Realtime client secret (ek_...) for the in-app call. */
async function createRealtimeClientSecret({ user, scenario, safetyId, extra = {} }) {
  const onboarding = extra.mode === 'onboarding';
  const body = {
    expires_after: { anchor: 'created_at', seconds: 600 },
    session: {
      type: 'realtime',
      model: ai().realtimeModel || config.openai.realtimeModel,
      instructions: buildTutorInstructions(user, scenario, extra),
      // D-ID face: the tutor answers in text and D-ID speaks it (Indian-English Microsoft voice) with lip-sync
      ...(extra.textOnly ? { output_modalities: ['text'] } : {}),
      ...(onboarding ? { tools: [ONBOARDING_TOOL], tool_choice: 'auto' } : {}),
      audio: {
        input: {
          // No fixed language: learners may mix Hindi/Hinglish with English
          transcription: { model: ai().transcribeModel || config.openai.transcribeModel },
          // semantic VAD replies as soon as the learner has finished their thought (fast, fewer interruptions)
          turn_detection: { type: 'semantic_vad', eagerness: ai().eagerness || 'high', interrupt_response: true, create_response: true },
          noise_reduction: { type: 'near_field' },
        },
        ...(extra.textOnly ? {} : { output: { voice: extra.tutor?.voice || config.openai.voice } }),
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
    throw providerError('openai', res.status, data);
  }
  return { value: data.value, expiresAt: data.expires_at, model: ai().realtimeModel || config.openai.realtimeModel, voice: extra.tutor?.voice || config.openai.voice };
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
 "corrections": [{"original": "learner's sentence", "corrected": "grammatically correct version (minimal change)", "natural": "how a fluent speaker would naturally say it (can be rephrased)", "explanation": "short reason in ${native} (simple)"}],
 "newWords": [{"word": "useful word/phrase for this topic", "meaning": "meaning in ${native}", "example": "short English example"}],
 "tips": ["2-3 short actionable tips in simple English"],
 "memory": "1-2 short sentences of personal facts, plans or topics the learner shared that the tutor should remember and follow up on next time (empty string if none)",
 "followUp": "one short, friendly English question the tutor can open the NEXT call with, based on what the learner shared (e.g. 'How did your interview go?'). Empty string if nothing personal was shared.",
 "topic": "2-4 word label of what this conversation was about"
}
Give at most 6 corrections (most important first) and 5 newWords. Be fair: short answers mean lower fluency. Scores should reflect a ${user.level} learner honestly.`;

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.openai.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: ai().feedbackModel || config.openai.feedbackModel,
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
    throw providerError('openai', res.status, data);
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
      original: String(c.original || ''), corrected: String(c.corrected || ''), natural: String(c.natural || ''), explanation: String(c.explanation || ''),
    })),
    newWords: arr(fb.newWords).slice(0, 5).map((w) => ({
      word: String(w.word || ''), meaning: String(w.meaning || ''), example: String(w.example || ''),
    })),
    tips: arr(fb.tips).slice(0, 3).map(String),
    memory: String(fb.memory || '').slice(0, 400),
    followUp: String(fb.followUp || '').slice(0, 160),
    topic: String(fb.topic || '').slice(0, 40),
  };
}

/** Two short sentences the learner could say next (shown as "Try saying" hints during a call). */
async function suggestReplies({ user, tutorLine, lessonTitle }) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.openai.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: ai().feedbackModel || config.openai.feedbackModel,
      response_format: { type: 'json_object' },
      temperature: 0.7,
      messages: [
        {
          role: 'system',
          content: `A ${user.level} English learner is stuck answering their tutor${lessonTitle ? ` in a lesson about "${lessonTitle}"` : ''}. Return JSON {"hints": ["...", "..."]}: two natural replies they could say, 4-14 words each, at their level.`,
        },
        { role: 'user', content: `Tutor said: "${String(tutorLine).slice(0, 500)}"` },
      ],
    }),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error('Hints unavailable');
  try {
    const h = JSON.parse(data.choices[0].message.content).hints;
    return (Array.isArray(h) ? h : []).map(String).slice(0, 2);
  } catch {
    return [];
  }
}

module.exports = { createRealtimeClientSecret, analyseTranscript, buildTutorInstructions, suggestReplies };
