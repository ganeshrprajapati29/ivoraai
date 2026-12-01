// Premium plans + wallet with Razorpay (test mode until live keys are added).
const express = require('express');
const crypto = require('crypto');
const mongoose = require('mongoose');
const { requireAuth } = require('../middleware/auth');
const { asyncH } = require('../utils');
const User = require('../models/User');
const { Payment, WalletTxn } = require('../models/Billing');
const { notify } = require('../services/notify');
const { applyCoupon, recordCouponUse } = require('../services/content');

const router = express.Router();

const KEY_ID = () => process.env.RAZORPAY_KEY_ID || '';
const KEY_SECRET = () => process.env.RAZORPAY_KEY_SECRET || '';

// Plans and top-ups are editable from the admin panel (defaults from .env)
const { settingsNow } = require('../services/settings');
const PLANS_FN = () => (settingsNow().plans || []).filter((p) => p.active !== false && p.price > 0 && p.days > 0);
const planById = (id) => PLANS_FN().find((p) => p.id === id);
const TOPUPS_FN = () => settingsNow().topups || [100, 200, 500, 1000];

function err(res, code, msg) {
  return res.status(code).json({ error: msg });
}

async function razorpay(path, body) {
  const auth = Buffer.from(`${KEY_ID()}:${KEY_SECRET()}`).toString('base64');
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('[razorpay]', res.status, JSON.stringify(data).slice(0, 300));
    throw Object.assign(new Error(data?.error?.description || 'Payment service error'), { status: 502, expose: true });
  }
  return data;
}

/** Atomically changes the wallet balance and writes a ledger row. Returns the new balance or null if insufficient. */
async function changeWallet(userId, deltaPaise, title, ref) {
  const filter = deltaPaise < 0 ? { _id: userId, walletBalance: { $gte: -deltaPaise } } : { _id: userId };
  const u = await User.findOneAndUpdate(filter, { $inc: { walletBalance: deltaPaise } }, { new: true });
  if (!u) return null;
  await WalletTxn.create({
    user: userId,
    type: deltaPaise >= 0 ? 'credit' : 'debit',
    amount: Math.abs(deltaPaise),
    balanceAfter: u.walletBalance,
    title,
    ref,
  });
  return u;
}

async function activatePlan(user, plan) {
  const base = user.premiumUntil && user.premiumUntil > new Date() ? user.premiumUntil : new Date();
  user.plan = 'premium';
  user.premiumUntil = new Date(base.getTime() + plan.days * 86400000);
  await user.save();
  return user;
}

router.use('/billing', (req, res, next) => (req.path === '/webhook' ? next() : requireAuth(req, res, next)));
router.use('/wallet', requireAuth);

// GET /api/billing/plans
router.get(
  '/billing/plans',
  asyncH(async (req, res) => {
    res.json({
      plans: PLANS_FN().map((p) => ({ ...p, pricePaise: p.price * 100 })),
      topups: TOPUPS_FN(),
      razorpayKeyId: KEY_ID() || null,
      testMode: KEY_ID().startsWith('rzp_test_'),
      enabled: !!(KEY_ID() && KEY_SECRET()),
      wallet: req.user.walletBalance || 0,
      premiumUntil: req.user.premiumUntil || null,
      isPremium: req.user.isPremium(),
    });
  })
);

// POST /api/billing/order { purpose: 'plan', planId } | { purpose: 'wallet', amount (₹) }
router.post(
  '/billing/order',
  asyncH(async (req, res) => {
    if (!KEY_ID() || !KEY_SECRET()) return err(res, 503, 'Payments are not set up yet.');
    const purpose = req.body?.purpose === 'wallet' ? 'wallet' : 'plan';
    let amount;
    let planId;
    let description;
    let coupon = null;
    let discount = 0;
    if (purpose === 'plan') {
      const plan = planById(req.body?.planId);
      if (!plan) return err(res, 400, 'Please choose a plan');
      amount = plan.price * 100;
      planId = plan.id;
      description = `Ivora Premium — ${plan.title}`;
      if (req.body?.coupon) {
        const c = await applyCoupon(req.user, req.body.coupon, plan);
        coupon = c.coupon;
        discount = c.discountRupees;
        amount = c.finalRupees * 100;
        description += ` (${coupon.code})`;
      }
    } else {
      const rupees = Math.round(Number(req.body?.amount));
      if (!(rupees >= 10 && rupees <= 10000)) return err(res, 400, 'Add between ₹10 and ₹10,000');
      amount = rupees * 100;
      description = `Add ₹${rupees} to Ivora wallet`;
    }
    const order = await razorpay('/orders', {
      amount,
      currency: 'INR',
      receipt: `iv_${String(req.user._id).slice(-8)}_${Date.now()}`,
      notes: { userId: String(req.user._id), purpose, planId: planId || '' },
    });
    await Payment.create({ user: req.user._id, purpose, planId, amount, orderId: order.id, coupon: coupon?._id, couponCode: coupon?.code, discount });
    res.json({
      orderId: order.id,
      amount,
      currency: 'INR',
      keyId: KEY_ID(),
      name: 'Ivora AI',
      description,
      prefill: { contact: `+${req.user.phone}`, name: req.user.name || '' },
    });
  })
);

