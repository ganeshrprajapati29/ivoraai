const { providerError } = require('./providers');
const { config } = require('../config');

/** Creates a Simli Compose session token (POST /compose/token). The API key never leaves the server. */
async function createSimliSessionToken({ maxSessionLength, faceId }) {
  const res = await fetch(`${config.simli.apiUrl}/compose/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-simli-api-key': config.simli.apiKey },
    body: JSON.stringify({
      faceId: faceId || config.simli.faceId,
      handleSilence: true,
      maxSessionLength: Math.max(30, Math.round(maxSessionLength)),
      maxIdleTime: 120,
    }),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.session_token) {
    throw providerError('simli', res.status, data);
  }
  require('./providers').markOk('simli');
  return data.session_token;
}

module.exports = { createSimliSessionToken };
