import 'dart:ui' show Color;

int _i(dynamic v) => v is num ? v.toInt() : int.tryParse('$v') ?? 0;
List<String> _sl(dynamic v) => v is List ? v.map((e) => '$e').toList() : <String>[];

class AppUser {
  final String id, phone, nativeLanguage, level, goal, plan;
  final String? name;
  final List<String> interests;
  final int dailyGoalMinutes, xp, streak, bestStreak, totalMinutes, totalCalls;
  final bool onboarded, placementDone;
  final String? photoUrl;
  final int lessonsCompleted, certificates, wallet;
  final String tutorId;
  final bool notify;
  final DateTime? premiumUntil;
  final String? city, referralCode;
  final int weeklyXp, reminderHour, reminderMinute;
  final String nextOpener;
  final bool referred;

  AppUser.fromJson(Map<String, dynamic> j)
      : id = '${j['id']}',
        phone = '${j['phone'] ?? ''}',
        name = j['name'],
        nativeLanguage = j['nativeLanguage'] ?? 'Hindi',
        level = j['level'] ?? 'beginner',
        goal = j['goal'] ?? '',
        plan = j['plan'] ?? 'free',
        interests = _sl(j['interests']),
        dailyGoalMinutes = _i(j['dailyGoalMinutes']),
        xp = _i(j['xp']),
        streak = _i(j['streak']),
        bestStreak = _i(j['bestStreak']),
        totalMinutes = _i(j['totalMinutes']),
        totalCalls = _i(j['totalCalls']),
        onboarded = j['onboarded'] == true,
        placementDone = j['placementDone'] == true,
        photoUrl = j['photoUrl'],
        lessonsCompleted = _i(j['lessonsCompleted']),
        certificates = _i(j['certificates']),
        wallet = _i(j['wallet']),
        tutorId = j['tutorId'] ?? 'ivora',
        notify = j['notify'] != false,
        premiumUntil = DateTime.tryParse('${j['premiumUntil'] ?? ''}')?.toLocal(),
        city = j['city'],
        referralCode = j['referralCode'],
        weeklyXp = _i(j['weeklyXp']),
        reminderHour = j['reminderHour'] == null ? 19 : _i(j['reminderHour']),
        reminderMinute = _i(j['reminderMinute']),
        nextOpener = j['nextOpener'] ?? '',
        referred = j['referred'] == true;

  bool get isPremium => plan == 'premium';
  String get firstName => (name ?? '').trim().split(' ').first;
}

class Usage {
  final int usedSeconds, limitSeconds, remainingSeconds;
  Usage.fromJson(Map<String, dynamic>? j)
      : usedSeconds = _i(j?['usedSeconds']),
        limitSeconds = _i(j?['limitSeconds']),
        remainingSeconds = _i(j?['remainingSeconds']);
  double get fraction => limitSeconds == 0 ? 0 : (usedSeconds / limitSeconds).clamp(0, 1).toDouble();
}

class Scenario {
  final String id, title, subtitle, emoji, level, image;
  final bool premium;
  Scenario.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        title = j['title'],
        subtitle = j['subtitle'] ?? '',
        emoji = j['emoji'] ?? '💬',
        level = j['level'] ?? 'all',
        image = '${j['image'] ?? ''}',
        premium = j['premium'] == true;
}

class Correction {
  final String original, corrected, natural, explanation;
  Correction.fromJson(Map<String, dynamic> j)
      : original = j['original'] ?? '',
        corrected = j['corrected'] ?? '',
        natural = j['natural'] ?? '',
        explanation = j['explanation'] ?? '';
}

class NewWord {
  final String word, meaning, example;
  NewWord.fromJson(Map<String, dynamic> j)
      : word = j['word'] ?? '',
        meaning = j['meaning'] ?? '',
        example = j['example'] ?? '';
}

class Turn {
  final String role, text;
  Turn.fromJson(Map<String, dynamic> j)
      : role = j['role'] ?? 'user',
        text = j['text'] ?? '';
}

