// End-to-end API test. Runs the real server (in-process) against MongoDB + Redis and the real
// OpenAI / Simli keys, walking through the whole learner journey. Used by CI before deploying.
//   MONGODB_URI=... REDIS_URL=... OPENAI_API_KEY=... SIMLI_API_KEY=... SIMLI_FACE_ID=... node scripts/e2e.js
process.env.OTP_DEV_MODE = 'true';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'e2e-secret';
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
let failed = 0;
async function step(name, fn) {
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
  await mongoose.connection.db.dropDatabase();
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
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
  await step('lesson content (AI generated)', async () => {
    lesson = await call('GET', `/api/learn/lessons/${path.next.id}`);
    assert(lesson.content.phrases.length >= 3 && lesson.content.quiz.length >= 4, 'thin content');
    return `${lesson.content.phrases.length} phrases, ${lesson.content.quiz.length} quiz items`;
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
  });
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
  });
  await step('complete lesson + quiz scoring', async () => {
    const answers = lesson.content.quiz.map((q, i) => (q.type === 'speak' ? { index: i, speechScore: 90 } : { index: i, choice: q.answer }));
    const r = await call('POST', `/api/learn/lessons/${path.next.id}/complete`, { answers });
    assert(r.passed && r.score >= 90, `score ${r.score}`);
    return `score=${r.score} xp=${r.xpEarned}`;
  });
  await step('certificate after a full unit', async () => {
    const unit = path.levels[0].units[0];
    let cert = null;
    for (const l of unit.lessons.slice(1)) {
      const c = await call('GET', `/api/learn/lessons/${l.id}`);
      const answers = c.content.quiz.map((q, i) => (q.type === 'speak' ? { index: i, speechScore: 80 } : { index: i, choice: q.answer }));
      const r = await call('POST', `/api/learn/lessons/${l.id}/complete`, { answers });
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
  });
  await step('in-call hint', async () => {
    const r = await call('POST', `/api/calls/${callId}/hint`, { tutorLine: 'What did you have for breakfast today?' });
    assert(r.hints.length > 0, 'no hints');
    return r.hints[0];
  });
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
  });
  await step('progress', async () => {
    const r = await call('GET', '/api/progress');
    assert(r.history.length === 1, 'history missing');
  });
  await step('tutors roster', async () => {
    const r = await call('GET', '/api/tutors');
    assert(r.tutors.length === 4, 'tutors missing');
    return r.tutors.map((t) => t.name).join(', ');
  });
  let welcomeId;
  await step('welcome call token (onboarding mode, Meera)', async () => {
    const r = await call('POST', '/api/calls/start', { mode: 'onboarding', tutorId: 'meera' });
    assert(r.mode === 'onboarding' && r.tutor.name === 'Meera' && r.openai.clientSecret, 'onboarding start failed');
    welcomeId = r.callId;
  });
  await step('welcome call saves profile', async () => {
    const r = await call('POST', `/api/calls/${welcomeId}/profile`, {
      name: 'Ravi', nativeLanguage: 'Hindi', level: 'elementary', goal: 'Job interview', interests: ['Cricket'], dailyGoalMinutes: 15,
    });
    assert(r.user.name === 'Ravi' && r.user.level === 'elementary' && r.user.onboarded, 'profile not saved');
    await call('POST', `/api/calls/${welcomeId}/end`, { durationSeconds: 60, transcript: [] });
  });
  await step('help call token (Arjun)', async () => {
    const r = await call('POST', '/api/calls/start', { mode: 'help', tutorId: 'arjun' });
    assert(r.tutor.name === 'Arjun', 'help start failed');
    await call('POST', `/api/calls/${r.callId}/end`, { durationSeconds: 30, transcript: [] });
  });
  await step('notifications inbox', async () => {
    const r = await call('GET', '/api/notifications');
    assert(r.items.length >= 2, `only ${r.items.length} notifications`);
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

  await step('delete account', async () => {
    await call('DELETE', '/api/me');
  });

  origLog('\n' + results.join('\n'));
  for (const r of results.filter((x) => x.startsWith('✘'))) origLog(`::error::${r}`);
  origLog(`::notice title=e2e::${results.join(' | ').replace(/\n/g, ' ')}`);
  server.close();
  await mongoose.disconnect();
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  origLog('::error::e2e crashed: ' + e.stack);
  process.exit(1);
});
