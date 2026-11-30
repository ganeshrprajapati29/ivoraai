const mongoose = require('mongoose');

const lessonProgressSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    lessonId: { type: String, required: true },
    status: { type: String, enum: ['started', 'completed'], default: 'started' },
    bestScore: { type: Number, default: 0 },
    attempts: { type: Number, default: 0 },
    xpEarned: { type: Number, default: 0 },
    completedAt: Date,
  },
  { timestamps: true }
);
lessonProgressSchema.index({ user: 1, lessonId: 1 }, { unique: true });

const certificateSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    code: { type: String, required: true, unique: true }, // public verification code
    kind: { type: String, enum: ['unit', 'level'], default: 'unit' },
    refId: { type: String, required: true }, // unit id or level id
    title: { type: String, required: true },
    levelTitle: String,
    learnerName: String,
    averageScore: Number,
    issuedAt: { type: Date, default: Date.now },
    revoked: { type: Boolean, default: false },
    revokedReason: String,
  },
  { timestamps: true }
);
certificateSchema.index({ user: 1, refId: 1 }, { unique: true });

module.exports = {
  LessonProgress: mongoose.models.LessonProgress || mongoose.model('LessonProgress', lessonProgressSchema),
  Certificate: mongoose.models.Certificate || mongoose.model('Certificate', certificateSchema),
};
