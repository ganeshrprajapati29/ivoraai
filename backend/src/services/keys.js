// Every .env setting the backend uses, editable from the admin console (System → Server keys).
// Values are stored encrypted (AES-256-GCM, key derived from JWT_SECRET) in the settings document and copied into
// process.env, so services use them at once — no redeploy. A value saved in the console wins over the .env file;
// removing it goes back to the .env value (or the built-in default).
const crypto = require('crypto');
const mongoose = require('mongoose');
const { config } = require('../config');

const S = 'secret';
// [key, label, type, extra] — type: secret | text | number | bool | select | textarea
const CATALOG = [
  {
    id: 'simli', title: 'Video tutor — Simli', icon: 'phone', service: 'simli',
    note: 'Simli Auto runs the whole live call: listens, thinks, speaks in an Indian-English voice and moves the face. Only the API key is required.',
    keys: [
      ['SIMLI_API_KEY', 'API key', S, { required: true, hint: 'app.simli.com → Settings → API key' }],
      ['CALL_ENGINE', 'Call engine', 'select', { options: ['simli_auto', 'realtime'], def: 'simli_auto', hint: 'simli_auto = Simli only · realtime = OpenAI brain + face (needs OpenAI credits)' }],
      ['SIMLI_FACE_FEMALE_1_ID', 'Face — Ivora', 'text', { def: 'b9e5fba3-071a-4e35-896e-211c4d6eaa7b' }],
      ['SIMLI_FACE_FEMALE_2_ID', 'Face — Meera', 'text', { def: 'cace3ef7-a4c4-425d-a8cf-a5358eb0c427' }],
      ['SIMLI_FACE_MALE_1_ID', 'Face — Arjun', 'text', { def: 'dd10cb5a-d31d-4f12-b69f-6db3383c006e' }],
      ['SIMLI_FACE_MALE_2_ID', 'Face — Kabir', 'text', { def: '7e74d6e7-d559-4394-bd56-4923a3ab75ad' }],
      ['SIMLI_FACE_ANAYA_ID', 'Face — Anaya', 'text', { def: 'f8850b9f-422c-4f9e-a9ea-8d626f4d943a' }],
      ['SIMLI_FACE_ID', 'Default face (Realtime engine)', 'text', { def: 'b9e5fba3-071a-4e35-896e-211c4d6eaa7b' }],
      ['SIMLI_VOICE_FEMALE_1_ID', 'Voice — Ivora', 'text', { def: '3b554273-4299-48b9-9aaf-eefd438e3941', hint: 'Cartesia "Indian Lady"' }],
      ['SIMLI_VOICE_FEMALE_2_ID', 'Voice — Meera', 'text', { def: 'ff1bb1a9-c582-4570-9670-5f46169d0fc8', hint: 'Cartesia "Indian Customer Support Lady"' }],
      ['SIMLI_VOICE_ARJUN_ID', 'Voice — Arjun', 'text', { def: '7f423809-0011-4658-ba48-a411f5e516ba', hint: 'Cartesia "Hindi Narrator Man" — Indian-accented English' }],
      ['SIMLI_VOICE_KABIR_ID', 'Voice — Kabir', 'text', { def: 'ac7ee4fa-25db-420d-bfff-f590d740aeb2', hint: 'Cartesia "Hindi Calm Man" — Indian-accented English' }],
      ['SIMLI_VOICE_ANAYA_ID', 'Voice — Anaya', 'text', { def: '3b554273-4299-48b9-9aaf-eefd438e3941', hint: 'Cartesia "Indian Lady"' }],
      ['SIMLI_TTS_PROVIDER', 'Voice provider', 'select', { options: ['Cartesia', 'ElevenLabs', 'Inworld'], def: 'Cartesia' }],
      ['SIMLI_TTS_MODEL', 'Voice model (ElevenLabs / Inworld only)', 'text', { hint: 'Leave empty for Cartesia — a model name there makes the tutor silent' }],
      ['SIMLI_TTS_API_KEY', 'Voice provider key (ElevenLabs only)', S, {}],
      ['SIMLI_MODEL', 'Lip-sync model', 'text', { def: 'fasttalk' }],
      ['SIMLI_MAX_SESSION_LENGTH', 'Longest call (seconds)', 'number', { def: '1800' }],
      ['SIMLI_MAX_IDLE_TIME', 'End after silence (seconds)', 'number', { def: '300' }],
      ['SIMLI_STT_LANGUAGE', 'Speech language', 'text', { def: 'en' }],
      ['SIMLI_CREATE_TRANSCRIPT', 'Keep transcript (for feedback)', 'bool', { def: 'true' }],
      ['SIMLI_LLM_API_KEY', 'Own LLM key (empty = Simli’s managed AI)', S, {}],
      ['SIMLI_LLM_PROVIDER', 'Own LLM provider', 'select', { options: ['OpenAI', 'Google', 'User'], def: 'OpenAI' }],
      ['SIMLI_LLM_MODEL', 'Own LLM model', 'text', { def: 'gpt-4.1' }],
      ['SIMLI_LLM_BASE_URL', 'Own LLM base URL', 'text', { def: 'https://api.openai.com/v1' }],
      ['SIMLI_API_URL', 'Simli API URL', 'text', { def: 'https://api.simli.ai' }],
    ],
  },
  {
    id: 'openai', title: 'OpenAI — lessons, feedback, voice', icon: 'bot', service: 'openai',
    note: 'Used for AI lessons, quizzes, call feedback, pronunciation check and the Realtime call engine. The account needs credits.',
    keys: [
      ['OPENAI_API_KEY', 'API key', S, { required: true, hint: 'platform.openai.com → API keys' }],
      ['OPENAI_REALTIME_MODEL', 'Realtime model', 'text', { def: 'gpt-realtime' }],
      ['OPENAI_REALTIME_VOICE', 'Realtime voice', 'text', { def: 'marin' }],
      ['OPENAI_FEEDBACK_MODEL', 'Feedback & lessons model', 'text', { def: 'gpt-4o-mini' }],
      ['OPENAI_TRANSCRIBE_MODEL', 'Speech-to-text model', 'text', { def: 'gpt-4o-mini-transcribe' }],
      ['OPENAI_TTS_MODEL', 'Text-to-speech model', 'text', { def: 'gpt-4o-mini-tts' }],
      ['OPENAI_TTS_VOICE', 'Text-to-speech voice', 'text', { def: 'coral' }],
      ['OPENAI_VAD_EAGERNESS', 'How fast the tutor replies', 'select', { options: ['low', 'medium', 'high', 'auto'], def: 'high' }],
      ['TUTOR_ACCENT', 'Tutor accent rule', 'text', { hint: 'e.g. Speak clear Indian English' }],
      ['TUTOR_EXTRA_RULES', 'Extra rules for every tutor', 'textarea', {}],
      ['TUTOR_VOICE_IVORA', 'Realtime voice — Ivora', 'text', { def: 'marin' }],
      ['TUTOR_VOICE_MEERA', 'Realtime voice — Meera', 'text', { def: 'shimmer' }],
      ['TUTOR_VOICE_ARJUN', 'Realtime voice — Arjun', 'text', { def: 'cedar' }],
      ['TUTOR_VOICE_KABIR', 'Realtime voice — Kabir', 'text', { def: 'verse' }],
    ],
  },
  {
    id: 'brain', title: 'AI brain — free fallbacks (chat, quiz, feedback)', icon: 'bolt', service: 'brain',
    note: 'Text chat, fresh quiz questions, AI lessons and call feedback use OpenAI first, then Gemini, then Groq, then your own endpoint. Add ONE free key here (Gemini: aistudio.google.com/apikey · Groq: console.groq.com/keys) and everything works even without OpenAI credits.',
    keys: [
      ['GEMINI_API_KEY', 'Google Gemini API key (free tier)', S, { hint: 'aistudio.google.com → Get API key' }],
      ['GEMINI_MODEL', 'Gemini model', 'text', { def: 'gemini-flash-latest', hint: 'Leave empty — the newest Flash model is picked automatically' }],
      ['GROQ_API_KEY', 'Groq API key (free tier, very fast)', S, { hint: 'console.groq.com → API Keys. Also used for speech-to-text backup.' }],
      ['GROQ_MODEL', 'Groq model', 'text', { def: 'llama-3.3-70b-versatile' }],
      ['GROQ_STT_MODEL', 'Groq speech-to-text model', 'text', { def: 'whisper-large-v3-turbo' }],
      ['OPENAI_CHAT_MODEL', 'OpenAI model for chat & quiz', 'text', { def: 'gpt-4o-mini' }],
      ['LLM_BASE_URL', 'Other OpenAI-compatible URL', 'text', { hint: 'e.g. https://openrouter.ai/api/v1' }],
      ['LLM_API_KEY', 'Other provider key', S, {}],
      ['LLM_MODEL', 'Other provider model', 'text', {}],
    ],
  },
  {
    id: 'razorpay', title: 'Payments — Razorpay', icon: 'money', service: 'razorpay',
    note: 'Test keys start with rzp_test_. Webhook URL: https://api.ivoraai.io/api/billing/webhook (events payment.captured, order.paid).',
    keys: [
      ['RAZORPAY_KEY_ID', 'Key id', 'text', { required: true, hint: 'rzp_test_… or rzp_live_…' }],
      ['RAZORPAY_KEY_SECRET', 'Key secret', S, { required: true }],
      ['RAZORPAY_WEBHOOK_SECRET', 'Webhook secret', S, {}],
      ['PLAN_MONTHLY_PRICE', 'Monthly price (₹)', 'number', { def: '499' }],
      ['PLAN_QUARTERLY_PRICE', 'Quarterly price (₹)', 'number', {}],
      ['PLAN_YEARLY_PRICE', 'Yearly price (₹)', 'number', {}],
      ['WALLET_TOPUPS', 'Wallet top-up amounts', 'text', { def: '100,200,500,1000' }],
    ],
  },
  {
    id: 'otp', title: 'WhatsApp OTP login — apitxt', icon: 'phone', service: 'otp',
    note: 'Learners sign in with a WhatsApp OTP sent through apitxt.',
    keys: [
      ['APITXT_API_KEY', 'API key', S, { required: true }],
      ['APITXT_OTP_URL', 'OTP API URL', 'text', { def: 'https://apitxt.com/api/sendOTP' }],
      ['APITXT_SEND_URL', 'Custom send URL (optional)', 'text', { hint: 'Placeholders {API_KEY} {PHONE} {MOBILE} {CC} {OTP}' }],
      ['APITXT_METHOD', 'Method for custom URL', 'select', { options: ['GET', 'POST'], def: 'GET' }],
      ['APITXT_POST_BODY', 'POST body for custom URL', 'textarea', {}],
      ['APITXT_AUTH_HEADER_NAME', 'Auth header name', 'text', {}],
      ['APITXT_AUTH_HEADER_VALUE', 'Auth header value', S, {}],
      ['APITXT_CHANNEL', 'Channel', 'text', { def: 'whatsapp' }],
      ['APITXT_WA_TEMPLATE_NAME', 'WhatsApp template name', 'text', {}],
      ['APITXT_TEMPLATE_ID', 'Template id', 'text', {}],
      ['APITXT_PROJECT_REF_ID', 'Project ref id', 'text', {}],
      ['OTP_LENGTH', 'OTP digits', 'number', { def: '6' }],
      ['OTP_EXPIRY_SECONDS', 'OTP valid for (seconds)', 'number', { def: '300' }],
      ['OTP_RESEND_SECONDS', 'Resend after (seconds)', 'number', { def: '30' }],
      ['OTP_MAX_ATTEMPTS', 'Wrong tries allowed', 'number', { def: '5' }],
      ['OTP_DEV_MODE', 'Dev mode (OTP in server log — never in production!)', 'bool', { def: 'false', danger: true }],
    ],
  },
  {
    id: 'did', title: 'Video tutor — D-ID (optional)', icon: 'users', service: 'did',
    note: 'Second face service. D-ID tutors use the OpenAI Realtime engine.',
    keys: [
      ['DID_API_KEY', 'API key (username:password)', S, {}],
      ['AVATAR_PROVIDER', 'Default face service', 'select', { options: ['simli', 'did'], def: 'simli' }],
      ['DID_AGENT_ID_FEMALE', 'Female agent id', 'text', {}],
      ['DID_AGENT_ID_MALE', 'Male agent id', 'text', {}],
      ['DID_AGENT_ID_IVORA', 'Agent — Ivora', 'text', {}],
      ['DID_AGENT_ID_MEERA', 'Agent — Meera', 'text', {}],
      ['DID_AGENT_ID_ARJUN', 'Agent — Arjun', 'text', {}],
      ['DID_AGENT_ID_KABIR', 'Agent — Kabir', 'text', {}],
      ['DID_VOICE_FEMALE', 'Female voice', 'text', { def: 'en-IN-NeerjaNeural' }],
      ['DID_VOICE_MALE', 'Male voice', 'text', { def: 'en-IN-PrabhatNeural' }],
      ['DID_API_URL', 'D-ID API URL', 'text', { def: 'https://api.d-id.com' }],
    ],
  },
  {
    id: 'firebase', title: 'Push notifications — Firebase', icon: 'flame', service: 'firebase',
    note: 'Paste the full service-account JSON (Firebase → Project settings → Service accounts → Generate new private key).',
    keys: [['FIREBASE_SERVICE_ACCOUNT', 'Service-account JSON', 'textarea-secret', {}]],
  },
  {
    id: 'app', title: 'App, limits & links', icon: 'gear',
    note: 'Defaults for the App settings / Plans pages. If a value was already changed on those pages, that page wins.',
    keys: [
      ['APP_NAME', 'App name', 'text', { def: 'Ivora AI' }],
      ['PUBLIC_BASE_URL', 'Public API URL', 'text', { hint: 'e.g. https://api.ivoraai.io' }],
      ['APP_DOWNLOAD_URL', 'App download link', 'text', {}],
      ['MIN_APP_VERSION', 'Minimum app version', 'text', { def: '1.0.0' }],
      ['SUPPORT_EMAIL', 'Support email', 'text', {}],
      ['SUPPORT_PHONE', 'Support WhatsApp', 'text', {}],
      ['PRIVACY_URL', 'Privacy URL', 'text', {}],
      ['TERMS_URL', 'Terms URL', 'text', {}],
      ['APP_ANNOUNCEMENT', 'Announcement banner', 'text', {}],
      ['MAINTENANCE_MODE', 'Maintenance mode', 'bool', { def: 'false', danger: true }],
      ['MAINTENANCE_MESSAGE', 'Maintenance message', 'text', {}],
      ['FREE_DAILY_MINUTES', 'Free minutes per day', 'number', { def: '5' }],
      ['PREMIUM_DAILY_MINUTES', 'Premium minutes per day', 'number', { def: '60' }],
      ['MAX_CALL_SECONDS', 'Longest call (seconds)', 'number', { def: '900' }],
      ['WELCOME_CALL_SECONDS', 'Welcome call (seconds)', 'number', { def: '420' }],
      ['REFERRAL_FRIEND_BONUS', 'Invite — friend bonus (₹)', 'number', { def: '50' }],
      ['REFERRAL_INVITER_BONUS', 'Invite — inviter bonus (₹)', 'number', { def: '50' }],
      ['REMINDERS_ENABLED', 'Daily reminders', 'bool', { def: 'true' }],
      ['REMINDER_DEFAULT_HOUR', 'Default reminder hour (0–23)', 'number', { def: '19' }],
      ['JWT_EXPIRES_IN', 'Stay signed in for', 'text', { def: '30d' }],
    ],
  },
  {
    id: 'features', title: 'Features on / off', icon: 'star',
    note: 'Defaults for App settings → Features.',
    keys: [
      'VIDEO_CALL', 'VOICE_CHAT', 'ROLEPLAY', 'LESSONS', 'VOCAB', 'LEADERBOARD', 'BADGES', 'DAILY_CHALLENGE', 'WORD_OF_DAY',
      'BANNERS', 'REFERRAL', 'PAYMENTS', 'COUPONS', 'WALLET', 'HELP_DESK', 'HINDI_HELP', 'CHAT', 'QUIZ',
    ].map((f) => [`FEATURE_${f}`, f.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase()), 'bool', { def: 'true' }]),
  },
];
// Server-level values: shown with their status, changed only in the server .env (they need a restart)
const READONLY = [
  ['MONGODB_URI', 'Database', 'mongo'],
  ['REDIS_URL', 'Redis cache', 'redis'],
  ['JWT_SECRET', 'Login token secret', null],
  ['PORT', 'Server port', null],
  ['NODE_ENV', 'Environment', null],
  ['ADMIN_EMAIL', 'First owner email', null],
];

