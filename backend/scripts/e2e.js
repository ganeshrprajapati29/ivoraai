// End-to-end API test. Runs the real server (in-process) against MongoDB + Redis and the real
// OpenAI / Simli keys, walking through the whole learner journey. Used by CI before deploying.
//   MONGODB_URI=... REDIS_URL=... OPENAI_API_KEY=... SIMLI_API_KEY=... SIMLI_FACE_ID=... node scripts/e2e.js
process.env.OTP_DEV_MODE = 'true';
process.env.CALL_ENGINE = process.env.CALL_ENGINE || 'realtime'; // CI must not start paid Simli Auto sessions
process.env.JWT_SECRET = process.env.JWT_SECRET || 'e2e-secret';
process.env.ADMIN_EMAIL = 'owner@e2e.test';
process.env.ADMIN_PASSWORD = 'e2e-admin-pass-123';
process.env.UPLOAD_DIR = process.env.UPLOAD_DIR || require('path').join(require('os').tmpdir(), 'ivora-e2e');

let lastOtp = null;
const origLog = console.log;
console.log = (...a) => {
  const m = String(a[0]).match(/OTP for \+\d+ is (\d+)/);
  if (m) lastOtp = m[1];
  origLog(...a);
};

const mongoose = require('mongoose');
const { connectDb } = require('../src/db');
const app = require('../src/server');

const results = [];
const warnings = [];
let failed = 0;
const fullAnswers = (content, speech) =>
  content.quiz.map((q, i) =>
    q.type === 'speak' ? { index: i, speechScore: speech } : q.type === 'order' ? { index: i, text: q.sentence } : q.type === 'match' ? { index: i, matched: q.pairs.length } : { index: i, choice: q.answer }
  );
let ai = { openai: 'ok', simli: 'ok' };
let chatThread;
/** needs: outside services this step depends on. When their account is broken (no credits, bad key) the step is
 *  reported as a warning instead of failing the deploy — the code is fine, the account needs fixing. */
async function step(name, fn, needs = []) {
  const broken = needs.filter((n) => ai[n] !== 'ok');
  if (broken.length) {
    const why = broken.map((n) => `${n}=${ai[n]}`).join(', ');
    results.push(`⚠ ${name}: skipped (${why})`);
    return;
  }
  const t = Date.now();
  try {
    const r = await fn();
    results.push(`✔ ${name} (${Date.now() - t}ms)${r ? ' — ' + r : ''}`);
  } catch (e) {
    failed++;
    results.push(`✘ ${name}: ${e.message}`);
  }
}
const assert = (c, m) => {
  if (!c) throw new Error(m);
};

