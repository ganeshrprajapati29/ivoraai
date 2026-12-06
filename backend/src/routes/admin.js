// Admin panel API (/admin-api). Everything an operator needs: users, calls, money, learning content,
// certificates, notifications, tutors & AI, plans, settings, Firebase, admins and an audit log.
const express = require('express');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const { config } = require('../config');
const { asyncH, istDay } = require('../utils');
const { Admin, AuditLog, Broadcast } = require('../models/Admin');
const User = require('../models/User');
const CallSession = require('../models/CallSession');
const { LessonProgress, Certificate } = require('../models/Learning');
const { Payment, WalletTxn } = require('../models/Billing');
const { Vocab } = require('../models/Vocab');
const notifyMod = require('../services/notify');
const settingsMod = require('../services/settings');
const tutorsMod = require('../services/tutors');
const providers = require('../services/providers');
const { levels } = require('../services/curriculum');
const { allScenarios } = require('../services/scenarios');
const { publicAudiences } = require('../services/audiences');
const cache = require('../cache');

const router = express.Router();
const SECRET = () => `${config.jwtSecret || 'dev'}::admin`;
const ROLES = { owner: 4, admin: 3, editor: 2, support: 1 };
const fail = (status, msg) => Object.assign(new Error(msg), { status, expose: true });
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---------- First owner from .env ----------
async function ensureOwner() {
  if (mongoose.connection.readyState !== 1) return;
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  if (!email || password.length < 8) return;
  const existing = await Admin.findOne({ email });
  if (existing) {
    // The .env password wins until the owner changes it in the console (or always with ADMIN_RESET_PASSWORD=true)
    const force = String(process.env.ADMIN_RESET_PASSWORD).toLowerCase() === 'true';
    if (force || (!existing.passwordChangedAt && !existing.checkPassword(password))) {
      existing.setPassword(password);
      existing.role = 'owner';
      existing.active = true;
      existing.tokenVersion += 1;
      await existing.save();
      console.log('[admin] owner password set from .env');
    }
    return;
  }
  const a = new Admin({ email, name: process.env.ADMIN_NAME || 'Owner', role: 'owner' });
  a.setPassword(password);
  await a.save();
  console.log('[admin] owner account created for', email);
}
mongoose.connection.on('open', () => ensureOwner().catch((e) => console.warn('[admin] owner', e.message)));
if (mongoose.connection.readyState === 1) ensureOwner().catch(() => {});

// ---------- Auth ----------
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });

router.post(
  '/auth/login',
  loginLimiter,
  asyncH(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const a = await Admin.findOne({ email });
    if (!a || !a.active || !a.checkPassword(req.body?.password || '')) throw fail(401, 'Wrong email or password');
    a.lastLoginAt = new Date();
    await a.save();
    await audit(req, a, 'login', a.email);
    const token = jwt.sign({ sub: String(a._id), v: a.tokenVersion, role: a.role }, SECRET(), { expiresIn: '12h' });
    res.json({ token, admin: a.toPublic() });
  })
);

async function requireAdmin(req, res, next) {
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Login required' });
    const p = jwt.verify(token, SECRET());
    const a = await Admin.findById(p.sub);
    if (!a || !a.active || a.tokenVersion !== p.v) return res.status(401).json({ error: 'Session expired' });
    req.admin = a;
    next();
  } catch {
    res.status(401).json({ error: 'Session expired' });
  }
}
const need = (role) => (req, res, next) =>
  ROLES[req.admin.role] >= ROLES[role] ? next() : res.status(403).json({ error: `Needs ${role} access` });

async function audit(req, admin, action, target, details) {
  try {
    await AuditLog.create({ admin: admin?._id, adminEmail: admin?.email, action, target: String(target || ''), details, ip: req.ip });
  } catch {}
}

router.use(requireAdmin);

router.get('/me', (req, res) => res.json({ admin: req.admin.toPublic() }));
router.post(
  '/me/password',
  asyncH(async (req, res) => {
    const { current, next: nw } = req.body || {};
    if (!req.admin.checkPassword(current || '')) throw fail(400, 'Current password is wrong');
    if (String(nw || '').length < 8) throw fail(400, 'New password must be at least 8 characters');
    req.admin.setPassword(nw);
    req.admin.passwordChangedAt = new Date();
    req.admin.tokenVersion += 1;
    await req.admin.save();
    await audit(req, req.admin, 'password.change', req.admin.email);
    res.json({ ok: true });
  })
);

// ---------- Dashboard ----------
const dayStartIST = (d = new Date()) => new Date(new Date(`${istDay(d)}T00:00:00Z`).getTime() - 5.5 * 3600 * 1000);

