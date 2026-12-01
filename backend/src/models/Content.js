// Everything the admin console manages as content (CRUD). The app reads these through /api/content/*.
const mongoose = require('mongoose');
const { Schema } = mongoose;
const model = (name, schema) => mongoose.models[name] || mongoose.model(name, schema);
const opts = { timestamps: true };

// Home screen carousel
const Banner = model(
  'Banner',
  new Schema(
    {
      title: { type: String, required: true },
      subtitle: String,
      image: String, // URL or app asset name (e.g. "photo:goal_daily")
      cta: { type: String, default: 'Open' },
      link: { type: String, default: '' }, // in-app link: learn, voice, premium, invite, scenario:<id>, lesson:<id>, url:https://…
      color: { type: String, default: '#5B6BFF' },
      audience: { type: String, enum: ['all', 'free', 'premium', 'new'], default: 'all' },
      startAt: Date,
      endAt: Date,
      order: { type: Number, default: 0 },
      active: { type: Boolean, default: true },
      clicks: { type: Number, default: 0 },
    },
    opts
  )
);

// Word of the Day — a date, or a pool used in rotation
const WordOfDay = model(
  'WordOfDay',
  new Schema(
    {
      word: { type: String, required: true },
      meaning: String, // simple English
      hindi: String,
      example: String,
      pronunciation: String, // e.g. "ri-ZIL-yuhns"
      level: { type: String, default: 'all' },
      date: String, // YYYY-MM-DD (optional; empty = rotation pool)
      active: { type: Boolean, default: true },
    },
    opts
  )
);

// Daily speaking challenge (say one sentence well → XP)
const Challenge = model(
  'Challenge',
  new Schema(
    {
      title: { type: String, required: true },
      prompt: String, // what to do, shown to the learner
      sentence: { type: String, required: true }, // what they must say
      hint: String, // Hindi help
      xp: { type: Number, default: 30 },
      level: { type: String, default: 'all' },
      date: String,
      active: { type: Boolean, default: true },
      completions: { type: Number, default: 0 },
    },
    opts
  )
);
const ChallengeDone = model(
  'ChallengeDone',
  new Schema({ user: { type: Schema.Types.ObjectId, ref: 'User', index: true }, challenge: { type: Schema.Types.ObjectId, ref: 'Challenge' }, day: String, score: Number }, opts).index(
    { user: 1, day: 1 },
    { unique: true }
  )
);

// Badges (auto-awarded by rule)
const Badge = model(
  'Badge',
  new Schema(
    {
      key: { type: String, required: true, unique: true },
      title: { type: String, required: true },
      description: String,
      icon: { type: String, default: 'trophy' }, // 3D icon name in the app
      rule: { type: String, enum: ['streak', 'xp', 'lessons', 'calls', 'minutes', 'words', 'certificates', 'invites', 'challenges'], required: true },
      threshold: { type: Number, required: true },
      xpReward: { type: Number, default: 0 },
      order: { type: Number, default: 0 },
      active: { type: Boolean, default: true },
    },
    opts
  )
);
const UserBadge = model(
  'UserBadge',
  new Schema({ user: { type: Schema.Types.ObjectId, ref: 'User', index: true }, badge: { type: Schema.Types.ObjectId, ref: 'Badge' }, key: String }, opts).index(
    { user: 1, key: 1 },
    { unique: true }
  )
);

// Discount codes for Premium
const Coupon = model(
  'Coupon',
  new Schema(
    {
      code: { type: String, required: true, unique: true, uppercase: true, trim: true },
      description: String,
      type: { type: String, enum: ['percent', 'flat'], default: 'percent' },
      value: { type: Number, required: true }, // % or ₹
      plans: { type: [String], default: [] }, // empty = all plans
      maxUses: { type: Number, default: 0 }, // 0 = unlimited
      perUser: { type: Number, default: 1 },
      used: { type: Number, default: 0 },
      startAt: Date,
      endAt: Date,
      active: { type: Boolean, default: true },
    },
    opts
  )
);
const CouponUse = model(
  'CouponUse',
  new Schema({ coupon: { type: Schema.Types.ObjectId, ref: 'Coupon', index: true }, user: { type: Schema.Types.ObjectId, ref: 'User', index: true }, orderId: String, discount: Number }, opts)
);

