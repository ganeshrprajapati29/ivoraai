// One "AI brain" for text work (chat, feedback, lessons, hints) with automatic fallback:
// OpenAI → Google Gemini → Groq → any OpenAI-compatible endpoint. Keys are set in Admin → Server keys.
// A provider that fails with no credits / a wrong key is skipped for 10 minutes, so replies stay fast.
const { config } = require('../config');
const { providerError, markOk } = require('./providers');

const E = process.env;
const PROVIDERS = () => [
  { id: 'openai', key: config.openai.apiKey, url: 'https://api.openai.com/v1', model: (fast) => (fast ? E.OPENAI_CHAT_MODEL || 'gpt-4o-mini' : require('./settings').settingsNow().ai?.feedbackModel || config.openai.feedbackModel) },
  // Google retires model names often (e.g. gemini-2.5-flash is closed to new keys), so several are tried in order
  { id: 'gemini', key: E.GEMINI_API_KEY, url: 'https://generativelanguage.googleapis.com/v1beta/openai', model: (fast) => E.GEMINI_MODEL || (fast ? 'gemini-flash-lite-latest' : 'gemini-flash-latest'), alts: ['gemini-flash-lite-latest', 'gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-flash-latest', 'gemini-3.1-flash-lite'] },
  { id: 'groq', key: E.GROQ_API_KEY, url: 'https://api.groq.com/openai/v1', model: () => E.GROQ_MODEL || 'llama-3.3-70b-versatile' },
  { id: 'custom', key: E.LLM_API_KEY, url: (E.LLM_BASE_URL || '').replace(/\/$/, ''), model: () => E.LLM_MODEL || 'gpt-4o-mini' },
].filter((p) => p.key && p.url);

const down = {}; // provider id → time until which we skip it
const goodModel = {}; // provider id → model that worked after the configured one was retired

/** Models to try for a provider: the one that worked last, the configured one, then known alternatives. */
function modelsFor(p, fast) {
  const list = [goodModel[`${p.id}:${!!fast}`], p.model(fast), ...(p.alts || [])].filter(Boolean);
  return [...new Set(list)];
}
const lastUsed = { provider: null, at: null };

/**
 * Chat completion. Returns the text (or parsed JSON when json=true).
 * @param {{system?: string, messages?: Array, user?: string, json?: boolean, temperature?: number, timeoutMs?: number, fast?: boolean, maxTokens?: number}} o
 */
async function chat(o) {
  const messages = [
    ...(o.system ? [{ role: 'system', content: o.system }] : []),
    ...(o.messages || []),
    ...(o.user ? [{ role: 'user', content: o.user }] : []),
  ];
  const list = PROVIDERS();
  if (!list.length) throw Object.assign(new Error('The AI tutor is not set up yet. Please try again later.'), { status: 503, expose: true, code: 'AI_UNAVAILABLE' });
  const now = Date.now();
  const order = [...list.filter((p) => !(down[p.id] > now)), ...list.filter((p) => down[p.id] > now)];
  let lastErr;
  for (const p of order) {
    const models = modelsFor(p, o.fast);
    for (let mi = 0; mi < models.length; mi++) {
      const model = models[mi];
      try {
        const body = {
          model,
          messages,
          temperature: o.temperature ?? 0.6,
          ...(o.maxTokens ? { max_tokens: o.maxTokens } : {}),
          ...(o.json ? { response_format: { type: 'json_object' } } : {}),
        };
        const res = await fetch(`${p.url}/chat/completions`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${p.key}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(o.timeoutMs || 45000),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = JSON.stringify(data).toLowerCase();
          // Model retired / unknown → try the next model of the same provider (and any model the error suggests)
          // …and a busy model (503 "high demand") → its lighter sibling usually answers at once
          if (res.status === 404 || res.status >= 500 || (res.status === 400 && msg.includes('model'))) {
            const hint = JSON.stringify(data).match(/use (?:models\/)?([a-z0-9.\-]+)/i)?.[1];
            if (hint && !models.includes(hint)) models.splice(mi + 1, 0, hint);
            console.warn(`[llm] ${p.id} model ${model} not available (${res.status}) — trying the next one`);
            lastErr = providerError(p.id, res.status, data);
            if (mi === models.length - 1 && res.status >= 500) down[p.id] = Date.now() + 30 * 1000;
            continue;
          }
          const err = providerError(p.id === 'openai' ? 'openai' : p.id, res.status, data);
          if ([401, 402, 403, 429].includes(res.status)) down[p.id] = Date.now() + 10 * 60 * 1000;
          lastErr = err;
          break;
        }
        const text = data.choices?.[0]?.message?.content || '';
        if (p.id === 'openai') markOk('openai');
        if (model !== p.model(o.fast)) goodModel[`${p.id}:${!!o.fast}`] = model;
        delete down[p.id];
        lastUsed.provider = p.id;
        lastUsed.model = model;
        lastUsed.at = new Date().toISOString();
        if (!o.json) return text;
        return parseJson(text);
      } catch (e) {
        lastErr = e;
        if (e.name === 'TimeoutError' || e.name === 'AbortError') down[p.id] = Date.now() + 60 * 1000;
        break;
      }
    }
  }
  throw lastErr && lastErr.code === 'AI_UNAVAILABLE'
    ? lastErr
    : Object.assign(new Error('The AI tutor is busy right now. Please try again in a minute.'), { status: 503, expose: true, code: 'AI_UNAVAILABLE' });
}

function parseJson(text) {
  const t = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try {
    return JSON.parse(t);
  } catch {
    const m = t.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]);
    throw Object.assign(new Error('AI reply was not understood'), { status: 502 });
  }
}

/** Which providers are set up and which one answered last (for the admin System page). */
function llmStatus() {
  const now = Date.now();
  return {
    providers: PROVIDERS().map((p) => ({ id: p.id, model: p.model(false), resting: down[p.id] > now })),
    lastUsed,
  };
}

module.exports = { chat, llmStatus, parseJson };
