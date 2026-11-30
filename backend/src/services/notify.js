// Notifications: an in-app inbox (always on) + Firebase Cloud Messaging push with sound (when configured).
//   FIREBASE_SERVICE_ACCOUNT_B64 = base64 of the Firebase service-account JSON
const mongoose = require('mongoose');
const cache = require('../cache');
const { istDay } = require('../utils');

const Notification =
  mongoose.models.Notification ||
  mongoose.model(
    'Notification',
    new mongoose.Schema(
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        type: { type: String, default: 'info' }, // reminder | streak | certificate | lesson | payment | info
        title: { type: String, required: true },
        body: { type: String, default: '' },
        link: String, // in-app route, e.g. "learn", "certificates", "call"
        read: { type: Boolean, default: false },
      },
      { timestamps: true }
    )
  );

// Firebase push. Give the service-account JSON in ANY of these ways (first one found wins):
//   1. Admin panel → Settings → Firebase (upload the .json file; saved in the database)
//   2. FIREBASE_SERVICE_ACCOUNT_FILE=/path/to/service-account.json
//   3. FIREBASE_SERVICE_ACCOUNT={...raw json...}
//   4. FIREBASE_SERVICE_ACCOUNT_B64=<base64 of the json>
let messaging = null;
let firebaseProject = null;
let firebaseError = null;

function parseServiceAccount(raw) {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  const t = String(raw).trim();
  const json = t.startsWith('{') ? t : Buffer.from(t, 'base64').toString('utf8');
  const sa = JSON.parse(json);
  if (!sa.project_id || !sa.private_key || !sa.client_email) throw new Error('Not a Firebase service-account JSON (needs project_id, client_email, private_key)');
  return sa;
}

async function initFirebase(fromAdmin) {
  let sa = null;
  try {
    let stored = fromAdmin;
    if (!stored && mongoose.connection.readyState === 1) stored = await require('./settings').getSecret('firebaseServiceAccount').catch(() => null);
    const file = process.env.FIREBASE_SERVICE_ACCOUNT_FILE;
    sa =
      parseServiceAccount(stored) ||
      (file && require('fs').existsSync(file) ? parseServiceAccount(require('fs').readFileSync(file, 'utf8')) : null) ||
      parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT) ||
      parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT_B64);
    if (!sa) return { ok: false, error: 'not_configured' };
    const admin = require('firebase-admin');
    const name = `ivora-${Date.now()}`;
    const app = admin.initializeApp({ credential: admin.credential.cert(sa) }, name);
    messaging = app.messaging();
    firebaseProject = sa.project_id;
    firebaseError = null;
    console.log('[notify] Firebase push enabled for', sa.project_id);
    return { ok: true, projectId: sa.project_id };
  } catch (e) {
    firebaseError = e.message;
    console.error('[notify] Firebase init failed:', e.message);
    return { ok: false, error: e.message };
  }
}
// Env-based config right away; database-stored config once Mongo is connected
initFirebase();
mongoose.connection.once('open', () => { if (!messaging) initFirebase(); });

function pushEnabled() {
  return !!messaging;
}
function firebaseStatus() {
  return { enabled: !!messaging, projectId: firebaseProject, error: firebaseError };
}

/** Sends a push to many tokens at once (admin broadcasts). Returns { sent, failed }. */
async function pushToTokens(tokens, { title, body = '', type = 'info', link = '' }) {
  if (!messaging || !tokens.length) return { sent: 0, failed: 0 };
  let sent = 0;
  let failed = 0;
  for (let i = 0; i < tokens.length; i += 500) {
    const r = await messaging.sendEachForMulticast({
      tokens: tokens.slice(i, i + 500),
      notification: { title, body },
      data: { type, link },
      android: { priority: 'high', notification: { channelId: 'ivora_alerts', sound: 'default', color: '#5B6BFF' } },
      apns: { payload: { aps: { sound: 'default', badge: 1 } } },
    });
    sent += r.successCount;
    failed += r.failureCount;
  }
  return { sent, failed };
}

