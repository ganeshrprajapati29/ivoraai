const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, unique: true, index: true }, // E.164 digits, e.g. 919876543210
    name: { type: String, trim: true, maxlength: 60 },
    nativeLanguage: { type: String, default: 'Hindi' },
    level: { type: String, enum: ['beginner', 'elementary', 'intermediate', 'advanced'], default: 'beginner' },
    goal: { type: String, default: 'Daily conversation' },
    interests: { type: [String], default: [] },
    dailyGoalMinutes: { type: Number, default: 10 },
    onboarded: { type: Boolean, default: false },
    photoUrl: { type: String },
    tutorId: { type: String, default: 'ivora' },
    walletBalance: { type: Number, default: 0 }, // paise
    fcmTokens: { type: [String], default: [] },
    notify: { type: Boolean, default: true },
    placementDone: { type: Boolean, default: false },
    lessonsCompleted: { type: Number, default: 0 },
    certificates: { type: Number, default: 0 },

    plan: { type: String, enum: ['free', 'premium'], default: 'free' },
    premiumUntil: { type: Date },

    // Gamification / progress
    xp: { type: Number, default: 0 },
    streak: { type: Number, default: 0 },
    bestStreak: { type: Number, default: 0 },
    lastPracticeDay: { type: String }, // YYYY-MM-DD in IST
    totalSeconds: { type: Number, default: 0 },
    totalCalls: { type: Number, default: 0 },
    usage: {
      day: { type: String }, // YYYY-MM-DD in IST
      seconds: { type: Number, default: 0 },
    },

    // Weekly leaderboard (resets every Monday IST)
    city: { type: String, trim: true, maxlength: 40, index: true },
    weekly: {
      week: { type: String }, // e.g. 2026-W47
      xp: { type: Number, default: 0 },
    },

    // Daily reminder time (IST)
    reminderHour: { type: Number, default: 19, min: 0, max: 23 },
    reminderMinute: { type: Number, default: 0, min: 0, max: 59 },
    lastReminderDay: { type: String },

    // Invite a friend
    referralCode: { type: String, unique: true, sparse: true },
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    referralRewarded: { type: Boolean, default: false },
    invitedCount: { type: Number, default: 0 },

    // Topics already covered in free-talk calls (so the tutor doesn't repeat itself)
    recentTopics: { type: [String], default: [] },
    nextOpener: { type: String, default: '' },
    // Admin
    blocked: { type: Boolean, default: false },
    adminNote: { type: String, default: '' },
    lastSeenAt: { type: Date }, // follow-up question for the next call ("How did your interview go?")
  },
  { timestamps: true }
);

userSchema.methods.isPremium = function isPremium() {
  return this.plan === 'premium' && (!this.premiumUntil || this.premiumUntil > new Date());
};

/** ISO week label in IST, e.g. "2026-W47". */
function isoWeek(date = new Date()) {
  const d = new Date(date.getTime() + 5.5 * 3600 * 1000);
  const day = (d.getUTCDay() + 6) % 7; // Mon=0
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThu = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((d - firstThu) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** Adds XP to the total and to this week's leaderboard score. */
userSchema.methods.addXp = function addXp(n) {
  const amount = Math.max(0, Math.round(Number(n) || 0));
  this.xp = (this.xp || 0) + amount;
  const wk = isoWeek();
  if (this.weekly?.week !== wk) this.weekly = { week: wk, xp: 0 };
  this.weekly.xp += amount;
  return amount;
};

/** Counts today as a practice day for the streak. */
userSchema.methods.markPractice = function markPractice() {
  const { istDay, previousDay } = require('../utils');
  const today = istDay();
  if (this.lastPracticeDay === today) return false;
  this.streak = this.lastPracticeDay === previousDay(today) ? (this.streak || 0) + 1 : 1;
  this.bestStreak = Math.max(this.bestStreak || 0, this.streak);
  this.lastPracticeDay = today;
  return true;
};

userSchema.methods.weeklyXp = function weeklyXp() {
  return this.weekly?.week === isoWeek() ? this.weekly.xp : 0;
};

userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    phone: this.phone,
    name: this.name,
    nativeLanguage: this.nativeLanguage,
    level: this.level,
    goal: this.goal,
    interests: this.interests,
    dailyGoalMinutes: this.dailyGoalMinutes,
    onboarded: this.onboarded,
    photoUrl: this.photoUrl || null,
    tutorId: this.tutorId || 'ivora',
    wallet: this.walletBalance || 0,
    premiumUntil: this.premiumUntil || null,
    notify: this.notify !== false,
    placementDone: this.placementDone,
    lessonsCompleted: this.lessonsCompleted,
    certificates: this.certificates,
    plan: this.isPremium() ? 'premium' : 'free',
    xp: this.xp,
    streak: this.streak,
    bestStreak: this.bestStreak,
    totalMinutes: Math.round(this.totalSeconds / 60),
    totalCalls: this.totalCalls,
    city: this.city || null,
    weeklyXp: this.weeklyXp(),
    reminderHour: this.reminderHour ?? 19,
    reminderMinute: this.reminderMinute ?? 0,
    referralCode: this.referralCode || null,
    referred: !!this.referredBy,
    nextOpener: this.nextOpener || '',
    createdAt: this.createdAt,
  };
};

const User = mongoose.models.User || mongoose.model('User', userSchema);
module.exports = User;
module.exports.isoWeek = isoWeek;
