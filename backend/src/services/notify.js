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

let messaging = null;
function initFirebase() {
  const b64 = process.env.FIREBASE_SERVICE_ACCOUNT_B64;
  if (!b64) return;
  try {
    const admin = require('firebase-admin');
    const sa = JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
    admin.initializeApp({ credential: admin.credential.cert(sa) });
    messaging = admin.messaging();
    console.log('[notify] Firebase push enabled for', sa.project_id);
  } catch (e) {
    console.error('[notify] Firebase init failed:', e.message);
  }
}
initFirebase();

function pushEnabled() {
  return !!messaging;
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

async function runDailyReminders() {
  const now = new Date(Date.now() + 5.5 * 3600 * 1000); // IST
  if (now.getUTCHours() !== 19) return;
  const today = istDay();
  const lockKey = `reminders:${today}`;
  if ((await cache.hit(lockKey, 86400)) > 1) return; // once per day across restarts
  const User = mongoose.model('User');
  const users = await User.find({ onboarded: true, notify: { $ne: false }, lastPracticeDay: { $ne: today } }).limit(5000);
  let i = 0;
  for (const u of users) {
    const [title, body] =
      u.streak > 0
        ? [`Don't lose your ${u.streak}-day streak 🔥`, 'Practise for just 5 minutes before midnight to keep it.']
        : REMINDERS[(i++ + new Date().getDate()) % REMINDERS.length];
    await notify(u, { type: u.streak > 0 ? 'streak' : 'reminder', title, body, link: 'home' });
  }
  console.log(`[notify] daily reminders sent to ${users.length} learners`);
}

function startScheduler() {
  setInterval(() => runDailyReminders().catch((e) => console.warn('[notify] reminders', e.message)), 10 * 60 * 1000);
}

module.exports = { Notification, notify, pushEnabled, startScheduler, runDailyReminders };