router.get(
  '/dashboard',
  asyncH(async (req, res) => {
    const today = dayStartIST();
    const d7 = new Date(Date.now() - 7 * 86400000);
    const d30 = new Date(Date.now() - 30 * 86400000);
    const now = new Date();
    const [
      users, newToday, new7, active1, active7, premium, onboarded,
      callsToday, minutesTodayAgg, calls7, revenueTodayAgg, revenue30Agg, lessons7, certs, vocab, pushUsers,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ createdAt: { $gte: today } }),
      User.countDocuments({ createdAt: { $gte: d7 } }),
      User.countDocuments({ lastSeenAt: { $gte: new Date(Date.now() - 86400000) } }),
      User.countDocuments({ lastSeenAt: { $gte: d7 } }),
      User.countDocuments({ plan: 'premium', $or: [{ premiumUntil: null }, { premiumUntil: { $gt: now } }] }),
      User.countDocuments({ onboarded: true }),
      CallSession.countDocuments({ createdAt: { $gte: today } }),
      CallSession.aggregate([{ $match: { createdAt: { $gte: today } } }, { $group: { _id: null, s: { $sum: '$durationSeconds' } } }]),
      CallSession.countDocuments({ createdAt: { $gte: d7 } }),
      Payment.aggregate([{ $match: { status: 'paid', paidAt: { $gte: today } } }, { $group: { _id: null, s: { $sum: '$amount' } } }]),
      Payment.aggregate([{ $match: { status: 'paid', paidAt: { $gte: d30 } } }, { $group: { _id: null, s: { $sum: '$amount' } } }]),
      LessonProgress.countDocuments({ status: 'completed', completedAt: { $gte: d7 } }),
      Certificate.countDocuments({ revoked: { $ne: true } }),
      Vocab.countDocuments(),
      User.countDocuments({ 'fcmTokens.0': { $exists: true } }),
    ]);

    // 30-day series (IST days)
    const tz = '+05:30';
    const series = async (Model, match, dateField, sumField) =>
      Model.aggregate([
        { $match: { ...match, [dateField]: { $gte: d30 } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: `$${dateField}`, timezone: tz } },
            v: sumField ? { $sum: `$${sumField}` } : { $sum: 1 },
          },
        },
      ]);
    const [sSignups, sCalls, sMinutes, sRevenue] = await Promise.all([
      series(User, {}, 'createdAt'),
      series(CallSession, {}, 'createdAt'),
      series(CallSession, {}, 'createdAt', 'durationSeconds'),
      series(Payment, { status: 'paid' }, 'paidAt', 'amount'),
    ]);
    const days = [];
    for (let i = 29; i >= 0; i--) days.push(istDay(new Date(Date.now() - i * 86400000)));
    const pick = (arr, f = (x) => x) => days.map((d) => f(arr.find((x) => x._id === d)?.v || 0));

    const [modes, topScenarios, levelsAgg, tutorsAgg, cities] = await Promise.all([
      CallSession.aggregate([{ $match: { createdAt: { $gte: d30 } } }, { $group: { _id: '$mode', n: { $sum: 1 } } }]),
      CallSession.aggregate([{ $match: { createdAt: { $gte: d30 } } }, { $group: { _id: '$scenarioId', n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 8 }]),
      User.aggregate([{ $group: { _id: '$level', n: { $sum: 1 } } }]),
      User.aggregate([{ $group: { _id: '$tutorId', n: { $sum: 1 } } }]),
      User.aggregate([{ $match: { city: { $nin: [null, ''] } } }, { $group: { _id: '$city', n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 8 }]),
    ]);

    res.json({
      kpis: {
        users, newToday, new7, active1, active7, premium, onboarded,
        callsToday, minutesToday: Math.round((minutesTodayAgg[0]?.s || 0) / 60), calls7,
        revenueToday: (revenueTodayAgg[0]?.s || 0) / 100, revenue30: (revenue30Agg[0]?.s || 0) / 100,
        lessons7, certificates: certs, vocab, pushUsers,
      },
      series: {
        days,
        signups: pick(sSignups),
        calls: pick(sCalls),
        minutes: pick(sMinutes, (v) => Math.round(v / 60)),
        revenue: pick(sRevenue, (v) => v / 100),
      },
      breakdown: {
        modes: modes.map((m) => ({ k: m._id || 'talk', n: m.n })),
        scenarios: topScenarios.map((m) => ({ k: m._id, n: m.n })),
        levels: levelsAgg.map((m) => ({ k: m._id, n: m.n })),
        tutors: tutorsAgg.map((m) => ({ k: m._id, n: m.n })),
        cities: cities.map((m) => ({ k: m._id, n: m.n })),
      },
      health: {
        ...providers.status(),
        push: notifyMod.firebaseStatus(),
        payments: !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
        redis: cache.status(),
        db: mongoose.connection.readyState === 1,
      },
    });
  })
);

