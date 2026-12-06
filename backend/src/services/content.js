// Admin-managed content: seeds sensible defaults the first time, keeps a fast in-memory copy of
// scenarios / voice modes / onboarding options, awards badges, validates coupons and runs scheduled pushes.
const mongoose = require('mongoose');
const C = require('../models/Content');
const { istDay } = require('../utils');

// ---------------------------------------------------------------- seeds
const SEED = {
  badges: [
    ['first_call', 'First words', 'Finish your first practice call', 'roleplay', 'calls', 1, 20],
    ['calls_10', 'Chatterbox', '10 practice calls', 'roleplay', 'calls', 10, 50],
    ['calls_50', 'Conversation pro', '50 practice calls', 'interview', 'calls', 50, 150],
    ['streak_3', 'On a roll', '3-day streak', 'streak', 'streak', 3, 20],
    ['streak_7', 'One whole week', '7-day streak', 'streak', 'streak', 7, 70],
    ['streak_30', 'Unstoppable', '30-day streak', 'streak', 'streak', 30, 300],
    ['minutes_60', 'One hour of English', '60 minutes spoken', 'minutes', 'minutes', 60, 50],
    ['minutes_300', 'Fluent habit', '300 minutes spoken', 'minutes', 'minutes', 300, 200],
    ['lesson_1', 'First lesson', 'Complete your first lesson', 'lessons', 'lessons', 1, 20],
    ['lesson_10', 'Bookworm', 'Complete 10 lessons', 'lessons', 'lessons', 10, 80],
    ['lesson_32', 'Course champion', 'Complete every lesson', 'trophy', 'lessons', 32, 500],
    ['words_25', 'Word collector', 'Save 25 words', 'vocabulary', 'words', 25, 40],
    ['words_100', 'Walking dictionary', 'Save 100 words', 'vocabulary', 'words', 100, 120],
    ['cert_1', 'Certified', 'Earn your first certificate', 'certificate', 'certificates', 1, 50],
    ['xp_1000', '1,000 XP', 'Earn 1,000 XP', 'xp', 'xp', 1000, 0],
    ['xp_5000', '5,000 XP', 'Earn 5,000 XP', 'xp', 'xp', 5000, 0],
    ['invite_1', 'Good friend', 'A friend joined and practised', 'premium', 'invites', 1, 30],
    ['challenge_7', 'Challenge accepted', 'Finish 7 daily challenges', 'target', 'challenges', 7, 70],
  ],
  faq: [
    ['Getting started', 'How does Ivora teach English?', 'You talk with an AI tutor on a video or voice call. The tutor listens, corrects gently and teaches you better ways to say things. Short lessons and quizzes help you practise every day.'],
    ['Getting started', 'Can I speak in Hindi?', 'Yes. If you get stuck, speak in Hindi or Hinglish — your tutor will tell you how to say it in English and ask you to repeat it.'],
    ['Getting started', 'Are the tutors real people?', 'No. Ivora, Meera, Arjun and Kabir are AI tutors. You can practise any time without feeling shy.'],
    ['Calls', 'The tutor cannot hear me', 'Allow microphone access for Ivora AI in your phone settings, use earphones in a quiet place, and check your internet.'],
    ['Calls', 'How many minutes can I talk each day?', 'Free learners get a few minutes every day. Premium members get much more — see the Premium screen for today\'s limits.'],
    ['Premium', 'How do I cancel or get a refund?', 'Premium plans are one-time payments and do not auto-renew. For refund questions, open Help → Contact us and we will reply quickly.'],
    ['Premium', 'Can I use a coupon code?', 'Yes. On the Premium screen tap "Have a coupon?" and enter your code before paying.'],
    ['Account', 'How do I delete my account?', 'Profile → Delete account. Your profile, progress and calls are deleted for good.'],
  ],
  pages: [
    ['about', 'About Ivora AI', '# About Ivora AI\nIvora AI helps anyone in India speak English with confidence — students, homemakers, professionals and kids.\n\n- Video and voice practice with friendly AI tutors\n- Short lessons at real-life places\n- Feedback after every call, in your language'],
    ['privacy', 'Privacy policy', '# Privacy policy\nWe collect your phone number, name and learning data to run Ivora AI. Call audio is processed by our AI partners to give you feedback and is not sold to anyone.\n\n- You can delete your account any time from Profile\n- Contact us from Help for any privacy question'],
    ['terms', 'Terms of use', '# Terms of use\nBy using Ivora AI you agree to use it for learning, to be respectful, and not to misuse the service. Tutors are AI and can make mistakes.'],
    ['refund', 'Refund policy', '# Refund policy\nPremium plans are one-time payments. If something went wrong with a payment, contact us from Help within 7 days and we will make it right.'],
  ],
  words: [
    ['Confident', 'Sure about yourself', 'आत्मविश्वासी', 'I feel confident when I practise every day.', 'KON-fi-dent'],
    ['Opportunity', 'A chance to do something', 'अवसर', 'This job is a great opportunity for me.', 'op-er-TOO-ni-tee'],
    ['Grateful', 'Thankful', 'आभारी', 'I am grateful for my family.', 'GRAYT-ful'],
    ['Improve', 'Get better', 'सुधारना', 'I want to improve my English.', 'im-PROOV'],
    ['Schedule', 'A plan of times', 'समय-सारणी', 'Let me check my schedule.', 'SHED-yool'],
    ['Patient', 'Calm while waiting', 'धैर्यवान', 'Please be patient with me.', 'PAY-shent'],
    ['Appreciate', 'Value something', 'सराहना करना', 'I appreciate your help.', 'a-PREE-shee-ayt'],
    ['Convenient', 'Easy and suitable', 'सुविधाजनक', 'Is 5 pm convenient for you?', 'kun-VEE-nee-ent'],
    ['Delicious', 'Very tasty', 'स्वादिष्ट', 'This biryani is delicious!', 'di-LISH-us'],
    ['Responsible', 'Taking care of duties', 'ज़िम्मेदार', 'She is a responsible student.', 'ri-SPON-si-bul'],
    ['Achieve', 'Reach a goal', 'हासिल करना', 'You can achieve anything with practice.', 'a-CHEEV'],
    ['Polite', 'Showing good manners', 'विनम्र', 'Always be polite with customers.', 'puh-LITE'],
    ['Recommend', 'Suggest something good', 'सिफ़ारिश करना', 'Can you recommend a good book?', 'rek-uh-MEND'],
    ['Comfortable', 'Feeling at ease', 'आरामदायक', 'I am comfortable speaking English now.', 'KUMF-ter-bul'],
  ],
  challenges: [
    ['Introduce yourself', 'Say this sentence clearly', 'Hello, my name is Ravi and I live in Delhi.', 'नमस्ते, मेरा नाम रवि है और मैं दिल्ली में रहता हूँ।'],
    ['Order food', 'You are at a restaurant', 'Could I have a cup of tea and a samosa, please?', 'क्या मुझे एक कप चाय और एक समोसा मिल सकता है?'],
    ['Ask for directions', 'You are lost in a new city', 'Excuse me, how do I get to the railway station?', 'माफ़ कीजिए, रेलवे स्टेशन कैसे जाऊँ?'],
    ['At the office', 'Tell your manager', 'I will finish the report by this evening.', 'मैं शाम तक रिपोर्ट पूरी कर दूँगा।'],
    ['Phone call', 'Answer a phone call politely', 'Hello, this is Priya speaking. How may I help you?', 'हेलो, मैं प्रिया बोल रही हूँ। मैं आपकी कैसे मदद कर सकती हूँ?'],
    ['At the doctor', 'Explain your problem', 'I have had a headache since yesterday morning.', 'मुझे कल सुबह से सिर दर्द है।'],
    ['Shopping', 'Ask about the price', 'How much does this cost? Can you give a discount?', 'यह कितने का है? क्या आप छूट दे सकते हैं?'],
  ],
  banners: [
    ['Talk like a phone call 🎙️', 'New voice chat for kids, homemakers & students', 'voice', '#2F6FE0', 'roleplay/daily'],
    ['Crack your next interview 💼', 'Practise with Arjun, our interview coach', 'scenario:job_interview', '#141632', 'roleplay/interview'],
    ['Invite friends, earn ₹', 'Your friend gets money in their wallet too', 'invite', '#8B1CFF', 'photo/goal_daily'],
  ],
  options: {
    language: ['Hindi', 'Marathi', 'Bengali', 'Tamil', 'Telugu', 'Gujarati', 'Punjabi', 'Kannada', 'Malayalam', 'Urdu', 'Odia', 'Nepali', 'Arabic'],
    goal: [['Daily conversation', '💬'], ['Job interview', '💼'], ['Office and career', '🏢'], ['Study abroad or IELTS', '🎓'], ['Travel', '✈️'], ['Confidence and fluency', '🔥']],
    interest: ['Cricket', 'Movies', 'Music', 'Tech', 'Business', 'Food', 'Travel', 'Fitness', 'Fashion', 'Gaming', 'News', 'Family'],
  },
  templates: [
    ['comeback', 'We miss you! 👋', 'Your tutor has a new question for you. 5 minutes today?', 'home'],
    ['offer', 'Special offer just for you 🎁', 'Get Premium at a lower price this week only.', 'premium'],
    ['new_lessons', 'New lessons are live 📘', 'Fresh real-life lessons are waiting in Learn.', 'learn'],
  ],
};