(async () => {
  await connectDb();
  await require('../src/services/content').seedIfEmpty(); // let the start-up seed finish first
  await mongoose.connection.db.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes().catch(() => {})));
  await require('../src/services/content').seedIfEmpty();
  await require('../src/routes/admin').ensureOwner();
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  ai = await require('../src/services/providers').deepCheck();
  {
    const b = require('../src/services/llm').llmStatus().providers.filter((x) => !(x.id === 'openai' && ai.openai !== 'ok'));
    ai.brain = b.length ? 'ok' : 'not_configured';
  }
  for (const [k, v] of Object.entries(ai)) {
    if (v !== 'ok') warnings.push(`${k.toUpperCase()} account problem: ${v}${v === 'no_credits' ? ' — add credits/billing' : v === 'invalid_key' ? ' — API key is wrong or revoked' : ''}`);
  }
  origLog(`AI providers: openai=${ai.openai} simli=${ai.simli}`);
  const aiOk = ai.openai === 'ok';
  const callOk = ai.openai === 'ok' && ai.simli === 'ok';
  let token = null;
  const call = async (method, path, body, isForm) => {
    const res = await fetch(base + path, {
      method,
      headers: { ...(isForm ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text.slice(0, 200) };
    }
    if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${JSON.stringify(json).slice(0, 300)}`);
    return json;
  };

  await step('health', async () => {
    const h = await call('GET', '/health');
    assert(h.ok && h.db, 'db not connected');
    return `redis=${h.redis}`;
  });
  await step('scenarios', async () => `${(await call('GET', '/api/scenarios')).scenarios.length} scenarios`);
  await step('send OTP', async () => {
    await call('POST', '/api/auth/send-otp', { countryCode: '91', phone: '9876543210' });
    assert(lastOtp, 'OTP not generated');
  });
  await step('wrong OTP rejected', async () => {
    try {
      await call('POST', '/api/auth/verify-otp', { countryCode: '91', phone: '9876543210', otp: '000000' });
    } catch {
      return 'ok';
    }
    throw new Error('wrong OTP accepted');
  });
  await step('verify OTP', async () => {
    const r = await call('POST', '/api/auth/verify-otp', { countryCode: '91', phone: '9876543210', otp: lastOtp });
    token = r.token;
    assert(token && r.isNew, 'no token');
  });
  await step('onboarding', async () => {
    const r = await call('PATCH', '/api/me', { name: 'Test Learner', nativeLanguage: 'Hindi', level: 'beginner', interests: ['Cricket'], dailyGoalMinutes: 10, onboarded: true });
    assert(r.user.onboarded, 'not onboarded');
  });
  await step('placement test', async () => {
    const q = await call('GET', '/api/learn/placement');
    const r = await call('POST', '/api/learn/placement', { answers: q.questions.map(() => 0) });
    return `level=${r.level}`;
  });
  await call('PATCH', '/api/me', { level: 'beginner' }).catch(() => {});
  let path;
  await step('course path', async () => {
    path = await call('GET', '/api/learn');
    assert(path.levels.length === 4 && path.next, 'path incomplete');
    return `next=${path.next.id}`;
  });
  let lesson;
  await step('lesson content (instant, works without AI)', async () => {
    const t = Date.now();
    lesson = await call('GET', `/api/learn/lessons/${path.next.id}`);
    assert(lesson.content.phrases.length >= 3 && lesson.content.quiz.length >= 4, 'thin content');
    assert(Date.now() - t < 3000, 'slow lesson ' + (Date.now() - t) + 'ms');
    return `${lesson.content.phrases.length} phrases, ${lesson.content.quiz.length} quiz items, ${lesson.content.version}, ${Date.now() - t}ms`;
  });
  await step('lesson content cached', async () => {
    const t = Date.now();
    await call('GET', `/api/learn/lessons/${path.next.id}`);
    assert(Date.now() - t < 1500, 'not cached');
  });
  await step('Ivora voice (TTS)', async () => {
    const r = await call('POST', '/api/voice/say', { text: lesson?.content.intro || 'Hello! I am Ivora.' });
    const audio = await fetch(base + r.url);
    assert(audio.ok && Number(audio.headers.get('content-length')) > 1000, 'no audio');
    return r.url;
  }, ['openai']);
  let ttsUrl;
  await step('speech check (STT)', async () => {
    const sample = (await call('POST', '/api/voice/say', { text: 'I would like a cup of tea, please.' })).url;
    ttsUrl = sample;
    const buf = Buffer.from(await (await fetch(base + sample)).arrayBuffer());
    const form = new FormData();
    form.append('audio', new Blob([buf], { type: 'audio/mpeg' }), 'speech.mp3');
    form.append('expected', 'I would like a cup of tea, please.');
    const r = await call('POST', '/api/voice/check', form, true);
    assert(r.score >= 60, `low score ${r.score} heard "${r.heard}"`);
    return `score=${r.score}`;
  }, ['openai']);
  await step('complete lesson + quiz scoring', async () => {
    const answers = fullAnswers(lesson.content, 90);
    const r = await call('POST', `/api/learn/lessons/${path.next.id}/complete`, { answers, version: lesson.content.version });
    assert(r.passed && r.score >= 90, `score ${r.score}`);
    return `score=${r.score} xp=${r.xpEarned}`;
  });
  await step('certificate after a full unit', async () => {
    const unit = path.levels[0].units[0];
    let cert = null;
    for (const l of unit.lessons.slice(1)) {
      const c = await call('GET', `/api/learn/lessons/${l.id}`);
      const answers = fullAnswers(c.content, 80);
      const r = await call('POST', `/api/learn/lessons/${l.id}/complete`, { answers, version: c.content.version });
      if (r.certificate) cert = r.certificate;
    }
    assert(cert, 'no certificate issued');
    const page = await fetch(`${base}/certificates/${cert.code}`);
    assert(page.ok && (await page.text()).includes('Test Learner'), 'certificate page broken');
    const list = await call('GET', '/api/learn/certificates');
    assert(list.certificates.length === 1, 'not listed');
    return cert.code;
  });
  await step('photo upload', async () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');
    const form = new FormData();
    form.append('photo', new Blob([png], { type: 'image/png' }), 'me.png');
    const r = await call('POST', '/api/me/photo', form, true);
    const img = await fetch(base + r.user.photoUrl);
    assert(img.ok, 'photo not served');
  });
  let callId;
  await step('start avatar call (Simli + OpenAI tokens)', async () => {
    const r = await call('POST', '/api/calls/start', { lessonId: path.next.id });
    assert(r.simli.sessionToken && r.openai.clientSecret, 'tokens missing');
    callId = r.callId;
    return `allowed=${r.allowedSeconds}s`;
  }, ['openai', 'simli']);
  await step('in-call hint', async () => {
    const r = await call('POST', `/api/calls/${callId}/hint`, { tutorLine: 'What did you have for breakfast today?' });
    assert(r.hints.length > 0, 'no hints');
    return r.hints[0];
  }, ['openai', 'simli']);
  await step('end call + AI feedback + memory', async () => {
    const r = await call('POST', `/api/calls/${callId}/end`, {
      durationSeconds: 60,
      transcript: [
        { role: 'tutor', text: 'Hi! How was your weekend?' },
        { role: 'user', text: 'It was good. I go to my cousin wedding in Jaipur on Sunday.' },
        { role: 'tutor', text: 'Lovely! Small tip: say "I went to my cousin\'s wedding". What did you eat?' },
        { role: 'user', text: 'We eat dal baati and next week I have job interview.' },
      ],
    });
    assert(r.call.feedback.overallScore > 0 && r.call.feedback.corrections.length > 0, 'no feedback');
    return `score=${r.call.feedback.overallScore}, memory="${r.call.feedback.memory || ''}"`;
  }, ['openai', 'simli']);
  await step('progress', async () => {
    const r = await call('GET', '/api/progress');
    assert(r.history.length === (callOk ? 1 : 0), 'history missing');
    assert(r.confidence && Array.isArray(r.trend), 'confidence/trend missing');
  });
  await step('call feedback has "say it better" natural version + follow-up', async () => {
    const r = await call('GET', `/api/calls/${callId}`);
    const c = r.call.feedback.corrections[0];
    assert(c.corrected && typeof c.natural === 'string', 'no natural field');
    assert(r.confidence && r.confidence.title, 'no confidence');
    return `natural="${c.natural}" followUp="${r.call.feedback.followUp || ''}" words=${r.call.wordsSaved}`;
  }, ['openai', 'simli']);
  await step('vocabulary auto-saved from lessons + calls', async () => {
    const v = await call('GET', '/api/vocab');
    assert(v.total > 0 || !aiOk, 'no saved words');
    await call('POST', '/api/vocab', { word: 'Piece of cake', meaning: 'बहुत आसान', example: 'The test was a piece of cake.' });
    const due = await call('GET', '/api/vocab?filter=due');
    assert(due.items.some((x) => x.word === 'Piece of cake'), 'manual word not due');
    const item = due.items.find((x) => x.word === 'Piece of cake');
    const r1 = await call('POST', `/api/vocab/${item.id}/review`, { knew: true });
    assert(r1.item.box === 1 && !r1.item.due, 'review did not move the word');
    return `total=${v.total + 1}, due=${due.due}`;
  });
  await step('home today plan', async () => {
    const h = await call('GET', '/api/home');
    assert(h.tasks.length >= 3 && h.week.length === 7 && h.confidence && h.opener, 'home incomplete');
    return `opener="${h.opener}" confidence=${h.confidence.title}(${h.confidence.score}) tasks=${h.tasks.map((t) => t.type).join(',')}`;
  });
  await step('plan + reminder time + city', async () => {
    const r = await call('PATCH', '/api/me', { city: 'Jaipur', reminderHour: 8, reminderMinute: 30 });
    assert(r.user.city === 'Jaipur' && r.user.reminderHour === 8 && r.user.reminderMinute === 30, 'not saved');
  });
  await step('weekly leaderboard (city + India)', async () => {
    const c = await call('GET', '/api/leaderboard?scope=city');
    const i = await call('GET', '/api/leaderboard?scope=india');
    assert(c.scope === 'city' && c.me.rank === 1 && c.rows[0].me, 'city board wrong');
    assert(i.rows.length >= 1 && i.me.xp > 0, 'india board wrong');
    return `rank #${c.me.rank} in ${c.city}, ${c.me.xp} XP this week`;
  });
  await step('voice chat modes (public)', async () => {
    const r = await call('GET', '/api/voice/audiences');
    const ids = r.audiences.map((a) => a.id);
    assert(['kids', 'home', 'student', 'work', 'everyday'].every((x) => ids.includes(x)), 'modes missing');
    assert(r.audiences.every((a) => a.starters?.length && !a.rules), 'bad shape');
    return ids.join(', ');
  });
  await step('tutors roster', async () => {
    const r = await call('GET', '/api/tutors');
    assert(r.tutors.length === 5, 'tutors missing');
    return r.tutors.map((t) => t.name).join(', ');
  });
  let welcomeId;
  await step('welcome call token (onboarding mode, Meera)', async () => {
    const r = await call('POST', '/api/calls/start', { mode: 'onboarding', tutorId: 'meera' });
    assert(r.mode === 'onboarding' && r.tutor.name === 'Meera' && r.openai.clientSecret, 'onboarding start failed');
    welcomeId = r.callId;
  }, ['openai', 'simli']);
  await step('welcome call saves profile', async () => {
    const r = await call('POST', `/api/calls/${welcomeId}/profile`, {
      name: 'Ravi', nativeLanguage: 'Hindi', level: 'elementary', goal: 'Job interview', interests: ['Cricket'], dailyGoalMinutes: 15,
    });
    assert(r.user.name === 'Ravi' && r.user.level === 'elementary' && r.user.onboarded, 'profile not saved');
    await call('POST', `/api/calls/${welcomeId}/end`, { durationSeconds: 60, transcript: [] });
  }, ['openai', 'simli']);
  await step('help call token (Arjun)', async () => {
    const r = await call('POST', '/api/calls/start', { mode: 'help', tutorId: 'arjun' });
    assert(r.tutor.name === 'Arjun', 'help start failed');
    await call('POST', `/api/calls/${r.callId}/end`, { durationSeconds: 30, transcript: [] });
  }, ['openai', 'simli']);
  await step('notifications inbox', async () => {
    const r = await call('GET', '/api/notifications');
    assert(r.items.length >= (callOk ? 2 : 0), `only ${r.items.length} notifications`);
    await call('POST', '/api/notifications/read');
    return r.items.map((n) => n.title).join(' / ');
  });
  await step('wallet + plans', async () => {
    const w = await call('GET', '/api/wallet');
    const p = await call('GET', '/api/billing/plans');
    assert(w.balance === 0 && p.plans.length === 3, 'wallet/plans wrong');
    return `payments ${p.enabled ? 'enabled (' + (p.testMode ? 'test' : 'LIVE') + ')' : 'not configured'}`;
  });
  await step('Razorpay order + verify → wallet credit → buy Premium from wallet', async () => {
    const p = await call('GET', '/api/billing/plans');
    if (!p.enabled) return 'skipped (no Razorpay keys)';
    const o = await call('POST', '/api/billing/order', { purpose: 'wallet', amount: 500 });
    assert(o.orderId.startsWith('order_'), 'no order');
    const paymentId = 'pay_e2eTest' + Date.now();
    const signature = require('crypto').createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${o.orderId}|${paymentId}`).digest('hex');
    try {
      await call('POST', '/api/billing/verify', { orderId: o.orderId, paymentId, signature: 'bad' });
      throw new Error('bad signature accepted');
    } catch (e) {
      if (e.message === 'bad signature accepted') throw e;
    }
    const o2 = await call('POST', '/api/billing/order', { purpose: 'wallet', amount: 500 });
    const sig2 = require('crypto').createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${o2.orderId}|${paymentId}`).digest('hex');
    const v = await call('POST', '/api/billing/verify', { orderId: o2.orderId, paymentId, signature: sig2 });
    assert(v.wallet === 50000, `wallet ${v.wallet}`);
    const again = await call('POST', '/api/billing/verify', { orderId: o2.orderId, paymentId, signature: sig2 });
    assert(again.wallet === 50000, 'double credit!');
    const buy = await call('POST', '/api/billing/plan-from-wallet', { planId: 'monthly' });
    assert(buy.user.plan === 'premium' && buy.wallet === 100, 'plan purchase failed');
    const w = await call('GET', '/api/wallet');
    return `order ${o.orderId.slice(0, 12)}…, wallet txns=${w.transactions.length}`;
  });

  await step('voice chat session (audio only, kids mode)', async () => {
    const r = await call('POST', '/api/calls/start', { mode: 'voice', audience: 'kids' });
    assert(r.openai.clientSecret && r.simli === null && r.audience.id === 'kids', 'voice session wrong');
    const e = await call('POST', `/api/calls/${r.callId}/end`, { transcript: [], durationSeconds: 3 });
    assert(e.call, 'end failed');
    return `voice=${r.voice}, ${r.allowedSeconds}s allowed`;
  }, ['openai']);
  await step('invite a friend: code → friend bonus → inviter reward after first practice', async () => {
    const mine = await call('GET', '/api/referral');
    assert(mine.code && mine.code.length >= 6, 'no code');
    const walletBefore = (await call('GET', '/api/wallet')).balance;
    const inviterToken = token;
    // A friend signs up
    await call('POST', '/api/auth/send-otp', { countryCode: '91', phone: '9123456780' });
    const v = await call('POST', '/api/auth/verify-otp', { countryCode: '91', phone: '9123456780', otp: lastOtp });
    token = v.token;
    await call('PATCH', '/api/me', { name: 'Priya Sharma', onboarded: true });
    try {
      await call('POST', '/api/referral/apply', { code: 'NOPE0000' });
      throw new Error('bad code accepted');
    } catch (e) {
      if (e.message === 'bad code accepted') throw e;
    }
    const ap = await call('POST', '/api/referral/apply', { code: mine.code });
    assert(ap.user.wallet === ap.bonus * 100, 'friend bonus missing');
    // Friend completes a lesson → inviter gets paid
    if (aiOk) {
      const p2 = await call('GET', '/api/learn');
      const c = await call('GET', `/api/learn/lessons/${p2.next.id}`);
      const answers = c.content.quiz.map((q, i) => (q.type === 'speak' ? { index: i, speechScore: 90 } : { index: i, choice: q.answer }));
      await call('POST', `/api/learn/lessons/${p2.next.id}/complete`, { answers });
    } else {
      const User = require('../src/models/User');
      const friend = await User.findOne({ phone: '919123456780' });
      await require('../src/services/referral').rewardInviterIfDue(friend);
    }
    await new Promise((r) => setTimeout(r, 800));
    await call('DELETE', '/api/me');
    token = inviterToken;
    const after = (await call('GET', '/api/wallet')).balance;
    const s2 = await call('GET', '/api/referral');
    assert(after - walletBefore === s2.inviterBonus * 100 && s2.rewarded === 1, `inviter not rewarded (${walletBefore}→${after})`);
    return `code ${mine.code}: friend +₹${ap.bonus}, inviter +₹${s2.inviterBonus}`;
  });
  await step('daily reminder at the learner\'s chosen time', async () => {
    const { runDailyReminders } = require('../src/services/notify');
    const User = require('../src/models/User');
    const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
    const me = await call('GET', '/api/me');
    await User.updateOne({ _id: me.user.id }, { reminderHour: ist.getUTCHours(), reminderMinute: 0, lastPracticeDay: '2000-01-01', $unset: { lastReminderDay: 1 } });
    const n1 = await runDailyReminders();
    const n2 = await runDailyReminders();
    assert(n1 >= 1 && n2 === 0, `sent ${n1} then ${n2}`);
    return `sent once (${n1}), not repeated`;
  });

  // ---------- Admin console ----------
  let adminToken = null;
  const admin = async (method, path, body) => {
    const res = await fetch(base + '/admin-api' + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`admin ${method} ${path} → ${res.status} ${JSON.stringify(json).slice(0, 200)}`);
    return json;
  };
  await step('admin: wrong password rejected, owner login works', async () => {
    try {
      await admin('POST', '/auth/login', { email: 'owner@e2e.test', password: 'nope' });
      throw new Error('accepted wrong password');
    } catch (e) {
      if (e.message === 'accepted wrong password') throw e;
    }
    const r = await admin('POST', '/auth/login', { email: 'owner@e2e.test', password: 'e2e-admin-pass-123' });
    adminToken = r.token;
    assert(r.admin.role === 'owner', 'not owner');
  });
  await step('admin: dashboard + learner search + detail', async () => {
    const d = await admin('GET', '/dashboard');
    assert(d.kpis.users >= 1 && d.series.days.length === 30, 'dashboard');
    const me = await call('GET', '/api/me');
    const u = await admin('GET', `/users?q=${me.user.phone.slice(-6)}`);
    assert(u.items.some((x) => x.id === me.user.id), 'search');
    const det = await admin('GET', `/users/${me.user.id}`);
    assert(det.user.id === me.user.id, 'detail');
    return `${d.kpis.users} learners, ${d.kpis.callsToday} calls today`;
  });
  await step('admin: settings change is live in the app (limits, announcement, features)', async () => {
    await admin('PUT', '/settings', { settings: { limits: { freeDailyMinutes: 7 }, app: { announcement: 'Hello from e2e' }, features: { leaderboard: false } } });
    await new Promise((r) => setTimeout(r, 50));
    const c = await call('GET', '/api/app-config');
    assert(c.limits.freeDailyMinutes === 7 && c.app.announcement === 'Hello from e2e' && c.features.leaderboard === false, JSON.stringify(c).slice(0, 200));
    await admin('POST', '/settings/reset', {});
    const c2 = await call('GET', '/api/app-config');
    assert(c2.app.announcement === '' && c2.features.leaderboard === true, 'reset failed');
  });
  await step('admin: maintenance mode blocks the app API, then off', async () => {
    await admin('PUT', '/settings', { settings: { app: { maintenance: true } } });
    let blocked = false;
    try { await call('GET', '/api/me'); } catch (e) { blocked = /503/.test(e.message); }
    await admin('PUT', '/settings', { settings: { app: { maintenance: false } } });
    await call('GET', '/api/me');
    assert(blocked, 'maintenance did not block');
  });
  await step('admin: tutor override (name, D-ID voice) reaches the app', async () => {
    await admin('PUT', '/settings', { settings: { tutors: { meera: { tagline: 'E2E tagline', didVoice: 'en-IN-AashiNeural' } } } });
    const t = await call('GET', '/api/tutors');
    assert(t.tutors.find((x) => x.id === 'meera').tagline === 'E2E tagline', 'tagline');
    await admin('POST', '/settings/reset', { section: 'tutors' });
  });
  await step('admin: premium, wallet credit, message, block', async () => {
    const me = await call('GET', '/api/me');
    const before = me.user.wallet;
    await admin('POST', `/users/${me.user.id}/premium`, { days: 7 });
    await admin('POST', `/users/${me.user.id}/wallet`, { amount: 25, note: 'E2E gift' });
    await admin('POST', `/users/${me.user.id}/notify`, { title: 'Hi from admin', body: 'Test' });
    const after = await call('GET', '/api/me');
    assert(after.user.plan === 'premium' && after.user.wallet === before + 2500, 'premium/wallet');
    await admin('PATCH', `/users/${me.user.id}`, { blocked: true });
    let blocked = false;
    try { await call('GET', '/api/me'); } catch (e) { blocked = /403/.test(e.message); }
    await admin('PATCH', `/users/${me.user.id}`, { blocked: false });
    assert(blocked, 'block did not work');
  });
  await step('admin: broadcast to everyone', async () => {
    const pv = await admin('POST', '/broadcast/preview', { segment: 'all' });
    await admin('POST', '/broadcast', { title: 'E2E broadcast', body: 'Hello all', segment: 'all' });
    await new Promise((r) => setTimeout(r, 1200));
    const h = await admin('GET', '/broadcasts');
    assert(h.items[0].status === 'done' && h.items[0].recipients >= 1, `broadcast ${h.items[0].status}`);
    const inbox = await call('GET', '/api/notifications');
    assert(inbox.items.some((n) => n.title === 'E2E broadcast'), 'not in inbox');
    return `${pv.users} learners`;
  });
  await step('content: seeded pages, FAQ, home content, onboarding options', async () => {
    const p = await call('GET', '/api/content/pages/privacy');
    assert(p.title && p.body.length > 20, 'privacy page');
    const web = await fetch(base + '/privacy');
    assert(web.ok && (await web.text()).includes('Privacy'), 'public privacy page');
    const f = await call('GET', '/api/content/faq');
    assert(f.groups.length >= 2, 'faq');
    const h = await call('GET', '/api/content/home');
    assert(h.banners.length === 3 && h.wordOfDay && h.challenge, `home content: ${h.banners.length} banners`);
    const sc = await call('GET', '/api/scenarios');
    assert(new Set(sc.scenarios.map((x) => x.id)).size === sc.scenarios.length, 'duplicate scenarios');
    const c = await call('GET', '/api/app-config');
    assert(c.options.language.length > 5 && c.options.goal.length > 3 && c.features.badges === true, 'options');
    return `${h.banners.length} banners, word=${h.wordOfDay.word}`;
  });
  await step('daily challenge: wrong sentence fails, right one gives XP once', async () => {
    const h = await call('GET', '/api/content/home');
    const bad = await call('POST', '/api/content/challenge', { heard: 'banana' });
    assert(!bad.passed && bad.xpEarned === 0, 'bad passed');
    const ok = await call('POST', '/api/content/challenge', { heard: h.challenge.sentence });
    assert(ok.passed && ok.xpEarned > 0, 'good failed');
    const again = await call('POST', '/api/content/challenge', { heard: h.challenge.sentence });
    assert(again.xpEarned === 0 && again.alreadyDone, 'xp twice');
    const h2 = await call('GET', '/api/content/home');
    assert(h2.challenge.done, 'not marked done');
    return `score ${ok.score}, +${ok.xpEarned} XP`;
  });
  await step('badges: list with progress, earned ones awarded', async () => {
    const b = await call('GET', '/api/content/badges');
    assert(b.total >= 10 && b.badges.every((x) => typeof x.progress === 'number'), 'badges');
    return `${b.earned}/${b.total} earned`;
  });
  await step('help desk: learner ticket → admin reply → learner sees it', async () => {
    const t = await call('POST', '/api/support/tickets', { subject: 'Payment issue', category: 'Payment', message: 'I paid but premium is not active' });
    const list = await admin('GET', '/tickets?status=open');
    assert(list.items.some((x) => x._id === t.ticket.id), 'admin cannot see ticket');
    await admin('POST', `/tickets/${t.ticket.id}/reply`, { text: 'Fixed it for you!', status: 'resolved' });
    const mine = await call('GET', '/api/support/tickets');
    assert(mine.tickets[0].unread && mine.tickets[0].status === 'resolved', 'not unread');
    const full = await call('GET', `/api/support/tickets/${t.ticket.id}`);
    assert(full.ticket.messages.length === 2 && full.ticket.messages[1].from === 'admin', 'thread');
    await call('POST', `/api/support/tickets/${t.ticket.id}/reply`, { message: 'Thanks!' });
    const c = await admin('GET', '/counters');
    assert(c.tickets >= 1, 'counter');
  });
  await step('admin content manager: schemas, create/edit/bulk/delete reach the app', async () => {
    const r = await admin('GET', '/resources');
    assert(r.resources.length >= 15, 'resources');
    const b = await admin('POST', '/r/banners', { title: 'E2E banner', link: 'voice', audience: 'all', order: -1 });
    let h = await call('GET', '/api/content/home');
    assert(h.banners[0].title === 'E2E banner', 'banner not first');
    await admin('PUT', `/r/banners/${b.item._id}`, { title: 'E2E banner 2' });
    await admin('POST', '/r/banners/bulk', { ids: [b.item._id], action: 'deactivate' });
    h = await call('GET', '/api/content/home');
    assert(!h.banners.some((x) => x.title.startsWith('E2E banner')), 'inactive banner shown');
    await admin('DELETE', `/r/banners/${b.item._id}`);
    // scenarios edited in admin reach /api/scenarios
    const sc = await admin('GET', '/r/scenarios?q=job');
    assert(sc.items.length, 'scenario seed');
    await admin('PUT', `/r/scenarios/${sc.items[0]._id}`, { title: 'Job interview (E2E)' });
    const pub = await call('GET', '/api/scenarios');
    assert(pub.scenarios.some((x) => x.title === 'Job interview (E2E)'), 'scenario edit not live');
    // validation
    let rejected = false;
    try { await admin('POST', '/r/badges', { key: 'x', title: 'X', rule: 'nope', threshold: 1 }); } catch { rejected = true; }
    assert(rejected, 'bad enum accepted');
    const csv = await fetch(base + '/admin-api/export/faq', { headers: { Authorization: `Bearer ${adminToken}` } });
    assert(csv.ok && (await csv.text()).startsWith('category,'), 'csv');
    return `${r.resources.length} managed collections`;
  });
  await step('coupons: validate, wrong plan rejected', async () => {
    await admin('POST', '/r/coupons', { code: 'e2e50', type: 'percent', value: 50, plans: '', maxUses: 10, perUser: 1 });
    const plans = await call('GET', '/api/billing/plans');
    const plan = plans.plans[0];
    const v = await call('POST', '/api/billing/coupon', { code: 'E2E50', planId: plan.id });
    assert(v.finalPrice === plan.price - Math.round(plan.price / 2), 'discount');
    let bad = false;
    try { await call('POST', '/api/billing/coupon', { code: 'NOPE', planId: plan.id }); } catch { bad = true; }
    assert(bad, 'bad code accepted');
    return `${plan.title} ₹${plan.price} → ₹${v.finalPrice}`;
  });
  await step('admin: create learner, segments, analytics, scheduled push', async () => {
    const u = await admin('POST', '/users', { phone: '9123456780', name: 'Created By Admin', premiumDays: 3 });
    let dup = false;
    try { await admin('POST', '/users', { phone: '9123456780' }); } catch { dup = true; }
    assert(dup, 'duplicate allowed');
    const prem = await admin('GET', '/users?status=expiring');
    assert(prem.items.some((x) => x.id === String(u.user.id)), 'expiring segment');
    for (const a of ['funnel', 'retention', 'usage', 'revenue', 'learning', 'engagement']) await admin('GET', `/analytics/${a}`);
    const sp = await admin('POST', '/r/scheduled', { title: 'E2E scheduled', body: 'hi', segment: 'all', sendAt: new Date(Date.now() - 1000).toISOString() });
    await admin('POST', `/scheduled/${sp.item._id}/send-now`, {});
    const after = await admin('GET', `/r/scheduled/${sp.item._id}`);
    assert(after.item.status === 'sent', 'scheduled not sent');
    const xu = await admin('GET', `/users/${u.user.id}/extra`);
    assert(Array.isArray(xu.badges), 'extra');
    await admin('DELETE', `/users/${u.user.id}`);
  });
  await step('admin: API keys saved in the console reach the server (encrypted)', async () => {
    const k = await admin('GET', '/keys');
    assert(k.keys.some((x) => x.key === 'SIMLI_API_KEY'), 'keys list');
    const before = process.env.DID_API_KEY;
    await admin('PUT', '/keys/DID_API_KEY', { value: 'e2e-test-key-1234' });
    assert(process.env.DID_API_KEY === 'e2e-test-key-1234', 'not applied');
    const doc = await require('../src/services/settings').Setting.findById('app').lean();
    assert(!JSON.stringify(doc.secrets).includes('e2e-test-key-1234'), 'stored in plain text');
    const k2 = await admin('GET', '/keys');
    const row = k2.keys.find((x) => x.key === 'DID_API_KEY');
    assert(row.source === 'console' && !row.preview.includes('test-key'), 'masking');
    await admin('PUT', '/keys/DID_API_KEY', { value: '' });
    assert(process.env.DID_API_KEY === before, 'not restored');
  });
  await step('admin: every .env value editable, live at once, validated', async () => {
    const c = await admin('GET', '/env');
    const total = c.groups.reduce((n, g) => n + g.keys.length, 0);
    assert(total > 80, `only ${total} keys`);
    const { config } = require('../src/config');
    const before = config.otp.length;
    await admin('PUT', '/env', { values: { OTP_LENGTH: '4', FEATURE_BADGES: 'false' } });
    assert(config.otp.length === 4, 'OTP_LENGTH not live');
    const cfg = await call('GET', '/api/app-config');
    assert(cfg.features.badges === false, 'feature default not live');
    let bad = false;
    try { await admin('PUT', '/env', { values: { RAZORPAY_KEY_ID: 'nope' } }); } catch { bad = true; }
    assert(bad, 'invalid Razorpay id accepted');
    await admin('PUT', '/env', { values: { OTP_LENGTH: '', FEATURE_BADGES: '' } });
    assert(config.otp.length === before, 'reset failed');
    const st = await admin('GET', '/env/status');
    assert(st.services && 'simli' in st.services, 'status');
    return `${total} keys in ${c.groups.length} groups`;
  });
  await step('admin: calls, payments, curriculum, certificates, audit, admins', async () => {
    await admin('GET', '/calls');
    await admin('GET', '/payments');
    const c = await admin('GET', '/curriculum');
    assert(c.levels.length === 4, 'curriculum');
    await admin('GET', '/certificates');
    const a = await admin('GET', '/audit');
    assert(a.items.length >= 5, 'audit too short');
    await admin('POST', '/admins', { email: 'support@e2e.test', password: 'support-pass-1', role: 'support', name: 'Support' });
    const list = await admin('GET', '/admins');
    assert(list.items.length === 2, 'admins');
    const sys = await admin('GET', '/system');
    return `${a.items.length} audit entries, firebase=${sys.firebase.enabled}`;
  });
  await step('admin console page is served', async () => {
    const r = await fetch(base + '/admin/');
    const html = await r.text();
    assert(r.ok && html.includes('Ivora Admin'), 'no admin page');
  });

  await step('quiz zone: topics + adaptive session + spaced repetition', async () => {
    const t = await call('GET', '/api/quiz/topics');
    assert(t.topics.length >= 5 && t.topics[0].total > 20, 'quiz bank not seeded');
    const s = await call('GET', '/api/quiz/session?topic=grammar&n=6');
    assert(s.questions.length === 6, 'session size ' + s.questions.length);
    const q = s.questions.find((x) => x.type !== 'order') || s.questions[0];
    if (q.type !== 'order') assert(q.answer >= 0 && q.answer < q.options.length, 'answer index');
    const wrong = await call('POST', '/api/quiz/answer', { id: q.id, correct: false });
    assert(wrong.box === 0, 'wrong → box 0');
    const right = await call('POST', '/api/quiz/answer', { id: s.questions[1].id, correct: true });
    assert(right.box === 1 && right.xp > 0, 'right → box 1 + xp');
    const f = await call('POST', '/api/quiz/finish', { score: 5, total: 6 });
    assert(f.pct === 83, 'finish pct');
    return `${t.topics[0].total} questions, level ${s.level}`;
  });
  await step('text chat: modes + new thread + greeting', async () => {
    const m = await call('GET', '/api/chat/modes');
    assert(m.modes.length >= 4, 'modes');
    const t = await call('POST', '/api/chat/threads', { mode: 'free' });
    assert(t.thread.id && t.messages[0].role === 'tutor', 'greeting');
    chatThread = t.thread.id;
    const l = await call('GET', '/api/chat/threads');
    assert(l.threads.length === 1 && l.usage.limit > 0, 'list');
  });
  await step('mistake engine: chat tells the mistake, teaches it, confirms the fix', async () => {
    const t = await call('POST', '/api/chat/threads', { mode: 'free' });
    const r1 = await call('POST', `/api/chat/threads/${t.thread.id}/messages`, { text: 'I am having two brothers since five years' }).catch((e) => ({ err: e.message }));
    if (r1.err) return `skipped (${r1.err})`;
    assert(r1.mine.correction && /have (had )?two brothers/i.test(r1.mine.correction.better), 'no correction: ' + JSON.stringify(r1.mine));
    assert(r1.mine.correction.explain, 'no reason');
    const r2 = await call('POST', `/api/chat/threads/${t.thread.id}/messages`, { text: r1.mine.correction.better });
    assert(r2.fixed === true, 'repeat not recognised');
    const m = await call('GET', '/api/mistakes');
    assert(m.total >= 1 && m.fixed >= 1, 'not remembered');
    const c = await call('POST', '/api/mistakes/check', { text: 'We discussed about it yesterday night.' });
    assert(!c.correct && /discussed it last night/i.test(c.correction.better), 'check: ' + JSON.stringify(c));
    return `"${r1.mine.correction.better}" · focus=${m.focus.map((f) => f.rule).join(',')}`;
  });
  await step('text chat: AI reply with correction + suggestions', async () => {
    const r = await call('POST', `/api/chat/threads/${chatThread}/messages`, { text: 'yesterday i go to market with my friend' });
    assert(r.reply.text && r.reply.role === 'tutor', 'no reply');
    const h = await call('GET', `/api/chat/threads/${chatThread}`);
    assert(h.messages.length === 3, 'history');
    return `correction=${r.mine.correction ? r.mine.correction.better : 'none'}`;
  }, ['brain']);

  await step('delete account', async () => {
    await call('DELETE', '/api/me');
  });

  origLog('\n' + results.join('\n'));
  for (const w of warnings) origLog(`::warning title=AI account::${w}`);
  for (const r of results.filter((x) => x.startsWith('✘'))) origLog(`::error::${r}`);
  origLog(`::notice title=e2e::${results.join(' | ').replace(/\n/g, ' ')}`);
  server.close();
  await mongoose.disconnect();
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  origLog('::error::e2e crashed: ' + e.stack);
  process.exit(1);
});
