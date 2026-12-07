// Mistake engine: finds common English mistakes (especially Indian-English ones) WITHOUT any AI, explains them in Hindi,
// remembers each learner's repeated mistakes, and tells the tutor what to watch for next time.
//
// Algorithm
//  1. Detect: ~40 hand-written rules (regex → fix + Hindi reason + memory tip). Instant, free, always on.
//  2. Merge: AI corrections (when an AI is available) + rule corrections → one "say it better" answer.
//  3. Remember: every hit is logged per learner and rule. Weight = count × 0.5^(days since last / 7)
//     (a mistake you made today matters more than one from last month).
//  4. Focus: the learner's top 3 weighted mistakes are given to the tutor (chat + video calls), who checks them again.
//  5. Repeat-to-learn: after a correction the learner is asked to say/type the right sentence; repeating it correctly
//     counts as "fixed". 3 clean uses in a row → the mistake is marked learned and leaves the focus list.
const mongoose = require('mongoose');
const { Schema } = mongoose;

const MistakeLog =
  mongoose.models.MistakeLog ||
  mongoose.model(
    'MistakeLog',
    new Schema(
      {
        user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
        rule: String, // rule id, or "ai" for AI-only corrections
        title: String,
        count: { type: Number, default: 0 },
        fixed: { type: Number, default: 0 }, // times the learner repeated the right sentence
        streak: { type: Number, default: 0 }, // clean uses in a row since the last mistake
        learned: { type: Boolean, default: false },
        lastAt: Date,
        examples: [{ wrong: String, right: String, source: String, at: Date }],
      },
      { timestamps: true }
    ).index({ user: 1, rule: 1 }, { unique: true })
  );

