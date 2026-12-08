import 'package:flutter/material.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:provider/provider.dart';
import '../services/app_state.dart';
import '../services/voice.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/media.dart';
import 'plan_screen.dart';

/// Profile setup, guided by the tutor the learner picked (no video call): the tutor asks one question per step
/// in their own Indian-English voice, reacts to each answer, and ends with a personal plan summary.
class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key});
  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _Step {
  final String id, question, hindi, hint;
  const _Step(this.id, this.question, this.hindi, this.hint);
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final _name = TextEditingController();
  int _step = 0;
  bool _saving = false;
  bool _voiceOn = true;
  String _reaction = '';

  String _native = 'Hindi';
  String _level = 'beginner';
  String _goal = 'Daily conversation';
  final Set<String> _interests = {};
  int _minutes = 10;
  late final bool _askName;

  static const _defLanguages = [
    'Hindi', 'Marathi', 'Bengali', 'Tamil', 'Telugu', 'Gujarati', 'Punjabi', 'Kannada', 'Malayalam', 'Urdu', 'Odia', 'Nepali', 'Arabic',
  ];
  static const _levels = [
    ('beginner', 'Beginner', 'I know some words but can\'t make sentences', '🌱'),
    ('elementary', 'Elementary', 'I can say simple things slowly', '🌿'),
    ('intermediate', 'Intermediate', 'I can talk, but I hesitate and make mistakes', '🌳'),
    ('advanced', 'Advanced', 'I speak well and want to sound natural', '🏆'),
  ];
  static const _defGoals = [
    ('Daily conversation', '💬'), ('Job interview', '💼'), ('Office and career', '🏢'),
    ('Study abroad or IELTS', '🎓'), ('Travel', '✈️'), ('Confidence and fluency', '🔥'),
  ];
  static const _defInterests = [
    'Cricket', 'Movies', 'Music', 'Tech', 'Business', 'Food', 'Travel', 'Fitness', 'Fashion', 'Gaming', 'News', 'Family',
  ];
  List<String> get _languages =>
      context.read<AppState>().options('language', _defLanguages.map((e) => (e, '')).toList()).map((e) => e.$1).toList();
  List<(String, String)> get _goals => context.read<AppState>().options('goal', _defGoals);
  List<String> get _interestOptions =>
      context.read<AppState>().options('interest', _defInterests.map((e) => (e, '')).toList()).map((e) => e.$1).toList();

  String get _first => _name.text.trim().split(' ').first;

  List<_Step> get _steps => [
        if (_askName) const _Step('name', 'What should I call you?', 'मैं आपको किस नाम से बुलाऊँ?', 'I will use your name in every lesson.'),
        _Step('language', 'Nice to meet you${_first.isEmpty ? '' : ', $_first'}! Which language do you speak at home?', 'आप घर पर कौन सी भाषा बोलते हैं?',
            'When you get stuck, I will explain in this language.'),
        const _Step('goal', 'Why do you want to learn English?', 'आप अंग्रेज़ी क्यों सीखना चाहते हैं?', 'I will plan your practice around this goal.'),
        const _Step('level', 'How comfortable are you speaking English today?', 'आप अभी कितनी अच्छी अंग्रेज़ी बोल लेते हैं?',
            'Be honest — there is no wrong answer. I will match my speed to you.'),
        const _Step('interests', 'What do you enjoy talking about?', 'आपको किन बातों में मज़ा आता है?', 'Pick a few. Our conversations will be about things you love.'),
        const _Step('minutes', 'How much time can you practise every day?', 'आप रोज़ कितना समय दे सकते हैं?', 'Small daily practice beats long weekly practice.'),
        const _Step('plan', 'Your plan is ready!', 'आपका प्लान तैयार है!', 'Check it once. You can change anything later in your profile.'),
      ];

  @override
  void initState() {
    super.initState();
    final u = context.read<AppState>().user;
    _name.text = u?.name ?? '';
    _askName = _name.text.trim().length < 2;
    WidgetsBinding.instance.addPostFrameCallback((_) => _speakStep(intro: true));
  }

  @override
  void dispose() {
    IvoraVoice.instance.stop();
    _name.dispose();
    super.dispose();
  }

  String get _tutorId => context.read<AppState>().tutor.id;
  String get _tutorName => context.read<AppState>().tutor.name;

  void _speakStep({bool intro = false}) {
    if (!_voiceOn || !mounted) return;
    final st = _steps[_step];
    var line = st.question;
    if (intro) {
      line = 'Hi${_first.isEmpty ? '' : ' $_first'}! I am $_tutorName, your English coach. Let\'s set up your profile together. It takes one minute. ${_askName ? st.question : st.question.replaceFirst(RegExp(r'^Nice to meet you[^!]*! '), '')}';
    } else if (_reaction.isNotEmpty) {
      line = '$_reaction ${st.question}';
    }
    if (st.id == 'plan') line = '${_reaction.isEmpty ? '' : '$_reaction '}${_planSpeech()}';
    IvoraVoice.instance.say(line, tutorId: _tutorId);
  }

  String _planSpeech() =>
      'Here is your plan, $_first. We will practise $_minutes minutes a day for ${_goal.toLowerCase()}, at a ${_levelName(_level).toLowerCase()} level, '
      'and talk about ${_interests.take(2).join(' and ').toLowerCase()}. When you are ready, tap start.';

  String _levelName(String id) => _levels.firstWhere((l) => l.$1 == id, orElse: () => _levels.first).$2;

  /// The tutor's short reaction to the answer just given (makes it feel like a real conversation).
  String _reactTo(String id) => switch (id) {
        'name' => 'Lovely name, $_first!',
        'language' => _native == 'Hindi' ? 'Perfect, I can help you in Hindi too.' : 'Great, I will keep $_native in mind.',
        'goal' => switch (_goal) {
            'Job interview' => 'Interviews — great! We will practise real interview questions.',
            'Office and career' => 'Office English — I will help you sound confident at work.',
            'Travel' => 'Travel — wonderful! We will practise airports, hotels and directions.',
            'Study abroad or IELTS' => 'Study abroad — great goal! We will work on clear, fluent answers.',
            'Confidence and fluency' => 'Confidence — that is exactly what we will build together.',
            _ => 'Daily conversation — the best place to start!',
          },
        'level' => switch (_level) {
            'beginner' => 'No problem at all. We will start step by step, slowly.',
            'elementary' => 'Good base! We will build full sentences together.',
            'intermediate' => 'Nice! We will remove the hesitation and fix small mistakes.',
            _ => 'Excellent! We will make you sound natural and polished.',
          },
        'interests' => 'Great picks! Our chats will be fun.',
        'minutes' => _minutes >= 20 ? 'Wow, serious learner! You will improve fast.' : 'Perfect — small and steady works best.',
        _ => '',
      };

  bool get _canNext => switch (_steps[_step].id) {
        'name' => _name.text.trim().length >= 2,
        'interests' => _interests.isNotEmpty,
        _ => true,
      };

  Future<void> _next() async {
    FocusScope.of(context).unfocus();
    final id = _steps[_step].id;
    if (id == 'name') {
      try {
        await context.read<AppState>().updateProfile({'name': _name.text.trim()});
      } catch (_) {}
    }
    if (id != 'plan') {
      setState(() {
        _reaction = _reactTo(id);
        _step++;
      });
      _speakStep();
      return;
    }
    await IvoraVoice.instance.stop();
    await Permission.microphone.request();
    if (!mounted) return;
    setState(() => _saving = true);
    try {
      await context.read<AppState>().updateProfile({
        'name': _name.text.trim(),
        'nativeLanguage': _native,
        'level': _level,
        'goal': _goal,
        'interests': _interests.toList(),
        'dailyGoalMinutes': _minutes,
        'onboarded': true,
      });
      if (mounted) Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => const PlanScreen()));
    } catch (e) {
      if (mounted) showSnack(context, '$e');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  void _back() {
    if (_step == 0) {
      Navigator.maybePop(context);
      return;
    }
    setState(() {
      _step--;
      _reaction = '';
    });
    _speakStep();
  }

  Widget _chips(List<String> options, bool Function(String) isOn, void Function(String) toggle) => Wrap(
        spacing: 10,
        runSpacing: 10,
        children: options
            .map((o) => ChoiceChip(
                  label: Text(o),
                  selected: isOn(o),
                  onSelected: (_) => setState(() => toggle(o)),
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
                ))
            .toList(),
      );

  Widget _answer(String id) {
    switch (id) {
      case 'name':
        return TextField(
          controller: _name,
          autofocus: true,
          textCapitalization: TextCapitalization.words,
          style: Theme.of(context).textTheme.titleLarge,
          decoration: const InputDecoration(hintText: 'Your name'),
          onChanged: (_) => setState(() {}),
          onSubmitted: (_) => _canNext ? _next() : null,
        );
      case 'language':
        return _chips(_languages, (o) => _native == o, (o) => _native = o);
      case 'goal':
        return Column(
            children: _goals
                .map((g) => ChoiceTile(emoji: g.$2.isEmpty ? null : g.$2, label: g.$1, selected: _goal == g.$1, onTap: () => setState(() => _goal = g.$1)))
                .toList());
      case 'level':
        return Column(
            children: _levels
                .map((l) => ChoiceTile(emoji: l.$4, label: l.$2, sub: l.$3, selected: _level == l.$1, onTap: () => setState(() => _level = l.$1)))
                .toList());
      case 'interests':
        return _chips(_interestOptions, _interests.contains, (o) => _interests.contains(o) ? _interests.remove(o) : _interests.add(o));
      case 'minutes':
        return Column(
            children: [5, 10, 15, 20, 30]
                .map((m) => ChoiceTile(
                    label: '$m minutes a day',
                    sub: m <= 5 ? 'Easy start' : m <= 10 ? 'Regular — most popular' : m <= 20 ? 'Serious' : 'Intense',
                    selected: _minutes == m,
                    onTap: () => setState(() => _minutes = m)))
                .toList());
      default:
        return _PlanCard(rows: [
          (Icons.person_rounded, 'Name', _name.text.trim(), _askName ? 0 : -1),
          (Icons.translate_rounded, 'Home language', _native, _askName ? 1 : 0),
          (Icons.flag_rounded, 'Goal', _goal, _askName ? 2 : 1),
          (Icons.signal_cellular_alt_rounded, 'Level', _levelName(_level), _askName ? 3 : 2),
          (Icons.favorite_rounded, 'Likes', _interests.join(', '), _askName ? 4 : 3),
          (Icons.timer_rounded, 'Daily practice', '$_minutes minutes', _askName ? 5 : 4),
        ], onEdit: (i) {
          if (i < 0) return;
          setState(() {
            _step = i;
            _reaction = '';
          });
          _speakStep();
        });
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final s = context.watch<AppState>();
    final tutor = s.tutor;
    final steps = _steps;
    final st = steps[_step];
    final last = st.id == 'plan';
    final showHindi = _native == 'Hindi' || st.id == 'name' || st.id == 'language';
    return Scaffold(
      body: SafeArea(
        child: Column(children: [
          // Header: back · progress · voice toggle
          Padding(
            padding: const EdgeInsets.fromLTRB(4, 6, 8, 4),
            child: Row(children: [
              IconButton(onPressed: _back, icon: const Icon(Icons.arrow_back_rounded)),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('Step ${_step + 1} of ${steps.length}', style: t.bodySmall?.copyWith(color: IvoraColors.slate, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 5),
                  LayoutBuilder(
                    builder: (_, c) => Stack(children: [
                      Container(height: 6, decoration: BoxDecoration(color: IvoraColors.mistDeep, borderRadius: BorderRadius.circular(6))),
                      AnimatedContainer(
                        duration: const Duration(milliseconds: 320),
                        curve: Curves.easeOutCubic,
                        height: 6,
                        width: c.maxWidth * (_step + 1) / steps.length,
                        decoration: BoxDecoration(gradient: IvoraColors.brand, borderRadius: BorderRadius.circular(6)),
                      ),
                    ]),
                  ),
                ]),
              ),
              IconButton(
                tooltip: _voiceOn ? 'Mute tutor' : 'Unmute tutor',
                icon: Icon(_voiceOn ? Icons.volume_up_rounded : Icons.volume_off_rounded, color: IvoraColors.slate),
                onPressed: () {
                  setState(() => _voiceOn = !_voiceOn);
                  if (_voiceOn) {
                    _speakStep();
                  } else {
                    IvoraVoice.instance.stop();
                  }
                },
              ),
            ]),
          ),
          Expanded(
            child: AnimatedSwitcher(
              duration: const Duration(milliseconds: 280),
              transitionBuilder: (c, a) => FadeTransition(
                opacity: a,
                child: SlideTransition(position: Tween(begin: const Offset(.06, 0), end: Offset.zero).animate(a), child: c),
              ),
              child: ListView(key: ValueKey(st.id), padding: const EdgeInsets.fromLTRB(20, 6, 20, 20), children: [
                // The tutor, "talking" to you
                Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  ValueListenableBuilder<String?>(
                    valueListenable: IvoraVoice.instance.speakingTutor,
                    builder: (_, speaking, __) => AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      padding: const EdgeInsets.all(3),
                      decoration: BoxDecoration(
                        gradient: speaking == tutor.id ? IvoraColors.brandDiagonal : null,
                        color: speaking == tutor.id ? null : IvoraColors.line,
                        borderRadius: BorderRadius.circular(24),
                      ),
                      child: TutorVideo(tutorId: tutor.id, width: 92, height: 118, radius: 21),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [
                        Text(tutor.name, style: t.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
                        const SizedBox(width: 6),
                        ValueListenableBuilder<String?>(
                          valueListenable: IvoraVoice.instance.speakingTutor,
                          builder: (_, speaking, __) => speaking == tutor.id
                              ? const Row(children: [
                                  Icon(Icons.graphic_eq_rounded, size: 16, color: IvoraColors.green),
                                  SizedBox(width: 3),
                                  Text('speaking…', style: TextStyle(fontSize: 11.5, color: IvoraColors.green)),
                                ])
                              : InkWell(
                                  onTap: () {
                                    setState(() => _voiceOn = true);
                                    _speakStep();
                                  },
                                  child: const Row(children: [
                                    Icon(Icons.replay_rounded, size: 15, color: IvoraColors.slate),
                                    SizedBox(width: 3),
                                    Text('hear again', style: TextStyle(fontSize: 11.5, color: IvoraColors.slate)),
                                  ]),
                                ),
                        ),
                      ]),
                      const SizedBox(height: 6),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.fromLTRB(14, 12, 14, 13),
                        decoration: const BoxDecoration(
                          color: IvoraColors.mist,
                          borderRadius: BorderRadius.only(
                            topLeft: Radius.circular(6),
                            topRight: Radius.circular(20),
                            bottomLeft: Radius.circular(20),
                            bottomRight: Radius.circular(20),
                          ),
                        ),
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          if (_reaction.isNotEmpty) ...[
                            Text(_reaction, style: t.bodyMedium?.copyWith(color: IvoraColors.green, fontWeight: FontWeight.w600)),
                            const SizedBox(height: 4),
                          ],
                          Text(st.question, style: t.titleMedium?.copyWith(fontWeight: FontWeight.w700, height: 1.3)),
                          if (showHindi) ...[
                            const SizedBox(height: 3),
                            Text(st.hindi, style: t.bodySmall?.copyWith(color: IvoraColors.slate)),
                          ],
                        ]),
                      ),
                    ]),
                  ),
                ]),
                const SizedBox(height: 10),
                Row(children: [
                  const Icon(Icons.lightbulb_outline_rounded, size: 16, color: IvoraColors.amber),
                  const SizedBox(width: 6),
                  Expanded(child: Text(st.hint, style: t.bodySmall?.copyWith(color: IvoraColors.slate))),
                ]),
                const SizedBox(height: 18),
                _answer(st.id),
                if (last) ...[
                  const SizedBox(height: 14),
                  const Panel(
                    child: Row(children: [
                      Icon(Icons.mic_rounded, size: 26, color: IvoraColors.blue),
                      SizedBox(width: 12),
                      Expanded(child: Text('Next, allow the microphone so your tutor can hear you speak. Earphones give the clearest sound.', style: TextStyle(fontSize: 14, height: 1.35))),
                    ]),
                  ),
                ],
              ]),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
            child: PrimaryButton(
              label: last ? 'Looks good — start learning' : 'Continue',
              icon: last ? Icons.rocket_launch_rounded : null,
              loading: _saving,
              onPressed: _canNext ? _next : null,
            ),
          ),
        ]),
      ),
    );
  }
}

