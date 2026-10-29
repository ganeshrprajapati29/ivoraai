import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../services/app_state.dart';
import '../services/demo_backend.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'feedback_screen.dart';

/// Demo-only call: a scripted conversation that shows the call experience
/// without a server. The live build uses the real avatar (CallScreen).
class DemoCallScreen extends StatefulWidget {
  final String scenarioId;
  const DemoCallScreen({super.key, required this.scenarioId});
  @override
  State<DemoCallScreen> createState() => _DemoCallScreenState();
}

class _Line {
  final String role, text;
  const _Line(this.role, this.text);
}

class _DemoCallScreenState extends State<DemoCallScreen> {
  static const _scripts = {
    'job_interview': [
      'Hi! Thanks for coming in today. Could you tell me a little about yourself?',
      'I\'m a final year B.Com student and I did an internship in accounts.',
      'Small tip: say "I did an internship in accounting." What did you learn there?',
      'I learned to make GST reports and work with the team.',
      'Great answer! Why do you want to join our company?',
      'Because your company is growing fast and I want to grow with it.',
      'That\'s a strong reason. Last one — what is your biggest strength?',
    ],
    'free_talk': [
      'Hey! It\'s so nice to see you. How was your day?',
      'It was good. Yesterday I go to market with my friend.',
      'Sounds fun! Small tip: "Yesterday I went to the market." What did you buy?',
      'I bought some clothes and we eat pani puri.',
      'Yum! We say "we ate pani puri". Do you go there often?',
      'Yes, every weekend we go there.',
      'That\'s lovely. What else do you enjoy doing on weekends?',
    ],
  };
  static const _fallback = [
    'Hi! Let\'s practise this together. Are you ready?',
    'Yes, I am ready.',
    'Great! Tell me, have you ever been in this situation before?',
    'Yes, one time last year but I was very nervous.',
    'That\'s normal. Small tip: say "once last year". What made you nervous?',
    'I didn\'t know the right words to say.',
    'Don\'t worry — that\'s exactly what we\'ll practise today. Let\'s begin!',
  ];

  late final List<String> _script = _scripts[widget.scenarioId] ?? _fallback;
  final List<_Line> _shown = [];
  int _idx = 0;
  bool _ivoraSpeaking = false;
  bool _waitingForUser = false;
  bool _muted = false;
  bool _connecting = true;
  bool _ending = false;
  int _seconds = 0;
  Timer? _clock;
  Timer? _step;

  @override
  void initState() {
    super.initState();
    _step = Timer(const Duration(milliseconds: 1600), () {
      if (!mounted) return;
      setState(() => _connecting = false);
      _clock = Timer.periodic(const Duration(seconds: 1), (_) => setState(() => _seconds++));
      _ivoraSays();
    });
  }

  @override
  void dispose() {
    _clock?.cancel();
    _step?.cancel();
    super.dispose();
  }

  void _ivoraSays() {
    if (_idx >= _script.length) return;
    final text = _script[_idx++];
    setState(() {
      _ivoraSpeaking = true;
      _waitingForUser = false;
      _shown.add(_Line('tutor', text));
    });
    _step = Timer(Duration(milliseconds: 900 + text.length * 45), () {
      if (!mounted) return;
      setState(() {
        _ivoraSpeaking = false;
        _waitingForUser = _idx < _script.length;
      });
    });
  }

  void _userAnswers() {
    if (!_waitingForUser || _muted) return;
    final text = _script[_idx++];
    setState(() {
      _waitingForUser = false;
      _shown.add(_Line('user', text));
    });
    _step = Timer(const Duration(milliseconds: 900), _ivoraSays);
  }