// ---------- Users ----------
router.get(
  '/users',
  asyncH(async (req, res) => {
    const { q = '', plan = '', level = '', status = '', sort = '-createdAt' } = req.query;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Number(req.query.limit) || 25);
    const f = {};
    if (q) {
      const rx = new RegExp(esc(q), 'i');
      f.$or = [{ name: rx }, { phone: rx }, { city: rx }, { referralCode: rx }];
      if (mongoose.isValidObjectId(q)) f.$or.push({ _id: q });
    }
    if (plan === 'premium') Object.assign(f, { plan: 'premium', $and: [{ $or: [{ premiumUntil: null }, { premiumUntil: { $gt: new Date() } }] }] });
    if (plan === 'free') f.$nor = [{ plan: 'premium', premiumUntil: { $gt: new Date() } }];
    if (level) f.level = level;
    if (status === 'blocked') f.blocked = true;
    if (status === 'inactive') f.lastSeenAt = { $lt: new Date(Date.now() - 7 * 86400000) };
    if (status === 'not_onboarded') f.onboarded = { $ne: true };
    if (status === 'new7') f.createdAt = { $gte: new Date(Date.now() - 7 * 86400000) };
    if (status === 'active7') f.lastSeenAt = { $gte: new Date(Date.now() - 7 * 86400000) };
    if (status === 'expiring') Object.assign(f, { plan: 'premium', premiumUntil: { $gt: new Date(), $lt: new Date(Date.now() + 7 * 86400000) } });
    if (status === 'wallet') f.walletBalance = { $gt: 0 };
    if (status === 'streak7') f.streak = { $gte: 7 };
    if (status === 'no_push') f['fcmTokens.0'] = { $exists: false };
    if (req.query.city) f.city = new RegExp(`^${esc(req.query.city)}$`, 'i');
    const sortObj = { [sort.replace('-', '')]: sort.startsWith('-') ? -1 : 1 };
    const [items, total] = await Promise.all([
      User.find(f).sort(sortObj).skip((page - 1) * limit).limit(limit),
      User.countDocuments(f),
    ]);
    res.json({
      total,
      page,
      pages: Math.ceil(total / limit),
      items: items.map((u) => ({
        ...u.toPublic(),
        blocked: !!u.blocked,
        lastSeenAt: u.lastSeenAt,
        createdAt: u.createdAt,
        fcm: (u.fcmTokens || []).length,
      })),
    });
  })
);

router.get(
  '/users/export.csv',
  need('admin'),
  asyncH(async (req, res) => {
    const users = await User.find().sort({ createdAt: -1 }).limit(100000).lean();
    const cols = ['_id', 'name', 'phone', 'city', 'level', 'goal', 'nativeLanguage', 'plan', 'premiumUntil', 'xp', 'streak', 'totalSeconds', 'walletBalance', 'createdAt', 'lastSeenAt'];
    const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="ivora-users.csv"');
    res.send([cols.join(','), ...users.map((u) => cols.map((c) => cell(c === 'walletBalance' ? (u[c] || 0) / 100 : u[c])).join(','))].join('\n'));
    await audit(req, req.admin, 'users.export', `${users.length} users`);
  })
);

router.get(
  '/users/:id',
  asyncH(async (req, res) => {
    const u = await User.findById(req.params.id);
    if (!u) throw fail(404, 'User not found');
    const [calls, payments, txns, certs, progress, vocabCount, notes] = await Promise.all([
      CallSession.find({ user: u._id }).sort({ createdAt: -1 }).limit(30).select('scenarioId mode tutorId audience durationSeconds status feedback.overallScore createdAt').lean(),
      Payment.find({ user: u._id }).sort({ createdAt: -1 }).limit(30).lean(),
      WalletTxn.find({ user: u._id }).sort({ createdAt: -1 }).limit(30).lean(),
      Certificate.find({ user: u._id }).sort({ issuedAt: -1 }).lean(),
      LessonProgress.find({ user: u._id }).lean(),
      Vocab.countDocuments({ user: u._id }),
      notifyMod.Notification.find({ user: u._id }).sort({ createdAt: -1 }).limit(20).lean(),
    ]);
    res.json({
      user: { ...u.toPublic(), blocked: !!u.blocked, adminNote: u.adminNote || '', lastSeenAt: u.lastSeenAt, createdAt: u.createdAt, fcm: (u.fcmTokens || []).length, interests: u.interests, usage: u.usage },
      calls,
      payments,
      txns,
      certificates: certs,
      lessons: { completed: progress.filter((p) => p.status === 'completed').length, started: progress.length },
      vocab: vocabCount,
      notifications: notes,
    });
  })
);

