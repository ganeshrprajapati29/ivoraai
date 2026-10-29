const crypto = require('crypto');

/** Today's date (YYYY-MM-DD) in India time, so streaks reset at IST midnight. */
function istDay(date = new Date()) {
  const ist = new Date(date.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

function previousDay(day) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function hashOtp(phone, code, secret) {
  return crypto.createHmac('sha256', secret).update(`${phone}:${code}`).digest('hex');
}

function randomOtp(length) {
  let s = '';
  for (let i = 0; i < length; i++) s += crypto.randomInt(0, 10);
  return s;
}

/** Normalises user input to digits with country code, e.g. ("+91", "98765 43210") -> "919876543210". */
function normalisePhone(countryCode, phone) {
  const cc = String(countryCode || '91').replace(/\D/g, '');
  let p = String(phone || '').replace(/\D/g, '');
  if (p.startsWith('0')) p = p.replace(/^0+/, '');
  if (p.startsWith(cc) && p.length > 10) p = p.slice(cc.length);
  if (cc === '91' && !/^[6-9]\d{9}$/.test(p)) return null;
  if (p.length < 6 || p.length > 14) return null;
  return { cc, full: cc + p };
}

const asyncH = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { istDay, previousDay, hashOtp, randomOtp, normalisePhone, asyncH };
