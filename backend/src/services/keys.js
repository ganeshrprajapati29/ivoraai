// API keys that the owner can paste in the admin console (System → API keys) instead of GitHub secrets / .env.
// Stored encrypted (AES-256-GCM, key derived from JWT_SECRET) in the settings document and copied into process.env,
// so every service picks them up immediately. A key saved in the console wins over the .env value.
const crypto = require('crypto');
const mongoose = require('mongoose');
const { config } = require('../config');

const KEYS = [
  { k: 'SIMLI_API_KEY', label: 'Simli API key', group: 'Video tutor (Simli)', hint: 'app.simli.com → API key' },
  { k: 'SIMLI_TTS_API_KEY', label: 'Simli TTS key (only for ElevenLabs voices)', group: 'Video tutor (Simli)', optional: true },
  { k: 'SIMLI_LLM_API_KEY', label: 'Own LLM key for Simli (optional — empty = Simli’s managed AI)', group: 'Video tutor (Simli)', optional: true },
  { k: 'OPENAI_API_KEY', label: 'OpenAI API key', group: 'OpenAI (lessons, feedback, voice)', hint: 'platform.openai.com → API keys (account needs credits)' },
  { k: 'RAZORPAY_KEY_ID', label: 'Razorpay key id', group: 'Payments (Razorpay)', hint: 'rzp_test_… or rzp_live_…' },
  { k: 'RAZORPAY_KEY_SECRET', label: 'Razorpay key secret', group: 'Payments (Razorpay)' },
  { k: 'RAZORPAY_WEBHOOK_SECRET', label: 'Razorpay webhook secret', group: 'Payments (Razorpay)', optional: true },
  { k: 'DID_API_KEY', label: 'D-ID API key', group: 'Video tutor (D-ID)', optional: true },
];
const ALLOWED = new Set(KEYS.map((x) => x.k));
const fromEnvFile = Object.fromEntries(KEYS.map(({ k }) => [k, process.env[k] || '']));
const fromConsole = {};

const aesKey = () => crypto.createHash('sha256').update(`${config.jwtSecret || 'ivora'}::keys`).digest();
function seal(text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', aesKey(), iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return `v1:${iv.toString('base64')}:${c.getAuthTag().toString('base64')}:${enc.toString('base64')}`;
}
function open(blob) {
  const [v, iv, tag, enc] = String(blob || '').split(':');
  if (v !== 'v1') return '';
  const d = crypto.createDecipheriv('aes-256-gcm', aesKey(), Buffer.from(iv, 'base64'));
  d.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(enc, 'base64')), d.final()]).toString('utf8');
}

function apply(k) {
  process.env[k] = fromConsole[k] || fromEnvFile[k] || '';
  if (!process.env[k]) delete process.env[k];
}

/** Loads console keys from the database into process.env (call after Mongo connects). */
async function loadKeys() {
  if (mongoose.connection.readyState !== 1) return;
  const { Setting } = require('./settings');
  const doc = await Setting.findById('app').select('secrets').lean();
  const box = doc?.secrets?.apiKeys || {};
  for (const k of ALLOWED) {
    try {
      fromConsole[k] = box[k] ? open(box[k]) : '';
    } catch {
      fromConsole[k] = '';
    }
    apply(k);
  }
}

async function saveKey(k, value, by) {
  if (!ALLOWED.has(k)) throw Object.assign(new Error('Unknown key'), { status: 400, expose: true });
  const v = String(value || '').trim();
  const { Setting } = require('./settings');
  const doc = (await Setting.findById('app')) || new Setting({ _id: 'app', data: {} });
  const secrets = { ...(doc.secrets || {}) };
  const box = { ...(secrets.apiKeys || {}) };
  if (v) box[k] = seal(v);
  else delete box[k];
  secrets.apiKeys = box;
  doc.secrets = secrets;
  doc.markModified('secrets');
  doc.updatedBy = by;
  await doc.save();
  fromConsole[k] = v;
  apply(k);
  require('./providers').reset?.();
}

const mask = (v) => (v ? `${v.slice(0, 4)}…${v.slice(-4)}` : '');
function keyStatus() {
  return KEYS.map(({ k, label, group, hint, optional }) => ({
    key: k,
    label,
    group,
    hint: hint || '',
    optional: !!optional,
    source: fromConsole[k] ? 'console' : fromEnvFile[k] ? 'env' : 'missing',
    preview: mask(process.env[k] || ''),
  }));
}

mongoose.connection.on('open', () => loadKeys().catch((e) => console.warn('[keys]', e.message)));

module.exports = { loadKeys, saveKey, keyStatus, KEYS };