// Runs one at a time (two callers at start-up must not both insert the defaults).
let seedChain = Promise.resolve();
function seedIfEmpty() {
  seedChain = seedChain.then(doSeed, doSeed);
  return seedChain;
}

/** Removes accidental duplicates of seeded rows (keeps the oldest). */
async function dedupe(Model, keys, only = null) {
  const groups = await Model.aggregate([
    ...(only ? [{ $match: only }] : []),
    { $sort: { createdAt: 1 } },
    { $group: { _id: Object.fromEntries(keys.map((k) => [k, `$${k}`])), ids: { $push: '$_id' }, n: { $sum: 1 } } },
    { $match: { n: { $gt: 1 } } },
  ]);
  const extra = groups.flatMap((g) => g.ids.slice(1));
  if (extra.length) await Model.deleteMany({ _id: { $in: extra } });
  return extra.length;
}

async function doSeed() {
  if (mongoose.connection.readyState !== 1) return;
  const { scenarios: defScen } = require('./scenarios');
  const { audiences: defAud } = require('./audiences');
  const tasks = [
    [C.ScenarioDoc, () => defScen.map((s, i) => ({ key: s.id, title: s.title, subtitle: s.subtitle, emoji: s.emoji, level: s.level, brief: s.brief, order: i }))],
    [C.AudienceDoc, () => defAud.map((a, i) => ({ key: a.id, title: a.title, subtitle: a.subtitle, emoji: a.emoji, icon: a.icon, starters: a.starters, rules: a.rules, order: i }))],
    [C.Badge, () => SEED.badges.map(([key, title, description, icon, rule, threshold, xpReward], i) => ({ key, title, description, icon, rule, threshold, xpReward, order: i }))],
    [C.Faq, () => SEED.faq.map(([category, question, answer], i) => ({ category, question, answer, order: i }))],
    [C.Page, () => SEED.pages.map(([slug, title, body]) => ({ slug, title, body }))],
    [C.WordOfDay, () => SEED.words.map(([word, meaning, hindi, example, pronunciation]) => ({ word, meaning, hindi, example, pronunciation }))],
    [C.Challenge, () => SEED.challenges.map(([title, prompt, sentence, hint]) => ({ title, prompt, sentence, hint }))],
    [C.Banner, () => SEED.banners.map(([title, subtitle, link, color, image], i) => ({ title, subtitle, link, color, image, order: i }))],
    [
      C.OptionItem,
      () => [
        ...SEED.options.language.map((v, i) => ({ group: 'language', value: v, label: v, order: i })),
        ...SEED.options.goal.map(([v, e], i) => ({ group: 'goal', value: v, label: v, emoji: e, order: i })),
        ...SEED.options.interest.map((v, i) => ({ group: 'interest', value: v, label: v, order: i })),
      ],
    ],
    [C.NotifTemplate, () => SEED.templates.map(([key, title, body, link]) => ({ key, title, body, link }))],
    [require('../models/Quiz').QuizQuestion, () => require('./quizBank').seedDocs()],
  ];
  for (const [Model, make] of tasks) {
    try {
      if ((await Model.estimatedDocumentCount()) === 0) await Model.insertMany(make(), { ordered: false });
    } catch (e) {
      console.warn('[content] seed', Model.modelName, e.message);
    }
  }
  try {
    const removed = (
      await Promise.all([
        dedupe(C.ScenarioDoc, ['key']),
        dedupe(C.AudienceDoc, ['key']),
        dedupe(C.Badge, ['key']),
        dedupe(C.Page, ['slug']),
        dedupe(C.NotifTemplate, ['key']),
        // only the built-in rows: admins may add look-alike rows on purpose
        dedupe(C.Faq, ['question'], { question: { $in: SEED.faq.map((x) => x[1]) } }),
        dedupe(C.WordOfDay, ['word'], { word: { $in: SEED.words.map((x) => x[0]) } }),
        dedupe(C.Challenge, ['sentence'], { sentence: { $in: SEED.challenges.map((x) => x[2]) } }),
        dedupe(C.Banner, ['title'], { title: { $in: SEED.banners.map((x) => x[0]) } }),
        dedupe(C.OptionItem, ['group', 'value']),
      ])
    ).reduce((a, b) => a + b, 0);
    if (removed) console.log(`[content] removed ${removed} duplicate rows`);
  } catch (e) {
    console.warn('[content] dedupe', e.message);
  }
  await refresh();
}

