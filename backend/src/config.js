require('dotenv').config();

const num = (v, d) => (v === undefined || v === '' ? d : Number(v));
const bool = (v, d = false) => (v === undefined || v === '' ? d : String(v).toLowerCase() === 'true');

const config = {
  port: num(process.env.PORT, 4000),
  env: process.env.NODE_ENV || 'development',
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, ''),
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '30d',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ivora',

  openai: {
    get apiKey() { return process.env.OPENAI_API_KEY; }, // may be set from the admin console (services/keys.js)
    realtimeModel: process.env.OPENAI_REALTIME_MODEL || 'gpt-realtime',
    voice: process.env.OPENAI_REALTIME_VOICE || 'marin',
    transcribeModel: process.env.OPENAI_TRANSCRIBE_MODEL || 'gpt-4o-mini-transcribe',
    feedbackModel: process.env.OPENAI_FEEDBACK_MODEL || 'gpt-4o-mini',
  },

  simli: {
    get apiKey() { return process.env.SIMLI_API_KEY; },
    get faceId() { return process.env.SIMLI_FACE_ID || 'b9e5fba3-071a-4e35-896e-211c4d6eaa7b'; },
    apiUrl: (process.env.SIMLI_API_URL || 'https://api.simli.ai').replace(/\/$/, ''),
  },

  apitxt: {
    sendUrl: process.env.APITXT_SEND_URL,
    apiKey: process.env.APITXT_API_KEY,
    method: (process.env.APITXT_METHOD || 'GET').toUpperCase(),
    channel: (process.env.APITXT_CHANNEL || 'whatsapp').toLowerCase(),
    templateName: process.env.APITXT_WA_TEMPLATE_NAME,
    templateId: process.env.APITXT_TEMPLATE_ID,
    projectRefId: process.env.APITXT_PROJECT_REF_ID,
    postBody: process.env.APITXT_POST_BODY,
    authHeaderName: process.env.APITXT_AUTH_HEADER_NAME,
    authHeaderValue: process.env.APITXT_AUTH_HEADER_VALUE,
  },

  otp: {
    length: num(process.env.OTP_LENGTH, 6),
    expirySeconds: num(process.env.OTP_EXPIRY_SECONDS, 300),
    resendSeconds: num(process.env.OTP_RESEND_SECONDS, 30),
    maxAttempts: num(process.env.OTP_MAX_ATTEMPTS, 5),
    devMode: bool(process.env.OTP_DEV_MODE, false),
  },

  plans: {
    freeDailyMinutes: num(process.env.FREE_DAILY_MINUTES, 5),
    premiumDailyMinutes: num(process.env.PREMIUM_DAILY_MINUTES, 60),
    maxCallSeconds: num(process.env.MAX_CALL_SECONDS, 900),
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
