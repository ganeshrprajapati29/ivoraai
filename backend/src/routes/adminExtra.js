// Admin console, part 2: a schema-driven content registry (generic list / create / edit / delete / bulk for every
// managed collection), support tickets, scheduled pushes, user create and deep analytics.
const mongoose = require('mongoose');
const { asyncH, istDay, normalisePhone } = require('../utils');
const C = require('../models/Content');
const User = require('../models/User');
const CallSession = require('../models/CallSession');
const { LessonProgress, Certificate } = require('../models/Learning');
const { Payment, WalletTxn } = require('../models/Billing');
const { Vocab } = require('../models/Vocab');
const { QuizQuestion, QuizProgress } = require('../models/Quiz');
const { ChatThread, ChatMessage } = require('../models/Chat');
const { MistakeLog } = require('../services/mistakes');
const { AuditLog, Broadcast } = require('../models/Admin');
const notifyMod = require('../services/notify');
const content = require('../services/content');

const LINK_HELP = 'In-app link: home, learn, voice, premium, invite, vocab, leaderboard, badges, help, plan, scenario:<id>, page:<slug>, url:https://…';
const F = (k, label, type = 'text', extra = {}) => ({ k, label, type, ...extra });
const active = F('active', 'Active', 'bool', { default: true });
const order = F('order', 'Order', 'number', { default: 0, help: 'Lower comes first' });
const levelSel = F('level', 'Level', 'select', { options: ['all', 'beginner', 'elementary', 'intermediate', 'advanced'], default: 'all' });

