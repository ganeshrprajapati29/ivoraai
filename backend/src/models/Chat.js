// Text chat with the AI tutor (like WhatsApp with your English coach).
const mongoose = require('mongoose');
const { Schema } = mongoose;
const model = (n, s) => mongoose.models[n] || mongoose.model(n, s);

const ChatThread = model(
  'ChatThread',
  new Schema(
    {
      user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
      mode: { type: String, default: 'free' }, // free | grammar | translate | roleplay | interview | vocab
      scenario: String,
      tutorId: String,
      title: String,
      lastText: String,
      lastAt: { type: Date, default: Date.now, index: true },
      count: { type: Number, default: 0 },
      corrections: { type: Number, default: 0 },
      fixes: { type: Number, default: 0 }, // corrections the learner then typed correctly
      pendingFix: { better: String, rule: String, at: Date }, // waiting for the learner to repeat the right sentence
    },
    { timestamps: true }
  )
);

const ChatMessage = model(
  'ChatMessage',
  new Schema(
    {
      thread: { type: Schema.Types.ObjectId, ref: 'ChatThread', index: true },
      user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
      role: { type: String, enum: ['user', 'tutor'] },
      text: String,
      correction: { better: String, explain: String, points: [{ _id: false, wrong: String, right: String, tip: String, rule: String }] },
      fixed: Boolean, // this message repeated an earlier correction correctly
      suggestions: [String],
      words: [{ word: String, meaning: String }],
    },
    { timestamps: true }
  )
);

module.exports = { ChatThread, ChatMessage };