function validSignature(orderId, paymentId, signature) {
  const expected = crypto.createHmac('sha256', KEY_SECRET()).update(`${orderId}|${paymentId}`).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(String(signature)));
  } catch {
    return false;
  }
}

/** Marks an order paid exactly once and applies it (plan or wallet). */
async function fulfil(payment, paymentId) {
  const claimed = await Payment.findOneAndUpdate(
    { _id: payment._id, status: { $ne: 'paid' } },
    { status: 'paid', paymentId, paidAt: new Date() },
    { new: true }
  );
  if (!claimed) return false; // already applied (e.g. by the webhook)
  const user = await User.findById(payment.user);
  if (payment.purpose === 'plan') {
    await activatePlan(user, planById(payment.planId));
    if (payment.coupon) await recordCouponUse(payment.coupon, user._id, payment.orderId, payment.discount).catch(() => {});
    notify(user, { type: 'payment', title: 'Premium activated ✨', body: 'Enjoy more minutes with your tutor every day.', link: 'home' }).catch(() => {});
  } else {
    await changeWallet(user._id, payment.amount, 'Added money', payment.orderId);
    notify(user, { type: 'payment', title: `₹${payment.amount / 100} added to your wallet`, body: 'Use it for Premium anytime.', link: 'wallet' }).catch(() => {});
  }
  return true;
}

// POST /api/billing/coupon { code, planId } — check a coupon before paying
router.post(
  '/billing/coupon',
  asyncH(async (req, res) => {
    const plan = planById(req.body?.planId);
    if (!plan) return err(res, 400, 'Please choose a plan');
    const c = await applyCoupon(req.user, req.body?.code, plan);
    res.json({ ok: true, code: c.coupon.code, description: c.coupon.description || '', discount: c.discountRupees, price: plan.price, finalPrice: c.finalRupees });
  })
);

// POST /api/billing/verify { orderId, paymentId, signature } — called by the app after Razorpay checkout
router.post(
  '/billing/verify',
  asyncH(async (req, res) => {
    const { orderId, paymentId, signature } = req.body || {};
    const payment = await Payment.findOne({ orderId, user: req.user._id });
    if (!payment) return err(res, 404, 'Order not found');
    if (!validSignature(orderId, paymentId, signature)) {
      await Payment.updateOne({ _id: payment._id, status: 'created' }, { status: 'failed' });
      return err(res, 400, 'Payment could not be verified');
    }
    await fulfil(payment, paymentId);
    const user = await User.findById(req.user._id);
    res.json({ ok: true, purpose: payment.purpose, user: user.toPublic(), wallet: user.walletBalance });
  })
);

// POST /api/billing/plan-from-wallet { planId } — buy Premium with wallet balance
router.post(
  '/billing/plan-from-wallet',
  asyncH(async (req, res) => {
    const plan = planById(req.body?.planId);
    if (!plan) return err(res, 400, 'Please choose a plan');
    let price = plan.price;
    let c = null;
    if (req.body?.coupon) {
      c = await applyCoupon(req.user, req.body.coupon, plan);
      price = c.finalRupees;
    }
    const ref = `wallet_${Date.now()}`;
    const u = await changeWallet(req.user._id, -price * 100, `Premium — ${plan.title}${c ? ` (${c.coupon.code})` : ''}`, plan.id);
    if (!u) return err(res, 402, 'Not enough wallet balance');
    await activatePlan(u, plan);
    if (c) await recordCouponUse(c.coupon._id, u._id, ref, c.discountRupees).catch(() => {});
    res.json({ ok: true, user: u.toPublic(), wallet: u.walletBalance });
  })
);

// GET /api/wallet — balance + recent transactions
router.get(
  '/wallet',
  asyncH(async (req, res) => {
    const txns = await WalletTxn.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50).lean();
    res.json({
      balance: req.user.walletBalance || 0,
      transactions: txns.map((t) => ({
        id: t._id,
        type: t.type,
        amount: t.amount,
        balanceAfter: t.balanceAfter,
        title: t.title,
        date: t.createdAt,
      })),
    });
  })
);

// POST /api/billing/webhook — Razorpay → server (set RAZORPAY_WEBHOOK_SECRET; event: payment.captured / order.paid)
router.post(
  '/billing/webhook',
  asyncH(async (req, res) => {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) return res.status(404).end();
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));
    const sig = crypto.createHmac('sha256', secret).update(raw).digest('hex');
    if (sig !== req.headers['x-razorpay-signature']) return res.status(400).end();
    const ev = JSON.parse(raw.toString());
    const p = ev.payload?.payment?.entity;
    if (p?.order_id && ['payment.captured', 'order.paid'].includes(ev.event)) {
      const payment = await Payment.findOne({ orderId: p.order_id });
      if (payment) await fulfil(payment, p.id);
    }
    res.json({ ok: true });
  })
);

module.exports = { router, changeWallet, validSignature, PLANS_FN, _mongoose: mongoose };