// Every collection the console can manage. `ro` = read-only (view, filter, export, delete only).
const RESOURCES = {
  banners: {
    model: C.Banner, label: 'Home banners', icon: 'image', group: 'App content', role: 'editor',
    fields: [F('title', 'Title', 'text', { required: true }), F('subtitle', 'Subtitle'), F('image', 'Image', 'image', { help: 'https:// URL, or an app picture like roleplay/interview, photo/goal_daily, illus/learn' }), F('cta', 'Button text', 'text', { default: 'Open' }), F('link', 'Opens', 'text', { help: LINK_HELP }), F('color', 'Colour', 'color', { default: '#5B6BFF' }), F('audience', 'Show to', 'select', { options: ['all', 'free', 'premium', 'new'], default: 'all' }), F('startAt', 'Starts', 'datetime'), F('endAt', 'Ends', 'datetime'), order, active, F('clicks', 'Taps', 'number', { readonly: true })],
    list: ['title', 'link', 'audience', 'clicks', 'active'], search: ['title', 'subtitle'], sort: { order: 1, createdAt: -1 },
  },
  words: {
    model: C.WordOfDay, label: 'Word of the day', icon: 'book', group: 'App content', role: 'editor',
    fields: [F('word', 'Word', 'text', { required: true }), F('meaning', 'Meaning (simple English)'), F('hindi', 'Hindi'), F('example', 'Example sentence', 'textarea'), F('pronunciation', 'Say it like', 'text', { help: 'e.g. ri-ZIL-yuhns' }), levelSel, F('date', 'Show on date', 'date', { help: 'Leave empty to rotate daily' }), active],
    list: ['word', 'meaning', 'hindi', 'date', 'active'], search: ['word', 'meaning', 'hindi'], sort: { createdAt: -1 },
  },
  challenges: {
    model: C.Challenge, label: 'Daily challenges', icon: 'target', group: 'App content', role: 'editor',
    fields: [F('title', 'Title', 'text', { required: true }), F('prompt', 'Situation'), F('sentence', 'Sentence to say', 'textarea', { required: true }), F('hint', 'Hindi help'), F('xp', 'XP reward', 'number', { default: 30 }), levelSel, F('date', 'Show on date', 'date', { help: 'Leave empty to rotate daily' }), active, F('completions', 'Completed', 'number', { readonly: true })],
    list: ['title', 'sentence', 'xp', 'completions', 'active'], search: ['title', 'sentence'], sort: { createdAt: -1 },
  },
  badges: {
    model: C.Badge, label: 'Badges', icon: 'award', group: 'Gamification', role: 'editor', key: 'key',
    fields: [F('key', 'Key', 'text', { required: true, help: 'Unique id, e.g. streak_7' }), F('title', 'Title', 'text', { required: true }), F('description', 'Description'), F('icon', '3D icon', 'select', { options: ['trophy', 'streak', 'xp', 'lessons', 'roleplay', 'interview', 'minutes', 'vocabulary', 'certificate', 'premium', 'target', 'mic', 'star'] }), F('rule', 'Earned for', 'select', { options: ['streak', 'xp', 'lessons', 'calls', 'minutes', 'words', 'certificates', 'invites', 'challenges'], required: true }), F('threshold', 'Needed', 'number', { required: true }), F('xpReward', 'Bonus XP', 'number', { default: 0 }), order, active],
    list: ['title', 'rule', 'threshold', 'xpReward', 'active'], search: ['title', 'key'], sort: { order: 1 },
  },
  'user-badges': {
    model: C.UserBadge, label: 'Badges earned', icon: 'award', group: 'Gamification', ro: true,
    fields: [F('user', 'Learner', 'user'), F('key', 'Badge'), F('createdAt', 'Earned', 'datetime')], list: ['user', 'key', 'createdAt'], search: ['key'], sort: { createdAt: -1 },
  },
  'challenge-done': {
    model: C.ChallengeDone, label: 'Challenge completions', icon: 'target', group: 'Gamification', ro: true,
    fields: [F('user', 'Learner', 'user'), F('day', 'Day'), F('score', 'Score', 'number'), F('createdAt', 'At', 'datetime')], list: ['user', 'day', 'score', 'createdAt'], search: ['day'], sort: { createdAt: -1 },
  },
  scenarios: {
    model: C.ScenarioDoc, label: 'Role-play scenarios', icon: 'theater', group: 'Learning', role: 'editor', key: 'key', after: content.refresh,
    fields: [F('key', 'Key', 'text', { required: true, help: 'Unique id, e.g. job_interview' }), F('title', 'Title', 'text', { required: true }), F('subtitle', 'Subtitle'), F('emoji', 'Emoji'), levelSel, F('brief', 'Instructions for the AI tutor', 'textarea', { rows: 6 }), F('image', 'Image', 'image'), F('premium', 'Premium only', 'bool'), order, active],
    list: ['emoji', 'title', 'level', 'premium', 'active'], search: ['title', 'key'], sort: { order: 1 },
  },
  'quiz-questions': {
    model: QuizQuestion, label: 'Quiz questions', icon: 'target', group: 'Learning', role: 'editor',
    fields: [F('type', 'Type', 'select', { options: ['mcq', 'fill', 'translate', 'order'], default: 'mcq', help: 'order = learner puts the words of “Sentence” in order' }), F('level', 'Level', 'select', { options: ['beginner', 'elementary', 'intermediate', 'advanced'], default: 'beginner' }), F('topic', 'Topic', 'select', { options: ['grammar', 'vocabulary', 'idioms', 'daily', 'office', 'mistakes'], default: 'grammar' }), F('question', 'Question', 'textarea', { required: true, help: 'Use ___ for a blank' }), F('options', 'Options', 'list', { help: 'One per line (4 is best). Not needed for “order”.' }), F('answer', 'Correct option number (0 = first)', 'number', { default: 0 }), F('sentence', 'Sentence (for “order”)'), F('explain', 'Explanation', 'textarea'), active, F('ai', 'Written by AI', 'bool', { readonly: true }), F('asked', 'Asked', 'number', { readonly: true }), F('correct', 'Answered right', 'number', { readonly: true })],
    list: ['question', 'topic', 'level', 'asked', 'correct', 'active'], search: ['question', 'explain'], filters: { topic: ['grammar', 'vocabulary', 'idioms', 'daily', 'office', 'mistakes'], level: ['beginner', 'elementary', 'intermediate', 'advanced'] }, sort: { createdAt: -1 },
  },
  'quiz-progress': {
    model: QuizProgress, label: 'Quiz answers (revision boxes)', icon: 'target', group: 'Learning', ro: true,
    fields: [F('user', 'Learner', 'user'), F('box', 'Box (0–5)', 'number'), F('right', 'Right', 'number'), F('wrong', 'Wrong', 'number'), F('due', 'Next revision', 'datetime'), F('lastAt', 'Last answered', 'datetime')], list: ['user', 'box', 'right', 'wrong', 'due'], search: [], sort: { lastAt: -1 },
  },
  'learner-mistakes': {
    model: MistakeLog, label: 'Learner mistakes', icon: 'target', group: 'Learning', ro: true,
    fields: [F('user', 'Learner', 'user'), F('title', 'Mistake'), F('rule', 'Rule'), F('count', 'Times', 'number'), F('fixed', 'Fixed by repeating', 'number'), F('learned', 'Learned', 'bool'), F('lastAt', 'Last', 'datetime')],
    list: ['user', 'title', 'count', 'fixed', 'learned', 'lastAt'], search: ['title', 'rule'], sort: { lastAt: -1 },
  },
  'chat-threads': {
    model: ChatThread, label: 'Text chats', icon: 'mic', group: 'Learning', ro: true,
    fields: [F('user', 'Learner', 'user'), F('mode', 'Mode'), F('title', 'Title'), F('count', 'Messages', 'number'), F('corrections', 'Corrections', 'number'), F('lastText', 'Last message'), F('lastAt', 'Last', 'datetime')], list: ['user', 'title', 'count', 'corrections', 'lastAt'], search: ['title', 'mode'], filters: { mode: ['free', 'grammar', 'translate', 'interview', 'vocab', 'roleplay'] }, sort: { lastAt: -1 },
  },
  'chat-messages': {
    model: ChatMessage, label: 'Chat messages', icon: 'mic', group: 'Learning', ro: true,
    fields: [F('user', 'Learner', 'user'), F('role', 'From'), F('text', 'Text', 'textarea'), F('createdAt', 'At', 'datetime')], list: ['user', 'role', 'text', 'createdAt'], search: ['text'], filters: { role: ['user', 'tutor'] }, sort: { createdAt: -1 },
  },
  audiences: {
    model: C.AudienceDoc, label: 'Voice chat modes', icon: 'mic', group: 'Learning', role: 'editor', key: 'key', after: content.refresh,
    fields: [F('key', 'Key', 'text', { required: true }), F('title', 'Title', 'text', { required: true }), F('subtitle', 'Subtitle'), F('emoji', 'Emoji'), F('icon', '3D icon'), F('starters', 'Suggestion chips', 'list', { help: 'One per line' }), F('rules', 'Rules for the AI tutor', 'list', { help: 'One rule per line' }), order, active],
    list: ['emoji', 'title', 'subtitle', 'active'], search: ['title', 'key'], sort: { order: 1 },
  },
  options: {
    model: C.OptionItem, label: 'Onboarding choices', icon: 'list', group: 'Learning', role: 'editor', after: content.refresh,
    fields: [F('group', 'Group', 'select', { options: ['language', 'goal', 'interest', 'city'], required: true }), F('value', 'Value', 'text', { required: true }), F('label', 'Label'), F('emoji', 'Emoji'), order, active],
    list: ['group', 'value', 'emoji', 'active'], search: ['value', 'label'], filters: { group: ['language', 'goal', 'interest', 'city'] }, sort: { group: 1, order: 1 },
  },
  faq: {
    model: C.Faq, label: 'FAQ', icon: 'help', group: 'Support', role: 'editor',
    fields: [F('category', 'Category', 'text', { default: 'General' }), F('question', 'Question', 'text', { required: true }), F('answer', 'Answer', 'textarea', { required: true, rows: 5 }), order, active],
    list: ['category', 'question', 'active'], search: ['question', 'answer', 'category'], sort: { category: 1, order: 1 },
  },
  pages: {
    model: C.Page, label: 'Pages', icon: 'file', group: 'App content', role: 'editor', key: 'slug',
    fields: [F('slug', 'Slug', 'text', { required: true, help: 'about, privacy, terms, refund… (open in app with page:<slug>)' }), F('title', 'Title', 'text', { required: true }), F('body', 'Content', 'markdown', { rows: 14, help: '# Heading, - list item, **bold**' }), active],
    list: ['slug', 'title', 'active', 'updatedAt'], search: ['slug', 'title'], sort: { slug: 1 },
  },
  coupons: {
    model: C.Coupon, label: 'Coupons', icon: 'tag', group: 'Money', role: 'admin', key: 'code',
    fields: [F('code', 'Code', 'text', { required: true, help: 'Letters and numbers, e.g. DIWALI50' }), F('description', 'Note'), F('type', 'Type', 'select', { options: ['percent', 'flat'], default: 'percent' }), F('value', 'Value (% or ₹)', 'number', { required: true }), F('plans', 'Only for plans', 'list', { help: 'Plan ids, one per line. Empty = all plans' }), F('maxUses', 'Max uses (0 = unlimited)', 'number', { default: 0 }), F('perUser', 'Uses per learner', 'number', { default: 1 }), F('startAt', 'Starts', 'datetime'), F('endAt', 'Ends', 'datetime'), active, F('used', 'Used', 'number', { readonly: true })],
    list: ['code', 'type', 'value', 'used', 'maxUses', 'active'], search: ['code', 'description'], sort: { createdAt: -1 },
  },
  'coupon-uses': {
    model: C.CouponUse, label: 'Coupon redemptions', icon: 'tag', group: 'Money', ro: true,
    fields: [F('user', 'Learner', 'user'), F('coupon', 'Coupon', 'ref', { ref: 'Coupon', show: 'code' }), F('orderId', 'Order'), F('discount', 'Discount ₹', 'number'), F('createdAt', 'At', 'datetime')], list: ['user', 'coupon', 'discount', 'createdAt'], search: ['orderId'], sort: { createdAt: -1 },
  },
  templates: {
    model: C.NotifTemplate, label: 'Notification templates', icon: 'bell', group: 'Engagement', role: 'editor', key: 'key',
    fields: [F('key', 'Key', 'text', { required: true }), F('title', 'Title', 'text', { required: true }), F('body', 'Message', 'textarea'), F('link', 'Opens', 'text', { help: LINK_HELP }), F('note', 'Internal note')],
    list: ['key', 'title', 'link'], search: ['key', 'title'], sort: { key: 1 },
  },
  scheduled: {
    model: C.ScheduledPush, label: 'Scheduled pushes', icon: 'clock', group: 'Engagement', role: 'editor',
    fields: [F('title', 'Title', 'text', { required: true }), F('body', 'Message', 'textarea'), F('link', 'Opens', 'text', { help: LINK_HELP }), F('segment', 'Send to', 'select', { options: ['all', 'premium', 'free', 'inactive7', 'new7', 'not_onboarded', 'city'], default: 'all' }), F('city', 'City (for segment = city)'), F('sendAt', 'Send at', 'datetime', { required: true }), F('repeat', 'Repeat', 'select', { options: ['none', 'daily', 'weekly'], default: 'none' }), F('status', 'Status', 'select', { options: ['scheduled', 'sent', 'cancelled'], default: 'scheduled' }), F('lastSentAt', 'Last sent', 'datetime', { readonly: true })],
    list: ['title', 'segment', 'sendAt', 'repeat', 'status'], search: ['title'], filters: { status: ['scheduled', 'sent', 'cancelled'] }, sort: { sendAt: -1 },
  },
  notifications: {
    model: notifyMod.Notification, label: 'In-app notifications', icon: 'bell', group: 'Engagement', ro: true,
    fields: [F('user', 'Learner', 'user'), F('type', 'Type'), F('title', 'Title'), F('body', 'Message'), F('read', 'Read', 'bool'), F('createdAt', 'At', 'datetime')], list: ['user', 'type', 'title', 'read', 'createdAt'], search: ['title', 'body'], filters: { type: ['reminder', 'streak', 'certificate', 'lesson', 'payment', 'info'] }, sort: { createdAt: -1 },
  },
  broadcasts: {
    model: Broadcast, label: 'Broadcast history', icon: 'send', group: 'Engagement', ro: true,
    fields: [F('title', 'Title'), F('segment', 'Segment'), F('status', 'Status'), F('recipients', 'Learners', 'number'), F('pushSent', 'Pushes', 'number'), F('pushFailed', 'Failed', 'number'), F('createdBy', 'By'), F('createdAt', 'At', 'datetime')], list: ['title', 'segment', 'status', 'recipients', 'pushSent', 'createdAt'], search: ['title'], sort: { createdAt: -1 },
  },
  vocab: {
    model: Vocab, label: 'Saved words', icon: 'book', group: 'Learning', ro: true,
    fields: [F('user', 'Learner', 'user'), F('word', 'Word'), F('meaning', 'Meaning'), F('source', 'From'), F('box', 'Box', 'number'), F('mastered', 'Mastered', 'bool'), F('createdAt', 'Saved', 'datetime')], list: ['user', 'word', 'source', 'box', 'mastered'], search: ['word', 'meaning'], filters: { source: ['call', 'lesson', 'manual', 'correction'] }, sort: { createdAt: -1 },
  },
  progress: {
    model: LessonProgress, label: 'Lesson progress', icon: 'chart', group: 'Learning', ro: true,
    fields: [F('user', 'Learner', 'user'), F('lessonId', 'Lesson'), F('status', 'Status'), F('bestScore', 'Best score', 'number'), F('attempts', 'Attempts', 'number'), F('xpEarned', 'XP', 'number'), F('updatedAt', 'Updated', 'datetime')], list: ['user', 'lessonId', 'status', 'bestScore', 'attempts'], search: ['lessonId'], filters: { status: ['started', 'completed'] }, sort: { updatedAt: -1 },
  },
  'wallet-ledger': {
    model: WalletTxn, label: 'Wallet ledger', icon: 'wallet', group: 'Money', ro: true,
    fields: [F('user', 'Learner', 'user'), F('type', 'Type'), F('amount', 'Paise', 'number'), F('balanceAfter', 'Balance after', 'number'), F('title', 'Title'), F('createdAt', 'At', 'datetime')], list: ['user', 'type', 'amount', 'title', 'createdAt'], search: ['title'], filters: { type: ['credit', 'debit'] }, sort: { createdAt: -1 },
  },
  audit: {
    model: AuditLog, label: 'Audit trail', icon: 'shield', group: 'System', ro: true, role: 'admin',
    fields: [F('adminEmail', 'Admin'), F('action', 'Action'), F('target', 'Target'), F('ip', 'IP'), F('createdAt', 'At', 'datetime')], list: ['adminEmail', 'action', 'target', 'createdAt'], search: ['action', 'target', 'adminEmail'], sort: { createdAt: -1 },
  },
};

