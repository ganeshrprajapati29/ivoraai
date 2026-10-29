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
        premiumUntil = DateTime.tryParse('${j['premiumUntil'] ?? ''}')?.toLocal();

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
  final String id, title, subtitle, emoji, level;
  Scenario.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        title = j['title'],
        subtitle = j['subtitle'] ?? '',
        emoji = j['emoji'] ?? '💬',
        level = j['level'] ?? 'all';
}

class Correction {
  final String original, corrected, explanation;
  Correction.fromJson(Map<String, dynamic> j)
      : original = j['original'] ?? '',
        corrected = j['corrected'] ?? '',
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
  final int durationSeconds, xpEarned;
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
  ProgressData.fromJson(Map<String, dynamic> j)
      : averages = ((j['averages'] as Map?) ?? {}).map((k, v) => MapEntry('$k', _i(v))),
        week = ((j['week'] as List?) ?? []).map((e) => MapEntry('${e['day']}', _i(e['minutes']))).toList(),
        history = ((j['history'] as List?) ?? []).map((e) => HistoryItem.fromJson(e)).toList();
}

// ---------------- Learning ----------------

class LessonNode {
  final String id, title, emoji, goal, status;
  final int bestScore;
  LessonNode.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        title = j['title'] ?? '',
        emoji = j['emoji'] ?? '📘',
        goal = j['goal'] ?? '',
        status = j['status'] ?? 'locked',
        bestScore = _i(j['bestScore']);
  bool get locked => status == 'locked';
  bool get done => status == 'completed';
}

class UnitNode {
  final String id, title, emoji;
  final int done, total;
  final String? certificateCode;
  final List<LessonNode> lessons;
  UnitNode.fromJson(Map<String, dynamic> j)
      : id = j['id'],
        title = j['title'] ?? '',
        emoji = j['emoji'] ?? '📗',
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
  final String id, title, emoji, unitTitle, levelTitle;
  NextLesson.fromJson(Map<String, dynamic> j)
      : id = j['id'],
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
  final String? text, audioText;
  final List<String> options;
  final int answer;
  QuizItem.fromJson(Map<String, dynamic> j)
      : type = j['type'] ?? 'mcq',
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
