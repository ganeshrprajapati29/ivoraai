import 'package:flutter/material.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:provider/provider.dart';
import '../services/app_state.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/media.dart';
import 'plan_screen.dart';

/// Ivora asks one question per screen, so setup feels like the start of a conversation.
class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key});
  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final _pc = PageController();
  final _name = TextEditingController();
  int _step = 0;
  bool _saving = false;

  String _native = 'Hindi';
  String _level = 'beginner';
  String _goal = 'Daily conversation';
  final Set<String> _interests = {};
  int _minutes = 10;

  static const _defLanguages = [
    'Hindi', 'Marathi', 'Bengali', 'Tamil', 'Telugu', 'Gujarati', 'Punjabi', 'Kannada', 'Malayalam', 'Urdu', 'Odia', 'Nepali', 'Arabic',
  ];
  static const _levels = [
    ('beginner', 'Beginner', 'I know some words but can\'t make sentences'),
    ('elementary', 'Elementary', 'I can say simple things slowly'),
    ('intermediate', 'Intermediate', 'I can talk, but I hesitate and make mistakes'),
    ('advanced', 'Advanced', 'I speak well and want to sound natural'),
  ];
  static const _defGoals = [
    ('Daily conversation', '💬'), ('Job interview', '💼'), ('Office and career', '🏢'),
    ('Study abroad or IELTS', '🎓'), ('Travel', '✈️'), ('Confidence and fluency', '🔥'),
  ];
  static const _defInterests = [
    'Cricket', 'Movies', 'Music', 'Tech', 'Business', 'Food', 'Travel', 'Fitness', 'Fashion', 'Gaming', 'News', 'Family',
  ];
  // Lists come from the admin console (Onboarding choices); built-in lists are the fallback.
  List<String> get _languages =>
      context.read<AppState>().options('language', _defLanguages.map((e) => (e, '')).toList()).map((e) => e.$1).toList();
  List<(String, String)> get _goals => context.read<AppState>().options('goal', _defGoals);
  List<String> get _interestOptions =>
      context.read<AppState>().options('interest', _defInterests.map((e) => (e, '')).toList()).map((e) => e.$1).toList();
  static const _total = 7;

  bool get _canNext => switch (_step) {
        0 => _name.text.trim().length >= 2,
        4 => _interests.isNotEmpty,
        _ => true,
      };

  Future<void> _next() async {
    FocusScope.of(context).unfocus();
    if (_step < _total - 1) {
      setState(() => _step++);
      _pc.animateToPage(_step, duration: const Duration(milliseconds: 320), curve: Curves.easeOutCubic);
      return;
    }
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
    if (_step == 0) return;
    setState(() => _step--);
    _pc.animateToPage(_step, duration: const Duration(milliseconds: 320), curve: Curves.easeOutCubic);
  }

  /// A page where Ivora "asks" the question.
  Widget _ask(String question, String hint, Widget child, {String? art}) {
    final t = Theme.of(context).textTheme;
    return ListView(padding: const EdgeInsets.fromLTRB(24, 8, 24, 24), children: [
      if (art != null) ...[
        Center(child: Illus(art, height: 120)),
        const SizedBox(height: 14),
      ],
      Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const TutorBadge(size: 48),
        const SizedBox(width: 12),
        Expanded(
          child: Container(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 14),
            decoration: const BoxDecoration(
              color: IvoraColors.mist,
              borderRadius: BorderRadius.only(
                topRight: Radius.circular(20),
                bottomLeft: Radius.circular(20),
                bottomRight: Radius.circular(20),
                topLeft: Radius.circular(6),
              ),
            ),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(question, style: t.titleLarge?.copyWith(height: 1.3)),
              const SizedBox(height: 4),
              Text(hint, style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
            ]),
          ),
        ),
      ]),
      const SizedBox(height: 26),
      child,
    ]);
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

  @override
  Widget build(BuildContext context) {
    final first = _name.text.trim().split(' ').first;
    return Scaffold(
      body: SafeArea(
        child: Column(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(8, 8, 24, 12),
            child: Row(children: [
              IconButton(
                onPressed: _step == 0 ? null : _back,
                icon: Icon(Icons.arrow_back_rounded, color: _step == 0 ? Colors.transparent : IvoraColors.ink),
              ),
              Expanded(
                child: LayoutBuilder(
                  builder: (_, c) => Stack(children: [
                    Container(height: 6, decoration: BoxDecoration(color: IvoraColors.mistDeep, borderRadius: BorderRadius.circular(6))),
                    AnimatedContainer(
                      duration: const Duration(milliseconds: 320),
                      curve: Curves.easeOutCubic,
                      height: 6,
                      width: c.maxWidth * (_step + 1) / _total,
                      decoration: BoxDecoration(gradient: IvoraColors.brand, borderRadius: BorderRadius.circular(6)),
                    ),
                  ]),
                ),
              ),
            ]),
          ),
          Expanded(
            child: PageView(
              controller: _pc,
              physics: const NeverScrollableScrollPhysics(),
              children: [
                _ask('Hi, I\'m Ivora! What should I call you?', 'I\'ll use your name during our calls.',
                    TextField(
                      controller: _name,
                      autofocus: true,
                      textCapitalization: TextCapitalization.words,
                      style: Theme.of(context).textTheme.titleLarge,
                      decoration: const InputDecoration(hintText: 'Your name'),
                      onChanged: (_) => setState(() {}),
                    ),
                    art: 'ai_tutor'),
                _ask('Nice to meet you${first.isEmpty ? '' : ', $first'}! Which language do you speak at home?',
                    'If you get stuck, I\'ll explain in this language.',
                    _chips(_languages, (o) => _native == o, (o) => _native = o), art: 'language'),
                _ask('How comfortable are you speaking English?', 'Be honest. I\'ll match my speed and words to you.',
                    Column(
                        children: _levels
                            .map((l) => ChoiceTile(
                                label: l.$2, sub: l.$3, selected: _level == l.$1, onTap: () => setState(() => _level = l.$1)))
                            .toList()),
                    art: 'assessment'),
                _ask('What do you want English for?', 'I\'ll suggest practice that fits.',
                    Column(
                        children: _goals
                            .map((g) => ChoiceTile(
                                emoji: g.$2.isEmpty ? null : g.$2, label: g.$1, selected: _goal == g.$1, onTap: () => setState(() => _goal = g.$1)))
                            .toList()),
                    art: 'goal'),
                _ask('What do you like talking about?', 'Pick a few. Our chats will feel more natural.',
                    _chips(_interestOptions, _interests.contains, (o) => _interests.contains(o) ? _interests.remove(o) : _interests.add(o)),
                    art: 'roleplay'),
                _ask('How much time can you give each day?', 'A little every day works better than a lot once a week.',
                    Column(
                        children: [5, 10, 15, 20, 30]
                            .map((m) => ChoiceTile(
                                label: '$m minutes',
                                sub: m <= 5 ? 'Easy' : m <= 10 ? 'Regular' : m <= 20 ? 'Serious' : 'Intense',
                                selected: _minutes == m,
                                onTap: () => setState(() => _minutes = m)))
                            .toList()),
                    art: 'daily_goal'),
                _ask('Ready for our first call?', 'I need your microphone to hear you. Find a quiet spot — mistakes are welcome here.',
                    const Panel(
                      child: Row(children: [
                        Icon(Icons.headphones_rounded, size: 30, color: IvoraColors.blue),
                        SizedBox(width: 14),
                        Expanded(child: Text('Earphones give the clearest sound.', style: TextStyle(fontSize: 15.5))),
                      ]),
                    ),
                    art: 'pronunciation'),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 0, 24, 20),
            child: PrimaryButton(
              label: _step == _total - 1 ? 'Allow microphone' : 'Continue',
              loading: _saving,
              onPressed: _canNext ? _next : null,
            ),
          ),
        ]),
      ),
    );
  }
}
