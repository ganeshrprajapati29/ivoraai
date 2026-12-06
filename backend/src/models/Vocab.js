const mongoose = require('mongoose');

// A word or phrase in the learner's personal vocabulary list.
// Words are saved automatically from call feedback and lessons, or added by hand.
// Review uses simple spaced repetition: each "I knew it" moves the word up a box and pushes the next review further out.
const INTERVAL_DAYS = [0, 1, 2, 4, 7, 15, 30];

const vocabSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    word: { type: String, required: true, trim: true, maxlength: 80 },
    key: { type: String, required: true }, // lower-case word, for de-duplication
    meaning: { type: String, default: '', maxlength: 200 },
    example: { type: String, default: '', maxlength: 300 },
    source: { type: String, enum: ['call', 'lesson', 'manual', 'correction', 'chat', 'quiz'], default: 'call' },
    sourceTitle: { type: String, default: '' },
    box: { type: Number, default: 0 },
    reviews: { type: Number, default: 0 },
    nextReview: { type: Date, default: Date.now, index: true },
    mastered: { type: Boolean, default: false },
  },
  { timestamps: true }
);
vocabSchema.index({ user: 1, key: 1 }, { unique: true });

vocabSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    word: this.word,
    meaning: this.meaning,
    example: this.example,
    source: this.source,
    sourceTitle: this.sourceTitle,
    box: this.box,
    mastered: this.mastered,
    due: !this.mastered && this.nextReview <= new Date(),
    nextReview: this.nextReview,
    createdAt: this.createdAt,
  };
};

const Vocab = mongoose.models.Vocab || mongoose.model('Vocab', vocabSchema);

const keyOf = (w) => String(w || '').trim().toLowerCase().replace(/[^\p{L}\p{N}' -]/gu, '').replace(/\s+/g, ' ');

/** Saves words without duplicating ones the learner already has. Returns how many were new. */
async function saveWords(userId, words, { source = 'call', sourceTitle = '' } = {}) {
  let added = 0;
  for (const w of words || []) {
    const key = keyOf(w.word);
    if (!key || key.length > 80) continue;
    const r = await Vocab.updateOne(
      { user: userId, key },
      {
        $setOnInsert: {
          user: userId,
          key,
          word: String(w.word).trim().slice(0, 80),
          meaning: String(w.meaning || '').slice(0, 200),
          example: String(w.example || '').slice(0, 300),
          source,
          sourceTitle: String(sourceTitle || '').slice(0, 80),
          nextReview: new Date(Date.now() + 12 * 3600 * 1000), // first review the next day
        },
      },
      { upsert: true }
    );
    if (r.upsertedCount) added++;
  }
  return added;
}

/** Moves a word up (knew it) or back to the start (forgot). */
function review(doc, knew) {
  doc.reviews += 1;
  doc.box = knew ? Math.min(doc.box + 1, INTERVAL_DAYS.length - 1) : 0;
  doc.mastered = doc.box >= INTERVAL_DAYS.length - 1;
  const days = knew ? INTERVAL_DAYS[doc.box] : 0;
  doc.nextReview = new Date(Date.now() + (days ? days * 86400000 : 10 * 60 * 1000));
  return doc;
}

module.exports = { Vocab, saveWords, review, keyOf, INTERVAL_DAYS };
