import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../services/app_state.dart';
import '../services/voice.dart';
import '../theme.dart';
import '../widgets/media.dart';
import '../widgets/common.dart';
import '../widgets/voice_widgets.dart';

/// "Find my level": Ivora reads 12 quick questions and places the learner on the course path.
class PlacementScreen extends StatefulWidget {
  const PlacementScreen({super.key});
  @override
  State<PlacementScreen> createState() => _PlacementScreenState();
}

class _PlacementScreenState extends State<PlacementScreen> {
  List<Map<String, dynamic>>? _qs;
  final List<int> _answers = [];
  int? _picked;
  bool _checked = false; // answer revealed for the current question
  int _correct = 0;
  bool _sending = false;
  Map<String, dynamic>? _result;
  String? _error;
  bool _started = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    IvoraVoice.instance.stop();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final j = await context.read<AppState>().api.get('/api/learn/placement');
      if (!mounted) return;
      setState(() => _qs = ((j['questions'] as List).cast<Map>()).map((e) => Map<String, dynamic>.from(e)).toList());
      IvoraVoice.instance.say('Let\'s find your level. Twelve quick questions. Pick an answer and tap Check — I will tell you right away if it is correct.');
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  /// Shows right / wrong for the picked option and says why.
  void _check() {
    final q = _qs![_answers.length];
    final right = (q['answer'] as num?)?.toInt();
    if (_picked == null || _checked) return;
    final ok = right == null || _picked == right;
    if (ok && right != null) _correct++;
    setState(() => _checked = true);
    final options = (q['options'] as List).map((e) => '$e').toList();
    final why = '${q['explain'] ?? ''}'.replaceAll(RegExp(r'\(.*?\)'), '');
    IvoraVoice.instance.say(ok
        ? 'Correct! Well done. $why'
        : 'Not quite. The right answer is: ${right != null ? options[right] : ''}. $why');
  }

