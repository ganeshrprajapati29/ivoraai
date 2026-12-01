import 'dart:math';
import 'api.dart';

/// In-memory fake of the Ivora backend, used when the app is built with DEMO=true.
/// Lets you show the full app flow to a client before the server is live.
class DemoBackend {
  static final DemoBackend instance = DemoBackend._();
  DemoBackend._();

  static const demoOtp = '123456';
  final _rand = Random();

  Map<String, dynamic>? _user;
  int _usedSeconds = 0;
  final List<Map<String, dynamic>> _calls = [];

  static const scenarios = [
    {'id': 'free_talk', 'title': 'Free talk', 'subtitle': 'Chat about anything with Ivora', 'emoji': '💬', 'level': 'all'},
    {'id': 'introduce_yourself', 'title': 'Introduce yourself', 'subtitle': 'Name, family, work, hobbies', 'emoji': '👋', 'level': 'beginner'},
    {'id': 'job_interview', 'title': 'Job interview', 'subtitle': 'HR round and common questions', 'emoji': '💼', 'level': 'intermediate'},
    {'id': 'office_meeting', 'title': 'Office meeting', 'subtitle': 'Updates, opinions, polite disagreement', 'emoji': '🏢', 'level': 'intermediate'},
    {'id': 'shopping', 'title': 'Shopping', 'subtitle': 'Prices, sizes, returns', 'emoji': '🛍️', 'level': 'beginner'},
    {'id': 'restaurant', 'title': 'At a restaurant', 'subtitle': 'Order food, ask for the bill', 'emoji': '🍽️', 'level': 'beginner'},
    {'id': 'travel_airport', 'title': 'Airport and travel', 'subtitle': 'Check-in, immigration, directions', 'emoji': '✈️', 'level': 'elementary'},
    {'id': 'phone_call', 'title': 'Customer care call', 'subtitle': 'Explain a problem clearly', 'emoji': '📞', 'level': 'intermediate'},
    {'id': 'debate', 'title': 'Opinion and debate', 'subtitle': 'Agree, disagree, give reasons', 'emoji': '🎯', 'level': 'advanced'},
  ];

  Map<String, dynamic> _usage() =>
      {'usedSeconds': _usedSeconds, 'limitSeconds': 600, 'remainingSeconds': max(0, 600 - _usedSeconds)};

