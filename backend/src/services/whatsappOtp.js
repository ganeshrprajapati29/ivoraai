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

  if (!config.apitxt.sendUrl) throw new Error('APITXT_SEND_URL is not configured');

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

  const res = await fetch(url, init);
  const text = await res.text();
  if (!res.ok) {
    console.error('[otp] apitxt error', res.status, text.slice(0, 300));
    throw new Error('Could not send WhatsApp OTP');
  }
  // Many SMS/WhatsApp gateways return 200 with an error inside the body.
  if (/"status"\s*:\s*"?(error|fail|false)/i.test(text)) {
    console.error('[otp] apitxt rejected', text.slice(0, 300));
    throw new Error('Could not send WhatsApp OTP');
  }
  return { ok: true };
}

module.exports = { sendWhatsappOtp };
