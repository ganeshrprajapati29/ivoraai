// Simli Auto: Simli hosts the whole tutor — it listens to the learner, thinks (Simli's managed AI or our own LLM key),
// speaks with a Cartesia Indian-English voice and lip-syncs the face. The app just joins the returned room.
// Docs: https://docs.simli.com/api-reference/start-auto-session  (POST /auto/start/configurable)
const { config } = require('../config');
const { providerError, markOk } = require('./providers');
const { settingsNow } = require('./settings');

const base = () => config.simli.apiUrl;

// Voice ids that Simli's Cartesia accepts but plays as silence (tested Dec 2026) → a working Indian-accented voice
const SILENT_VOICES = {
  '638efaaa-4d0c-442e-b701-3fae16aad012': '7f423809-0011-4658-ba48-a411f5e516ba', // "Indian Man" → "Hindi Narrator Man"
  'bdab08ad-4137-4548-b9db-6142854c7525': 'ac7ee4fa-25db-420d-bfff-f590d740aeb2', // "Hindi Reporter Man" → "Hindi Calm Man"
};

/**
 * Starts a session. Returns { roomUrl, sessionId }.
 * @param {object} o faceId, voiceId, systemPrompt, firstMessage, maxSessionLength
 */
async function startAutoSession(o) {
  const s = settingsNow().simliAuto || {};
  const body = {
    faceId: o.faceId,
    ttsProvider: s.ttsProvider || 'Cartesia',
    voiceId: SILENT_VOICES[o.voiceId] || o.voiceId || '3b554273-4299-48b9-9aaf-eefd438e3941',
    systemPrompt: o.systemPrompt,
    firstMessage: o.firstMessage || null,
    maxSessionLength: Math.max(60, Math.round(o.maxSessionLength || s.maxSessionLength || 900)),
    maxIdleTime: Math.max(30, Math.round(s.maxIdleTime || 300)),
    language: s.language || 'en',
    createTranscript: s.createTranscript !== false,
  };
  if (s.model) body.model = s.model;
  // Simli's bundled Cartesia voice picks its own model. Sending a model name (e.g. "sonic-turbo-2025-03-07") made the
  // tutor completely silent in our tests, so a model is only sent for other voice providers (ElevenLabs etc.).
  if (s.ttsModel && body.ttsProvider !== 'Cartesia') body.ttsModel = s.ttsModel;
  if (process.env.SIMLI_TTS_API_KEY) body.ttsAPIKey = process.env.SIMLI_TTS_API_KEY;
  if (process.env.SIMLI_LLM_API_KEY) {
    body.llmConfig = {
      provider: s.llmProvider === 'Google' ? 'Google' : s.llmProvider === 'User' ? 'User' : 'OpenAI',
      model: s.llmModel || 'gpt-4.1',
      apiKey: process.env.SIMLI_LLM_API_KEY,
      ...(s.llmBaseUrl ? { baseURL: s.llmBaseUrl } : {}),
    };
  }

  const post = (b) =>
    fetch(`${base()}/auto/start/configurable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-simli-api-key': config.simli.apiKey || '' },
      body: JSON.stringify(b),
      signal: AbortSignal.timeout(25000),
    });
  let res = await post(body);
  let data = await res.json().catch(() => ({}));
  // An older lip-sync model name (e.g. "artalk") may be rejected — retry with Simli's default
  if (res.status === 422 && body.model && JSON.stringify(data).includes('model')) {
    delete body.model;
    res = await post(body);
    data = await res.json().catch(() => ({}));
  }
  if (!res.ok || !data.roomUrl) throw providerError('simli', res.status, data);
  if (data.warnings?.length) console.warn('[simli auto]', data.warnings.join(' | '));
  markOk('simli');
  return { roomUrl: data.roomUrl, sessionId: data.sessionId };
}

/** The call transcript stored by Simli (createTranscript=true) as [{ role: 'user'|'tutor', text }]. */
async function getAutoTranscript(sessionId) {
  if (!sessionId) return [];
  try {
    const r = await fetch(`${base()}/auto/transcript/${encodeURIComponent(sessionId)}`, {
      headers: { 'api-key': config.simli.apiKey || '', 'x-simli-api-key': config.simli.apiKey || '' },
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) return [];
    return normaliseTranscript(await r.json().catch(() => null));
  } catch {
    return [];
  }
}

// The response format isn't documented: accept the common shapes.
function normaliseTranscript(d) {
  const list = typeof d === 'string' || Array.isArray(d) ? d : d?.transcript || d?.messages || d?.conversation || d?.items || d?.data || [];
  if (typeof list === 'string') {
    return list
      .split('\n')
      .map((l) => l.match(/^\s*(user|human|learner|assistant|agent|bot|ai)\s*:\s*(.+)$/i))
      .filter(Boolean)
      .map((m) => ({ role: /user|human|learner/i.test(m[1]) ? 'user' : 'tutor', text: m[2].trim() }));
  }
  if (!Array.isArray(list)) return [];
  return list
    .map((m) => {
      const who = String(m.role || m.speaker || m.from || m.sender || m.participant || '').toLowerCase();
      const text = String(m.content || m.text || m.message || m.transcript || '').trim();
      if (!text || who === 'system') return null;
      return { role: /user|human|learner|client|participant/.test(who) ? 'user' : 'tutor', text: text.slice(0, 4000) };
    })
    .filter(Boolean)
    .slice(-200);
}

module.exports = { startAutoSession, getAutoTranscript, normaliseTranscript };