  Future<Map<String, dynamic>> handle(String method, String path, Map<String, dynamic>? body) async {
    await Future.delayed(Duration(milliseconds: 350 + _rand.nextInt(400)));
    final b = body ?? {};

    if (path == '/api/scenarios') return {'scenarios': scenarios};

    if (path == '/api/auth/send-otp') {
      final p = '${b['phone'] ?? ''}'.replaceAll(RegExp(r'\D'), '');
      if (p.length < 6) throw ApiException('Please enter a valid mobile number', 400);
      return {'ok': true, 'resendIn': 30, 'expiresIn': 300};
    }
    if (path == '/api/auth/verify-otp') {
      if ('${b['otp']}' != demoOtp) throw ApiException('Wrong OTP. In demo mode the code is $demoOtp', 400);
      final isNew = _user == null;
      _user ??= {
        'id': 'demo',
        'phone': '${b['countryCode'] ?? '91'}${'${b['phone']}'.replaceAll(RegExp(r'\D'), '')}',
        'name': null,
        'nativeLanguage': 'Hindi',
        'level': 'beginner',
        'goal': 'Daily conversation',
        'interests': <String>[],
        'dailyGoalMinutes': 10,
        'onboarded': false,
        'plan': 'free',
        'xp': 0,
        'streak': 0,
        'bestStreak': 0,
        'totalMinutes': 0,
        'totalCalls': 0,
      };
      return {'token': 'demo-token', 'isNew': isNew, 'user': _user};
    }

    if (_user == null) throw ApiException('Login required', 401);

    if (path == '/api/me' && method == 'GET') return {'user': _user, 'usage': _usage()};
    if (path == '/api/me' && method == 'PATCH') {
      for (final k in ['name', 'nativeLanguage', 'level', 'goal', 'interests', 'dailyGoalMinutes', 'onboarded', 'city', 'reminderHour', 'reminderMinute', 'tutorId', 'notify']) {
        if (b.containsKey(k)) _user![k] = b[k];
      }
      return {'user': _user, 'usage': _usage()};
    }
    if (path == '/api/me' && method == 'DELETE') {
      _user = null;
      _calls.clear();
      _usedSeconds = 0;
      return {'ok': true};
    }

    if (path == '/api/progress') {
      final ended = _calls.reversed.toList();
      int avg(String k) =>
          ended.isEmpty ? 0 : (ended.map((c) => c['feedback'][k] as int).reduce((a, b) => a + b) / ended.length).round();
      final now = DateTime.now();
      final week = List.generate(7, (i) {
        final d = now.subtract(Duration(days: 6 - i));
        final key = d.toIso8601String().substring(0, 10);
        final secs = _calls
            .where((c) => (c['date'] as String).substring(0, 10) == key)
            .fold<int>(0, (s, c) => s + (c['durationSeconds'] as int));
        // Sample history for earlier days so the chart doesn't look empty in the demo
        final sample = i < 6 ? [4, 9, 0, 12, 7, 10][i] : 0;
        return {'day': key, 'minutes': (secs / 60).round() + sample};
      });
      return {
        'user': _user,
        'usage': _usage(),
        'averages': {
          'overall': avg('overallScore'),
          'fluency': avg('fluencyScore'),
          'grammar': avg('grammarScore'),
          'vocabulary': avg('vocabularyScore'),
        },
        'week': week,
        'history': ended
            .map((c) => {
                  'id': c['id'],
                  'scenarioId': c['scenario']['id'],
                  'date': c['date'],
                  'minutes': max(1, ((c['durationSeconds'] as int) / 60).round()),
                  'score': c['feedback']['overallScore'],
                  'xp': c['xpEarned'],
                })
            .toList(),
      };
    }

    if (path.startsWith('/api/calls/') && method == 'GET') {
      final id = path.split('/').last;
      final c = _calls.firstWhere((c) => c['id'] == id, orElse: () => {});
      if (c.isEmpty) throw ApiException('Session not found', 404);
      return {'call': c};
    }

    if (path == '/api/home') {
      final today = DateTime.now();
      final monday = today.subtract(Duration(days: today.weekday - 1));
      return {
        'user': _user,
        'usage': _usage(),
        'opener': 'What did you do this weekend?',
        'confidence': {'score': 42, 'index': 1, 'title': 'Improving', 'hint': 'Answer with 2–3 sentences instead of one word.', 'next': {'title': 'Good', 'pointsToGo': 8}},
        'week': List.generate(7, (i) {
          final d = monday.add(Duration(days: i));
          return {'day': d.toIso8601String().substring(0, 10), 'minutes': 0, 'practised': i < today.weekday - 1 && i.isEven, 'today': i == today.weekday - 1, 'future': i > today.weekday - 1};
        }),
        'weekPractised': 2,
        'vocab': {'due': 3, 'total': 12},
        'tasks': [
          {'type': 'call', 'id': 'free_talk', 'title': 'Talk with Ivora', 'subtitle': '${(_usedSeconds / 60).floor()} of 10 min today', 'emoji': '🎥', 'done': false},
          {'type': 'roleplay', 'id': 'job_interview', 'title': 'Role-play: Job interview', 'subtitle': 'Answer common HR questions', 'emoji': '💼', 'done': false},
        ],
      };
    }
    if (path.startsWith('/api/vocab') && method == 'GET') {
      return {
        'items': [
          {'id': 'v1', 'word': 'Hectic', 'meaning': 'बहुत व्यस्त', 'example': 'My day was really hectic.', 'source': 'call', 'sourceTitle': 'Free Talk', 'box': 1, 'due': true},
          {'id': 'v2', 'word': 'Grab a bite', 'meaning': 'जल्दी से कुछ खा लेना', 'example': 'Let\'s grab a bite before the meeting.', 'source': 'call', 'sourceTitle': 'Free Talk', 'box': 0, 'due': true},
          {'id': 'v3', 'word': 'Look forward to', 'meaning': 'इंतज़ार करना', 'example': 'I look forward to our next call.', 'source': 'lesson', 'sourceTitle': 'Making friends', 'box': 3, 'due': true},
        ],
        'due': 3,
        'total': 3,
        'mastered': 0,
      };
    }
    if (path.startsWith('/api/vocab')) return {'ok': true, 'xpEarned': 2};
    if (path.startsWith('/api/leaderboard')) {
      return {
        'scope': 'india', 'daysLeft': 3, 'total': 4, 'me': {'rank': 4, 'xp': _user!['xp']},
        'rows': [
          {'rank': 1, 'name': 'Priya S.', 'city': 'Delhi', 'xp': 920},
          {'rank': 2, 'name': 'Aman K.', 'city': 'Pune', 'xp': 760},
          {'rank': 3, 'name': 'Neha R.', 'city': 'Jaipur', 'xp': 610},
          {'rank': 4, 'name': _user!['name'] ?? 'You', 'city': '', 'xp': _user!['xp'], 'me': true},
        ],
      };
    }
    if (path == '/api/referral') {
      return {'code': 'IVDEMO42', 'friendBonus': 50, 'inviterBonus': 50, 'joined': 0, 'rewarded': 0, 'earned': 0, 'canApply': true, 'message': 'Join me on Ivora AI with code IVDEMO42'};
    }
    // Admin-managed content (sample data in demo mode)
    if (path == '/api/content/home') {
      return {
        'banners': [
          {'id': '', 'title': 'Talk like a phone call 🎙️', 'subtitle': 'New voice chat for kids, homemakers & students', 'link': 'voice', 'color': '#2F6FE0', 'image': 'roleplay/daily', 'cta': 'Try now'},
          {'id': '', 'title': 'Crack your next interview 💼', 'subtitle': 'Practise with Arjun, our interview coach', 'link': 'scenario:job_interview', 'color': '#141632', 'image': 'roleplay/interview', 'cta': 'Start'},
        ],
        'wordOfDay': {'word': 'Confident', 'meaning': 'Sure about yourself', 'hindi': 'आत्मविश्वासी', 'example': 'I feel confident when I practise every day.', 'pronunciation': 'KON-fi-dent'},
        'challenge': {'title': 'Order food', 'prompt': 'You are at a restaurant', 'sentence': 'Could I have a cup of tea and a samosa, please?', 'hint': 'क्या मुझे एक कप चाय और एक समोसा मिल सकता है?', 'xp': 30, 'done': false},
      };
    }
    if (path == '/api/content/challenge') return {'score': 90, 'passed': true, 'xpEarned': 30, 'words': [], 'user': _user, 'newBadges': []};
    if (path == '/api/content/badges') {
      const b = [
        ['first_call', 'First words', 'Finish your first practice call', 'roleplay', 1, 1],
        ['streak_3', 'On a roll', '3-day streak', 'streak', 1, 3],
        ['streak_7', 'One whole week', '7-day streak', 'streak', 1, 7],
        ['lesson_1', 'First lesson', 'Complete your first lesson', 'lessons', 0, 1],
        ['words_25', 'Word collector', 'Save 25 words', 'vocabulary', 6, 25],
        ['cert_1', 'Certified', 'Earn your first certificate', 'certificate', 0, 1],
      ];
      return {
        'badges': b.map((x) => {'key': x[0], 'title': x[1], 'description': x[2], 'icon': x[3], 'current': x[4], 'threshold': x[5], 'progress': (x[4] as int) / (x[5] as int), 'earned': (x[4] as int) >= (x[5] as int), 'xpReward': 20}).toList(),
      };
    }
    if (path == '/api/content/faq') {
      return {
        'groups': [
          {'title': 'Getting started', 'items': [
            {'q': 'How does Ivora teach English?', 'a': 'You talk with an AI tutor on a video or voice call. The tutor listens, corrects gently and teaches you better ways to say things.'},
            {'q': 'Can I speak in Hindi?', 'a': 'Yes. If you get stuck, speak in Hindi — your tutor will tell you how to say it in English.'},
          ]},
        ],
      };
    }
    if (path.startsWith('/api/content/pages/')) {
      return {'slug': path.split('/').last, 'title': 'Ivora AI', 'body': '# Ivora AI\nThis page is written in the admin console.\n\n- Demo mode'};
    }
    if (path == '/api/support/tickets' && method == 'GET') return {'tickets': []};
    throw ApiException('Not available in demo', 404);
  }