class CallResult {
  final String id, scenarioTitle, scenarioEmoji;
  final int durationSeconds, xpEarned, wordsSaved;
  final String followUp;
  final int overall, fluency, grammar, vocabulary, confidence;
  final String summary, summaryNative;
  final List<Correction> corrections;
  final List<NewWord> newWords;
  final List<String> tips;
  final List<Turn> transcript;

  CallResult.fromJson(Map<String, dynamic> j)
      : id = '${j['id']}',
        scenarioTitle = j['scenario']?['title'] ?? 'Session',
        scenarioEmoji = j['scenario']?['emoji'] ?? '💬',
        durationSeconds = _i(j['durationSeconds']),
        xpEarned = _i(j['xpEarned']),
        wordsSaved = _i(j['wordsSaved']),
        followUp = j['feedback']?['followUp'] ?? '',
        overall = _i(j['feedback']?['overallScore']),
        fluency = _i(j['feedback']?['fluencyScore']),
        grammar = _i(j['feedback']?['grammarScore']),
        vocabulary = _i(j['feedback']?['vocabularyScore']),
        confidence = _i(j['feedback']?['confidenceScore']),
        summary = j['feedback']?['summary'] ?? '',
        summaryNative = j['feedback']?['summaryNative'] ?? '',
        corrections = ((j['feedback']?['corrections'] as List?) ?? []).map((e) => Correction.fromJson(e)).toList(),
        newWords = ((j['feedback']?['newWords'] as List?) ?? []).map((e) => NewWord.fromJson(e)).toList(),
        tips = _sl(j['feedback']?['tips']),
        transcript = ((j['transcript'] as List?) ?? []).map((e) => Turn.fromJson(e)).toList();
}

class HistoryItem {
  final String id, scenarioId;
  final String? title;
  final DateTime date;
  final int minutes, score, xp;
  HistoryItem.fromJson(Map<String, dynamic> j)
      : id = '${j['id']}',
        scenarioId = j['scenarioId'] ?? '',
        title = j['title'],
        date = DateTime.tryParse('${j['date']}')?.toLocal() ?? DateTime.now(),
        minutes = _i(j['minutes']),
        score = _i(j['score']),
        xp = _i(j['xp']);
}

class ProgressData {
  final Map<String, int> averages;
  final List<MapEntry<String, int>> week;
  final List<HistoryItem> history;
  final Confidence? confidence;
  final List<int> trend;
  final int vocabTotal, vocabMastered;
  ProgressData.fromJson(Map<String, dynamic> j)
      : confidence = j['confidence'] == null ? null : Confidence.fromJson(j['confidence']),
        trend = ((j['trend'] as List?) ?? []).map((e) => _i(e['score'])).toList(),
        vocabTotal = _i(j['vocab']?['total']),
        vocabMastered = _i(j['vocab']?['mastered']),
        averages = ((j['averages'] as Map?) ?? {}).map((k, v) => MapEntry('$k', _i(v))),
        week = ((j['week'] as List?) ?? []).map((e) => MapEntry('${e['day']}', _i(e['minutes']))).toList(),
        history = ((j['history'] as List?) ?? []).map((e) => HistoryItem.fromJson(e)).toList();
}

// ---------------- Learning ----------------

class LessonNode {
  final String id, title, emoji, goal, status, place, grammar;
  final int bestScore;
  LessonNode.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        place = j['place'] ?? j['title'] ?? '',
        grammar = j['grammar'] ?? '',
        title = j['title'] ?? '',
        emoji = j['emoji'] ?? '📘',
        goal = j['goal'] ?? '',
        status = j['status'] ?? 'locked',
        bestScore = _i(j['bestScore']);
  bool get locked => status == 'locked';
  bool get done => status == 'completed';
}

