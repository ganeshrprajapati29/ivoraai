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
  },
  { timestamps: true }
);

userSchema.methods.isPremium = function isPremium() {
  return this.plan === 'premium' && (!this.premiumUntil || this.premiumUntil > new Date());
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
  };
};

module.exports = mongoose.model('User', userSchema);
