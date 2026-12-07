import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../services/voice.dart';
import '../theme.dart';
import '../widgets/media.dart';
import '../widgets/quiz_widgets.dart';
import '../widgets/common.dart';
import '../widgets/voice_widgets.dart';
import 'call_screen.dart';
import 'certificates_screen.dart';
import '../widgets/home_content.dart';
import 'vocab_screen.dart';

/// A guided lesson. Ivora walks the learner through: intro → phrases → grammar → quiz → result.
class LessonScreen extends StatefulWidget {
  final String lessonId;
  const LessonScreen({super.key, required this.lessonId});
  @override
  State<LessonScreen> createState() => _LessonScreenState();
}

enum _Step { intro, phrases, grammar, quiz, result }

class _LessonScreenState extends State<LessonScreen> {
  LessonData? _d;
  String? _error;
  _Step _step = _Step.intro;
  bool _native = false;
  String _version = '';

  // quiz
  int _q = 0;
  final Map<int, int> _choices = {};
  final Map<int, int> _speech = {};
  final Map<int, String> _ordered = {};
  final Map<int, int> _matched = {};
  bool _submitting = false;
  Map<String, dynamic>? _result;

  final _voice = IvoraVoice.instance;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _voice.stop();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final j = await context.read<AppState>().api.get('/api/learn/lessons/${widget.lessonId}');
      if (!mounted) return;
      setState(() {
        _d = LessonData.fromJson(j);
        _version = '${(j['content'] as Map?)?['version'] ?? ''}';
      });
      _voice.say(_d!.intro, tutorId: context.read<AppState>().tutor.id);
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  void _go(_Step s) {
    _voice.stop();
    setState(() => _step = s);
    final d = _d!;
    switch (s) {
      case _Step.phrases:
        _voice.say('Here are today\'s phrases. Tap each one to hear it, then say it yourself.');
      case _Step.grammar:
        _voice.say('Now, a quick grammar tip: ${d.grammarTitle}.');
      case _Step.quiz:
        _q = 0;
        _choices.clear();
        _speech.clear();
        _ordered.clear();
        _matched.clear();
        _sayQuestion();
      default:
        break;
    }
  }

  void _sayQuestion() {
    final item = _d!.quiz[_q];
    if (item.type == 'listen') {
      _voice.say(item.audioText ?? '');
    } else if (item.isSpeak) {
      _voice.say('Say this sentence: ${item.text}');
    } else if (item.type == 'order') {
      _voice.say('Put the words in the right order.');
    } else if (item.type == 'match') {
      _voice.say('Match each English phrase with its meaning.');
    } else if (item.type == 'translate') {
      _voice.say('How do you say this in English?');
    } else {
      _voice.say(item.question.replaceAll('___', 'blank'));
    }
  }

  bool get _answered {
    final item = _d!.quiz[_q];
    if (item.type == 'order') return _ordered.containsKey(_q);
    if (item.type == 'match') return _matched.containsKey(_q);
    return item.isSpeak ? _speech.containsKey(_q) : _choices.containsKey(_q);
  }