class UnitNode {
  final String id, title, emoji, area;
  final int done, total;
  final String? certificateCode;
  final List<LessonNode> lessons;
  UnitNode.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        title = j['title'] ?? '',
        emoji = j['emoji'] ?? '📗',
        area = j['area'] ?? j['title'] ?? '',
        done = _i(j['done']),
        total = _i(j['total']),
        certificateCode = j['certificate']?['code'],
        lessons = ((j['lessons'] as List?) ?? []).map((e) => LessonNode.fromJson(e)).toList();
}

class LevelNode {
  final String id, title, subtitle;
  final bool current;
  final List<UnitNode> units;
  LevelNode.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        title = j['title'] ?? '',
        subtitle = j['subtitle'] ?? '',
        current = j['current'] == true,
        units = ((j['units'] as List?) ?? []).map((e) => UnitNode.fromJson(e)).toList();
}

class NextLesson {
  final String id, title, emoji, unitTitle, levelTitle, place;
  NextLesson.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        place = j['place'] ?? '',
        title = j['title'] ?? '',
        emoji = j['emoji'] ?? '📘',
        unitTitle = j['unitTitle'] ?? '',
        levelTitle = j['levelTitle'] ?? '';
}

class LearnPath {
  final List<LevelNode> levels;
  final NextLesson? next;
  LearnPath.fromJson(Map<String, dynamic> j)
      : levels = ((j['levels'] as List?) ?? []).map((e) => LevelNode.fromJson(e)).toList(),
        next = j['next'] == null ? null : NextLesson.fromJson(j['next']);
}

class Phrase {
  final String en, native, example;
  Phrase.fromJson(Map<String, dynamic> j)
      : en = j['en'] ?? '',
        native = j['native'] ?? '',
        example = j['example'] ?? '';
}

class QuizItem {
  final String type, question, explanation;
  final String? text, audioText, sentence;
  final List<String> options, words;
  final List<MapEntry<String, String>> pairs;
  final int answer;
  QuizItem.fromJson(Map<String, dynamic> j)
      : sentence = j['sentence'],
        words = _sl(j['words']),
        pairs = ((j['pairs'] as List?) ?? [])
            .whereType<Map>()
            .map((p) => MapEntry('${p['en'] ?? ''}', '${p['native'] ?? ''}'))
            .where((e) => e.key.isNotEmpty && e.value.isNotEmpty)
            .toList(),
        type = j['type'] ?? 'mcq',
        question = j['question'] ?? '',
        explanation = j['explanation'] ?? '',
        text = j['text'],
        audioText = j['audioText'],
        options = _sl(j['options']),
        answer = _i(j['answer']);
  bool get isSpeak => type == 'speak';
}

class LessonData {
  final String id, title, emoji, goal, grammarFocus, unitTitle, levelTitle;
  final String intro, introNative, grammarTitle, grammarExplanation, practicePrompt;
  final List<String> grammarExamples;
  final List<Phrase> phrases;
  final List<QuizItem> quiz;
  LessonData.fromJson(Map<String, dynamic> j)
      : id = j['lesson']['id'],
        title = j['lesson']['title'] ?? '',
        emoji = j['lesson']['emoji'] ?? '📘',
        goal = j['lesson']['goal'] ?? '',
        grammarFocus = j['lesson']['grammar'] ?? '',
        unitTitle = j['lesson']['unitTitle'] ?? '',
        levelTitle = j['lesson']['levelTitle'] ?? '',
        intro = j['content']['intro'] ?? '',
        introNative = j['content']['introNative'] ?? '',
        grammarTitle = j['content']['grammar']?['title'] ?? '',
        grammarExplanation = j['content']['grammar']?['explanation'] ?? '',
        grammarExamples = _sl(j['content']['grammar']?['examples']),
        practicePrompt = j['content']['practicePrompt'] ?? '',
        phrases = ((j['content']['phrases'] as List?) ?? []).map((e) => Phrase.fromJson(e)).toList(),
        quiz = ((j['content']['quiz'] as List?) ?? []).map((e) => QuizItem.fromJson(e)).toList();
}