  Future<void> _next() async {
    if (_picked == null) return;
    _answers.add(_picked!);
    _picked = null;
    _checked = false;
    if (_answers.length < _qs!.length) {
      setState(() {});
      IvoraVoice.instance.say('${_qs![_answers.length]['question']}');
      return;
    }
    setState(() => _sending = true);
    try {
      final s = context.read<AppState>();
      final r = await s.api.post('/api/learn/placement', {'answers': _answers});
      s.applyUserJson(r['user']);
      if (!mounted) return;
      setState(() => _result = r);
      IvoraVoice.instance.say('Great job! Your level is ${r['level']}. I\'ve prepared your lessons from here.');
    } catch (e) {
      if (mounted) showSnack(context, '$e');
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final qs = _qs;
    final r = _result;

    Widget body;
    if (qs == null) {
      body = Center(child: _error != null ? Text(_error!) : const CircularProgressIndicator());
    } else if (r != null) {
      final level = '${r['level']}';
      body = Column(children: [
        Expanded(
          child: Center(
            child: Padding(
              padding: const EdgeInsets.all(28),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                const LiveTutor(size: 140),
                const SizedBox(height: 24),
                Text('Your level', style: t.bodyLarge?.copyWith(color: IvoraColors.slate)),
                ShaderMask(
                  shaderCallback: (b) => IvoraColors.brand.createShader(b),
                  child: Text('${level[0].toUpperCase()}${level.substring(1)}',
                      style: t.headlineLarge?.copyWith(color: Colors.white, fontSize: 40)),
                ),
                const SizedBox(height: 8),
                Text('${r['correct']} of ${r['total']} correct', style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
                const SizedBox(height: 14),
                Text('Your lessons now start from this level. Earlier lessons stay open for revision.',
                    textAlign: TextAlign.center, style: t.bodyLarge),
              ]),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
          child: PrimaryButton(label: 'Start learning', onPressed: () => Navigator.pop(context)),
        ),
      ]);
    } else if (!_started) {
      body = Column(children: [
        Expanded(
          child: Center(
            child: Padding(
              padding: const EdgeInsets.all(28),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                const Illus('assessment', height: 150),
                const SizedBox(height: 12),
                const LiveTutor(size: 84),
                const SizedBox(height: 18),
                Text('Find your level', style: t.headlineMedium),
                const SizedBox(height: 8),
                Text('12 quick questions, about 3 minutes. After each answer you will see if it is right — and why.',
                    textAlign: TextAlign.center, style: t.bodyLarge?.copyWith(color: IvoraColors.slate)),
              ]),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
          child: PrimaryButton(
            label: 'Begin',
            onPressed: () {
              setState(() => _started = true);
              IvoraVoice.instance.say(qs.first['question']);
            },
          ),
        ),
      ]);
    } else {
      final q = qs[_answers.length];
      final options = (q['options'] as List).map((e) => '$e').toList();
      final right = (q['answer'] as num?)?.toInt();
      final ok = _checked && (right == null || _picked == right);
      final last = _answers.length == qs.length - 1;
      body = Column(children: [
        Expanded(
          child: ListView(padding: const EdgeInsets.fromLTRB(20, 16, 20, 12), children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(6),
              child: LinearProgressIndicator(
                value: (_answers.length + (_checked ? 1 : 0)) / qs.length,
                minHeight: 6,
                backgroundColor: IvoraColors.mistDeep,
                valueColor: const AlwaysStoppedAnimation(IvoraColors.blue),
              ),
            ),
            const SizedBox(height: 14),
            Row(children: [
              const LiveTutor(size: 52),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('Question ${_answers.length + 1} of ${qs.length}', style: t.bodySmall),
                  Text(_checked ? (ok ? 'Correct ✓' : 'Not quite') : 'Pick an answer, then tap Check',
                      style: t.bodyMedium?.copyWith(
                          fontWeight: FontWeight.w600,
                          color: _checked ? (ok ? IvoraColors.green : IvoraColors.red) : IvoraColors.slate)),
                ]),
              ),
              if (_correct > 0) Text('$_correct ✓', style: t.titleMedium?.copyWith(color: IvoraColors.green)),
              const SizedBox(width: 8),
              SayButton('${q['question']}', size: 36),
            ]),
            const SizedBox(height: 16),
            Text('${q['question']}', style: t.titleLarge?.copyWith(height: 1.35)),
            const SizedBox(height: 18),
            ...List.generate(options.length, (i) {
              if (!_checked) {
                return ChoiceTile(label: options[i], selected: _picked == i, onTap: () => setState(() => _picked = i));
              }
              final isRight = right == i;
              final isWrongPick = _picked == i && !isRight;
              return _AnswerTile(label: options[i], state: isRight ? 1 : isWrongPick ? -1 : 0);
            }),
            if (_checked) ...[
              const SizedBox(height: 6),
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: ok ? const Color(0xFFE3F6EE) : const Color(0xFFFFEEF0),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Icon(ok ? Icons.check_circle_rounded : Icons.lightbulb_rounded, color: ok ? IvoraColors.green : IvoraColors.red),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(ok ? 'Correct! Well done.' : 'The right answer is “${right != null ? options[right] : ''}”',
                          style: t.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
                      if ('${q['explain'] ?? ''}'.isNotEmpty) ...[
                        const SizedBox(height: 4),
                        Text('${q['explain']}', style: t.bodyMedium?.copyWith(height: 1.4)),
                      ],
                    ]),
                  ),
                ]),
              ),
            ],
          ]),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
          child: PrimaryButton(
            label: !_checked ? 'Check' : (last ? 'See my level' : 'Next question'),
            icon: !_checked ? Icons.check_rounded : Icons.arrow_forward_rounded,
            loading: _sending,
            onPressed: _picked == null ? null : (!_checked ? _check : _next),
          ),
        ),
      ]);
    }

    return Scaffold(appBar: AppBar(title: const Text('Level test')), body: SafeArea(child: body));
  }
}

/// Answer after checking: green = right answer, red = the learner's wrong pick.
class _AnswerTile extends StatelessWidget {
  final String label;
  final int state; // 1 right, -1 wrong pick, 0 other
  const _AnswerTile({required this.label, required this.state});
  @override
  Widget build(BuildContext context) {
    final color = state == 1 ? IvoraColors.green : state == -1 ? IvoraColors.red : IvoraColors.line;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 15),
        decoration: BoxDecoration(
          color: state == 1 ? const Color(0xFFE3F6EE) : state == -1 ? const Color(0xFFFFEEF0) : IvoraColors.mist,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: state == 0 ? Colors.transparent : color, width: 1.8),
        ),
        child: Row(children: [
          Expanded(
            child: Text(label,
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w600, color: state == 0 ? IvoraColors.slate : IvoraColors.ink)),
          ),
          if (state != 0) Icon(state == 1 ? Icons.check_circle_rounded : Icons.cancel_rounded, color: color),
        ]),
      ),
    );
  }
}