router.patch(
  '/users/:id',
  need('support'),
  asyncH(async (req, res) => {
    const u = await User.findById(req.params.id);
    if (!u) throw fail(404, 'User not found');
    const b = req.body || {};
    const changed = {};
    const set = (k, v) => { u[k] = v; changed[k] = v; };
    if (typeof b.name === 'string') set('name', b.name.trim().slice(0, 60));
    if (['beginner', 'elementary', 'intermediate', 'advanced'].includes(b.level)) set('level', b.level);
    if (tutorsMod.tutorIds.includes(b.tutorId)) set('tutorId', b.tutorId);
    if (typeof b.city === 'string') set('city', b.city.trim().slice(0, 40));
    if (typeof b.blocked === 'boolean') set('blocked', b.blocked);
    if (typeof b.adminNote === 'string') set('adminNote', b.adminNote.slice(0, 2000));
    if ([5, 10, 15, 20, 30].includes(Number(b.dailyGoalMinutes))) set('dailyGoalMinutes', Number(b.dailyGoalMinutes));
    if (typeof b.notify === 'boolean') set('notify', b.notify);
    await u.save();
    await audit(req, req.admin, 'user.update', u._id, changed);
    res.json({ ok: true, user: u.toPublic() });
  })
);

router.post(
  '/users/:id/premium',
  need('admin'),
  asyncH(async (req, res) => {
    const u = await User.findById(req.params.id);
    if (!u) throw fail(404, 'User not found');
    const days = Number(req.body?.days);
    if (days === 0) {
      u.plan = 'free';
      u.premiumUntil = null;
    } else {
      if (!Number.isFinite(days) || days < 1 || days > 3650) throw fail(400, 'Days must be 1–3650 (0 to remove Premium)');
      const base = u.premiumUntil && u.premiumUntil > new Date() ? u.premiumUntil : new Date();
      u.plan = 'premium';
      u.premiumUntil = new Date(base.getTime() + days * 86400000);
      notifyMod.notify(u, { type: 'payment', title: 'Premium activated ✨', body: `You have Ivora Premium for ${days} more days.`, link: 'home' }).catch(() => {});
    }
    await u.save();
    await audit(req, req.admin, 'user.premium', u._id, { days });
    res.json({ ok: true, user: u.toPublic() });
  })
);

router.post(
  '/users/:id/wallet',
  need('admin'),
  asyncH(async (req, res) => {
    const { changeWallet } = require('./billing');
    const rupees = Number(req.body?.amount);
    if (!Number.isFinite(rupees) || rupees === 0 || Math.abs(rupees) > 100000) throw fail(400, 'Amount must be between -100000 and 100000 (not 0)');
    const note = String(req.body?.note || (rupees > 0 ? 'Credit from Ivora team' : 'Adjustment by Ivora team')).slice(0, 80);
    const u = await changeWallet(req.params.id, Math.round(rupees * 100), note, `admin:${req.admin.email}`);
    if (!u) throw fail(400, 'Not enough balance for this debit');
    if (rupees > 0) notifyMod.notify(u, { type: 'payment', title: `₹${rupees} added to your wallet`, body: note, link: 'wallet' }).catch(() => {});
    await audit(req, req.admin, 'user.wallet', req.params.id, { rupees, note });
    res.json({ ok: true, wallet: u.walletBalance });
  })
);

router.post(
  '/users/:id/notify',
  need('support'),
  asyncH(async (req, res) => {
    const u = await User.findById(req.params.id);
    if (!u) throw fail(404, 'User not found');
    const title = String(req.body?.title || '').trim().slice(0, 80);
    if (!title) throw fail(400, 'Title is required');
    await notifyMod.notify(u, { type: 'info', title, body: String(req.body?.body || '').slice(0, 300), link: String(req.body?.link || '') });
    await audit(req, req.admin, 'user.notify', u._id, { title });
    res.json({ ok: true });
  })
);

router.post(
  '/users/:id/reset-usage',
  need('support'),
  asyncH(async (req, res) => {
    await User.updateOne({ _id: req.params.id }, { $set: { 'usage.seconds': 0 } });
    await audit(req, req.admin, 'user.reset_usage', req.params.id);
    res.json({ ok: true });
  })
);

