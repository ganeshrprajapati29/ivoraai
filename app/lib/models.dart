int _i(dynamic v) => v is num ? v.toInt() : int.tryParse('$v') ?? 0;
List<String> _sl(dynamic v) => v is List ? v.map((e) => '$e').toList() : <String>[];

class AppUser {
  final String id, phone, nativeLanguage, level, goal, plan;
  final String? name;
  final List<String> interests;
  final int dailyGoalMinutes, xp, streak, bestStreak, totalMinutes, totalCalls;
  final bool onboarded;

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
        onboarded = j['onboarded'] == true;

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
  final DateTime date;
  final int minutes, score, xp;
  HistoryItem.fromJson(Map<String, dynamic> j)
      : id = '${j['id']}',
        scenarioId = j['scenarioId'] ?? '',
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