class CertificateItem {
  final String code, title, levelTitle, url;
  final int averageScore;
  final DateTime issuedAt;
  CertificateItem.fromJson(Map<String, dynamic> j)
      : code = j['code'],
        title = j['title'] ?? '',
        levelTitle = j['levelTitle'] ?? '',
        url = j['url'] ?? '',
        averageScore = _i(j['averageScore']),
        issuedAt = DateTime.tryParse('${j['issuedAt']}')?.toLocal() ?? DateTime.now();
}

// ---------------- Tutors, notifications, wallet ----------------

class Tutor {
  final String id, name, tagline, gender;
  Tutor.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        name = j['name'] ?? '',
        tagline = j['tagline'] ?? '',
        gender = j['gender'] ?? 'female';
  const Tutor.fallback()
      : id = 'ivora',
        name = 'Ivora',
        tagline = 'Warm, patient, your everyday coach',
        gender = 'female';
}

class InboxItem {
  final String id, type, title, body, link;
  final bool read;
  final DateTime date;
  InboxItem.fromJson(Map<String, dynamic> j)
      : id = '${j['id']}',
        type = j['type'] ?? 'info',
        title = j['title'] ?? '',
        body = j['body'] ?? '',
        link = j['link'] ?? '',
        read = j['read'] == true,
        date = DateTime.tryParse('${j['date']}')?.toLocal() ?? DateTime.now();
}

class WalletTxn {
  final String id, type, title;
  final int amount, balanceAfter;
  final DateTime date;
  WalletTxn.fromJson(Map<String, dynamic> j)
      : id = '${j['id']}',
        type = j['type'] ?? 'credit',
        title = j['title'] ?? '',
        amount = _i(j['amount']),
        balanceAfter = _i(j['balanceAfter']),
        date = DateTime.tryParse('${j['date']}')?.toLocal() ?? DateTime.now();
  bool get credit => type == 'credit';
}

class Plan {
  final String id, title, note;
  final String? badge;
  final int price, days;
  Plan.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        title = j['title'] ?? '',
        note = j['note'] ?? '',
        badge = j['badge'],
        price = _i(j['price']),
        days = _i(j['days']);
}

String rupees(int paise) {
  final r = paise / 100;
  return r == r.roundToDouble() ? '₹${r.toStringAsFixed(0)}' : '₹${r.toStringAsFixed(2)}';
}


// ---------------- Confidence, home, vocabulary, leaderboard, invite ----------------

class Confidence {
  final int score, index;
  final String title, hint;
  final String? nextTitle;
  final int pointsToGo;
  final List<String> levels;
  Confidence.fromJson(Map<String, dynamic> j)
      : score = _i(j['score']),
        index = _i(j['index']),
        title = j['title'] ?? 'Shy',
        hint = j['hint'] ?? '',
        nextTitle = j['next']?['title'],
        pointsToGo = _i(j['next']?['pointsToGo']),
        levels = j['levels'] is List ? _sl(j['levels']) : const ['Shy', 'Improving', 'Good', 'Strong', 'Super'];
}

class HomeTask {
  final String type, id, title, subtitle, emoji;
  final bool done;
  HomeTask.fromJson(Map<String, dynamic> j)
      : type = j['type'] ?? 'call',
        id = '${j['id'] ?? ''}',
        title = j['title'] ?? '',
        subtitle = j['subtitle'] ?? '',
        emoji = j['emoji'] ?? '✨',
        done = j['done'] == true;
}

class WeekDay {
  final DateTime day;
  final int minutes;
  final bool practised, today, future;
  WeekDay.fromJson(Map<String, dynamic> j)
      : day = DateTime.tryParse('${j['day']}') ?? DateTime.now(),
        minutes = _i(j['minutes']),
        practised = j['practised'] == true,
        today = j['today'] == true,
        future = j['future'] == true;
}