const DEF = {};
for (const g of CATALOG) for (const [k, label, type, extra] of g.keys) DEF[k] = { k, label, type, group: g.id, ...extra };
const ALLOWED = new Set(Object.keys(DEF));
const isSecret = (d) => d.type === S || d.type === 'textarea-secret';
const fromEnvFile = Object.fromEntries([...ALLOWED].map((k) => [k, process.env[k] || '']));
const fromConsole = {};

const aesKey = () => crypto.createHash('sha256').update(`${config.jwtSecret || 'ivora'}::keys`).digest();
function seal(text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', aesKey(), iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return `v1:${iv.toString('base64')}:${c.getAuthTag().toString('base64')}:${enc.toString('base64')}`;
}
function unseal(blob) {
  const [v, iv, tag, enc] = String(blob || '').split(':');
  if (v !== 'v1') return '';
  const d = crypto.createDecipheriv('aes-256-gcm', aesKey(), Buffer.from(iv, 'base64'));
  d.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(enc, 'base64')), d.final()]).toString('utf8');
}

function apply(k) {
  const v = fromConsole[k] || fromEnvFile[k] || '';
  if (v) process.env[k] = v;
  else delete process.env[k];
}

/** Loads console values from the database into process.env (runs when Mongo connects). */
async function loadKeys() {
  if (mongoose.connection.readyState !== 1) return;
  const { Setting, reloadSettings } = require('./settings');
  const doc = await Setting.findById('app').select('secrets').lean();
  const box = { ...(doc?.secrets?.apiKeys || {}), ...(doc?.secrets?.env || {}) };
  for (const k of ALLOWED) {
    try {
      fromConsole[k] = box[k] ? unseal(box[k]) : '';
    } catch {
      fromConsole[k] = '';
    }
    apply(k);
  }
  await afterChange(Object.keys(box));
  if (Object.keys(box).length) console.log(`[keys] ${Object.keys(box).length} value(s) loaded from the admin console`);
  await reloadSettings().catch(() => {});
}