// ---------------------------------------------------------------- cache
let cache = { scenarios: null, audiences: null, options: null, at: 0 };
async function refresh() {
  if (mongoose.connection.readyState !== 1) return;
  try {
    const [s, a, o] = await Promise.all([
      C.ScenarioDoc.find().sort({ order: 1, createdAt: 1 }).lean(),
      C.AudienceDoc.find().sort({ order: 1, createdAt: 1 }).lean(),
      C.OptionItem.find({ active: true }).sort({ order: 1, createdAt: 1 }).lean(),
    ]);
    cache = {
      scenarios: s.length ? s.map((x) => ({ id: x.key, title: x.title, subtitle: x.subtitle || '', emoji: x.emoji, level: x.level, brief: x.brief, image: x.image || '', premium: !!x.premium, active: x.active !== false })) : null,
      audiences: a.length ? a.map((x) => ({ id: x.key, title: x.title, subtitle: x.subtitle || '', emoji: x.emoji, icon: x.icon, starters: x.starters || [], rules: x.rules || [], active: x.active !== false })) : null,
      options: o.length ? groupOptions(o) : null,
      at: Date.now(),
    };
  } catch (e) {
    console.warn('[content] refresh', e.message);
  }
}
function groupOptions(items) {
  const g = { language: [], goal: [], interest: [], city: [] };
  for (const x of items) (g[x.group] || (g[x.group] = [])).push({ value: x.value, label: x.label || x.value, emoji: x.emoji || '' });
  return g;
}
setInterval(() => refresh().catch(() => {}), 30000).unref();
mongoose.connection.on('open', () => seedIfEmpty().catch((e) => console.warn('[content] seed', e.message)));
if (mongoose.connection.readyState === 1) seedIfEmpty().catch(() => {});

