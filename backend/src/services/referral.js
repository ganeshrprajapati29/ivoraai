// Invite a friend: the friend gets wallet credit when they use your code,
// and you get credit once they finish their first practice (a call or a lesson).
const crypto = require('crypto');
const User = require('../models/User');
const { notify } = require('./notify');

const FRIEND_BONUS = () => Number(require('./settings').settingsNow().referral.friendBonus ?? 50); // ₹
const INVITER_BONUS = () => Number(require('./settings').settingsNow().referral.inviterBonus ?? 50); // ₹
const APPLY_WINDOW_DAYS = 14;

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function randomCode(name) {
  const prefix = String(name || 'IV').replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4) || 'IV';
  let s = '';
  for (let i = 0; i < 4; i++) s += ALPHABET[crypto.randomInt(0, ALPHABET.length)];
  return `${prefix}${s}`;
}

async function ensureCode(user) {
  if (user.referralCode) return user.referralCode;
  for (let i = 0; i < 6; i++) {
    const code = randomCode(user.name);
    const taken = await User.exists({ referralCode: code });
    if (taken) continue;
    const r = await User.updateOne({ _id: user._id, referralCode: { $exists: false } }, { referralCode: code });
    if (r.modifiedCount) {
      user.referralCode = code;
      return code;
    }
    const fresh = await User.findById(user._id).select('referralCode').lean();
    if (fresh?.referralCode) return (user.referralCode = fresh.referralCode);
  }
  throw new Error('Could not create an invite code');
}

/** Applies a friend's invite code to a new learner. Throws an Error with .status/.expose for user-facing problems. */
async function applyCode(user, rawCode) {
  const { changeWallet } = require('../routes/billing');
  const fail = (msg) => Object.assign(new Error(msg), { status: 400, expose: true });
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) throw fail('Enter an invite code');
  if (user.referredBy) throw fail('You have already used an invite code');
  if (user.referralCode === code) throw fail('You cannot use your own code');
  if (Date.now() - new Date(user.createdAt).getTime() > APPLY_WINDOW_DAYS * 86400000) {
    throw fail(`Invite codes work in your first ${APPLY_WINDOW_DAYS} days only`);
  }
  const inviter = await User.findOne({ referralCode: code });
  if (!inviter) throw fail('This invite code is not valid');
  if (String(inviter._id) === String(user._id)) throw fail('You cannot use your own code');
  const r = await User.updateOne({ _id: user._id, referredBy: { $exists: false } }, { referredBy: inviter._id });
  if (!r.modifiedCount) throw fail('You have already used an invite code');
  user.referredBy = inviter._id;
  const bonus = FRIEND_BONUS();
  const updated = bonus > 0 ? await changeWallet(user._id, bonus * 100, `Invite bonus from ${inviter.name || 'a friend'}`, `ref:${inviter._id}`) : user;
  notify(inviter, {
    type: 'info',
    title: `${user.name || 'Your friend'} joined with your code 🎉`,
    body: `You'll get ₹${INVITER_BONUS()} when they finish their first practice.`,
    link: 'invite',
  }).catch(() => {});
  return { bonus, wallet: updated?.walletBalance ?? user.walletBalance };
}

/** Called after a practice is recorded: pays the inviter once. */
async function rewardInviterIfDue(user) {
  if (!user.referredBy || user.referralRewarded) return;
  const { changeWallet } = require('../routes/billing');
  const r = await User.updateOne({ _id: user._id, referralRewarded: { $ne: true } }, { referralRewarded: true });
  if (!r.modifiedCount) return;
  user.referralRewarded = true;
  const inviter = await User.findByIdAndUpdate(user.referredBy, { $inc: { invitedCount: 1 } }, { new: true });
  if (!inviter) return;
  const bonus = INVITER_BONUS();
  if (bonus > 0) await changeWallet(inviter._id, bonus * 100, `Invite reward: ${user.name || 'friend'}`, `ref:${user._id}`);
  notify(inviter, {
    type: 'payment',
    title: `₹${bonus} added to your wallet 💸`,
    body: `${user.name || 'Your friend'} finished their first practice on Ivora.`,
    link: 'wallet',
  }).catch(() => {});
}

async function summary(user) {
  const code = await ensureCode(user);
  const joined = await User.countDocuments({ referredBy: user._id });
  return {
    code,
    friendBonus: FRIEND_BONUS(),
    inviterBonus: INVITER_BONUS(),
    joined,
    rewarded: user.invitedCount || 0,
    earned: (user.invitedCount || 0) * INVITER_BONUS(),
    canApply: !user.referredBy && Date.now() - new Date(user.createdAt).getTime() <= APPLY_WINDOW_DAYS * 86400000,
    message: `I'm practising spoken English with my AI tutor on Ivora AI 🎙️ Join with my code ${code} and get ₹${FRIEND_BONUS()} in your wallet.${process.env.APP_DOWNLOAD_URL ? ` ${process.env.APP_DOWNLOAD_URL}` : ''}`,
  };
}

module.exports = { ensureCode, applyCode, rewardInviterIfDue, summary };
