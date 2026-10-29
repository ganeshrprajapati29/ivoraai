// Manually give a user Premium (until payments are integrated).
// Usage: node scripts/set-premium.js 919876543210 30      (30 days)
//        node scripts/set-premium.js 919876543210 0       (remove premium)
const mongoose = require('mongoose');
const { config } = require('../src/config');
const User = require('../src/models/User');

(async () => {
  const [phone, daysArg] = process.argv.slice(2);
  if (!phone) {
    console.log('Usage: node scripts/set-premium.js <phoneWithCountryCode> <days>');
    process.exit(1);
  }
  const days = Number(daysArg ?? 30);
  await mongoose.connect(config.mongoUri);
  const update = days > 0
    ? { plan: 'premium', premiumUntil: new Date(Date.now() + days * 86400000) }
    : { plan: 'free', $unset: { premiumUntil: 1 } };
  const u = await User.findOneAndUpdate({ phone: phone.replace(/\D/g, '') }, update, { new: true });
  console.log(u ? `✔ ${u.phone} → ${u.plan}${u.premiumUntil ? ' until ' + u.premiumUntil.toISOString() : ''}` : 'User not found');
  await mongoose.disconnect();
})();