const cachedScenarios = () => cache.scenarios;
const cachedAudiences = () => cache.audiences;
function onboardingOptions() {
  if (cache.options) return cache.options;
  return {
    language: SEED.options.language.map((v) => ({ value: v, label: v, emoji: '' })),
    goal: SEED.options.goal.map(([v, e]) => ({ value: v, label: v, emoji: e })),
    interest: SEED.options.interest.map((v) => ({ value: v, label: v, emoji: '' })),
    city: [],
  };
}

// ---------------------------------------------------------------- badges
async function metricsFor(user) {
  const CallSession = require('../models/CallSession');
  const { Vocab } = require('../models/Vocab');
  const [calls, words, challenges] = await Promise.all([
    CallSession.countDocuments({ user: user._id, status: 'ended', durationSeconds: { $gt: 20 }, mode: { $ne: 'onboarding' } }),
    Vocab.countDocuments({ user: user._id }),
    C.ChallengeDone.countDocuments({ user: user._id }),
  ]);
  return {
    streak: Math.max(user.streak || 0, user.bestStreak || 0),
    xp: user.xp || 0,
    lessons: user.lessonsCompleted || 0,
    calls,
    minutes: Math.round((user.totalSeconds || 0) / 60),
    words,
    certificates: user.certificates || 0,
    invites: user.invitedCount || 0,
    challenges,
  };
}