router.delete(
  '/users/:id',
  need('admin'),
  asyncH(async (req, res) => {
    const u = await User.findById(req.params.id);
    if (!u) throw fail(404, 'User not found');
    await Promise.all([
      CallSession.deleteMany({ user: u._id }),
      LessonProgress.deleteMany({ user: u._id }),
      Vocab.deleteMany({ user: u._id }),
      notifyMod.Notification.deleteMany({ user: u._id }),
      ...['UserBadge', 'ChallengeDone', 'Ticket'].map((m) => require('../models/Content')[m].deleteMany({ user: u._id })),
    ]);
    await User.deleteOne({ _id: u._id });
    await audit(req, req.admin, 'user.delete', u._id, { phone: u.phone, name: u.name });
    res.json({ ok: true });
  })
);

// ---------- Calls ----------
router.get(
  '/calls',
  asyncH(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Number(req.query.limit) || 25);
    const f = {};
    if (req.query.mode) f.mode = req.query.mode;
    if (req.query.user && mongoose.isValidObjectId(req.query.user)) f.user = req.query.user;
    if (req.query.tutor) f.tutorId = req.query.tutor;
    const [items, total] = await Promise.all([
      CallSession.find(f).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
        .select('user scenarioId lessonId mode tutorId audience durationSeconds status feedback.overallScore createdAt')
        .populate('user', 'name phone').lean(),
      CallSession.countDocuments(f),
    ]);
    res.json({ total, page, pages: Math.ceil(total / limit), items });
  })
);
router.get(
  '/calls/:id',
  asyncH(async (req, res) => {
    const c = await CallSession.findById(req.params.id).populate('user', 'name phone level').lean();
    if (!c) throw fail(404, 'Call not found');
    res.json({ call: c });
  })
);

// ---------- Money ----------
router.get(
  '/payments',
  need('support'),
  asyncH(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Number(req.query.limit) || 25);
    const f = req.query.status ? { status: req.query.status } : {};
    const [items, total, sum] = await Promise.all([
      Payment.find(f).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('user', 'name phone').lean(),
      Payment.countDocuments(f),
      Payment.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: '$purpose', s: { $sum: '$amount' }, n: { $sum: 1 } } }]),
    ]);
    res.json({ total, page, pages: Math.ceil(total / limit), items, totals: sum.map((x) => ({ purpose: x._id, amount: x.s / 100, count: x.n })) });
  })
);
router.get(
  '/wallet-txns',
  need('support'),
  asyncH(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Number(req.query.limit) || 25);
    const [items, total] = await Promise.all([
      WalletTxn.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('user', 'name phone').lean(),
      WalletTxn.countDocuments(),
    ]);
    res.json({ total, page, pages: Math.ceil(total / limit), items });
  })
);

// ---------- Learning ----------
router.get(
  '/curriculum',
  asyncH(async (req, res) => {
    const stats = await LessonProgress.aggregate([
      { $group: { _id: '$lessonId', started: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } }, avg: { $avg: '$bestScore' } } },
    ]);
    const st = Object.fromEntries(stats.map((s) => [s._id, s]));
    const LessonContent = mongoose.model('LessonContent');
    const contents = await LessonContent.find().select('key updatedAt').lean();
    res.json({
      levels: levels.map((lv) => ({
        id: lv.id,
        title: lv.title,
        units: lv.units.map((u) => ({
          id: u.id,
          title: u.title,
          area: u.area,
          emoji: u.emoji,
          lessons: u.lessons.map((l) => ({
            id: l.id,
            title: l.title,
            place: l.place,
            emoji: l.emoji,
            goal: l.goal,
            grammar: l.grammar,
            started: st[l.id]?.started || 0,
            completed: st[l.id]?.completed || 0,
            avgScore: Math.round(st[l.id]?.avg || 0),
            languages: contents.filter((c) => c.key.startsWith(`${l.id}|`)).map((c) => c.key.split('|')[1]),
          })),
        })),
      })),
    });
  })
);
router.get(
  '/lessons/:id/content',
  asyncH(async (req, res) => {
    const { getLessonContent } = require('../services/lessonContent');
    const r = await getLessonContent(req.params.id, req.query.lang || 'Hindi');
    res.json(r);
  })
);
router.put(
  '/lessons/:id/content',
  need('editor'),
  asyncH(async (req, res) => {
    const lang = String(req.body?.lang || 'Hindi');
    const content = req.body?.content;
    if (!content || !Array.isArray(content.quiz) || !Array.isArray(content.phrases)) throw fail(400, 'Content needs phrases[] and quiz[]');
    const LessonContent = mongoose.model('LessonContent');
    const doc = await LessonContent.findOne({ key: new RegExp(`^${esc(req.params.id)}\\|${esc(lang)}\\|`) }).sort({ updatedAt: -1 });
    const key = doc?.key || `${req.params.id}|${lang}|v2`;
    await LessonContent.updateOne({ key }, { key, data: { ...content, version: key.split('|')[2] } }, { upsert: true });
    await cache.del(`lesson:${key}`);
    await audit(req, req.admin, 'lesson.edit', `${req.params.id} (${lang})`);
    res.json({ ok: true });
  })
);
router.post(
  '/lessons/:id/regenerate',
  need('editor'),
  asyncH(async (req, res) => {
    const lang = String(req.body?.lang || 'Hindi');
    const LessonContent = mongoose.model('LessonContent');
    const docs = await LessonContent.find({ key: new RegExp(`^${esc(req.params.id)}\\|${esc(lang)}\\|`) }).select('key').lean();
    for (const d of docs) await cache.del(`lesson:${d.key}`);
    await LessonContent.deleteMany({ key: { $in: docs.map((d) => d.key) } });
    const { getLessonContent } = require('../services/lessonContent');
    const r = await getLessonContent(req.params.id, lang);
    await audit(req, req.admin, 'lesson.regenerate', `${req.params.id} (${lang})`);
    res.json(r);
  })
);

