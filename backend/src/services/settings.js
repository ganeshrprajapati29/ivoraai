// Live app settings. Defaults come from .env; the admin panel can override any of them (saved in MongoDB).
// Everything that changes app behaviour without a redeploy goes through here.
const mongoose = require('mongoose');

const Setting =
  mongoose.models.Setting ||
  mongoose.model(
    'Setting',
    new mongoose.Schema(
      {
        _id: { type: String }, // "app"
        data: { type: mongoose.Schema.Types.Mixed, default: {} },
        secrets: { type: mongoose.Schema.Types.Mixed, default: {} }, // e.g. uploaded Firebase service account
        updatedBy: String,
      },
      { timestamps: true, minimize: false }
    )
  );

const env = process.env;
const n = (v, d) => (v === undefined || v === '' ? d : Number(v));
const b = (v, d) => (v === undefined || v === '' ? d : String(v).toLowerCase() === 'true');

function defaults() {
  return {
    app: {
      name: env.APP_NAME || 'Ivora AI',
      maintenance: b(env.MAINTENANCE_MODE, false),
      maintenanceMessage: env.MAINTENANCE_MESSAGE || 'Ivora is getting an upgrade. Please try again in a few minutes.',
      announcement: env.APP_ANNOUNCEMENT || '',
      minAppVersion: env.MIN_APP_VERSION || '1.0.0',
      supportEmail: env.SUPPORT_EMAIL || 'support@ivoraai.io',
      supportPhone: env.SUPPORT_PHONE || '',
      privacyUrl: env.PRIVACY_URL || 'https://ivoraai.io/privacy',
      termsUrl: env.TERMS_URL || 'https://ivoraai.io/terms',
      downloadUrl: env.APP_DOWNLOAD_URL || '',
    },
    features: {
      videoCall: b(env.FEATURE_VIDEO_CALL, true),
      voiceChat: b(env.FEATURE_VOICE_CHAT, true),
      lessons: b(env.FEATURE_LESSONS, true),
      leaderboard: b(env.FEATURE_LEADERBOARD, true),
      referral: b(env.FEATURE_REFERRAL, true),
      payments: b(env.FEATURE_PAYMENTS, true),
      wallet: b(env.FEATURE_WALLET, true),
      vocab: b(env.FEATURE_VOCAB, true),
      badges: b(env.FEATURE_BADGES, true),
      dailyChallenge: b(env.FEATURE_DAILY_CHALLENGE, true),
      wordOfDay: b(env.FEATURE_WORD_OF_DAY, true),
      banners: b(env.FEATURE_BANNERS, true),
      helpDesk: b(env.FEATURE_HELP_DESK, true),
      coupons: b(env.FEATURE_COUPONS, true),
      roleplay: b(env.FEATURE_ROLEPLAY, true),
      hindiHelp: b(env.FEATURE_HINDI_HELP, true),
      chat: b(env.FEATURE_CHAT, true),
      quiz: b(env.FEATURE_QUIZ, true),
    },
    limits: {
      freeDailyMinutes: n(env.FREE_DAILY_MINUTES, 5),
      premiumDailyMinutes: n(env.PREMIUM_DAILY_MINUTES, 60),
      maxCallSeconds: n(env.MAX_CALL_SECONDS, 900),
      welcomeCallSeconds: n(env.WELCOME_CALL_SECONDS, 420),
      chatFreeDaily: n(env.CHAT_FREE_DAILY, 40), // text-chat messages per day
      chatPremiumDaily: n(env.CHAT_PREMIUM_DAILY, 400),
      quizXpDailyCap: n(env.QUIZ_XP_DAILY_CAP, 300),
    },
    plans: [
      { id: 'monthly', title: 'Monthly', days: 30, price: n(env.PLAN_MONTHLY_PRICE, 499), note: 'Billed every month', badge: '', active: true },
      { id: 'quarterly', title: '3 months', days: 90, price: n(env.PLAN_QUARTERLY_PRICE, 1199), note: '₹400 a month', badge: 'Popular', active: true },
      { id: 'yearly', title: 'Yearly', days: 365, price: n(env.PLAN_YEARLY_PRICE, 2999), note: '₹250 a month', badge: 'Best value', active: true },
    ],
    topups: (env.WALLET_TOPUPS || '100,200,500,1000').split(',').map(Number).filter(Boolean),
    referral: {
      friendBonus: n(env.REFERRAL_FRIEND_BONUS, 50),
      inviterBonus: n(env.REFERRAL_INVITER_BONUS, 50),
    },
    reminders: {
      defaultHour: n(env.REMINDER_DEFAULT_HOUR, 19),
      enabled: b(env.REMINDERS_ENABLED, true),
    },
    ai: {
      realtimeModel: env.OPENAI_REALTIME_MODEL || 'gpt-realtime',
      feedbackModel: env.OPENAI_FEEDBACK_MODEL || 'gpt-4o-mini',
      transcribeModel: env.OPENAI_TRANSCRIBE_MODEL || 'gpt-4o-mini-transcribe',
      ttsModel: env.OPENAI_TTS_MODEL || 'gpt-4o-mini-tts',
      ttsVoice: env.OPENAI_TTS_VOICE || 'coral',
      eagerness: env.OPENAI_VAD_EAGERNESS || 'high',
      accent:
        env.TUTOR_ACCENT ||
        'Speak clear, friendly Indian English — the natural accent of a well-spoken Indian teacher — at a relaxed pace.',
      extraRules: env.TUTOR_EXTRA_RULES || '',
    },
    avatar: {
      // simli | did — which talking-face service video calls use (each tutor can override)
      provider: (env.AVATAR_PROVIDER || 'simli').toLowerCase(),
      // How a live call is run:
      //   simli_auto = Simli runs the whole tutor (listens, thinks, speaks in an Indian voice, moves the face). Needs only SIMLI_API_KEY.
      //   realtime   = OpenAI Realtime is the brain + voice; Simli or D-ID only draws the face. Needs OpenAI credits.
      engine: (env.CALL_ENGINE || (env.SIMLI_TRANSPORT === 'livekit' ? 'realtime' : 'simli_auto')).toLowerCase(),
    },
    // Simli Auto (engine = simli_auto). Faces and voices per tutor are under tutors.<id>.simliAutoFaceId / simliVoiceId.
    simliAuto: {
      ttsProvider: env.SIMLI_TTS_PROVIDER || 'Cartesia',
      ttsModel: env.SIMLI_TTS_MODEL || '', // only for ElevenLabs / Inworld (Cartesia picks its own)
      model: env.SIMLI_MODEL || 'fasttalk', // lip-sync model
      maxSessionLength: Number(env.SIMLI_MAX_SESSION_LENGTH || 1800),
      maxIdleTime: Number(env.SIMLI_MAX_IDLE_TIME || 300),
      language: env.SIMLI_STT_LANGUAGE || 'en',
      createTranscript: String(env.SIMLI_CREATE_TRANSCRIPT || 'true') !== 'false',
      // Brain: Simli's managed AI unless SIMLI_LLM_API_KEY is set (then this model at this OpenAI-compatible URL)
      llmProvider: env.SIMLI_LLM_PROVIDER || 'OpenAI',
      llmModel: env.SIMLI_LLM_MODEL || 'gpt-4.1',
      llmBaseUrl: env.SIMLI_LLM_BASE_URL || 'https://api.openai.com/v1',
    },
    // Per-tutor overrides (name, tagline, style, voice, enabled, provider, simliFaceId, didAgentId, didVoice)
    tutors: {},
  };
}

