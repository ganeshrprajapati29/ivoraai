// Quiz zone: a question bank managed in the admin console + each learner's answers (for spaced repetition).
const mongoose = require('mongoose');
const { Schema } = mongoose;
const model = (n, s) => mongoose.models[n] || mongoose.model(n, s);

const QuizQuestion = model(
  'QuizQuestion',
  new Schema(
    {
      type: { type: String, enum: ['mcq', 'fill', 'translate', 'order'], default: 'mcq' },
      level: { type: String, enum: ['beginner', 'elementary', 'intermediate', 'advanced'], default: 'beginner', index: true },
      topic: { type: String, default: 'grammar', index: true }, // grammar | vocabulary | idioms | daily | office | pronunciation
      question: { type: String, required: true },
      options: { type: [String], default: [] },
      answer: { type: Number, default: 0 },
      sentence: String, // for "order": the correct sentence
      explain: String,
      active: { type: Boolean, default: true },
      asked: { type: Number, default: 0 },
      correct: { type: Number, default: 0 },
      ai: { type: Boolean, default: false }, // written by the AI when the bank ran out
    },
    { timestamps: true }
  )
);

// Leitner box per learner + question: wrong → box 0 (asked again soon), right → next box (asked later)
const QuizProgress = model(
  'QuizProgress',
  new Schema(
    {
      user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
      q: { type: Schema.Types.ObjectId, ref: 'QuizQuestion' },
      box: { type: Number, default: 0 },
      due: { type: Date, default: Date.now },
      right: { type: Number, default: 0 },
      wrong: { type: Number, default: 0 },
      lastAt: Date,
      lastRight: Boolean,
    },
    { timestamps: true }
  ).index({ user: 1, q: 1 }, { unique: true })
);

module.exports = { QuizQuestion, QuizProgress };