// ---------- Certificates ----------
router.get(
  '/certificates',
  asyncH(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Number(req.query.limit) || 25);
    const f = req.query.q ? { $or: [{ code: new RegExp(esc(req.query.q), 'i') }, { learnerName: new RegExp(esc(req.query.q), 'i') }] } : {};
    const [items, total] = await Promise.all([
      Certificate.find(f).sort({ issuedAt: -1 }).skip((page - 1) * limit).limit(limit).populate('user', 'name phone').lean(),
      Certificate.countDocuments(f),
    ]);
    res.json({ total, page, pages: Math.ceil(total / limit), items, publicBase: config.publicBaseUrl });
  })
);
router.post(
  '/certificates/:code/revoke',
  need('admin'),
  asyncH(async (req, res) => {
    const revoke = req.body?.revoke !== false;
    const c = await Certificate.findOneAndUpdate(
      { code: String(req.params.code).toUpperCase() },
      { revoked: revoke, revokedReason: revoke ? String(req.body?.reason || '').slice(0, 200) : '' },
      { new: true }
    );
    if (!c) throw fail(404, 'Certificate not found');
    await audit(req, req.admin, revoke ? 'certificate.revoke' : 'certificate.restore', c.code);
    res.json({ ok: true, certificate: c });
  })
);

// ---------- Notifications ----------
function segmentFilter(segment, city) {
  const now = new Date();
  switch (segment) {
    case 'premium':
      return { plan: 'premium', $or: [{ premiumUntil: null }, { premiumUntil: { $gt: now } }] };
    case 'free':
      return { $nor: [{ plan: 'premium', premiumUntil: { $gt: now } }] };
    case 'inactive7':
      return { lastSeenAt: { $lt: new Date(Date.now() - 7 * 86400000) } };
    case 'new7':
      return { createdAt: { $gte: new Date(Date.now() - 7 * 86400000) } };
    case 'not_onboarded':
      return { onboarded: { $ne: true } };
    case 'city':
      return { city: new RegExp(`^${esc(city || '')}$`, 'i') };
    default:
      return {};
  }
}
// Creates a Broadcast and sends it (in-app + push) in the background. Also used by scheduled pushes.
async function sendBroadcast({ title, body = '', link = '', segment = 'all', city, createdBy }) {
  const b = await Broadcast.create({ title, body, link, segment, city, createdBy });
  (async () => {
    try {
      b.status = 'sending';
      await b.save();
      const f = segmentFilter(segment, city);
      const cursor = User.find(f).select('_id fcmTokens notify').lean().cursor();
      let n = 0;
      let tokens = [];
      let docs = [];
      const flush = async () => {
        if (docs.length) await notifyMod.Notification.insertMany(docs);
        const r = await notifyMod.pushToTokens(tokens, { title, body, link, type: 'info' });
        b.pushSent += r.sent;
        b.pushFailed += r.failed;
        tokens = [];
        docs = [];
      };
      for await (const u of cursor) {
        n++;
        docs.push({ user: u._id, type: 'info', title, body, link });
        if (u.notify !== false) tokens.push(...(u.fcmTokens || []));
        if (docs.length >= 500) await flush();
      }
      await flush();
      b.recipients = n;
      b.status = 'done';
      await b.save();
    } catch (e) {
      b.status = 'failed';
      b.error = e.message;
      await b.save().catch(() => {});
    }
  })();
  return b;
}
router.post(
  '/broadcast/preview',
  need('editor'),
  asyncH(async (req, res) => {
    const f = segmentFilter(req.body?.segment, req.body?.city);
    const [users, withPush] = await Promise.all([User.countDocuments(f), User.countDocuments({ ...f, 'fcmTokens.0': { $exists: true }, notify: { $ne: false } })]);
    res.json({ users, withPush });
  })
);
router.post(
  '/broadcast',
  need('editor'),
  asyncH(async (req, res) => {
    const title = String(req.body?.title || '').trim().slice(0, 80);
    const body = String(req.body?.body || '').trim().slice(0, 300);
    if (!title) throw fail(400, 'Title is required');
    const segment = String(req.body?.segment || 'all');
    const b = await sendBroadcast({ title, body, link: String(req.body?.link || ''), segment, city: req.body?.city, createdBy: req.admin.email });
    await audit(req, req.admin, 'broadcast', b._id, { title, segment });
    res.json({ ok: true, broadcast: b });
  })
);
router.get(
  '/broadcasts',
  asyncH(async (req, res) => res.json({ items: await Broadcast.find().sort({ createdAt: -1 }).limit(50).lean() }))
);