class _PlanCard extends StatelessWidget {
  final List<(IconData, String, String, int)> rows;
  final void Function(int step) onEdit;
  const _PlanCard({required this.rows, required this.onEdit});
  @override
  Widget build(BuildContext context) => Container(
        decoration: BoxDecoration(
          color: IvoraColors.paper,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: IvoraColors.line),
          boxShadow: [BoxShadow(color: IvoraColors.blue.withValues(alpha: .06), blurRadius: 16, offset: const Offset(0, 6))],
        ),
        child: Column(
          children: [
            for (var i = 0; i < rows.length; i++) ...[
              if (i > 0) const Divider(height: 1, color: IvoraColors.line),
              ListTile(
                leading: CircleAvatar(radius: 18, backgroundColor: IvoraColors.mist, child: Icon(rows[i].$1, size: 18, color: IvoraColors.blue)),
                title: Text(rows[i].$2, style: const TextStyle(fontSize: 12.5, color: IvoraColors.slate)),
                subtitle: Text(rows[i].$3.isEmpty ? '—' : rows[i].$3,
                    style: const TextStyle(fontSize: 15, color: IvoraColors.ink, fontWeight: FontWeight.w600), maxLines: 2, overflow: TextOverflow.ellipsis),
                trailing: rows[i].$4 >= 0 ? const Icon(Icons.edit_rounded, size: 18, color: IvoraColors.slate) : null,
                onTap: rows[i].$4 >= 0 ? () => onEdit(rows[i].$4) : null,
              ),
            ],
          ],
        ),
      );
}