const ROLE_N = { owner: 4, admin: 3, editor: 2, support: 1 };
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function describe(name, r) {
  return { name, label: r.label, icon: r.icon, group: r.group, ro: !!r.ro, role: r.role || 'support', fields: r.fields.map(({ ref, ...f }) => f), list: r.list, filters: r.filters || {}, key: r.key || null };
}

// Turn form input into a safe document for this resource.
function clean(r, body, isNew) {
  const out = {};
  for (const f of r.fields) {
    if (f.readonly || ['user', 'ref'].includes(f.type) || f.k === 'createdAt' || f.k === 'updatedAt') continue;
    if (!(f.k in body)) {
      if (isNew && f.default !== undefined) out[f.k] = f.default;
      continue;
    }
    let v = body[f.k];
    switch (f.type) {
      case 'number': v = v === '' || v == null ? (f.default ?? 0) : Number(v); if (!Number.isFinite(v)) throw Object.assign(new Error(`${f.label} must be a number`), { status: 400, expose: true }); break;
      case 'bool': v = v === true || v === 'true' || v === 'on' || v === 1; break;
      case 'list': v = (Array.isArray(v) ? v : String(v || '').split('\n')).map((x) => String(x).trim()).filter(Boolean).slice(0, 100); break;
      case 'datetime': v = v ? new Date(v) : null; if (v && isNaN(v)) v = null; break;
      case 'select': if (f.options && v !== '' && !f.options.includes(v)) throw Object.assign(new Error(`${f.label}: choose one of ${f.options.join(', ')}`), { status: 400, expose: true }); break;
      default: v = v == null ? '' : String(v).slice(0, f.type === 'markdown' || f.type === 'textarea' ? 20000 : 500);
    }
    out[f.k] = v;
  }
  for (const f of r.fields) if (f.required && isNew && (out[f.k] === undefined || out[f.k] === '' || out[f.k] === null)) throw Object.assign(new Error(`${f.label} is required`), { status: 400, expose: true });
  if (r.model === C.Coupon && out.code) out.code = out.code.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  return out;
}

