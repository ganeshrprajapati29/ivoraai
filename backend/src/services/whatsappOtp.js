const { config } = require('../config');

/**
 * Sends the login OTP with apitxt.
 *
 * Default (recommended): apitxt's documented OTP API —
 *   POST https://apitxt.com/api/sendOTP   (form-urlencoded)
 *   authkey=<APITXT_API_KEY>  mobile=919999999999  otp=123456  channel=whatsapp  country=91
 *   optional: template_name / template_id / project_ref_id (APITXT_WA_TEMPLATE_NAME, APITXT_TEMPLATE_ID, APITXT_PROJECT_REF_ID)
 *   → {"status":"success","message":"OTP Sent Successfully","data":{"request_id":"…"}}
 * We generate and verify the OTP ourselves; apitxt only delivers it.
 *
 * Custom (only if needed): set APITXT_SEND_URL to a URL containing {OTP} and {PHONE}/{MOBILE}
 * placeholders to call a different apitxt endpoint.
 */
const DEFAULT_URL = () => process.env.APITXT_OTP_URL || 'https://apitxt.com/api/sendOTP';

function fill(template, vars) {
  return template.replace(/\{(API_KEY|PHONE|MOBILE|CC|OTP)\}/g, (_, k) => vars[k] ?? '');
}
function fillUrl(template, vars) {
  const encoded = Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, encodeURIComponent(v)]));
  return fill(template, encoded);
}

/** A custom URL is used only when it actually carries the OTP placeholders. */
function useCustomUrl() {
  const u = config.apitxt.sendUrl || '';
  const where = config.apitxt.method === 'POST' ? `${u} ${config.apitxt.postBody || ''}` : u;
  return /\{OTP\}/.test(where) && /\{(PHONE|MOBILE)\}/.test(where);
}

/** Explains what's wrong with the OTP settings, or null when they look usable. */
function configProblem() {
  if (!config.apitxt.apiKey) return 'APITXT_API_KEY is empty';
  return null;
}

async function sendWhatsappOtp({ phone, countryCode, otp }) {
  const mobile = phone.startsWith(countryCode) ? phone.slice(countryCode.length) : phone;

  if (config.otp.devMode) {
    console.log(`[otp:dev] OTP for +${phone} is ${otp}`);
    return { ok: true, dev: true };
  }

  const problem = configProblem();
  if (problem) {
    console.error(`[otp] NOT SENT — ${problem}`);
    throw new Error('WhatsApp OTP is not configured on the server');
  }

  let url;
  let init;
  const custom = useCustomUrl();
  if (custom) {
    const vars = { API_KEY: config.apitxt.apiKey, PHONE: phone, MOBILE: mobile, CC: countryCode, OTP: otp };
    url = fillUrl(config.apitxt.sendUrl, vars);
    const headers = {};
    if (config.apitxt.authHeaderName) headers[config.apitxt.authHeaderName] = fill(config.apitxt.authHeaderValue || '', vars);
    init = { method: config.apitxt.method, headers };
    if (config.apitxt.method === 'POST') {
      headers['Content-Type'] = 'application/json';
      init.body = fill(config.apitxt.postBody || '{}', vars);
    }
  } else {
    url = DEFAULT_URL();
    init = {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({
        authkey: config.apitxt.apiKey,
        mobile: phone, // 91XXXXXXXXXX
        otp,
        channel: config.apitxt.channel || 'whatsapp',
        country: countryCode, // without '+', e.g. 91 — required by apitxt for WhatsApp
        ...(config.apitxt.templateName ? { template_name: config.apitxt.templateName } : {}),
        ...(config.apitxt.templateId ? { template_id: config.apitxt.templateId } : {}),
        ...(config.apitxt.projectRefId ? { project_ref_id: config.apitxt.projectRefId } : {}),
      }).toString(),
    };
  }

  let res;
  let text = '';
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(20000) });
    text = await res.text();
  } catch (e) {
    console.error('[otp] apitxt unreachable:', e.message);
    throw new Error('Could not send WhatsApp OTP');
  }

  const safe = text.slice(0, 300).split(otp).join('******');
  const where = (() => {
    try {
      const u = new URL(url);
      return u.host + u.pathname;
    } catch {
      return '?';
    }
  })();
  console.log(`[otp] apitxt ${init.method} ${where} (${custom ? 'custom' : config.apitxt.channel || 'whatsapp'}) → ${res.status} ${safe}`);

  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  const ok = res.ok && (body ? String(body.status).toLowerCase() === 'success' || body.success === true : !/error|invalid|fail/i.test(text));
  if (!ok) {
    const reason = {
      400: body?.message || 'bad request',
      401: 'invalid or expired apitxt API key',
      403: body?.status === 'IP_NOT_ALLOWED' ? 'VPS IP is not whitelisted in apitxt' : 'apitxt template/sender not approved',
      422: 'mobile number format rejected',
      429: 'apitxt rate limit',
    }[res.status];
    console.error(`[otp] apitxt rejected${reason ? ` (${reason})` : ''}: ${safe}`);
    throw new Error('Could not send WhatsApp OTP');
  }
  return { ok: true, requestId: body?.data?.request_id };
}

module.exports = { sendWhatsappOtp, configProblem };
