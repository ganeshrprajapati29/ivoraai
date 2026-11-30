const jwt = require('jsonwebtoken');
const { config } = require('../config');
const User = require('../models/User');

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Login required' });
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ error: 'Account not found' });
    if (user.blocked) return res.status(403).json({ error: 'Your account has been suspended. Please contact support.', code: 'BLOCKED' });
    req.user = user;
    // Last seen (for admin "active users"), at most once every 10 minutes
    if (!user.lastSeenAt || Date.now() - user.lastSeenAt.getTime() > 600000) {
      User.updateOne({ _id: user._id }, { lastSeenAt: new Date() }).catch(() => {});
    }
    next();
  } catch {
    return res.status(401).json({ error: 'Session expired, please login again' });
  }
}

function signToken(user) {
  return jwt.sign({ sub: String(user._id) }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

module.exports = { requireAuth, signToken };
