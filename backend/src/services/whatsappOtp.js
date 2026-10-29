const { config } = require('../config');

/**
 * Sends an OTP over WhatsApp using apitxt.
 * The exact URL/params come from .env (APITXT_SEND_URL etc.) so you can match
 * whatever format your apitxt panel shows without changing code.
 */
function fill(template, vars) {
  return template.replace(/\{(API_KEY|PHONE|MOBILE|CC|OTP)\}/g, (_, k) => vars[k] ?? '');
}

function fillUrl(template, vars) {
  const encoded = Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, encodeURIComponent(v)]));
  return fill(template, encoded);
}

async function sendWhatsappOtp({ phone, countryCode, otp }) {
  const mobile = phone.startsWith(countryCode) ? phone.slice(countryCode.length) : phone;
  const vars = { API_KEY: config.apitxt.apiKey || '', PHONE: phone, MOBILE: mobile, CC: countryCode, OTP: otp };

  if (config.otp.devMode) {
    console.log(`[otp:dev] OTP for +${phone} is ${otp}`);
    return { ok: true, dev: true };
  }

  const problem = configProblem();
  if (problem) {
    console.error(`[otp] NOT SENT — ${problem}`);
    throw new Error('WhatsApp OTP is not configured on the server');
  }

  const url = fillUrl(config.apitxt.sendUrl, vars);
  const headers = {};
  if (config.apitxt.authHeaderName) {
    headers[config.apitxt.authHeaderName] = fill(config.apitxt.authHeaderValue || '', vars);
  }

  const init = { method: config.apitxt.method, headers, signal: AbortSignal.timeout(15000) };
  if (config.apitxt.method === 'POST') {
    headers['Content-Type'] = 'application/json';
    init.body = fill(config.apitxt.postBody || '{}', vars);
  }

  let res;
  let text = '';
  try {
    res = await fetch(url, init);
    text = await res.text();
  } catch (e) {
    console.error('[otp] apitxt unreachable:', e.message);
    throw new Error('Could not send WhatsApp OTP');
  }
  const safe = text.slice(0, 300).split(otp).join('******');
  const host = (() => {
    try {
      const u = new URL(url);
      return u.host + u.pathname;
    } catch {
      return '?';
    }
  })();
  console.log(`[otp] apitxt ${config.apitxt.method} ${host} → ${res.status} ${safe}`);

  if (!res.ok) throw new Error('Could not send WhatsApp OTP');
  // Gateways often answer 200 with an error inside the body
  if (/"?(status|success|type|return)"?\s*[:=]\s*"?(error|fail|failed|false|0|invalid)\b/i.test(text) || /\b(invalid|unauthori[sz]ed|insufficient|not allowed|error)\b/i.test(text) && !/success/i.test(text)) {
    throw new Error('Could not send WhatsApp OTP');
  }
  return { ok: true };
}

/** Explains what's wrong with the OTP settings, or returns null when they look usable. */
function configProblem() {
  const { sendUrl, method, postBody } = config.apitxt;
  if (!sendUrl) return 'APITXT_SEND_URL is empty';
  let u;
  try {
    u = new URL(sendUrl.replace(/\{[A-Z_]+\}/g, 'x'));
  } catch {
    return `APITXT_SEND_URL is not a valid URL`;
  }
  const where = method === 'POST' ? `${sendUrl} ${postBody || ''}` : sendUrl;
  if (!/\{OTP\}/.test(where)) return 'APITXT_SEND_URL has no {OTP} placeholder — the code would never be sent';
  if (!/\{(PHONE|MOBILE)\}/.test(where)) return 'APITXT_SEND_URL has no {PHONE} or {MOBILE} placeholder';
  if (method !== 'POST' && (u.pathname === '/' || u.pathname === '') && !u.search) return 'APITXT_SEND_URL is only the website address, not the API endpoint';
  return null;
}

module.exports = { sendWhatsappOtp, configProblem };