// ---------- Settings ----------
router.get(
  '/settings',
  asyncH(async (req, res) => {
    const s = await settingsMod.getSettings();
    res.json({
      settings: s,
      defaults: settingsMod.defaults(),
      tutors: tutorsMod.allTutors().map(({ style, ...t }) => ({ ...t, style })),
      scenarios: allScenarios().map(({ brief, ...x }) => x),
      audiences: publicAudiences(),
      env: envStatus(),
    });
  })
);
router.put(
  '/settings',
  need('admin'),
  asyncH(async (req, res) => {
    const patch = req.body?.settings || {};
    const allowed = ['app', 'features', 'limits', 'plans', 'topups', 'referral', 'reminders', 'ai', 'avatar', 'tutors'];
    const clean = Object.fromEntries(Object.entries(patch).filter(([k]) => allowed.includes(k)));
    if (clean.plans && !Array.isArray(clean.plans)) throw fail(400, 'plans must be a list');
    const s = await settingsMod.saveSettings(clean, req.admin.email);
    await audit(req, req.admin, 'settings.update', Object.keys(clean).join(', '), clean);
    res.json({ ok: true, settings: s });
  })
);
router.post(
  '/settings/reset',
  need('owner'),
  asyncH(async (req, res) => {
    const s = await settingsMod.resetSettings(req.body?.section, req.admin.email);
    await audit(req, req.admin, 'settings.reset', req.body?.section || 'all');
    res.json({ ok: true, settings: s });
  })
);

function envStatus() {
  const has = (k) => !!process.env[k];
  return {
    OPENAI_API_KEY: has('OPENAI_API_KEY'),
    SIMLI_API_KEY: has('SIMLI_API_KEY'),
    SIMLI_FACE_ID: has('SIMLI_FACE_ID'),
    DID_API_KEY: has('DID_API_KEY'),
    DID_AGENT_ID_FEMALE: has('DID_AGENT_ID_FEMALE'),
    DID_AGENT_ID_MALE: has('DID_AGENT_ID_MALE'),
    APITXT_API_KEY: has('APITXT_API_KEY'),
    RAZORPAY_KEY_ID: has('RAZORPAY_KEY_ID'),
    RAZORPAY_KEY_SECRET: has('RAZORPAY_KEY_SECRET'),
    RAZORPAY_WEBHOOK_SECRET: has('RAZORPAY_WEBHOOK_SECRET'),
    FIREBASE: notifyMod.firebaseStatus().enabled,
    OTP_DEV_MODE: config.otp.devMode,
    PUBLIC_BASE_URL: config.publicBaseUrl || null,
  };
}

// ---------- Firebase ----------
router.get('/firebase', (req, res) => res.json(notifyMod.firebaseStatus()));
router.post(
  '/firebase',
  need('owner'),
  asyncH(async (req, res) => {
    let sa;
    try {
      sa = notifyMod.parseServiceAccount(req.body?.serviceAccount);
    } catch (e) {
      throw fail(400, e.message);
    }
    if (!sa) throw fail(400, 'Paste or upload the service-account JSON');
    const r = await notifyMod.initFirebase(sa);
    if (!r.ok) throw fail(400, `Firebase did not accept this file: ${r.error}`);
    await settingsMod.setSecret('firebaseServiceAccount', JSON.stringify(sa), req.admin.email);
    await audit(req, req.admin, 'firebase.update', sa.project_id);
    res.json({ ok: true, projectId: sa.project_id });
  })
);
router.post(
  '/firebase/test',
  need('admin'),
  asyncH(async (req, res) => {
    const u = await User.findById(req.body?.userId);
    if (!u) throw fail(404, 'User not found');
    if (!u.fcmTokens?.length) throw fail(400, 'This user has no phone registered for push yet (they need to open the app once).');
    const r = await notifyMod.pushToTokens(u.fcmTokens, { title: 'Test from Ivora admin 🔔', body: 'Push notifications are working.', type: 'info' });
    res.json({ ok: true, ...r });
  })
);

