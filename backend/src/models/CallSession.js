const mongoose = require('mongoose');

const turnSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'tutor'], required: true },
    text: { type: String, required: true, maxlength: 4000 },
  },
  { _id: false }
);

const callSessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    scenarioId: { type: String, default: 'free_talk' },
    lessonId: { type: String },
    mode: { type: String, default: 'talk' },
    audience: { type: String },
    tutorId: { type: String },
    avatarProvider: { type: String }, // none (voice) | simli | did
    engine: { type: String }, // simli_auto | realtime
    simliSessionId: { type: String },
    status: { type: String, enum: ['active', 'ended'], default: 'active' },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date },
    allowedSeconds: { type: Number, required: true },
    durationSeconds: { type: Number, default: 0 },
    transcript: { type: [turnSchema], default: [] },
    feedback: {
      overallScore: Number,
      fluencyScore: Number,
      grammarScore: Number,
      vocabularyScore: Number,
      confidenceScore: Number,
      summary: String,
      summaryNative: String,
      corrections: [
        {
          _id: false,
          original: String,
          corrected: String,
          natural: String,
          explanation: String,
        },
      ],
      newWords: [
        {
          _id: false,
          word: String,
          meaning: String,
          example: String,
        },
      ],
      tips: [String],
      memory: String,
      followUp: String,
      topic: String,
    },
    wordsSaved: { type: Number, default: 0 },
    xpEarned: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CallSession', callSessionSchema);
