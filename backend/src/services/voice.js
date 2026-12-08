const { providerError, markOk } = require('./providers');
// Ivora's speaking voice (text-to-speech) and speech checking (speech-to-text + word matching).
const crypto = require('crypto');
const fs = require('fs');
const { config } = require('../config');
const { filePath, publicUrl } = require('../storage');

const TTS_MODEL_ = () => process.env.OPENAI_TTS_MODEL || 'gpt-4o-mini-tts';
const TTS_VOICE_ = () => process.env.OPENAI_TTS_VOICE || 'coral';
const TTS_STYLE = (name) =>
  `You are ${name}, a warm, cheerful and patient English coach from India. Speak clear Indian English with a natural Indian accent, at a calm pace, like a friendly tutor on a video call.`;
// Each tutor speaks with a voice of their own gender
const TUTOR_TTS = { ivora: ['Ivora', 'coral'], meera: ['Meera', 'shimmer'], arjun: ['Arjun', 'ash'], kabir: ['Kabir', 'onyx'], anaya: ['Anaya', 'sage'] };

/** Returns a public URL to an mp3 of the tutor saying `text`. Clips are cached on disk forever. */
async function speak(text, { slow = false, tutorId = '' } = {}) {
  const clean = String(text || '').trim().slice(0, 1200);
  if (!clean) throw new Error('Nothing to say');
  const [tutorName, tutorVoice] = TUTOR_TTS[tutorId] || ['Ivora', TTS_VOICE_()];
  const VOICE = tutorVoice;
  const key = crypto.createHash('sha1').update(`${TTS_MODEL_()}|${VOICE}|v2|${slow}|${clean}`).digest('hex');
  const name = `${key}.mp3`;
  const out = filePath('tts', name);
  if (fs.existsSync(out)) return publicUrl('tts', name);

  const res = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.openai.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: TTS_MODEL_(),
      voice: VOICE,
      input: clean,
      instructions: slow ? `${TTS_STYLE(tutorName)} Speak slowly and stress each word so a learner can repeat it.` : TTS_STYLE(tutorName),
      response_format: 'mp3',
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw providerError('openai', res.status, body);
  }
  markOk('openai');
  const buf = Buffer.from(await res.arrayBuffer());
  const tmp = `${out}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, out);
  return publicUrl('tts', name);
}

/** Speech-to-text for a short learner recording: OpenAI, then Groq Whisper as a fallback. */
async function transcribe(buffer, filename, mime) {
  const targets = [
    config.openai.apiKey && { url: 'https://api.openai.com/v1/audio/transcriptions', key: config.openai.apiKey, model: config.openai.transcribeModel },
    process.env.GROQ_API_KEY && { url: 'https://api.groq.com/openai/v1/audio/transcriptions', key: process.env.GROQ_API_KEY, model: process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo' },
  ].filter(Boolean);
  for (const t of targets) {
    const form = new FormData();
    form.append('file', new Blob([buffer], { type: mime || 'audio/m4a' }), filename || 'speech.m4a');
    form.append('model', t.model);
    form.append('language', 'en');
    try {
      const res = await fetch(t.url, { method: 'POST', headers: { Authorization: `Bearer ${t.key}` }, body: form, signal: AbortSignal.timeout(30000) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) return String(data.text || '').trim();
      console.error('[stt] error', res.status, JSON.stringify(data).slice(0, 300));
    } catch (e) {
      console.error('[stt]', e.message);
    }
  }
  throw new Error('Could not hear that clearly. Please try again.');
}

const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9' ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

/**
 * Compares what the learner said with the target sentence, word by word (LCS alignment).
 * Returns { score 0-100, words: [{ word, ok }], heard }.
 */
function compare(expected, heard) {
  const exp = String(expected || '').split(/\s+/).filter(Boolean);
  const a = exp.map((w) => norm(w)[0] || '');
  const b = norm(heard);
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      dp[i][j] = a[i] && a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ok = new Array(a.length).fill(false);
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] && a[i] === b[j]) {
      ok[i] = true;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  const counted = a.filter(Boolean).length || 1;
  const matched = ok.filter(Boolean).length;
  const extra = Math.max(0, b.length - matched);
  const score = Math.max(0, Math.round((matched / counted) * 100 - extra * 3));
  return { score: Math.min(100, score), words: exp.map((w, k) => ({ word: w, ok: !a[k] || ok[k] })), heard };
}

module.exports = { speak, transcribe, compare };
