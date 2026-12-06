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
      correction: { better: String, explain: String },
      suggestions: [String],
      words: [{ word: String, meaning: String }],
    },
    { timestamps: true }
  )
);

module.exports = { ChatThread, ChatMessage };
