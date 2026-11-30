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
      IvoraVoice.instance.say('Let\'s find your level. Answer twelve quick questions. Don\'t worry if they get hard — just do your best!');
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  Future<void> _next() async {
    if (_picked == null) return;
    _answers.add(_picked!);
    _picked = null;
    if (_answers.length < _qs!.length) {
      setState(() {});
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
                Text('12 quick questions, about 3 minutes. They get harder as you go.',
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
      body = Column(children: [
        Expanded(
          child: ListView(padding: const EdgeInsets.fromLTRB(20, 16, 20, 12), children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(6),
              child: LinearProgressIndicator(
                value: _answers.length / qs.length,
                minHeight: 6,
                backgroundColor: IvoraColors.mistDeep,
                valueColor: const AlwaysStoppedAnimation(IvoraColors.blue),
              ),
            ),
            const SizedBox(height: 20),
            Row(children: [
              Text('${_answers.length + 1} / ${qs.length}', style: t.bodySmall),
              const Spacer(),
              SayButton('${q['question']}', size: 36),
            ]),
            const SizedBox(height: 8),
            Text('${q['question']}', style: t.titleLarge?.copyWith(height: 1.35)),
            const SizedBox(height: 18),
            ...List.generate(
              options.length,
              (i) => ChoiceTile(label: options[i], selected: _picked == i, onTap: () => setState(() => _picked = i)),
            ),
          ]),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
          child: PrimaryButton(
            label: _answers.length == qs.length - 1 ? 'See my level' : 'Next',
            loading: _sending,
            onPressed: _picked == null
                ? null
                : () {
                    _next();
                    if (_answers.length < qs.length) IvoraVoice.instance.say('${qs[_answers.length]['question']}');
                  },
          ),
        ),
      ]);
    }

    return Scaffold(appBar: AppBar(title: const Text('Level test')), body: SafeArea(child: body));
  }
}