  Future<void> _nextQuestion() async {
    if (_q < _d!.quiz.length - 1) {
      setState(() => _q++);
      _sayQuestion();
      return;
    }
    setState(() => _submitting = true);
    try {
      final answers = List.generate(_d!.quiz.length, (i) {
        final q = _d!.quiz[i];
        if (q.type == 'order') return {'index': i, 'text': _ordered[i] ?? ''};
        if (q.type == 'match') return {'index': i, 'matched': _matched[i] ?? 0};
        return q.isSpeak ? {'index': i, 'speechScore': _speech[i] ?? 0} : {'index': i, 'choice': _choices[i] ?? -1};
      });
      final s = context.read<AppState>();
      final r = await s.api.post('/api/learn/lessons/${widget.lessonId}/complete', {'answers': answers, 'version': _version});
      s.applyUserJson(r['user']);
      if (!mounted) return;
      setState(() {
        _result = r;
        _step = _Step.result;
      });
      final passed = r['passed'] == true;
      final badges = NewBadge.list(r['newBadges']);
      if (badges.isNotEmpty) Future.delayed(const Duration(milliseconds: 1500), () { if (mounted) showNewBadges(context, badges); });
      _voice.say(passed
          ? (r['certificate'] != null
              ? 'Amazing! You finished the whole unit and earned a certificate. I\'m so proud of you!'
              : 'Well done! You scored ${r['score']} percent. Let\'s keep going!')
          : 'Good effort! You scored ${r['score']} percent. Let\'s practise once more — you\'ll get it.');
    } catch (e) {
      if (mounted) showSnack(context, '$e');
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final d = _d;
    final t = Theme.of(context).textTheme;
    if (d == null) {
      return Scaffold(
        appBar: AppBar(),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(28),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              const TutorBadge(size: 110, speaking: true),
              const SizedBox(height: 20),
              Text(_error ?? 'Ivora is preparing your lesson…', textAlign: TextAlign.center, style: t.bodyLarge),
              if (_error != null) TextButton(onPressed: _load, child: const Text('Try again')),
            ]),
          ),
        ),
      );
    }
    final stepIndex = _Step.values.indexOf(_step);
    return Scaffold(
      appBar: AppBar(
        title: Text('${d.emoji}  ${d.title}', overflow: TextOverflow.ellipsis),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(6),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20),
            child: LayoutBuilder(
              builder: (_, c) => Stack(children: [
                Container(height: 5, decoration: BoxDecoration(color: IvoraColors.mistDeep, borderRadius: BorderRadius.circular(5))),
                AnimatedContainer(
                  duration: const Duration(milliseconds: 300),
                  height: 5,
                  width: c.maxWidth * (stepIndex + (_step == _Step.quiz ? _q / d.quiz.length : 0)) / 4,
                  decoration: BoxDecoration(gradient: IvoraColors.brand, borderRadius: BorderRadius.circular(5)),
                ),
              ]),
            ),
          ),
        ),
      ),
      body: SafeArea(
        child: AnimatedSwitcher(
          duration: const Duration(milliseconds: 250),
          child: KeyedSubtree(
            key: ValueKey('$_step$_q'),
            child: switch (_step) {
              _Step.intro => _intro(d),
              _Step.phrases => _phrases(d),
              _Step.grammar => _grammar(d),
              _Step.quiz => _quiz(d),
              _Step.result => _resultView(d),
            },
          ),
        ),
      ),
    );
  }

  Widget _bottom(String label, VoidCallback? onTap, {bool loading = false}) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 16),
        child: PrimaryButton(label: label, onPressed: onTap, loading: loading),
      );

  // ---------- Intro ----------
  Widget _intro(LessonData d) {
    final t = Theme.of(context).textTheme;
    return Column(children: [
      Expanded(
        child: ListView(padding: const EdgeInsets.fromLTRB(24, 24, 24, 12), children: [
          Center(child: LiveTutor(size: 150, onTap: () => _voice.say(_native ? d.introNative : d.intro))),
          const SizedBox(height: 22),
          Text(d.levelTitle == '' ? '' : '${d.levelTitle}  ·  ${d.unitTitle}', textAlign: TextAlign.center, style: t.bodySmall),
          const SizedBox(height: 6),
          Text(d.title, textAlign: TextAlign.center, style: t.headlineMedium),
          const SizedBox(height: 16),
          Panel(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(_native && d.introNative.isNotEmpty ? d.introNative : d.intro, style: t.bodyLarge),
              const SizedBox(height: 8),
              Row(children: [
                SayButton(_native && d.introNative.isNotEmpty ? d.introNative : d.intro, size: 36),
                const Spacer(),
                if (d.introNative.isNotEmpty)
                  TextButton(onPressed: () => setState(() => _native = !_native), child: Text(_native ? 'English' : 'My language')),
              ]),
            ]),
          ),
          const SizedBox(height: 18),
          Row(children: [
            const Icon(Icons.flag_rounded, color: IvoraColors.blue, size: 20),
            const SizedBox(width: 8),
            Expanded(child: Text('Goal: ${d.goal}', style: t.bodyMedium)),
          ]),
        ]),
      ),
      _bottom('Start lesson', () => _go(_Step.phrases)),
    ]);
  }

  // ---------- Phrases ----------
  Widget _phrases(LessonData d) {
    final t = Theme.of(context).textTheme;
    return Column(children: [
      Expanded(
        child: ListView(padding: const EdgeInsets.fromLTRB(20, 20, 20, 12), children: [
          Text('Phrases to use today', style: t.titleLarge),
          Text('Listen, then tap "Say it" and speak. Ivora checks every word.', style: t.bodySmall),
          const SizedBox(height: 16),
          ...d.phrases.map((p) => Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(borderRadius: BorderRadius.circular(18), border: Border.all(color: IvoraColors.line)),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(p.en, style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                        if (p.native.isNotEmpty) Text(p.native, style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
                      ]),
                    ),
                    SayButton(p.en, size: 38),
                    const SizedBox(width: 6),
                    SayButton(p.en, slow: true, size: 38),
                  ]),
                  if (p.example.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Text('“${p.example}”', style: t.bodyMedium?.copyWith(fontStyle: FontStyle.italic)),
                  ],
                  const SizedBox(height: 12),
                  SpeakCheck(expected: p.en),
                ]),
              )),
          const SizedBox(height: 8),
          SecondaryButton(
            label: 'Practise these on a video call with Ivora',
            onPressed: () {
              _voice.stop();
              startLessonCall(context, d.id);
            },
          ),
        ]),
      ),
      _bottom('Next: grammar tip', () => _go(_Step.grammar)),
    ]);
  }

  // ---------- Grammar ----------
  Widget _grammar(LessonData d) {
    final t = Theme.of(context).textTheme;
    return Column(children: [
      Expanded(
        child: ListView(padding: const EdgeInsets.fromLTRB(20, 20, 20, 12), children: [
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const LiveTutor(size: 52),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(d.grammarTitle.isEmpty ? d.grammarFocus : d.grammarTitle, style: t.titleLarge),
                const SizedBox(height: 6),
                Text(d.grammarExplanation, style: t.bodyLarge),
              ]),
            ),
          ]),
          const SizedBox(height: 20),
          ...d.grammarExamples.map((e) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Panel(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  child: Row(children: [
                    Expanded(child: Text(e, style: t.bodyLarge)),
                    SayButton(e, size: 34),
                  ]),
                ),
              )),
        ]),
      ),
      _bottom('Start quiz', () => _go(_Step.quiz)),
    ]);
  }

  // ---------- Quiz ----------
  Widget _quiz(LessonData d) {
    final t = Theme.of(context).textTheme;
    final item = d.quiz[_q];
    final chosen = _choices[_q];
    return Column(children: [
      Expanded(
        child: ListView(padding: const EdgeInsets.fromLTRB(20, 20, 20, 12), children: [
          Text('Question ${_q + 1} of ${d.quiz.length}', style: t.bodySmall),
          const SizedBox(height: 10),
          if (item.type == 'listen') ...[
            Row(children: [
              const LiveTutor(size: 56),
              const SizedBox(width: 14),
              SayButton(item.audioText ?? '', size: 46),
              const SizedBox(width: 8),
              SayButton(item.audioText ?? '', slow: true, size: 46),
            ]),
            const SizedBox(height: 14),
          ],
          if (item.type == 'translate')
            Text('How do you say this in English?', style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
          Text(item.isSpeak ? 'Say this sentence' : item.question, style: t.titleLarge?.copyWith(height: 1.35)),
          const SizedBox(height: 18),
          if (item.type == 'order')
            OrderQuiz(key: ValueKey('o$_q'), words: item.words, onDone: (text) => setState(() => _ordered[_q] = text))
          else if (item.type == 'match')
            MatchQuiz(key: ValueKey('m$_q'), pairs: item.pairs, onDone: (n) => setState(() => _matched[_q] = n))
          else if (item.isSpeak) ...[
            Panel(
              child: Row(children: [
                Expanded(child: Text(item.text ?? '', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600))),
                SayButton(item.text ?? '', size: 38),
              ]),
            ),
            const SizedBox(height: 16),
            SpeakCheck(expected: item.text ?? '', onResult: (r) => setState(() => _speech[_q] = r.score)),
          ] else
            ...List.generate(item.options.length, (i) {
              final isAnswer = i == item.answer;
              final picked = chosen == i;
              Color border = Colors.transparent;
              Color bg = IvoraColors.mist;
              if (chosen != null && isAnswer) {
                border = IvoraColors.green;
                bg = IvoraColors.green.withValues(alpha: .08);
              } else if (picked) {
                border = IvoraColors.red;
                bg = IvoraColors.red.withValues(alpha: .07);
              }
              return Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: InkWell(
                  borderRadius: BorderRadius.circular(16),
                  onTap: chosen != null
                      ? null
                      : () {
                          setState(() => _choices[_q] = i);
                          _voice.say(isAnswer ? 'Correct!' : 'Not quite. The answer is: ${item.options[item.answer]}');
                        },
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 160),
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 15),
                    decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(16), border: Border.all(color: border, width: 1.8)),
                    child: Row(children: [
                      Expanded(child: Text(item.options[i], style: t.bodyLarge)),
                      if (chosen != null && isAnswer) const Icon(Icons.check_circle_rounded, color: IvoraColors.green),
                      if (picked && !isAnswer) const Icon(Icons.cancel_rounded, color: IvoraColors.red),
                    ]),
                  ),
                ),
              );
            }),
          if (chosen != null && item.explanation.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(item.explanation, style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
          ],
        ]),
      ),
      _bottom(_q == d.quiz.length - 1 ? 'Finish' : 'Next', _answered ? _nextQuestion : null, loading: _submitting),
      if (item.isSpeak && !_answered)
        Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: TextButton(
            onPressed: () => setState(() => _speech[_q] = 0),
            child: const Text('I can\'t speak right now — skip', style: TextStyle(color: IvoraColors.slate)),
          ),
        ),
    ]);
  }

  // ---------- Result ----------
  Widget _resultView(LessonData d) {
    final t = Theme.of(context).textTheme;
    final r = _result!;
    final score = (r['score'] as num).toInt();
    final passed = r['passed'] == true;
    final cert = r['certificate'];
    return Column(children: [
      Expanded(
        child: ListView(padding: const EdgeInsets.fromLTRB(24, 30, 24, 12), children: [
          if (passed) const Center(child: Icon3D('trophy', size: 72)),
          if (passed) const SizedBox(height: 10),
          Center(child: ScoreRing(score: score, size: 150, label: 'quiz score', color: scoreColor(score))),
          const SizedBox(height: 18),
          Text(passed ? 'Lesson complete!' : 'Almost there', textAlign: TextAlign.center, style: t.headlineMedium),
          const SizedBox(height: 6),
          Text(passed ? '+${r['xpEarned']} XP earned' : 'Score 60% or more to unlock the next lesson.',
              textAlign: TextAlign.center, style: t.bodyLarge?.copyWith(color: IvoraColors.slate)),
          if (((r['wordsSaved'] as num?)?.toInt() ?? 0) > 0) ...[
            const SizedBox(height: 16),
            Panel(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const VocabScreen())),
              child: Row(children: [
                const Icon3D('saved', size: 28),
                const SizedBox(width: 10),
                Expanded(child: Text('${r['wordsSaved']} phrases saved to My words for revision', style: t.bodyMedium)),
                const Icon(Icons.chevron_right_rounded, color: IvoraColors.slate),
              ]),
            ),
          ],
          if (cert != null) ...[
            const SizedBox(height: 24),
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(gradient: IvoraColors.brand, borderRadius: BorderRadius.circular(20)),
              child: Row(children: [
                const Icon3D('certificate', size: 46),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('Certificate earned', style: t.titleMedium?.copyWith(color: Colors.white, fontWeight: FontWeight.w600)),
                    Text('${cert['title']} · ${cert['levelTitle']}', style: t.bodyMedium?.copyWith(color: Colors.white)),
                  ]),
                ),
                TextButton(
                  onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => CertificateView(code: '${cert['code']}'))),
                  style: TextButton.styleFrom(backgroundColor: Colors.white, foregroundColor: IvoraColors.blue),
                  child: const Text('View'),
                ),
              ]),
            ),
          ],
          const SizedBox(height: 24),
          SecondaryButton(
            label: 'Practise this lesson on a video call',
            onPressed: () => startLessonCall(context, d.id),
          ),
        ]),
      ),
      _bottom(passed ? 'Continue' : 'Try the quiz again', () => passed ? Navigator.pop(context) : _go(_Step.quiz)),
    ]);
  }
}