class HomeData {
  final String opener;
  final Confidence? confidence;
  final int? todayScore;
  final List<WeekDay> week;
  final int weekPractised, vocabDue, vocabTotal;
  final List<HomeTask> tasks;
  final NextLesson? next;
  HomeData.fromJson(Map<String, dynamic> j)
      : opener = j['opener'] ?? '',
        confidence = j['confidence'] == null ? null : Confidence.fromJson(j['confidence']),
        todayScore = j['todayScore'] == null ? null : _i(j['todayScore']),
        week = ((j['week'] as List?) ?? []).map((e) => WeekDay.fromJson(e)).toList(),
        weekPractised = _i(j['weekPractised']),
        vocabDue = _i(j['vocab']?['due']),
        vocabTotal = _i(j['vocab']?['total']),
        tasks = ((j['tasks'] as List?) ?? []).map((e) => HomeTask.fromJson(e)).toList(),
        next = j['next'] == null ? null : NextLesson.fromJson(j['next']);
}

class VocabItem {
  final String id, word, meaning, example, source, sourceTitle;
  final int box;
  final bool mastered, due;
  VocabItem.fromJson(Map<String, dynamic> j)
      : id = '${j['id']}',
        word = j['word'] ?? '',
        meaning = j['meaning'] ?? '',
        example = j['example'] ?? '',
        source = j['source'] ?? 'call',
        sourceTitle = j['sourceTitle'] ?? '',
        box = _i(j['box']),
        mastered = j['mastered'] == true,
        due = j['due'] == true;
}

class LeaderRow {
  final int rank, xp;
  final String name, city;
  final String? photoUrl;
  final bool me;
  LeaderRow.fromJson(Map<String, dynamic> j)
      : rank = _i(j['rank']),
        xp = _i(j['xp']),
        name = j['name'] ?? 'Learner',
        city = j['city'] ?? '',
        photoUrl = j['photoUrl'],
        me = j['me'] == true;
}

class Leaderboard {
  final String scope;
  final String? city;
  final int daysLeft, total, myXp;
  final int? myRank;
  final List<LeaderRow> rows;
  Leaderboard.fromJson(Map<String, dynamic> j)
      : scope = j['scope'] ?? 'india',
        city = j['city'],
        daysLeft = _i(j['daysLeft']),
        total = _i(j['total']),
        myXp = _i(j['me']?['xp']),
        myRank = j['me']?['rank'] == null ? null : _i(j['me']['rank']),
        rows = ((j['rows'] as List?) ?? []).map((e) => LeaderRow.fromJson(e)).toList();
}

class ReferralInfo {
  final String code, message;
  final int friendBonus, inviterBonus, joined, rewarded, earned;
  final bool canApply;
  ReferralInfo.fromJson(Map<String, dynamic> j)
      : code = j['code'] ?? '',
        message = j['message'] ?? '',
        friendBonus = _i(j['friendBonus']),
        inviterBonus = _i(j['inviterBonus']),
        joined = _i(j['joined']),
        rewarded = _i(j['rewarded']),
        earned = _i(j['earned']),
        canApply = j['canApply'] == true;
}


// ---------- Admin-managed content ----------
class HomeBanner {
  final String id, title, subtitle, image, cta, link;
  final Color color;
  HomeBanner.fromJson(Map<String, dynamic> j)
      : id = '${j['id'] ?? ''}',
        title = j['title'] ?? '',
        subtitle = j['subtitle'] ?? '',
        image = j['image'] ?? '',
        cta = j['cta'] ?? 'Open',
        link = j['link'] ?? '',
        color = _color(j['color']);
}

Color _color(dynamic v) {
  final h = '${v ?? ''}'.replaceAll('#', '');
  final n = int.tryParse(h.length == 6 ? 'FF$h' : h, radix: 16);
  return n == null ? const Color(0xFF5B6BFF) : Color(n);
}