async function afterChange(keys) {
  await require('./settings').reloadSettings().catch(() => {});
  require('./providers').reset?.();
  if (keys.includes('FIREBASE_SERVICE_ACCOUNT')) await require('./notify').initFirebase().catch(() => {});
}

function validate(d, v) {
  const bad = (m) => Object.assign(new Error(`${d.label}: ${m}`), { status: 400, expose: true });
  if (d.type === 'number' && v !== '' && !Number.isFinite(Number(v))) throw bad('must be a number');
  if (d.type === 'bool' && v !== '' && !['true', 'false'].includes(v)) throw bad('must be true or false');
  if (d.type === 'select' && v !== '' && !d.options.includes(v)) throw bad(`choose ${d.options.join(' / ')}`);
  if (d.k === 'FIREBASE_SERVICE_ACCOUNT' && v) {
    const sa = require('./notify').parseServiceAccount(v);
    if (!sa?.project_id || !sa?.private_key) throw bad('this is not a Firebase service-account JSON');
  }
  if (d.k === 'RAZORPAY_KEY_ID' && v && !/^rzp_(test|live)_/.test(v)) throw bad('should start with rzp_test_ or rzp_live_');
  if (v.length > 20000) throw bad('too long');
}

/** Saves several values at once. '' removes the console value (falls back to .env / default). */
async function saveValues(values, by) {
  const entries = Object.entries(values || {}).map(([k, v]) => [k, v == null ? '' : String(v).trim()]);
  for (const [k, v] of entries) {
    if (!ALLOWED.has(k)) throw Object.assign(new Error(`Unknown key ${k}`), { status: 400, expose: true });
    validate(DEF[k], v);
  }
  const { Setting } = require('./settings');
  const doc = (await Setting.findById('app')) || new Setting({ _id: 'app', data: {} });
  const secrets = { ...(doc.secrets || {}) };
  const box = { ...(secrets.apiKeys || {}), ...(secrets.env || {}) };
  for (const [k, v] of entries) {
    if (v) box[k] = seal(v);
    else delete box[k];
    fromConsole[k] = v;
    apply(k);
  }
  secrets.env = box;
  delete secrets.apiKeys;
  doc.secrets = secrets;
  doc.markModified('secrets');
  doc.updatedBy = by;
  await doc.save();
  await afterChange(entries.map(([k]) => k));
  return entries.map(([k]) => k);
}
const saveKey = (k, v, by) => saveValues({ [k]: v }, by);