/** Awards any badges the learner has newly earned. Returns the new ones. */
async function checkBadges(user) {
  try {
    const [badges, have] = await Promise.all([C.Badge.find({ active: true }).sort({ order: 1 }).lean(), C.UserBadge.find({ user: user._id }).select('key').lean()]);
    const owned = new Set(have.map((h) => h.key));
    const todo = badges.filter((b) => !owned.has(b.key));
    if (!todo.length) return [];
    const m = await metricsFor(user);
    const earned = [];
    for (const b of todo) {
      if ((m[b.rule] || 0) < b.threshold) continue;
      try {
        await C.UserBadge.create({ user: user._id, badge: b._id, key: b.key });
        earned.push(b);
      } catch {
        // already awarded concurrently
      }
    }
    if (earned.length) {
      const xp = earned.reduce((s, b) => s + (b.xpReward || 0), 0);
      const User = require('../models/User');
      if (xp) {
        const u = await User.findById(user._id);
        u.addXp(xp);
        await u.save();
      }
      const { notify } = require('./notify');
      for (const b of earned) {
        notify(user, { type: 'certificate', title: `New badge: ${b.title} 🏅`, body: `${b.description}${b.xpReward ? ` · +${b.xpReward} XP` : ''}`, link: 'badges' }).catch(() => {});
      }
    }
    return earned;
  } catch (e) {
    console.warn('[badges]', e.message);
    return [];
  }
}

async function badgesFor(user) {
  const [badges, have, m] = await Promise.all([
    C.Badge.find({ active: true }).sort({ order: 1 }).lean(),
    C.UserBadge.find({ user: user._id }).lean(),
    metricsFor(user),
  ]);
  const got = Object.fromEntries(have.map((h) => [h.key, h.createdAt]));
  return badges.map((b) => ({
    key: b.key,
    title: b.title,
    description: b.description,
    icon: b.icon,
    earned: !!got[b.key],
    earnedAt: got[b.key] || null,
    progress: Math.min(1, (m[b.rule] || 0) / (b.threshold || 1)),
    current: m[b.rule] || 0,
    threshold: b.threshold,
    xpReward: b.xpReward,
  }));
}

// ---------------------------------------------------------------- daily picks
function dayIndex(n) {
  const d = istDay();
  let h = 0;
  for (const ch of d) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return n ? h % n : 0;
}
async function wordOfDay(level) {
  const today = istDay();
  const dated = await C.WordOfDay.findOne({ active: true, date: today }).lean();
  if (dated) return dated;
  const pool = await C.WordOfDay.find({ active: true, $or: [{ date: { $in: [null, ''] } }, { date: { $exists: false } }], level: { $in: ['all', level] } }).sort({ createdAt: 1 }).lean();
  return pool.length ? pool[dayIndex(pool.length)] : null;
}
async function challengeOfDay(level) {
  const today = istDay();
  const dated = await C.Challenge.findOne({ active: true, date: today }).lean();
  if (dated) return dated;
  const pool = await C.Challenge.find({ active: true, $or: [{ date: { $in: [null, ''] } }, { date: { $exists: false } }], level: { $in: ['all', level] } }).sort({ createdAt: 1 }).lean();
  return pool.length ? pool[(dayIndex(pool.length) + 3) % pool.length] : null;
}