module.exports = function mount(router, { need, audit, fail }) {
  const canSee = (req, r) => ROLE_N[req.admin.role] >= ROLE_N[r.ro ? r.role || 'support' : 'support'];
  const canEdit = (req, r) => !r.ro && ROLE_N[req.admin.role] >= ROLE_N[r.role || 'editor'];
  const res = (name) => {
    const r = RESOURCES[name];
    if (!r) throw fail(404, 'Unknown section');
    return r;
  };

  router.get('/resources', (req, rs) => rs.json({ resources: Object.entries(RESOURCES).filter(([, r]) => canSee(req, r)).map(([n, r]) => describe(n, r)) }));

  router.get(
    '/r/:res',
    asyncH(async (req, rs) => {
      const r = res(req.params.res);
      if (!canSee(req, r)) throw fail(403, 'No access');
      const q = {};
      const s = String(req.query.q || '').trim();
      if (s) {
        const rx = new RegExp(esc(s), 'i');
        const or = (r.search || []).map((k) => ({ [k]: rx }));
        if (r.fields.some((f) => f.type === 'user')) {
          const users = await User.find({ $or: [{ name: rx }, { phone: rx }] }).select('_id').limit(200).lean();
          if (users.length) or.push({ user: { $in: users.map((u) => u._id) } });
        }
        if (or.length) q.$or = or;
      }
      for (const [k, vals] of Object.entries(r.filters || {})) if (req.query[k] && vals.includes(req.query[k])) q[k] = req.query[k];
      if (req.query.active === 'true' || req.query.active === 'false') q.active = req.query.active === 'true';
      if (req.query.user && mongoose.isValidObjectId(req.query.user)) q.user = req.query.user;
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(200, parseInt(req.query.limit, 10) || 25);
      let find = r.model.find(q).sort(r.sort || { createdAt: -1 }).skip((page - 1) * limit).limit(limit);
      if (r.fields.some((f) => f.type === 'user')) find = find.populate('user', 'name phone');
      for (const f of r.fields.filter((x) => x.type === 'ref')) find = find.populate(f.k, f.show);
      const [items, total] = await Promise.all([find.lean(), r.model.countDocuments(q)]);
      rs.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)), resource: describe(req.params.res, r) });
    })
  );
  router.get(
    '/r/:res/:id',
    asyncH(async (req, rs) => {
      const r = res(req.params.res);
      if (!canSee(req, r) || !mongoose.isValidObjectId(req.params.id)) throw fail(404, 'Not found');
      const doc = await r.model.findById(req.params.id).lean();
      if (!doc) throw fail(404, 'Not found');
      rs.json({ item: doc });
    })
  );
  router.post(
    '/r/:res',
    asyncH(async (req, rs) => {
      const r = res(req.params.res);
      if (!canEdit(req, r)) throw fail(403, 'No access');
      try {
        const doc = await r.model.create(clean(r, req.body || {}, true));
        await audit(req, req.admin, `${req.params.res}.create`, doc._id);
        if (r.after) await r.after();
        rs.json({ ok: true, item: doc });
      } catch (e) {
        if (e.code === 11000) throw fail(400, 'This key already exists');
        throw e.status ? e : fail(400, e.message);
      }
    })
  );
  router.put(
    '/r/:res/:id',
    asyncH(async (req, rs) => {
      const r = res(req.params.res);
      if (!canEdit(req, r) || !mongoose.isValidObjectId(req.params.id)) throw fail(403, 'No access');
      try {
        const doc = await r.model.findByIdAndUpdate(req.params.id, { $set: clean(r, req.body || {}, false) }, { new: true, runValidators: true });
        if (!doc) throw fail(404, 'Not found');
        await audit(req, req.admin, `${req.params.res}.update`, doc._id);
        if (r.after) await r.after();
        rs.json({ ok: true, item: doc });
      } catch (e) {
        if (e.code === 11000) throw fail(400, 'This key already exists');
        throw e.status ? e : fail(400, e.message);
      }
    })
  );
  router.delete(
    '/r/:res/:id',
    asyncH(async (req, rs) => {
      const r = res(req.params.res);
      const ok = r.ro ? ROLE_N[req.admin.role] >= ROLE_N.admin : canEdit(req, r);
      if (!ok || !mongoose.isValidObjectId(req.params.id) || req.params.res === 'audit') throw fail(403, 'No access');
      await r.model.deleteOne({ _id: req.params.id });
      await audit(req, req.admin, `${req.params.res}.delete`, req.params.id);
      if (r.after) await r.after();
      rs.json({ ok: true });
    })
  );
  router.post(
    '/r/:res/bulk',
    asyncH(async (req, rs) => {
      const r = res(req.params.res);
      const ids = (req.body?.ids || []).filter((x) => mongoose.isValidObjectId(x)).slice(0, 500);
      const action = req.body?.action;
      if (!ids.length) throw fail(400, 'Nothing selected');
      if (action === 'delete') {
        if ((r.ro ? ROLE_N[req.admin.role] < ROLE_N.admin : !canEdit(req, r)) || req.params.res === 'audit') throw fail(403, 'No access');
        await r.model.deleteMany({ _id: { $in: ids } });
      } else if (action === 'activate' || action === 'deactivate') {
        if (!canEdit(req, r) || !r.fields.some((f) => f.k === 'active')) throw fail(400, 'Not possible here');
        await r.model.updateMany({ _id: { $in: ids } }, { active: action === 'activate' });
      } else throw fail(400, 'Unknown action');
      await audit(req, req.admin, `${req.params.res}.bulk.${action}`, `${ids.length} items`);
      if (r.after) await r.after();
      rs.json({ ok: true, count: ids.length });
    })
  );
  router.get(
    '/export/:res',
    need('admin'),
    asyncH(async (req, rs) => {
      const r = res(req.params.res);
      let find = r.model.find().sort(r.sort || { createdAt: -1 }).limit(20000);
      if (r.fields.some((f) => f.type === 'user')) find = find.populate('user', 'name phone');
      const items = await find.lean();
      const cols = r.fields.map((f) => f.k);
      const cell = (v) => {
        if (v && typeof v === 'object' && v.phone) v = `${v.name || ''} +${v.phone}`;
        else if (Array.isArray(v)) v = v.join(' | ');
        else if (v instanceof Date) v = v.toISOString();
        const t = v == null ? '' : String(v);
        return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
      };
      rs.setHeader('Content-Type', 'text/csv; charset=utf-8');
      rs.setHeader('Content-Disposition', `attachment; filename="ivora-${req.params.res}-${istDay()}.csv"`);
      rs.send([cols.join(','), ...items.map((it) => cols.map((c) => cell(it[c])).join(','))].join('\n'));
    })
  );

  // ---------- Users: create ----------
  router.post(
    '/users',
    need('support'),
    asyncH(async (req, rs) => {
      const phone = normalisePhone(req.body?.countryCode || '91', req.body?.phone || '')?.full;
      if (!phone) throw fail(400, 'Enter a valid mobile number');
      if (await User.exists({ phone })) throw fail(400, 'A learner with this number already exists');
      const u = new User({
        phone,
        name: String(req.body?.name || '').trim().slice(0, 60) || undefined,
        city: String(req.body?.city || '').trim().slice(0, 40) || undefined,
        level: ['beginner', 'elementary', 'intermediate', 'advanced'].includes(req.body?.level) ? req.body.level : 'beginner',
        nativeLanguage: req.body?.nativeLanguage || 'Hindi',
        goal: req.body?.goal || 'Daily conversation',
        adminNote: String(req.body?.adminNote || '').slice(0, 500),
      });
      const days = parseInt(req.body?.premiumDays, 10);
      if (days > 0) {
        u.plan = 'premium';
        u.premiumUntil = new Date(Date.now() + days * 86400000);
      }
      await u.save();
      await audit(req, req.admin, 'user.create', u._id, { phone: `…${phone.slice(-4)}` });
      rs.json({ ok: true, user: { id: u._id } });
    })
  );
  router.get(
    '/users/:id/extra',
    asyncH(async (req, rs) => {
      if (!mongoose.isValidObjectId(req.params.id)) throw fail(404, 'Not found');
      const [badges, tickets, words, challenges, coupons] = await Promise.all([
        C.UserBadge.find({ user: req.params.id }).sort({ createdAt: -1 }).lean(),
        C.Ticket.find({ user: req.params.id }).sort({ updatedAt: -1 }).limit(20).select('subject status updatedAt').lean(),
        Vocab.countDocuments({ user: req.params.id }),
        C.ChallengeDone.countDocuments({ user: req.params.id }),
        C.CouponUse.find({ user: req.params.id }).populate('coupon', 'code').lean(),
      ]);
      rs.json({ badges, tickets, words, challenges, coupons });
    })
  );

  // ---------- Support tickets ----------
  router.get(
    '/tickets',
    asyncH(async (req, rs) => {
      const q = {};
      if (['open', 'pending', 'resolved', 'closed'].includes(req.query.status)) q.status = req.query.status;
      if (req.query.q) q.subject = new RegExp(esc(req.query.q), 'i');
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const [items, total, counts] = await Promise.all([
        C.Ticket.find(q).sort({ updatedAt: -1 }).skip((page - 1) * 25).limit(25).populate('user', 'name phone').select('-messages').lean(),
        C.Ticket.countDocuments(q),
        C.Ticket.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      ]);
      rs.json({ items, total, page, pages: Math.max(1, Math.ceil(total / 25)), counts: Object.fromEntries(counts.map((c) => [c._id, c.n])) });
    })
  );
  router.get(
    '/tickets/:id',
    asyncH(async (req, rs) => {
      if (!mongoose.isValidObjectId(req.params.id)) throw fail(404, 'Not found');
      const t = await C.Ticket.findById(req.params.id).populate('user', 'name phone plan city level').lean();
      if (!t) throw fail(404, 'Not found');
      rs.json({ ticket: t });
    })
  );
  router.post(
    '/tickets/:id/reply',
    need('support'),
    asyncH(async (req, rs) => {
      const text = String(req.body?.text || '').trim().slice(0, 4000);
      const t = await C.Ticket.findById(req.params.id);
      if (!t) throw fail(404, 'Not found');
      if (text) {
        t.messages.push({ from: 'admin', by: req.admin.name || 'Ivora support', text });
        t.lastReplyAt = new Date();
        t.unreadByUser = true;
      }
      if (['open', 'pending', 'resolved', 'closed'].includes(req.body?.status)) t.status = req.body.status;
      else if (text) t.status = 'pending';
      if (['low', 'normal', 'high'].includes(req.body?.priority)) t.priority = req.body.priority;
      await t.save();
      if (text) {
        const u = await User.findById(t.user);
        if (u) notifyMod.notify(u, { type: 'info', title: 'Ivora support replied 💬', body: text.slice(0, 120), link: `ticket:${t._id}` }).catch(() => {});
      }
      await audit(req, req.admin, 'ticket.reply', t._id, { status: t.status });
      rs.json({ ok: true, ticket: t });
    })
  );

  // ---------- Push now from a template / scheduled item ----------
  router.post(
    '/scheduled/:id/send-now',
    need('editor'),
    asyncH(async (req, rs) => {
      const p = await C.ScheduledPush.findById(req.params.id);
      if (!p) throw fail(404, 'Not found');
      p.sendAt = new Date();
      p.status = 'scheduled';
      await p.save();
      const n = await content.runScheduledPushes();
      await audit(req, req.admin, 'scheduled.sendNow', p._id);
      rs.json({ ok: true, sent: n });
    })
  );

  // ---------- Analytics ----------
  const days = (n) => Array.from({ length: n }, (_, i) => istDay(new Date(Date.now() - (n - 1 - i) * 86400000)));
  const since = (n) => new Date(Date.now() - n * 86400000);

  router.get(
    '/analytics/funnel',
    asyncH(async (req, rs) => {
      const n = Math.min(365, parseInt(req.query.days, 10) || 30);
      const base = { createdAt: { $gte: since(n) } };
      const ids = (await User.find(base).select('_id').lean()).map((u) => u._id);
      const [signedUp, onboarded, placed, called, lesson, paid] = await Promise.all([
        ids.length,
        User.countDocuments({ ...base, onboarded: true }),
        User.countDocuments({ ...base, placementDone: true }),
        CallSession.distinct('user', { user: { $in: ids }, status: 'ended', durationSeconds: { $gt: 20 } }).then((x) => x.length),
        LessonProgress.distinct('user', { user: { $in: ids }, status: 'completed' }).then((x) => x.length),
        Payment.distinct('user', { user: { $in: ids }, status: 'paid' }).then((x) => x.length),
      ]);
      rs.json({ days: n, steps: [['Signed up', signedUp], ['Finished onboarding', onboarded], ['Placement test', placed], ['First practice call', called], ['Finished a lesson', lesson], ['Paid', paid]] });
    })
  );
  router.get(
    '/analytics/retention',
    asyncH(async (req, rs) => {
      // Weekly cohorts: of learners who joined in week W, how many practised in weeks W+1…W+5
      const weeks = 8;
      const rows = [];
      for (let w = weeks - 1; w >= 0; w--) {
        const start = new Date(Date.now() - (w + 1) * 7 * 86400000);
        const end = new Date(start.getTime() + 7 * 86400000);
        const cohort = (await User.find({ createdAt: { $gte: start, $lt: end } }).select('_id').lean()).map((u) => u._id);
        const cells = [];
        for (let k = 1; k <= 5; k++) {
          const s = new Date(start.getTime() + k * 7 * 86400000);
          if (s > new Date()) { cells.push(null); continue; }
          const e = new Date(s.getTime() + 7 * 86400000);
          const active = cohort.length ? (await CallSession.distinct('user', { user: { $in: cohort }, createdAt: { $gte: s, $lt: e } })).length : 0;
          cells.push(cohort.length ? Math.round((active / cohort.length) * 100) : 0);
        }
        rows.push({ week: istDay(start), size: cohort.length, cells });
      }
      // DAU / WAU / MAU
      const [dau, wau, mau] = await Promise.all([1, 7, 30].map((d) => User.countDocuments({ lastSeenAt: { $gte: since(d) } })));
      rs.json({ rows, dau, wau, mau, stickiness: mau ? Math.round((dau / mau) * 100) : 0 });
    })
  );
  router.get(
    '/analytics/usage',
    asyncH(async (req, rs) => {
      const n = Math.min(90, parseInt(req.query.days, 10) || 30);
      const ds = days(n);
      const [byDay, byMode, byTutor, byHour, byProvider] = await Promise.all([
        CallSession.aggregate([{ $match: { createdAt: { $gte: since(n) } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: '+05:30' } }, calls: { $sum: 1 }, minutes: { $sum: { $divide: ['$durationSeconds', 60] } } } }]),
        CallSession.aggregate([{ $match: { createdAt: { $gte: since(n) } } }, { $group: { _id: '$mode', n: { $sum: 1 }, m: { $sum: '$durationSeconds' } } }, { $sort: { n: -1 } }]),
        CallSession.aggregate([{ $match: { createdAt: { $gte: since(n) } } }, { $group: { _id: '$tutorId', n: { $sum: 1 } } }, { $sort: { n: -1 } }]),
        CallSession.aggregate([{ $match: { createdAt: { $gte: since(n) } } }, { $group: { _id: { $hour: { date: '$createdAt', timezone: '+05:30' } }, n: { $sum: 1 } } }]),
        CallSession.aggregate([{ $match: { createdAt: { $gte: since(n) } } }, { $group: { _id: '$avatarProvider', n: { $sum: 1 } } }]),
      ]);
      const m = Object.fromEntries(byDay.map((x) => [x._id, x]));
      const hours = Array(24).fill(0);
      for (const h of byHour) hours[h._id] = h.n;
      const totalMin = byDay.reduce((s, x) => s + x.minutes, 0);
      rs.json({
        days: ds,
        calls: ds.map((d) => m[d]?.calls || 0),
        minutes: ds.map((d) => Math.round(m[d]?.minutes || 0)),
        byMode: byMode.map((x) => ({ k: x._id || 'talk', n: x.n, minutes: Math.round(x.m / 60) })),
        byTutor: byTutor.map((x) => ({ k: x._id || 'ivora', n: x.n })),
        byProvider: byProvider.map((x) => ({ k: x._id || 'simli', n: x.n })),
        hours,
        totalMinutes: Math.round(totalMin),
        // rough AI cost estimate (OpenAI realtime audio ≈ ₹6 / minute; editable in the UI)
        estCostInr: Math.round(totalMin * 6),
      });
    })
  );
  router.get(
    '/analytics/revenue',
    asyncH(async (req, rs) => {
      const n = Math.min(365, parseInt(req.query.days, 10) || 30);
      const ds = days(n);
      const [byDay, byPlan, byPurpose, payers, coupons] = await Promise.all([
        Payment.aggregate([{ $match: { status: 'paid', createdAt: { $gte: since(n) } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: '+05:30' } }, r: { $sum: '$amount' }, n: { $sum: 1 } } }]),
        Payment.aggregate([{ $match: { status: 'paid', createdAt: { $gte: since(n) } } }, { $group: { _id: '$planId', r: { $sum: '$amount' }, n: { $sum: 1 } } }, { $sort: { r: -1 } }]),
        Payment.aggregate([{ $match: { status: 'paid', createdAt: { $gte: since(n) } } }, { $group: { _id: '$purpose', r: { $sum: '$amount' } } }]),
        Payment.distinct('user', { status: 'paid' }).then((x) => x.length),
        C.CouponUse.aggregate([{ $match: { createdAt: { $gte: since(n) } } }, { $group: { _id: null, n: { $sum: 1 }, d: { $sum: '$discount' } } }]),
      ]);
      const total = await User.estimatedDocumentCount();
      const m = Object.fromEntries(byDay.map((x) => [x._id, x]));
      const revenue = byDay.reduce((s, x) => s + x.r, 0) / 100;
      rs.json({
        days: ds,
        revenue: ds.map((d) => (m[d]?.r || 0) / 100),
        orders: ds.map((d) => m[d]?.n || 0),
        byPlan: byPlan.map((x) => ({ k: x._id || 'wallet', r: x.r / 100, n: x.n })),
        byPurpose: byPurpose.map((x) => ({ k: x._id, r: x.r / 100 })),
        totalRevenue: revenue,
        payers,
        conversion: total ? Math.round((payers / total) * 1000) / 10 : 0,
        arppu: payers ? Math.round(revenue / Math.max(1, payers)) : 0,
        coupons: { used: coupons[0]?.n || 0, discount: coupons[0]?.d || 0 },
      });
    })
  );
  router.get(
    '/analytics/learning',
    asyncH(async (req, rs) => {
      const [lessons, levels, goals, langs, cities, scores, certs, words, challenges] = await Promise.all([
        LessonProgress.aggregate([{ $group: { _id: '$lessonId', started: { $sum: 1 }, done: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } }, avg: { $avg: '$bestScore' } } }, { $sort: { started: -1 } }, { $limit: 40 }]),
        User.aggregate([{ $group: { _id: '$level', n: { $sum: 1 } } }]),
        User.aggregate([{ $group: { _id: '$goal', n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 10 }]),
        User.aggregate([{ $group: { _id: '$nativeLanguage', n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 12 }]),
        User.aggregate([{ $match: { city: { $nin: [null, ''] } } }, { $group: { _id: '$city', n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 15 }]),
        CallSession.aggregate([{ $match: { 'feedback.overallScore': { $gt: 0 } } }, { $group: { _id: null, avg: { $avg: '$feedback.overallScore' }, n: { $sum: 1 } } }]),
        Certificate.countDocuments({ revoked: { $ne: true } }),
        Vocab.estimatedDocumentCount(),
        C.ChallengeDone.estimatedDocumentCount(),
      ]);
      rs.json({
        lessons: lessons.map((l) => ({ id: l._id, started: l.started, done: l.done, rate: l.started ? Math.round((l.done / l.started) * 100) : 0, avg: Math.round(l.avg || 0) })),
        levels: levels.map((x) => ({ k: x._id, n: x.n })),
        goals: goals.map((x) => ({ k: x._id, n: x.n })),
        langs: langs.map((x) => ({ k: x._id, n: x.n })),
        cities: cities.map((x) => ({ k: x._id, n: x.n })),
        avgScore: Math.round(scores[0]?.avg || 0),
        scored: scores[0]?.n || 0,
        certificates: certs,
        words,
        challenges,
      });
    })
  );
  router.get(
    '/analytics/engagement',
    asyncH(async (req, rs) => {
      const [streaks, xp, referrals, notif, topBadges, wotdLevels] = await Promise.all([
        User.aggregate([{ $bucket: { groupBy: '$streak', boundaries: [0, 1, 3, 7, 14, 30, 100000], default: 'other', output: { n: { $sum: 1 } } } }]),
        User.find().sort({ xp: -1 }).limit(10).select('name phone xp streak city').lean(),
        User.aggregate([{ $match: { invitedCount: { $gt: 0 } } }, { $sort: { invitedCount: -1 } }, { $limit: 10 }, { $project: { name: 1, phone: 1, invitedCount: 1 } }]),
        notifyMod.Notification.aggregate([{ $match: { createdAt: { $gte: since(30) } } }, { $group: { _id: '$type', n: { $sum: 1 }, read: { $sum: { $cond: ['$read', 1, 0] } } } }]),
        C.UserBadge.aggregate([{ $group: { _id: '$key', n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 12 }]),
        Promise.resolve(null),
      ]);
      const labels = { 0: '0 days', 1: '1–2', 3: '3–6', 7: '7–13', 14: '14–29', 30: '30+' };
      rs.json({
        streaks: streaks.map((b) => ({ k: labels[b._id] || b._id, n: b.n })),
        topXp: xp.map((u) => ({ name: u.name || 'Learner', phone: u.phone, xp: u.xp, streak: u.streak, city: u.city })),
        topReferrers: referrals.map((u) => ({ name: u.name || 'Learner', phone: u.phone, n: u.invitedCount })),
        notifications: notif.map((x) => ({ k: x._id, n: x.n, readRate: x.n ? Math.round((x.read / x.n) * 100) : 0 })),
        badges: topBadges.map((x) => ({ k: x._id, n: x.n })),
        unused: wotdLevels,
      });
    })
  );

  // ---------- API keys (owner only; stored encrypted, applied instantly) ----------
  const keys = require('../services/keys');
  router.get('/keys', need('owner'), (req, rs) => rs.json({ keys: keys.keyStatus() }));
  router.put(
    '/keys/:key',
    need('owner'),
    asyncH(async (req, rs) => {
      await keys.saveKey(req.params.key, req.body?.value, req.admin.email);
      await audit(req, req.admin, 'keys.update', req.params.key, { cleared: !req.body?.value });
      rs.json({ ok: true, keys: keys.keyStatus() });
    })
  );
  // Full .env editor
  router.get('/env', need('owner'), (req, rs) => rs.json(keys.catalog()));
  router.get('/env/status', need('admin'), asyncH(async (req, rs) => rs.json({ services: await keys.serviceStatus() })));
  router.put(
    '/env',
    need('owner'),
    asyncH(async (req, rs) => {
      const changed = await keys.saveValues(req.body?.values || {}, req.admin.email);
      await audit(req, req.admin, 'env.update', changed.join(', '));
      rs.json({ ok: true, changed, ...keys.catalog(), services: req.body?.check ? await keys.serviceStatus() : undefined });
    })
  );
  router.post(
    '/keys/test',
    need('admin'),
    asyncH(async (req, rs) => {
      const r = await require('../services/providers').deepCheck();
      rs.json({ results: r });
    })
  );
  // Starts a real Simli Auto session for 60 s and returns the room link, so the owner can open it and talk to the tutor
  router.post(
    '/keys/test-call',
    need('admin'),
    asyncH(async (req, rs) => {
      const { getTutor } = require('../services/tutors');
      const t = getTutor(req.body?.tutorId || 'ivora');
      const r = await require('../services/simliAuto').startAutoSession({
        faceId: t.simliAutoFaceId,
        voiceId: t.simliVoiceId,
        systemPrompt: `You are ${t.name}, a friendly Indian English teacher. Speak clear Indian English. Keep replies short.`,
        firstMessage: `Hello! I am ${t.name} from Ivora AI. Can you hear me clearly?`,
        maxSessionLength: 90,
      });
      await audit(req, req.admin, 'keys.testCall', t.id);
      rs.json({ ok: true, roomUrl: r.roomUrl, host: (() => { try { return new URL(r.roomUrl).host; } catch { return ''; } })() });
    })
  );

  // Sidebar counters
  router.get(
    '/counters',
    asyncH(async (req, rs) => {
      const [tickets, scheduled] = await Promise.all([C.Ticket.countDocuments({ status: 'open' }), C.ScheduledPush.countDocuments({ status: 'scheduled' })]);
      rs.json({ tickets, scheduled });
    })
  );
};
module.exports.RESOURCES = RESOURCES;