const mask = (v) => (v ? (v.length > 12 ? `${v.slice(0, 4)}…${v.slice(-4)}` : '••••') : '');
function row(d) {
  const val = process.env[d.k] || '';
  const source = fromConsole[d.k] ? 'console' : fromEnvFile[d.k] ? 'env' : d.def ? 'default' : d.required ? 'missing' : 'empty';
  return {
    key: d.k,
    label: d.label,
    type: d.type,
    options: d.options || null,
    hint: d.hint || '',
    required: !!d.required,
    danger: !!d.danger,
    secret: isSecret(d),
    source,
    value: isSecret(d) ? '' : val || '',
    preview: isSecret(d) ? mask(val) : '',
    default: d.def || '',
  };
}

/** Everything for the admin page: groups, values (secrets masked), and where each value comes from. */
function catalog() {
  const groups = CATALOG.map((g) => {
    const keys = g.keys.map(([k]) => row(DEF[k]));
    return {
      id: g.id, title: g.title, icon: g.icon, note: g.note, service: g.service || null, keys,
      missing: keys.filter((k) => k.source === 'missing').length,
      fromConsole: keys.filter((k) => k.source === 'console').length,
    };
  });
  const { cacheStatus } = (() => { try { return { cacheStatus: require('../cache').status?.() }; } catch { return {}; } })();
  const server = READONLY.map(([k, label, svc]) => ({
    key: k,
    label,
    set: !!process.env[k],
    status: svc === 'mongo' ? (mongoose.connection.readyState === 1 ? 'connected' : 'down') : svc === 'redis' ? cacheStatus || (process.env.REDIS_URL ? 'set' : 'memory') : process.env[k] ? 'set' : 'missing',
  }));
  return { groups, server };
}