// ---------- System ----------
router.get(
  '/system',
  asyncH(async (req, res) => {
    const deep = req.query.deep === '1' ? await providers.deepCheck() : providers.status();
    let brain = 'not_configured';
    try {
      const b = require('../services/llm').llmStatus().providers.filter((x) => !(x.id === 'openai' && deep.openai && deep.openai !== 'ok'));
      if (b.length) brain = 'ok';
    } catch {}
    res.json({
      providers: { ...deep, brain },
      firebase: notifyMod.firebaseStatus(),
      env: envStatus(),
      redis: cache.status(),
      db: mongoose.connection.readyState === 1,
      version: process.env.APP_VERSION || 'dev',
      uptime: Math.round(process.uptime()),
      memoryMb: Math.round(process.memoryUsage().rss / 1048576),
      node: process.version,
    });
  })
);
router.post(
  '/system/run-reminders',
  need('admin'),
  asyncH(async (req, res) => {
    const n = await notifyMod.runDailyReminders();
    await audit(req, req.admin, 'reminders.run', String(n));
    res.json({ ok: true, sent: n });
  })
);

// ---------- Admins ----------
router.get('/admins', need('owner'), asyncH(async (req, res) => res.json({ items: (await Admin.find().sort({ createdAt: 1 })).map((a) => a.toPublic()) })));
router.post(
  '/admins',
  need('owner'),
  asyncH(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!/^\S+@\S+\.\S+$/.test(email)) throw fail(400, 'Enter a valid email');
    if (password.length < 8) throw fail(400, 'Password must be at least 8 characters');
    if (!ROLES[req.body?.role]) throw fail(400, 'Pick a role');
    if (await Admin.exists({ email })) throw fail(400, 'An admin with this email already exists');
    const a = new Admin({ email, name: String(req.body?.name || ''), role: req.body.role });
    a.setPassword(password);
    await a.save();
    await audit(req, req.admin, 'admin.create', email, { role: a.role });
    res.json({ ok: true, admin: a.toPublic() });
  })
);
router.patch(
  '/admins/:id',
  need('owner'),
  asyncH(async (req, res) => {
    const a = await Admin.findById(req.params.id);
    if (!a) throw fail(404, 'Admin not found');
    if (String(a._id) === String(req.admin._id) && (req.body?.active === false || (req.body?.role && req.body.role !== 'owner'))) {
      throw fail(400, 'You cannot demote or disable yourself');
    }
    if (ROLES[req.body?.role]) a.role = req.body.role;
    if (typeof req.body?.active === 'boolean') { a.active = req.body.active; a.tokenVersion += 1; }
    if (typeof req.body?.name === 'string') a.name = req.body.name;
    if (req.body?.password) {
      if (String(req.body.password).length < 8) throw fail(400, 'Password must be at least 8 characters');
      a.setPassword(req.body.password);
      a.tokenVersion += 1;
    }
    await a.save();
    await audit(req, req.admin, 'admin.update', a.email, { role: a.role, active: a.active });
    res.json({ ok: true, admin: a.toPublic() });
  })
);
router.delete(
  '/admins/:id',
  need('owner'),
  asyncH(async (req, res) => {
    if (String(req.params.id) === String(req.admin._id)) throw fail(400, 'You cannot delete yourself');
    const a = await Admin.findByIdAndDelete(req.params.id);
    await audit(req, req.admin, 'admin.delete', a?.email);
    res.json({ ok: true });
  })
);

// ---------- Audit log ----------
router.get(
  '/audit',
  need('admin'),
  asyncH(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Number(req.query.limit) || 50);
    const [items, total] = await Promise.all([
      AuditLog.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      AuditLog.countDocuments(),
    ]);
    res.json({ total, page, pages: Math.ceil(total / limit), items });
  })
);

// Errors as JSON
require('./adminExtra')(router, { need, audit, fail, esc, segmentFilter, sendBroadcast });

router.use((err, req, res, next) => {
  if (!err.expose) console.error('[admin]', err);
  res.status(err.status || 500).json({ error: err.expose ? err.message : 'Something went wrong' });
});

module.exports = router;
module.exports.sendBroadcast = sendBroadcast;
module.exports.ensureOwner = ensureOwner;