let cached = null;
let loadedAt = 0;
const TTL = 30 * 1000;

function merge(base, over) {
  if (Array.isArray(base) || Array.isArray(over)) return over === undefined ? base : over;
  if (base && typeof base === 'object') {
    const out = { ...base };
    for (const k of Object.keys(over || {})) out[k] = merge(base[k], over[k]);
    return out;
  }
  return over === undefined ? base : over;
}

/** Current settings (env defaults + admin overrides). Cached for 30 s. */
async function getSettings() {
  if (cached && Date.now() - loadedAt < TTL) return cached;
  let doc = null;
  try {
    if (mongoose.connection.readyState === 1) doc = await Setting.findById('app').lean();
  } catch {
    doc = null;
  }
  cached = merge(defaults(), doc?.data || {});
  loadedAt = Date.now();
  return cached;
}

/** Re-reads settings now (after .env keys change in the admin console). */
async function reloadSettings() {
  loadedAt = 0;
  return getSettings();
}

/** Synchronous view (last loaded values, or env defaults before the first load). */
function settingsNow() {
  return cached || defaults();
}

async function saveSettings(patch, by = 'admin') {
  const doc = (await Setting.findById('app')) || new Setting({ _id: 'app', data: {} });
  doc.data = merge(doc.data || {}, patch || {});
  doc.markModified('data');
  doc.updatedBy = by;
  await doc.save();
  cached = null;
  return getSettings();
}

async function resetSettings(section, by = 'admin') {
  const doc = await Setting.findById('app');
  if (!doc) return getSettings();
  if (section) delete doc.data[section];
  else doc.data = {};
  doc.markModified('data');
  doc.updatedBy = by;
  await doc.save();
  cached = null;
  return getSettings();
}

async function getSecret(key) {
  const doc = await Setting.findById('app').select('secrets').lean();
  return doc?.secrets?.[key];
}

async function setSecret(key, value, by = 'admin') {
  const doc = (await Setting.findById('app')) || new Setting({ _id: 'app', data: {} });
  doc.secrets = { ...(doc.secrets || {}), [key]: value };
  doc.markModified('secrets');
  doc.updatedBy = by;
  await doc.save();
}

// Keep the cache warm so synchronous readers see admin changes quickly
setInterval(() => getSettings().catch(() => {}), TTL).unref();

module.exports = { Setting, reloadSettings, getSettings, settingsNow, saveSettings, resetSettings, getSecret, setSecret, defaults };