class WordOfDay {
  final String word, meaning, hindi, example, pronunciation;
  WordOfDay.fromJson(Map<String, dynamic> j)
      : word = j['word'] ?? '',
        meaning = j['meaning'] ?? '',
        hindi = j['hindi'] ?? '',
        example = j['example'] ?? '',
        pronunciation = j['pronunciation'] ?? '';
}

class DailyChallenge {
  final String title, prompt, sentence, hint;
  final int xp;
  final bool done;
  final int? score;
  DailyChallenge.fromJson(Map<String, dynamic> j)
      : title = j['title'] ?? '',
        prompt = j['prompt'] ?? '',
        sentence = j['sentence'] ?? '',
        hint = j['hint'] ?? '',
        xp = _i(j['xp']),
        done = j['done'] == true,
        score = j['score'] == null ? null : _i(j['score']);
}

class HomeContent {
  final List<HomeBanner> banners;
  final WordOfDay? word;
  final DailyChallenge? challenge;
  HomeContent.fromJson(Map<String, dynamic> j)
      : banners = ((j['banners'] as List?) ?? []).map((e) => HomeBanner.fromJson(e)).toList(),
        word = j['wordOfDay'] == null ? null : WordOfDay.fromJson(j['wordOfDay']),
        challenge = j['challenge'] == null ? null : DailyChallenge.fromJson(j['challenge']);
}

class BadgeItem {
  final String key, title, description, icon;
  final bool earned;
  final double progress;
  final int current, threshold, xpReward;
  final DateTime? earnedAt;
  BadgeItem.fromJson(Map<String, dynamic> j)
      : key = j['key'] ?? '',
        title = j['title'] ?? '',
        description = j['description'] ?? '',
        icon = j['icon'] ?? 'trophy',
        earned = j['earned'] == true,
        progress = ((j['progress'] as num?) ?? 0).toDouble(),
        current = _i(j['current']),
        threshold = _i(j['threshold']),
        xpReward = _i(j['xpReward']),
        earnedAt = j['earnedAt'] == null ? null : DateTime.tryParse('${j['earnedAt']}');
}

class FaqGroup {
  final String title;
  final List<(String, String)> items;
  FaqGroup.fromJson(Map<String, dynamic> j)
      : title = j['title'] ?? '',
        items = ((j['items'] as List?) ?? []).map((e) => ('${e['q']}', '${e['a']}')).toList();
}

class TicketMsg {
  final String from, by, text;
  final DateTime at;
  TicketMsg.fromJson(Map<String, dynamic> j)
      : from = j['from'] ?? 'user',
        by = j['by'] ?? '',
        text = j['text'] ?? '',
        at = DateTime.tryParse('${j['at']}')?.toLocal() ?? DateTime.now();
}

class Ticket {
  final String id, subject, category, status, last;
  final bool unread;
  final DateTime updatedAt;
  final List<TicketMsg> messages;
  Ticket.fromJson(Map<String, dynamic> j)
      : id = '${j['id']}',
        subject = j['subject'] ?? '',
        category = j['category'] ?? '',
        status = j['status'] ?? 'open',
        last = j['last'] ?? '',
        unread = j['unread'] == true,
        updatedAt = DateTime.tryParse('${j['updatedAt']}')?.toLocal() ?? DateTime.now(),
        messages = ((j['messages'] as List?) ?? []).map((e) => TicketMsg.fromJson(e)).toList();
}

class NewBadge {
  final String key, title, description, icon;
  final int xpReward;
  NewBadge.fromJson(Map<String, dynamic> j)
      : key = j['key'] ?? '',
        title = j['title'] ?? '',
        description = j['description'] ?? '',
        icon = j['icon'] ?? 'trophy',
        xpReward = _i(j['xpReward']);
  static List<NewBadge> list(dynamic v) => ((v as List?) ?? []).map((e) => NewBadge.fromJson(Map<String, dynamic>.from(e))).toList();
}