// [id, title, regex, replacement (string or fn), Hindi reason, short tip]
const R = [
  ['myself-intro', 'Introducing yourself', /(?:^|(?<=[.!?]\s*))[Mm]yself\s+(?=[A-Z][a-z]+\b)/g, 'I am ', '"Myself Rahul" गलत है। परिचय में "I am Rahul" या "My name is Rahul" कहें।', 'Say "I am…" / "My name is…"'],
  ['myself-is', 'Introducing yourself', /\bmyself is\b/gi, 'my name is', '"Myself is…" गलत है — "My name is…" कहें।', 'Say "My name is…"'],
  ['am-having', '"have" for owning', /\b(I am|I'm|we are|they are|he is|she is) having (a|an|one|two|three|four|five|\d+|many|no|some|my|his|her) (?!(?:breakfast|lunch|dinner|tea|coffee|fun|party|meeting|bath|shower|class|good time|great time)\b)/gi, (m, s, w) => `${{ 'i am': 'I have', "i'm": 'I have', 'we are': 'we have', 'they are': 'they have', 'he is': 'he has', 'she is': 'she has' }[s.toLowerCase()]} ${w} `, 'किसी चीज़ के होने (possession) के लिए "have/has" आता है, "am having" नहीं। "I am having two brothers" ✗ → "I have two brothers" ✓', '"I have…", not "I am having…"'],
  ['waiting-since', '"have been waiting for"', /\b(I am|I'm) waiting (since|from) (\d+|two|three|one) (minutes?|hours?|days?)\b/gi, 'I have been waiting for $3 $4', 'कब से इंतज़ार कर रहे हैं — "I have been waiting for 2 hours" (present perfect continuous)।', '"I have been waiting for…"'],
  ['since-duration', '"for" with a length of time', /\bsince (\d+|one|two|three|four|five|six|seven|eight|nine|ten|many|few|last \d+) (minutes?|hours?|days?|weeks?|months?|years?)\b/gi, 'for $1 $2', 'कितने समय से (अवधि) बताने के लिए "for" आता है: for two days। "since" किसी तारीख/समय के साथ आता है: since Monday, since 2020।', '"for 2 days", "since Monday"'],
  ['discuss-about', '"discuss" without "about"', /\bdiscuss(ed|ing)? (about|on) /gi, 'discuss$1 ', '"discuss" के बाद "about" नहीं लगता। "discuss the plan" ✓', '"discuss the plan"'],
  ['revert-back', '"revert back"', /\brevert back\b/gi, 'reply', '"revert back" दोहराव है और ज़्यादातर लोग समझते नहीं। "Please reply" या "Please get back to me" कहें।', '"Please get back to me"'],
  ['return-back', '"return back"', /\breturn(ed)? back\b/gi, 'return$1', '"return" में ही "back" का अर्थ है — "return back" दोहराव है।', '"I returned home"'],
  ['repeat-again', '"repeat again"', /\brepeat again\b/gi, 'repeat', '"repeat" का अर्थ ही दोबारा बोलना है — "again" मत लगाइए।', '"Could you repeat that?"'],
  ['cousin-brother', '"cousin" alone', /\bcousin (brother|sister)\b/gi, 'cousin', 'अंग्रेज़ी में "cousin" लड़का-लड़की दोनों के लिए है — "cousin brother" नहीं कहते।', '"my cousin"'],
  ['today-morning', '"this morning"', /\btoday (morning|evening|afternoon)\b/gi, 'this $1', '"today morning" नहीं, "this morning / this evening" कहते हैं।', '"this morning"'],
  ['yesterday-night', '"last night"', /\byesterday night\b/gi, 'last night', '"yesterday night" नहीं, "last night" कहते हैं।', '"last night"'],
  ['he-dont', '"doesn\'t" with he/she', /\b(he|she|it|my \w+) (don't|do not)\b/gi, (m, s, d) => `${s} ${d.toLowerCase() === 'do not' ? 'does not' : "doesn't"}`, 'He/she/it के साथ "doesn\'t" आता है: "She doesn\'t like tea"।', '"he/she doesn\'t"'],
  ['he-have', '"has" with he/she', /\b(he|she|it) have\b(?! to\b)/gi, '$1 has', 'He/she/it के साथ "has" आता है: "He has a car"।', '"he/she has"'],
  ['he-go', 'verb + s with he/she', /\b(he|she) (go|do|watch|work|live|like|want|play|come|eat|study)\b(?= (to|every|daily|in|at|on|the|a|cricket|tea|coffee|office|school|college)\b)/gi, (m, s, v) => `${s} ${/(ch|sh|o|x|s)$/.test(v) ? v + 'es' : v === 'study' ? 'studies' : v + 's'}`, 'Present simple में he/she/it के साथ verb में s/es लगता है: "She goes", "He works"।', '"She goes", "He works"'],
  ['am-agree', '"I agree"', /\b(I am|I'm) (agree|disagree)\b/gi, 'I $2', '"agree" खुद verb है — "I am agree" नहीं, "I agree" कहें।', '"I agree"'],
  ['did-past', 'did + base verb', /\b(did|didn't|did not) (went|ate|saw|came|gave|took|told|made|got|wrote|bought|said|did|knew|left|met|ran)\b/gi, (m, d, v) => `${d} ${{ went: 'go', ate: 'eat', saw: 'see', came: 'come', gave: 'give', took: 'take', told: 'tell', made: 'make', got: 'get', wrote: 'write', bought: 'buy', said: 'say', did: 'do', knew: 'know', left: 'leave', met: 'meet', ran: 'run' }[v.toLowerCase()]}`, '"did/didn\'t" के बाद verb का पहला रूप आता है: "I didn\'t go" (didn\'t went ✗)।', '"didn\'t go", "did you eat?"'],
  ['more-better', 'double comparative', /\bmore (better|worse|bigger|smaller|easier|faster|cheaper|higher|older|younger)\b/gi, '$1', '"better" पहले से तुलना है — "more better" नहीं कहते।', '"better", not "more better"'],
  ['am-understanding', 'state verbs', /\b(I am|I'm) (understanding|knowing|liking|wanting|needing|believing)\b/gi, (m, s, v) => `I ${{ understanding: 'understand', knowing: 'know', liking: 'like', wanting: 'want', needing: 'need', believing: 'believe' }[v.toLowerCase()]}`, 'understand, know, like, want जैसे verbs आम तौर पर -ing में नहीं आते: "I understand"।', '"I understand", "I know"'],
  ['good-name', '"What is your name?"', /\bwhat is your good name\b/gi, 'what is your name', '"good name" हिंदी के "शुभ नाम" का अनुवाद है — अंग्रेज़ी में बस "What is your name?" या "May I know your name?"।', '"May I know your name?"'],
  ['do-the-needful', 'clear request', /\bdo the needful\b/gi, 'do what is needed', '"do the needful" पुराना है — साफ़ बताइए क्या करना है: "Please send the file"।', 'Say exactly what you need'],
  ['out-of-station', '"out of town"', /\bout of station\b/gi, 'out of town', '"out of station" भारत में ही बोला जाता है — "out of town" कहें।', '"I am out of town"'],
  ['passed-out', '"graduated"', /\bpass(ed)? out (of|from) (college|school|university)\b/gi, 'graduated from $3', '"passed out" का अर्थ अंग्रेज़ी में बेहोश होना है 😄 — "I graduated from college" कहें।', '"I graduated in 2022"'],
  ['explain-me', '"explain to me"', /\bexplain me\b/gi, 'explain to me', '"explain" के बाद "to me" आता है: "Can you explain it to me?"।', '"explain it to me"'],
  ['according-to-me', '"In my opinion"', /\baccording to me\b/gi, 'in my opinion', '"according to me" कम natural है — "In my opinion" या "I think" कहें।', '"I think…", "In my opinion…"'],
  ['can-able', '"can" or "be able to"', /\bcan able to\b/gi, 'can', '"can" और "able to" एक साथ नहीं आते — "I can do it" या "I am able to do it"।', '"I can…"'],
  ['go-to-home', '"go home"', /\b(go|going|went|come|came|reach|reached|coming) to home\b/gi, '$1 home', '"home" से पहले "to" नहीं लगता: "I went home"।', '"go home"'],
  ['elder-than', '"older than"', /\belder than\b/gi, 'older than', '"than" के साथ "older" आता है; "elder" सिर्फ़ "my elder brother" जैसे में।', '"older than"'],
  ['each-every', '"every"', /\beach and every\b/gi, 'every', '"each and every" दोहराव है — बस "every" कहें।', '"every"'],
  ['the-same', 'repeat the noun', /\b(send|share|check|do|forward|review) the same\b/gi, '$1 it', 'ईमेल में "the same" की जगह "it" या चीज़ का नाम लिखें: "Please send it"।', '"Please send it"'],
  ['on-tomorrow', 'no "on" before today/tomorrow', /\bon (tomorrow|today|yesterday)\b/gi, '$1', 'today/tomorrow/yesterday से पहले "on" नहीं लगता।', '"See you tomorrow"'],
  ['article-a-vowel', '"an" before a vowel sound', /\ba (apple|orange|engineer|actor|hour|honest|idea|egg|office|interview|umbrella|elephant|email|MBA|uncle|example|answer|accident|airport|ice)\b/gi, 'an $1', 'Vowel sound (a, e, i, o, u, या silent h) से पहले "an": an apple, an hour।', '"an apple", "an hour"'],
  ['article-an-consonant', '"a" before a consonant sound', /\ban (book|car|pen|phone|job|university|year|one|house|man|woman|girl|boy|good|big|small|new)\b/gi, 'a $1', 'Consonant sound से पहले "a": a book, a university (यू-निवर्सिटी)।', '"a book", "a university"'],
  ['have-went', 'have + past participle', /\b(have|has|had) (went|ate|came|wrote|took|gave|saw|did|ran)\b/gi, (m, h, v) => `${h} ${{ went: 'gone', ate: 'eaten', came: 'come', wrote: 'written', took: 'taken', gave: 'given', saw: 'seen', did: 'done', ran: 'run' }[v.toLowerCase()]}`, 'have/has/had के बाद verb का तीसरा रूप: "I have gone", "She has eaten"।', '"have gone", "has eaten"'],
  ['i-is', 'I am / you are', /\b(I is|I are|you is|we is|they is)\b/gi, (m) => ({ 'i is': 'I am', 'i are': 'I am', 'you is': 'you are', 'we is': 'we are', 'they is': 'they are' }[m.toLowerCase()]), 'I → am, you/we/they → are, he/she/it → is।', '"I am", "you are"'],
  ['people-is', 'plural verb', /\b(people|children|police) (is|was|has)\b/gi, (m, n, v) => `${n} ${{ is: 'are', was: 'were', has: 'have' }[v.toLowerCase()]}`, '"people/children/police" बहुवचन हैं: "People are…"।', '"people are"'],
  ['less-people', '"fewer" with countable things', /\bless (people|students|cars|mistakes|days|friends|questions)\b/gi, 'fewer $1', 'गिनी जाने वाली चीज़ों के लिए "fewer": fewer people; "less" बिना गिनती वाली के लिए: less water।', '"fewer people"'],
  ['married-with', '"married to"', /\bmarried with\b/gi, 'married to', 'शादी "to" से होती है: "She is married to Amit"।', '"married to"'],
  ['tell-to-me', '"tell me"', /\btell to (me|him|her|them|us)\b/gi, 'tell $1', '"tell" के बाद सीधे व्यक्ति आता है: "Tell me", "say to me"।', '"tell me" / "say to me"'],
  ['what-you-mean', 'question word order', /\bwhat you (mean|want|said|are saying)\?/gi, (m, v) => `what do you ${v === 'said' ? 'mean' : v.replace('are saying', 'mean')}?`, 'सवाल में helping verb पहले आता है: "What do you mean?"।', '"What do you mean?"'],
  ['why-you-are', 'question word order', /\b(why|where|what|how) (you|he|she|they) (are|is) (\w+ing)\b(?=[^.]*\?)/gi, (m, w, s, a, v) => `${w} ${a} ${s} ${v}`, 'सवाल में am/is/are subject से पहले आता है: "Why are you going?"।', '"Why are you…?"'],
  ['very-much-like', '"really like"', /\bI very much (like|love|enjoy)\b/gi, 'I really $1', '"I very much like" अटपटा लगता है — "I really like" या "I like it very much"।', '"I really like…"'],
];

const RULES = R.map(([id, title, re, rep, explain, tip]) => ({ id, title, re, rep, explain, tip }));
const RULE_BY_ID = Object.fromEntries(RULES.map((r) => [r.id, r]));

const keepCase = (orig, fixed) => (orig && orig[0] === orig[0].toUpperCase() && fixed ? fixed[0].toUpperCase() + fixed.slice(1) : fixed);

/** Finds rule-based mistakes in one message. Returns { better, found: [{rule, title, wrong, right, explain, tip}] } */
function detect(text) {
  const src = String(text || '').slice(0, 1500);
  let better = src;
  const found = [];
  for (const r of RULES) {
    r.re.lastIndex = 0;
    if (!r.re.test(better)) continue;
    r.re.lastIndex = 0;
    const before = better;
    let wrong = '';
    let right = '';
    better = better.replace(r.re, (...args) => {
      const m = args[0];
      const groups = args.slice(1, -2);
      const out = typeof r.rep === 'function' ? r.rep(m, ...groups) : r.rep.replace(/\$(\d)/g, (_, n) => groups[Number(n) - 1] ?? '');
      if (!wrong) {
        wrong = m.trim();
        right = keepCase(m, out).trim();
      }
      return keepCase(m, out);
    });
    if (better !== before) found.push({ rule: r.id, title: r.title, wrong, right, explain: r.explain, tip: r.tip });
  }
  return { better: found.length ? better : src, found };
}

const norm = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Word-overlap similarity 0..1 (for "did the learner repeat the corrected sentence?") */
function similarity(a, b) {
  const A = norm(a).split(' ').filter(Boolean);
  const B = norm(b).split(' ').filter(Boolean);
  if (!A.length || !B.length) return 0;
  const setB = new Map();
  B.forEach((w) => setB.set(w, (setB.get(w) || 0) + 1));
  let hit = 0;
  A.forEach((w) => {
    if (setB.get(w)) {
      hit += 1;
      setB.set(w, setB.get(w) - 1);
    }
  });
  return (2 * hit) / (A.length + B.length);
}

/** Merges the AI's correction (if any) with the rule engine's into one answer. */
function mergeCorrection(text, ai, rules) {
  const aiBetter = ai?.needed && ai.better && norm(ai.better) !== norm(text) ? String(ai.better) : '';
  const ruleBetter = rules.found.length ? rules.better : '';
  if (!aiBetter && !ruleBetter) return null;
  const better = aiBetter || ruleBetter;
  // Hindi reason: AI's (it sees the whole sentence) else the rule's; plus each rule's short tip
  const explain = String(ai?.explain || '').trim() || rules.found.map((f) => f.explain).join(' ');
  return {
    better: better.slice(0, 600),
    explain: explain.slice(0, 400),
    points: rules.found.slice(0, 3).map((f) => ({ wrong: f.wrong, right: f.right, tip: f.tip, rule: f.rule })),
  };
}

/** Logs mistakes for the learner (rule ids, or "ai" for AI-only corrections). */
async function record(userId, text, correction, found, source) {
  if (!userId || mongoose.connection.readyState !== 1) return;
  const now = new Date();
  const items = found.length ? found.map((f) => ({ rule: f.rule, title: f.title, wrong: f.wrong, right: f.right })) : correction ? [{ rule: 'ai', title: 'Grammar & word choice', wrong: text, right: correction.better }] : [];
  await Promise.all(
    items.map((it) =>
      MistakeLog.updateOne(
        { user: userId, rule: it.rule },
        {
          $set: { title: it.title, lastAt: now, streak: 0, learned: false },
          $inc: { count: 1 },
          $push: { examples: { $each: [{ wrong: String(it.wrong).slice(0, 200), right: String(it.right).slice(0, 200), source, at: now }], $slice: -5 } },
        },
        { upsert: true }
      ).catch(() => {})
    )
  );
}

/** A clean message: every focus mistake the learner had a chance to make but didn't grows its streak (3 → learned). */
async function recordClean(userId, text) {
  if (!userId || mongoose.connection.readyState !== 1 || norm(text).split(' ').length < 4) return;
  await MistakeLog.updateMany({ user: userId, learned: false, rule: { $ne: 'ai' } }, { $inc: { streak: 1 } }).catch(() => {});
  await MistakeLog.updateMany({ user: userId, learned: false, streak: { $gte: 3 }, count: { $lte: 3 } }, { $set: { learned: true } }).catch(() => {});
  await MistakeLog.updateMany({ user: userId, learned: false, streak: { $gte: 6 } }, { $set: { learned: true } }).catch(() => {});
}

async function markFixed(userId, rule) {
  if (!userId) return;
  await MistakeLog.updateOne({ user: userId, rule: rule || 'ai' }, { $inc: { fixed: 1, streak: 1 } }).catch(() => {});
}

const weight = (m) => (m.count || 0) * Math.pow(0.5, (Date.now() - new Date(m.lastAt || 0).getTime()) / (7 * 86400000));

/** The learner's top mistakes to work on (weighted by how often and how recently). */
async function focusFor(userId, n = 3) {
  if (!userId || mongoose.connection.readyState !== 1) return [];
  const list = await MistakeLog.find({ user: userId, learned: false, rule: { $ne: 'ai' } }).sort({ lastAt: -1 }).limit(30).lean();
  return list
    .map((m) => ({ ...m, w: weight(m) }))
    .filter((m) => m.w > 0.2)
    .sort((a, b) => b.w - a.w)
    .slice(0, n)
    .map((m) => {
      const ex = m.examples?.[m.examples.length - 1];
      const r = RULE_BY_ID[m.rule];
      return { rule: m.rule, title: m.title, times: m.count, wrong: ex?.wrong || '', right: ex?.right || '', tip: r?.tip || '', explain: r?.explain || '' };
    });
}

/** Lines for the tutor's instructions: how to correct + this learner's weak spots. */
function tutorRules(native = 'Hindi', focus = [], spoken = true) {
  const lines = [
    `HOW TO CORRECT MISTAKES (very important — the learner wants to learn from every mistake):`,
    `- Listen to every sentence the learner ${spoken ? 'says' : 'writes'}. If it has a real grammar or word mistake (wrong tense, has/have, articles, word order, a wrong word, Hindi-style English like "myself Rahul", "I am having two brothers", "since two days", "discuss about"):`,
    `  1) Kindly say it was not quite right: "Almost! Small correction:"`,
    `  2) Give the correct sentence clearly: "We say: '<correct sentence>'."`,
    `  3) Explain WHY in one short simple line${native && native !== 'English' ? ` (you may use a few ${native} words)` : ''}.`,
    `  4) Ask them to ${spoken ? 'say' : 'type'} the correct sentence once: "Can you ${spoken ? 'say' : 'type'} it again?"`,
    `  5) When they repeat it correctly, praise them ("Perfect!") and continue the conversation from where you were.`,
    `- Correct only ONE mistake at a time (the most important one). Ignore tiny slips that don't change meaning.`,
    `- If they are right, never invent a mistake — just continue naturally and sometimes praise a good sentence.`,
    `- If they use Hindi/Hinglish, give the English sentence and ask them to say it in English.`,
  ];
  if (focus.length) {
    lines.push(
      `This learner often makes these mistakes — listen carefully for them and correct them every time:`,
      ...focus.map((f) => `- ${f.title}${f.wrong ? `: said "${f.wrong}" instead of "${f.right}"` : ''} (${f.times}×). Rule: ${f.tip}`)
    );
  }
  return lines;
}

module.exports = { detect, mergeCorrection, record, recordClean, markFixed, focusFor, tutorRules, similarity, RULES, MistakeLog };
