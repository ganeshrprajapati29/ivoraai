// D-ID talking avatar (Agents Streams API, WebRTC) — https://docs.d-id.com/reference/createagentstream
// The app never sees the D-ID key: the call page talks to these helpers through /api/avatar/did/*.
//   DID_API_KEY   key from D-ID Studio (already in "username:password" form → sent as Basic auth)
//   DID_API_URL   default https://api.d-id.com
// Flow: create stream (gets SDP offer + ICE servers) → browser answers → ICE candidates → speak(text) per tutor reply.
const { providerError, markOk } = require('./providers');

const API = () => (process.env.DID_API_URL || 'https://api.d-id.com').replace(/\/$/, '');
const auth = () => {
  const k = process.env.DID_API_KEY || '';
  return k.startsWith('Basic ') ? k : `Basic ${k}`;
};

async function call(method, path, body) {
  const res = await fetch(`${API()}${path}`, {
    method,
    headers: { Authorization: auth(), 'Content-Type': 'application/json', accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw providerError('did', res.status, data);
  markOk('did');
  return data;
}

function enabled() {
  return !!process.env.DID_API_KEY;
}

/** Opens a stream for the agent. Returns { id, sessionId, offer, iceServers }. */
async function createStream(agentId) {
  const d = await call('POST', `/agents/${encodeURIComponent(agentId)}/streams`, {
    compatibility_mode: 'auto',
    stream_warmup: true,
    fluent: true,
  });
  return { id: d.id, sessionId: d.session_id, offer: d.jsep || d.offer, iceServers: d.ice_servers || [] };
}

function sendAnswer(agentId, streamId, sessionId, answer) {
  return call('POST', `/agents/${encodeURIComponent(agentId)}/streams/${encodeURIComponent(streamId)}/sdp`, {
    answer: { type: 'answer', sdp: answer.sdp },
    session_id: sessionId,
  });
}

function sendIce(agentId, streamId, sessionId, c) {
  const body = { session_id: sessionId };
  if (c && c.candidate) Object.assign(body, { candidate: c.candidate, sdpMid: c.sdpMid ?? null, sdpMLineIndex: c.sdpMLineIndex ?? null });
  return call('POST', `/agents/${encodeURIComponent(agentId)}/streams/${encodeURIComponent(streamId)}/ice`, body);
}

/** Makes the avatar say `text` with a Microsoft Indian-English voice (or the tutor's configured voice). */
function speak(agentId, streamId, sessionId, text, voiceId) {
  const input = String(text || '').trim().slice(0, 4000);
  if (input.length < 3) return Promise.resolve({ skipped: true });
  return call('POST', `/agents/${encodeURIComponent(agentId)}/streams/${encodeURIComponent(streamId)}`, {
    session_id: sessionId,
    script: {
      type: 'text',
      input,
      provider: { type: 'microsoft', voice_id: voiceId || 'en-IN-NeerjaNeural' },
    },
  });
}

function close(agentId, streamId, sessionId) {
  return call('DELETE', `/agents/${encodeURIComponent(agentId)}/streams/${encodeURIComponent(streamId)}`, { session_id: sessionId }).catch(() => null);
}

module.exports = { enabled, createStream, sendAnswer, sendIce, speak, close };