/** Live status of every outside service (nothing is charged). */
async function serviceStatus() {
  const providers = require('./providers');
  const deep = await providers.deepCheck().catch(() => ({}));
  const otpProblem = require('./whatsappOtp').configProblem();
  const fb = require('./notify').firebaseStatus();
  return {
    simli: deep.simli || 'not_configured',
    openai: deep.openai || 'not_configured',
    did: deep.did || 'not_configured',
    razorpay: deep.razorpay || 'not_configured',
    otp: config.otp.devMode ? 'dev mode (no SMS sent)' : otpProblem ? 'not_configured' : 'ok',
    brain: (() => {
      const b = require('./llm').llmStatus().providers.filter((p) => !(p.id === 'openai' && deep.openai && deep.openai !== 'ok'));
      return b.length ? `ok (${b.map((p) => p.id + (p.resting ? ' — resting' : '')).join(' → ')})` : 'not_configured';
    })(),
    firebase: fb.enabled ? `ok (${fb.projectId})` : fb.error ? 'error' : 'not_configured',
  };
}

// Compatibility for the earlier "API keys" endpoints
function keyStatus() {
  return catalog().groups.flatMap((g) => g.keys.filter((k) => k.secret || k.key === 'RAZORPAY_KEY_ID').map((k) => ({ ...k, group: g.title })));
}

mongoose.connection.on('open', () => loadKeys().catch((e) => console.warn('[keys]', e.message)));

module.exports = { loadKeys, saveKey, saveValues, keyStatus, catalog, serviceStatus, CATALOG };
