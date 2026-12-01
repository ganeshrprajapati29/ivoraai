// Tracks problems with the outside AI services (OpenAI, Simli) so the app can show a clear message
// and /health can say exactly what is wrong (e.g. "OpenAI account has no credits").
const { config } = require('../config');

const last = {}; // provider -> { reason, status, at }

function classify(provider, status, data) {
  const text = JSON.stringify(data || {}).toLowerCase();
  if (provider === 'openai') {
    if (text.includes('insufficient_quota') || text.includes('no credits')) return 'no_credits';
    if (status === 401 || text.includes('invalid_api_key')) return 'invalid_key';
    if (status === 429) return 'rate_limited';
  }
  if (provider === 'did') {
    if (status === 401 || status === 403 && text.includes('authoriz')) return 'invalid_key';
    if (text.includes('concurrency')) return 'busy';
    if (status === 402 || text.includes('credit') || text.includes('insufficient')) return 'no_credits';
    if (status === 404 || text.includes('agent')) return 'invalid_agent';
  }
  if (provider === 'simli') {
    if (status === 401 || status === 403 || text.includes('invalid_api_key')) return 'invalid_key';
    if (status === 402 || text.includes('credit') || text.includes('quota')) return 'no_credits';
    if (text.includes('face')) return 'invalid_face_id';
  }
  return status >= 500 ? 'provider_down' : 'error';
}

const MESSAGES = {
  openai: 'Your AI tutor is not available right now. Please try again in a little while.',
  simli: 'The video tutor is not available right now. Please try again in a little while.',
  did: 'The video tutor is not available right now. Please try again in a little while.',
};

/** Records the failure and returns an Error the API can show to the learner (HTTP 503). */
function providerError(provider, status, data) {
  const reason = classify(provider, status, data);
  last[provider] = { reason, status, at: new Date().toISOString() };
  console.error(`[${provider}] ${reason} (${status}) ${JSON.stringify(data || {}).slice(0, 300)}`);
  return Object.assign(new Error(MESSAGES[provider] || 'Service unavailable'), { status: 503, expose: true, code: 'AI_UNAVAILABLE', reason });
}

function markOk(provider) {
  if (last[provider]) delete last[provider];
}

function status() {
  return { openai: last.openai?.reason || 'ok', simli: last.simli?.reason || 'ok', did: process.env.DID_API_KEY ? last.did?.reason || 'ok' : 'not_configured', details: last };
}

/** Live check of both accounts (used by /health?deep=1 and the CI test). Costs ~1 token. */
async function deepCheck() {
  const out = {};
  try {
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.openai.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: config.openai.feedbackModel, max_tokens: 1, messages: [{ role: 'user', content: 'hi' }] }),
      signal: AbortSignal.timeout(15000),
    });
    const d = await r.json().catch(() => ({}));
    out.openai = r.ok ? 'ok' : classify('openai', r.status, d);
    if (r.ok) markOk('openai');
    else last.openai = { reason: out.openai, status: r.status, at: new Date().toISOString() };
  } catch (e) {
    out.openai = 'unreachable';
  }
  try {
    const r = await fetch(`${config.simli.apiUrl}/compose/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-simli-api-key': config.simli.apiKey || '' },
      body: JSON.stringify({ faceId: config.simli.faceId, handleSilence: true, maxSessionLength: 30, maxIdleTime: 30 }),
      signal: AbortSignal.timeout(15000),
    });
    const d = await r.json().catch(() => ({}));
    out.simli = r.ok && d.session_token ? 'ok' : classify('simli', r.status, d);
    if (out.simli === 'ok') markOk('simli');
    else last.simli = { reason: out.simli, status: r.status, at: new Date().toISOString() };
  } catch {
    out.simli = 'unreachable';
  }
  if (process.env.DID_API_KEY) {
    try {
      const k = process.env.DID_API_KEY;
      const r = await fetch(`${(process.env.DID_API_URL || 'https://api.d-id.com').replace(/\/$/, '')}/credits`, {
        headers: { Authorization: k.startsWith('Basic ') ? k : `Basic ${k}`, accept: 'application/json' },
        signal: AbortSignal.timeout(15000),
      });
      const d = await r.json().catch(() => ({}));
      out.did = r.ok ? ((d.remaining ?? 1) > 0 ? 'ok' : 'no_credits') : classify('did', r.status, d);
      if (out.did === 'ok') markOk('did');
    } catch {
      out.did = 'unreachable';
    }
  } else out.did = 'not_configured';
  out.razorpay = await checkRazorpay();
  return out;
}

/** Validates the Razorpay keys (reads one payment; creates nothing). */
async function checkRazorpay() {
  const id = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!id || !secret) return 'not_configured';
  try {
    const r = await fetch('https://api.razorpay.com/v1/payments?count=1', {
      headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}` },
      signal: AbortSignal.timeout(15000),
    });
    if (r.ok) return id.startsWith('rzp_test_') ? 'ok (test mode)' : 'ok (live)';
    return r.status === 401 ? 'invalid_key' : `error_${r.status}`;
  } catch {
    return 'unreachable';
  }
}

function reset() {
  for (const k of Object.keys(last)) delete last[k];
}

module.exports = { providerError, markOk, status, deepCheck, classify, checkRazorpay, reset };