  /// Called by the demo call screen when a practice call ends.
  Map<String, dynamic> finishDemoCall(String scenarioId, int durationSeconds, List<Map<String, String>> transcript) {
    final sc = scenarios.firstWhere((s) => s['id'] == scenarioId, orElse: () => scenarios.first);
    final overall = 62 + _rand.nextInt(20);
    final xp = (durationSeconds / 60 * 10).round() + overall ~/ 10;
    final Map<String, dynamic> call = {
      'id': 'demo${_calls.length + 1}',
      'scenario': {'id': sc['id'], 'title': sc['title'], 'emoji': sc['emoji']},
      'date': DateTime.now().toIso8601String(),
      'durationSeconds': durationSeconds,
      'xpEarned': xp,
      'transcript': transcript,
      'feedback': {
        'overallScore': overall,
        'fluencyScore': overall - 4 + _rand.nextInt(8),
        'grammarScore': overall - 8 + _rand.nextInt(8),
        'vocabularyScore': overall - 2 + _rand.nextInt(8),
        'confidenceScore': overall + _rand.nextInt(10),
        'summary':
            'Nice work! You answered every question and kept the conversation going. Focus on past tense verbs and you will sound much more natural.',
        'summaryNative':
            'बहुत अच्छा! आपने हर सवाल का जवाब दिया और बातचीत जारी रखी। Past tense वाले verbs पर ध्यान दें, आपकी English और natural लगेगी।',
        'corrections': [
          {
            'original': 'Yesterday I go to market with my friend.',
            'corrected': 'Yesterday I went to the market with my friend.',
            'explanation': '"Yesterday" बीते हुए समय की बात है, इसलिए "go" की जगह past tense "went" आएगा।'
          },
          {
            'original': 'I am working here since two years.',
            'corrected': 'I have been working here for two years.',
            'explanation': 'समय की अवधि (duration) के लिए "for" और "have been + ing" का इस्तेमाल करते हैं।'
          },
          {
            'original': 'He don\'t like cricket.',
            'corrected': 'He doesn\'t like cricket.',
            'explanation': 'He / She / It के साथ "does not" (doesn\'t) आता है।'
          },
        ],
        'newWords': [
          {'word': 'Grab a bite', 'meaning': 'जल्दी से कुछ खा लेना', 'example': 'Let\'s grab a bite before the meeting.'},
          {'word': 'Hectic', 'meaning': 'बहुत व्यस्त', 'example': 'My day was really hectic.'},
          {'word': 'Look forward to', 'meaning': 'किसी चीज़ का इंतज़ार करना', 'example': 'I look forward to our next call.'},
        ],
        'tips': [
          'Use full sentences instead of one-word answers.',
          'Pause and think in English before you reply — it\'s okay to take a second.',
          'Try one new word from today in your next call.',
        ],
      },
    };
    _calls.add(call);
    _usedSeconds += durationSeconds;
    final u = _user!;
    u['xp'] = (u['xp'] as int) + xp;
    u['totalCalls'] = (u['totalCalls'] as int) + 1;
    u['totalMinutes'] = (u['totalMinutes'] as int) + max(1, (durationSeconds / 60).round());
    if ((u['streak'] as int) == 0) u['streak'] = 1;
    u['bestStreak'] = max(u['bestStreak'] as int, u['streak'] as int);
    return call;
  }
}