/** Saves to the inbox and pushes to the user's phones (with sound). */
async function notify(user, { type = 'info', title, body = '', link = '' }) {
  await Notification.create({ user: user._id, type, title, body, link });
  if (!messaging || !user.notify || !user.fcmTokens?.length) return;
  try {
    const r = await messaging.sendEachForMulticast({
      tokens: user.fcmTokens,
      notification: { title, body },
      data: { type, link },
      android: {
        priority: 'high',
        notification: { channelId: 'ivora_alerts', sound: 'default', color: '#5B6BFF'},
      },
      apns: { payload: { aps: { sound: 'default', badge: 1 } } },
    });
    // Drop tokens Firebase says are dead
    const dead = r.responses
      .map((x, i) => (!x.success && /registration-token-not-registered|invalid-argument/.test(x.error?.code || '') ? user.fcmTokens[i] : null))
      .filter(Boolean);
    if (dead.length) await mongoose.model('User').updateOne({ _id: user._id }, { $pull: { fcmTokens: { $in: dead } } });
  } catch (e) {
    console.warn('[notify] push failed:', e.message);
  }
}

// ---- Daily reminders (7 PM IST): practise today / don't lose your streak ----
const REMINDERS = [
  ['Your English break is here ☕', '5 minutes with your tutor today keeps your progress going.'],
  ['Ivora is waiting for you 👋', 'Quick call? Let\'s practise one real-life conversation.'],
  ['New words are waiting 📚', 'Open today\'s lesson and learn 5 useful phrases.'],
];

/** Sends each learner one reminder a day at the time they picked (IST), unless they already practised. */
async function runDailyReminders() {
  if (require('./settings').settingsNow().reminders?.enabled === false) return 0;
  const now = new Date(Date.now() + 5.5 * 3600 * 1000); // IST clock
  const hour = now.getUTCHours();
  const minute = now.getUTCMinutes();
  const today = istDay();
  const User = mongoose.model('User');
  // Everyone whose reminder time has passed today (within the last 2 hours) and who hasn't been reminded yet
  const nowMin = hour * 60 + minute;
  const users = await User.find({
    onboarded: true,
    notify: { $ne: false },
    lastPracticeDay: { $ne: today },
    lastReminderDay: { $ne: today },
  })
    .select('name streak reminderHour reminderMinute fcmTokens notify tutorId nextOpener lastReminderDay')
    .limit(20000);
  let sent = 0;
  for (const u of users) {
    const at = (u.reminderHour ?? 19) * 60 + (u.reminderMinute ?? 0);
    if (nowMin < at || nowMin - at > 120) continue;
    const claimed = await User.updateOne({ _id: u._id, lastReminderDay: { $ne: today } }, { lastReminderDay: today });
    if (!claimed.modifiedCount) continue;
    const first = (u.name || '').split(' ')[0];
    let title;
    let body;
    if (u.streak > 0) {
      [title, body] = [`Don't lose your ${u.streak}-day streak 🔥`, `${first ? first + ', p' : 'P'}ractise for just 5 minutes before midnight to keep it.`];
    } else if (u.nextOpener) {
      [title, body] = ['Your tutor has a question for you 👋', u.nextOpener];
    } else {
      [title, body] = REMINDERS[(sent + new Date().getDate()) % REMINDERS.length];
    }
    await notify(u, { type: u.streak > 0 ? 'streak' : 'reminder', title, body, link: 'home' });
    sent++;
  }
  if (sent) console.log(`[notify] ${sent} daily reminders sent`);
  return sent;
}

function startScheduler() {
  const tick = () => runDailyReminders().catch((e) => console.warn('[notify] reminders', e.message));
  setInterval(tick, 5 * 60 * 1000);
  setTimeout(tick, 30 * 1000);
}

module.exports = { Notification, notify, pushEnabled, firebaseStatus, initFirebase, parseServiceAccount, pushToTokens, startScheduler, runDailyReminders };
