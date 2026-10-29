const express = require('express');
const rateLimit = require('express-rate-limit');
const { config } = require('../config');
const Otp = require('../models/Otp');
const User = require('../models/User');
const { sendWhatsappOtp } = require('../services/whatsappOtp');
const { signToken } = require('../middleware/auth');
const { hashOtp, randomOtp, normalisePhone, asyncH } = require('../utils');
const cache = require('../cache');

const router = express.Router();

// Max 10 OTP requests per IP per 15 minutes
const sendLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
const verifyLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });

// POST /api/auth/send-otp  { countryCode: "91", phone: "9876543210" }
router.post(
  '/send-otp',
  sendLimiter,
  asyncH(async (req, res) => {
    const norm = normalisePhone(req.body.countryCode, req.body.phone);
    if (!norm) return res.status(400).json({ error: 'Please enter a valid mobile number' });

    if ((await cache.hit(`otp:day:${norm.full}`, 86400)) > 10) {
      return res.status(429).json({ error: 'Too many OTP requests for this number today. Please try tomorrow.' });
    }
    const existing = await Otp.findOne({ phone: norm.full });
    if (existing) {
      const wait = config.otp.resendSeconds - Math.floor((Date.now() - existing.lastSentAt.getTime()) / 1000);
      if (wait > 0) return res.status(429).json({ error: `Please wait ${wait}s before requesting a new OTP`, retryAfter: wait });
    }

    const code = randomOtp(config.otp.length);
    const now = new Date();
    await Otp.findOneAndUpdate(
      { phone: norm.full },
      {
        phone: norm.full,
        codeHash: hashOtp(norm.full, code, config.jwtSecret),
        attempts: 0,
        expiresAt: new Date(now.getTime() + config.otp.expirySeconds * 1000),
        lastSentAt: now,
      },
      { upsert: true }
    );

    try {
      await sendWhatsappOtp({ phone: norm.full, countryCode: norm.cc, otp: code });
    } catch (e) {
      await Otp.deleteOne({ phone: norm.full });
      return res.status(502).json({ error: 'Could not send OTP on WhatsApp. Please try again.' });
    }

    res.json({ ok: true, phone: norm.full, expiresIn: config.otp.expirySeconds, resendIn: config.otp.resendSeconds });
  })
);

// POST /api/auth/verify-otp  { countryCode, phone, otp }
router.post(
  '/verify-otp',
  verifyLimiter,
  asyncH(async (req, res) => {
    const norm = normalisePhone(req.body.countryCode, req.body.phone);
    const code = String(req.body.otp || '').replace(/\D/g, '');
    if (!norm || code.length !== config.otp.length) return res.status(400).json({ error: 'Invalid OTP' });

    const record = await Otp.findOne({ phone: norm.full });
    if (!record || record.expiresAt < new Date()) {
      return res.status(400).json({ error: 'OTP expired. Please request a new one.' });
    }
    if (record.attempts >= config.otp.maxAttempts) {
      await Otp.deleteOne({ _id: record._id });
      return res.status(429).json({ error: 'Too many wrong attempts. Please request a new OTP.' });
    }
    if (record.codeHash !== hashOtp(norm.full, code, config.jwtSecret)) {
      record.attempts += 1;
      await record.save();
      return res.status(400).json({ error: 'Wrong OTP', attemptsLeft: config.otp.maxAttempts - record.attempts });
    }

    await Otp.deleteOne({ _id: record._id });
    let user = await User.findOne({ phone: norm.full });
    const isNew = !user;
    if (!user) user = await User.create({ phone: norm.full });

    res.json({ token: signToken(user), isNew, user: user.toPublic() });
  })
);

module.exports = router;