  Future<void> _end() async {
    if (_ending) return;
    _ending = true;
    _clock?.cancel();
    _step?.cancel();
    final call = DemoBackend.instance.finishDemoCall(
      widget.scenarioId,
      _seconds.clamp(60, 3600),
      _shown.map((l) => {'role': l.role, 'text': l.text}).toList(),
    );
    final s = context.read<AppState>();
    await s.refreshMe();
    if (!mounted) return;
    Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => FeedbackScreen(callId: '${call['id']}')));
  }

  String get _time => '${(_seconds ~/ 60).toString().padLeft(2, '0')}:${(_seconds % 60).toString().padLeft(2, '0')}';

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final recent = _shown.length > 3 ? _shown.sublist(_shown.length - 3) : _shown;
    final sc = context.read<AppState>().scenarios.where((s) => s.id == widget.scenarioId).firstOrNull;

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _end();
      },
      child: Scaffold(
        body: Container(
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [Color(0xFFEFF4FF), IvoraColors.paper],
            ),
          ),
          child: SafeArea(
            child: Column(children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 12, 20, 0),
                child: Row(children: [
                  Container(
                    width: 9,
                    height: 9,
                    decoration: BoxDecoration(shape: BoxShape.circle, color: _connecting ? IvoraColors.amber : IvoraColors.green),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text('Ivora', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                      Text(sc == null ? 'Free talk' : '${sc.emoji} ${sc.title}', style: t.bodySmall),
                    ]),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(color: IvoraColors.paper, borderRadius: BorderRadius.circular(20)),
                    child: Text(_time, style: t.titleMedium?.copyWith(fontFeatures: const [FontFeature.tabularFigures()])),
                  ),
                ]),
              ),
              Expanded(
                child: Center(
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    TutorBadge(size: 220, speaking: _ivoraSpeaking),
                    const SizedBox(height: 16),
                    AnimatedSwitcher(
                      duration: const Duration(milliseconds: 200),
                      child: Text(
                        _connecting
                            ? 'Connecting to Ivora…'
                            : _ivoraSpeaking
                                ? 'Ivora is speaking'
                                : _waitingForUser
                                    ? (_muted ? 'You\'re muted' : 'Your turn — tap the mic to answer')
                                    : _idx >= _script.length
                                        ? 'Tap the red button to get your feedback'
                                        : 'Listening…',
                        key: ValueKey('$_connecting$_ivoraSpeaking$_waitingForUser$_muted${_idx >= _script.length}'),
                        style: t.bodyMedium?.copyWith(color: IvoraColors.slate),
                      ),
                    ),
                  ]),
                ),
              ),
              // Live captions
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Column(
                  children: recent.map((l) {
                    final me = l.role == 'user';
                    return Align(
                      alignment: me ? Alignment.centerRight : Alignment.centerLeft,
                      child: Container(
                        margin: const EdgeInsets.only(bottom: 8),
                        constraints: const BoxConstraints(maxWidth: 310),
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                        decoration: BoxDecoration(
                          gradient: me ? IvoraColors.brand : null,
                          color: me ? null : IvoraColors.paper,
                          borderRadius: BorderRadius.circular(18),
                          boxShadow: me
                              ? null
                              : [BoxShadow(color: IvoraColors.ink.withValues(alpha: .06), blurRadius: 14, offset: const Offset(0, 4))],
                        ),
                        child: Text(l.text, style: TextStyle(color: me ? Colors.white : IvoraColors.ink, height: 1.4, fontSize: 15)),
                      ),
                    );
                  }).toList(),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(24, 10, 24, 24),
                child: Row(mainAxisAlignment: MainAxisAlignment.spaceEvenly, children: [
                  _round(
                    icon: _muted ? Icons.mic_off_rounded : Icons.mic_none_rounded,
                    bg: _muted ? IvoraColors.ink : IvoraColors.paper,
                    fg: _muted ? Colors.white : IvoraColors.ink,
                    onTap: () => setState(() => _muted = !_muted),
                  ),
                  GestureDetector(
                    onTap: _userAnswers,
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      width: 84,
                      height: 84,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        gradient: _waitingForUser && !_muted ? IvoraColors.brandDiagonal : null,
                        color: _waitingForUser && !_muted ? null : IvoraColors.mistDeep,
                        boxShadow: _waitingForUser && !_muted
                            ? [BoxShadow(color: IvoraColors.blue.withValues(alpha: .35), blurRadius: 24, offset: const Offset(0, 8))]
                            : null,
                      ),
                      child: Icon(Icons.graphic_eq_rounded,
                          size: 38, color: _waitingForUser && !_muted ? Colors.white : IvoraColors.slate),
                    ),
                  ),
                  _round(icon: Icons.call_end_rounded, bg: IvoraColors.red, fg: Colors.white, onTap: _end),
                ]),
              ),
            ]),
          ),
        ),
      ),
    );
  }

  Widget _round({required IconData icon, required Color bg, required Color fg, required VoidCallback onTap}) => Material(
        color: bg,
        shape: const CircleBorder(),
        elevation: 0,
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: onTap,
          child: Container(
            width: 60,
            height: 60,
            decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: IvoraColors.line)),
            child: Icon(icon, color: fg, size: 26),
          ),
        ),
      );
}
