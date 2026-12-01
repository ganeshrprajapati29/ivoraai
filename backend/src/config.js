require('dotenv').config();

// Values are read from process.env each time they are used, so keys saved in the admin console
// (System → Server keys, services/keys.js) take effect at once. Only port, database and JWT secret need a restart.
const E = process.env;
const num = (v, d) => (v === undefined || v === '' ? d : Number(v));
const bool = (v, d = false) => (v === undefined || v === '' ? d : String(v).toLowerCase() === 'true');

const config = {
  port: num(E.PORT, 4000),
  env: E.NODE_ENV || 'development',
  get publicBaseUrl() { return (E.PUBLIC_BASE_URL || '').replace(/\/$/, ''); },
  jwtSecret: E.JWT_SECRET,
  get jwtExpiresIn() { return E.JWT_EXPIRES_IN || '30d'; },
  mongoUri: E.MONGODB_URI || 'mongodb://127.0.0.1:27017/ivora',

  openai: {
    get apiKey() { return E.OPENAI_API_KEY; },
    get realtimeModel() { return E.OPENAI_REALTIME_MODEL || 'gpt-realtime'; },
    get voice() { return E.OPENAI_REALTIME_VOICE || 'marin'; },
    get transcribeModel() { return E.OPENAI_TRANSCRIBE_MODEL || 'gpt-4o-mini-transcribe'; },
    get feedbackModel() { return E.OPENAI_FEEDBACK_MODEL || 'gpt-4o-mini'; },
  },

  simli: {
    get apiKey() { return E.SIMLI_API_KEY; },
    get faceId() { return E.SIMLI_FACE_ID || 'b9e5fba3-071a-4e35-896e-211c4d6eaa7b'; },
    get apiUrl() { return (E.SIMLI_API_URL || 'https://api.simli.ai').replace(/\/$/, ''); },
  },

  apitxt: {
    get sendUrl() { return E.APITXT_SEND_URL; },
    get apiKey() { return E.APITXT_API_KEY; },
    get method() { return (E.APITXT_METHOD || 'GET').toUpperCase(); },
    get channel() { return (E.APITXT_CHANNEL || 'whatsapp').toLowerCase(); },
    get templateName() { return E.APITXT_WA_TEMPLATE_NAME; },
    get templateId() { return E.APITXT_TEMPLATE_ID; },
    get projectRefId() { return E.APITXT_PROJECT_REF_ID; },
    get postBody() { return E.APITXT_POST_BODY; },
    get authHeaderName() { return E.APITXT_AUTH_HEADER_NAME; },
    get authHeaderValue() { return E.APITXT_AUTH_HEADER_VALUE; },
  },

  otp: {
    get length() { return num(E.OTP_LENGTH, 6); },
    get expirySeconds() { return num(E.OTP_EXPIRY_SECONDS, 300); },
    get resendSeconds() { return num(E.OTP_RESEND_SECONDS, 30); },
    get maxAttempts() { return num(E.OTP_MAX_ATTEMPTS, 5); },
    get devMode() { return bool(E.OTP_DEV_MODE, false); },
  },

  plans: {
    get freeDailyMinutes() { return num(E.FREE_DAILY_MINUTES, 5); },
    get premiumDailyMinutes() { return num(E.PREMIUM_DAILY_MINUTES, 60); },
    get maxCallSeconds() { return num(E.MAX_CALL_SECONDS, 900); },
  },
};

function assertConfig() {
  const missing = [];
  if (!config.jwtSecret) missing.push('JWT_SECRET');
  if (!config.openai.apiKey) missing.push('OPENAI_API_KEY');
  if (!config.simli.apiKey) missing.push('SIMLI_API_KEY');
  if (!config.simli.faceId) missing.push('SIMLI_FACE_ID');
  if (!config.otp.devMode && !config.apitxt.apiKey) missing.push('APITXT_API_KEY');
  if (missing.length) {
    console.warn(`[config] Missing env vars: ${missing.join(', ')} — related features will fail until set.`);
  }
  if (config.otp.devMode && config.env === 'production') {
    console.warn('[config] WARNING: OTP_DEV_MODE=true in production. Turn it off before launch!');
  }
}

module.exports = { config, assertConfig };