// Help center
const Faq = model(
  'Faq',
  new Schema(
    {
      question: { type: String, required: true },
      answer: { type: String, required: true },
      category: { type: String, default: 'General' },
      order: { type: Number, default: 0 },
      active: { type: Boolean, default: true },
    },
    opts
  )
);
const Ticket = model(
  'Ticket',
  new Schema(
    {
      user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
      subject: { type: String, required: true },
      category: { type: String, default: 'Other' },
      status: { type: String, enum: ['open', 'pending', 'resolved', 'closed'], default: 'open', index: true },
      priority: { type: String, enum: ['low', 'normal', 'high'], default: 'normal' },
      messages: [
        {
          from: { type: String, enum: ['user', 'admin'] },
          by: String,
          text: String,
          at: { type: Date, default: Date.now },
        },
      ],
      lastReplyAt: Date,
      unreadByUser: { type: Boolean, default: false },
    },
    opts
  )
);

// Static pages (privacy, terms, about, refund…)
const Page = model(
  'Page',
  new Schema(
    {
      slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
      title: { type: String, required: true },
      body: { type: String, default: '' }, // simple markdown: # headings, - lists, **bold**
      active: { type: Boolean, default: true },
    },
    opts
  )
);

// Role-play scenarios & voice-chat modes (seeded from the built-in lists; fully editable)
const ScenarioDoc = model(
  'ScenarioDoc',
  new Schema(
    {
      key: { type: String, required: true, unique: true },
      title: { type: String, required: true },
      subtitle: String,
      emoji: { type: String, default: '💬' },
      level: { type: String, default: 'all' },
      brief: { type: String, default: '' }, // instructions for the AI tutor
      image: String,
      premium: { type: Boolean, default: false },
      order: { type: Number, default: 0 },
      active: { type: Boolean, default: true },
    },
    opts
  )
);
const AudienceDoc = model(
  'AudienceDoc',
  new Schema(
    {
      key: { type: String, required: true, unique: true },
      title: { type: String, required: true },
      subtitle: String,
      emoji: { type: String, default: '💬' },
      icon: { type: String, default: 'roleplay' },
      starters: { type: [String], default: [] },
      rules: { type: [String], default: [] },
      order: { type: Number, default: 0 },
      active: { type: Boolean, default: true },
    },
    opts
  )
);

// Onboarding choices (languages, goals, interests)
const OptionItem = model(
  'OptionItem',
  new Schema(
    {
      group: { type: String, enum: ['language', 'goal', 'interest', 'city'], required: true, index: true },
      value: { type: String, required: true },
      label: String,
      emoji: String,
      order: { type: Number, default: 0 },
      active: { type: Boolean, default: true },
    },
    opts
  )
);

// Reusable notification texts
const NotifTemplate = model(
  'NotifTemplate',
  new Schema(
    {
      key: { type: String, required: true, unique: true },
      title: { type: String, required: true },
      body: String,
      link: String,
      note: String,
    },
    opts
  )
);

// Scheduled broadcasts
const ScheduledPush = model(
  'ScheduledPush',
  new Schema(
    {
      title: { type: String, required: true },
      body: String,
      link: String,
      segment: { type: String, default: 'all' },
      city: String,
      sendAt: { type: Date, required: true, index: true },
      repeat: { type: String, enum: ['none', 'daily', 'weekly'], default: 'none' },
      status: { type: String, enum: ['scheduled', 'sent', 'cancelled'], default: 'scheduled' },
      lastSentAt: Date,
      createdBy: String,
    },
    opts
  )
);

module.exports = {
  Banner, WordOfDay, Challenge, ChallengeDone, Badge, UserBadge, Coupon, CouponUse, Faq, Ticket, Page,
  ScenarioDoc, AudienceDoc, OptionItem, NotifTemplate, ScheduledPush,
};