async function bannersFor(user) {
  const now = new Date();
  const isNew = Date.now() - new Date(user.createdAt).getTime() < 7 * 86400000;
  const aud = ['all', user.isPremium() ? 'premium' : 'free', ...(isNew ? ['new'] : [])];
  const list = await C.Banner.find({
    active: true,
    audience: { $in: aud },
    $and: [{ $or: [{ startAt: null }, { startAt: { $exists: false } }, { startAt: { $lte: now } }] }, { $or: [{ endAt: null }, { endAt: { $exists: false } }, { endAt: { $gte: now } }] }],
  })
    .sort({ order: 1, createdAt: -1 })
    .limit(8)
    .lean();
  return list.map((b) => ({ id: b._id, title: b.title, subtitle: b.subtitle || '', image: b.image || '', cta: b.cta || 'Open', link: b.link || '', color: b.color || '#5B6BFF' }));
}

// ---------------------------------------------------------------- coupons
/** Checks a coupon for a plan. Returns { coupon, discountRupees, finalRupees } or throws a user-facing Error. */
async function applyCoupon(user, code, plan) {
  const fail = (m) => Object.assign(new Error(m), { status: 400, expose: true });
  const c = await C.Coupon.findOne({ code: String(code || '').trim().toUpperCase() });
  const now = new Date();
  if (!c || !c.active) throw fail('This coupon code is not valid');
  if (c.startAt && c.startAt > now) throw fail('This coupon is not active yet');
  if (c.endAt && c.endAt < now) throw fail('This coupon has expired');
  if (c.plans?.length && !c.plans.includes(plan.id)) throw fail('This coupon does not work for this plan');
  if (c.maxUses && c.used >= c.maxUses) throw fail('This coupon has been fully used');
  if (c.perUser) {
    const mine = await C.CouponUse.countDocuments({ coupon: c._id, user: user._id });
    if (mine >= c.perUser) throw fail('You have already used this coupon');
  }
  const off = c.type === 'flat' ? c.value : Math.round((plan.price * c.value) / 100);
  const discountRupees = Math.max(0, Math.min(plan.price - 1, off));
  return { coupon: c, discountRupees, finalRupees: plan.price - discountRupees };
}
async function recordCouponUse(couponId, userId, orderId, discount) {
  if (!couponId) return;
  const exists = await C.CouponUse.exists({ coupon: couponId, user: userId, orderId });
  if (exists) return;
  await C.CouponUse.create({ coupon: couponId, user: userId, orderId, discount });
  await C.Coupon.updateOne({ _id: couponId }, { $inc: { used: 1 } });
}

// ---------------------------------------------------------------- scheduled pushes
async function runScheduledPushes() {
  const due = await C.ScheduledPush.find({ status: 'scheduled', sendAt: { $lte: new Date() } }).limit(20);
  for (const p of due) {
    try {
      const { sendBroadcast } = require('../routes/admin');
      await sendBroadcast({ title: p.title, body: p.body, link: p.link, segment: p.segment, city: p.city, createdBy: `schedule:${p.createdBy || ''}` });
      p.lastSentAt = new Date();
      if (p.repeat === 'daily') p.sendAt = new Date(p.sendAt.getTime() + 86400000);
      else if (p.repeat === 'weekly') p.sendAt = new Date(p.sendAt.getTime() + 7 * 86400000);
      else p.status = 'sent';
      await p.save();
    } catch (e) {
      console.warn('[scheduled push]', e.message);
    }
  }
  return due.length;
}
setInterval(() => runScheduledPushes().catch(() => {}), 60000).unref();

module.exports = {
  C, seedIfEmpty, refresh, cachedScenarios, cachedAudiences, onboardingOptions,
  checkBadges, badgesFor, wordOfDay, challengeOfDay, bannersFor, applyCoupon, recordCouponUse, runScheduledPushes,
};
