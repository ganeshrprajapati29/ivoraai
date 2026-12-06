import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../services/app_state.dart';
import '../services/voice.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/media.dart';
import '../widgets/quiz_widgets.dart';

/// Quiz zone: topics, your level, and questions due for revision.
class QuizZoneScreen extends StatefulWidget {
  const QuizZoneScreen({super.key});
  @override
  State<QuizZoneScreen> createState() => _QuizZoneScreenState();
}

class _QuizZoneScreenState extends State<QuizZoneScreen> {
  Map<String, dynamic>? _d;
  String? _err;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await context.read<AppState>().api.get('/api/quiz/topics');
      if (mounted) setState(() => _d = r);
    } catch (e) {
      if (mounted) setState(() => _err = '$e');
    }
  }

  Future<void> _play(String topic, String title) async {
    await Navigator.push(context, MaterialPageRoute(builder: (_) => QuizRunScreen(topic: topic, title: title)));
    _load();
    if (mounted) context.read<AppState>().refreshMe();
  }

  static const _levelName = {'beginner': 'Beginner', 'elementary': 'Elementary', 'intermediate': 'Intermediate', 'advanced': 'Advanced'};

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final d = _d;
    final topics = List<Map<String, dynamic>>.from(d?['topics'] ?? const []);
    final due = (d?['due'] ?? 0) as num;
    return Scaffold(
      appBar: AppBar(title: const Text('Quiz zone')),
      body: d == null
          ? Center(child: _err == null ? const CircularProgressIndicator() : Padding(padding: const EdgeInsets.all(24), child: Text(_err!)))
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(padding: const EdgeInsets.fromLTRB(20, 4, 20, 32), children: [
                Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(gradient: IvoraColors.brand, borderRadius: BorderRadius.circular(22)),
                  child: Row(children: [
                    const Icon3D('level', size: 54),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text('Your quiz level: ${_levelName[d['level']] ?? d['level']}',
                            style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 16)),
                        const SizedBox(height: 4),
                        Text(
                          d['accuracy'] == null
                              ? 'Questions get harder or easier automatically as you answer.'
                              : 'Last 20 answers: ${d['accuracy']}% right. Questions adjust to you.',
                          style: TextStyle(color: Colors.white.withValues(alpha: .9), fontSize: 12.5, height: 1.35),
                        ),
                      ]),
                    ),
                  ]),
                ),
                const SizedBox(height: 12),
                if (due > 0)
                  Panel(
                    color: const Color(0xFFFFF6E0),
                    onTap: () => _play('review', 'Revision'),
                    child: Row(children: [
                      const Icon3D('streak', size: 36),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text('$due question${due == 1 ? '' : 's'} to revise', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                          const Text('Smart revision brings back what you got wrong, right before you forget it.',
                              style: TextStyle(color: IvoraColors.slate, fontSize: 12.5)),
                        ]),
                      ),
                      const Icon(Icons.play_circle_fill_rounded, color: IvoraColors.amber, size: 32),
                    ]),
                  ),
                const SizedBox(height: 18),
                Text('Pick a topic', style: t.titleLarge),
                const SizedBox(height: 10),
                GridView.count(
                  crossAxisCount: 2,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  mainAxisSpacing: 10,
                  crossAxisSpacing: 10,
                  childAspectRatio: 1.05,
                  children: topics.map((tp) {
                    final total = (tp['total'] ?? 0) as num;
                    final mastered = (tp['mastered'] ?? 0) as num;
                    final seen = (tp['seen'] ?? 0) as num;
                    final frac = total == 0 ? 0.0 : (seen / total).clamp(0, 1).toDouble();
                    return Panel(
                      color: tp['id'] == 'mixed' ? IvoraColors.mistDeep : IvoraColors.paper,
                      padding: const EdgeInsets.all(14),
                      onTap: () => _play('${tp['id']}', '${tp['title']}'),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Icon3D('${tp['icon'] ?? 'target'}', size: 42),
                        const Spacer(),
                        Text('${tp['title']}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14.5)),
                        const SizedBox(height: 2),
                        Text(seen == 0 ? '$total questions' : '$mastered mastered · $seen seen',
                            style: const TextStyle(color: IvoraColors.slate, fontSize: 11.5)),
                        const SizedBox(height: 8),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(6),
                          child: LinearProgressIndicator(value: frac, minHeight: 6, backgroundColor: IvoraColors.mist, color: IvoraColors.green),
                        ),
                      ]),
                    );
                  }).toList(),
                ),
                const SizedBox(height: 14),
                Text('New questions are added automatically when you finish a topic.',
                    textAlign: TextAlign.center, style: t.bodySmall?.copyWith(color: IvoraColors.slate)),
              ]),
            ),
    );
  }
}

/// One quiz round: instant right/wrong, explanation, spoken feedback, score at the end.
class QuizRunScreen extends StatefulWidget {
  final String topic, title;
  const QuizRunScreen({super.key, required this.topic, required this.title});
  @override
  State<QuizRunScreen> createState() => _QuizRunScreenState();
}

class _QuizRunScreenState extends State<QuizRunScreen> {
  List<Map<String, dynamic>> _qs = const [];
  int _i = 0;
  int? _picked;
  bool? _right;
  int _score = 0;
  int _xp = 0;
  bool _loading = true;
  String? _err;
  Map<String, dynamic>? _result;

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
    setState(() {
      _loading = true;
      _err = null;
      _result = null;
      _i = 0;
      _score = 0;
      _xp = 0;
      _picked = null;
      _right = null;
    });
    try {
      final r = await context.read<AppState>().api.get('/api/quiz/session?topic=${widget.topic}&n=10');
      if (!mounted) return;
      setState(() {
        _qs = List<Map<String, dynamic>>.from(r['questions'] ?? const []);
        _loading = false;
      });
    } catch (e) {
      if (mounted) {
        setState(() {
          _err = '$e';
          _loading = false;
        });
      }
    }
  }

  Map<String, dynamic> get _q => _qs[_i];

  void _answer(bool right, {int? picked}) {
    if (_right != null) return;
    setState(() {
      _picked = picked;
      _right = right;
      if (right) _score++;
    });
    final q = _q;
    final explain = '${q['explain'] ?? ''}';
    if (q['type'] != 'order') {
      final correct = (q['options'] as List)[(q['answer'] as num).toInt()];
      IvoraVoice.instance.say(right ? 'Correct! ${explain.isEmpty ? '' : explain}' : 'Not quite. The answer is: $correct. ${explain.isEmpty ? '' : explain}');
    }
    context.read<AppState>().api.post('/api/quiz/answer', {'id': q['id'], 'correct': right}).then((r) {
      if (mounted) setState(() => _xp += ((r['xp'] ?? 0) as num).toInt());
    }).catchError((_) => <String, dynamic>{});
  }

  Future<void> _next() async {
    IvoraVoice.instance.stop();
    if (_i + 1 < _qs.length) {
      setState(() {
        _i++;
        _picked = null;
        _right = null;
      });
      return;
    }
    setState(() => _loading = true);
    try {
      final r = await context.read<AppState>().api.post('/api/quiz/finish', {'score': _score, 'total': _qs.length});
      if (!mounted) return;
      setState(() {
        _result = r;
        _loading = false;
      });
      IvoraVoice.instance.say('${r['message'] ?? ''}');
    } catch (e) {
      if (mounted) {
        setState(() {
          _result = {'score': _score, 'total': _qs.length, 'pct': _qs.isEmpty ? 0 : (_score * 100 ~/ _qs.length), 'message': 'Well done!'};
          _loading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    Widget body;
    if (_loading) {
      body = const Center(child: CircularProgressIndicator());
    } else if (_err != null) {
      body = Center(child: Padding(padding: const EdgeInsets.all(24), child: Text(_err!, textAlign: TextAlign.center)));
    } else if (_result != null) {
      body = _Result(r: _result!, xp: _xp, onAgain: _load, onClose: () => Navigator.pop(context));
    } else if (_qs.isEmpty) {
      body = const Center(child: Padding(padding: EdgeInsets.all(24), child: Text('Nothing to revise right now. Great job! 🎉', textAlign: TextAlign.center)));
    } else {
      final q = _q;
      final isOrder = q['type'] == 'order';
      final opts = List<String>.from(q['options'] ?? const []);
      final ans = ((q['answer'] ?? 0) as num).toInt();
      body = ListView(padding: const EdgeInsets.fromLTRB(20, 8, 20, 28), children: [
        Row(children: [
          Expanded(
            child: ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: LinearProgressIndicator(value: (_i + (_right == null ? 0 : 1)) / _qs.length, minHeight: 8, backgroundColor: IvoraColors.mist),
            ),
          ),
          const SizedBox(width: 12),
          Text('${_i + 1}/${_qs.length}', style: t.bodySmall),
        ]),
        const SizedBox(height: 16),
        Wrap(spacing: 6, children: [
          _Tag(_label(q['type'])),
          _Tag('${q['level']}'),
          if (q['review'] == true) const _Tag('🔁 revision', color: Color(0xFFFFF6E0)),
        ]),
        const SizedBox(height: 12),
        Text('${q['question']}', style: t.headlineSmall?.copyWith(fontWeight: FontWeight.w700, height: 1.3)),
        const SizedBox(height: 18),
        if (isOrder)
          OrderQuiz(
            key: ValueKey(q['id']),
            words: '${q['sentence']}'.split(RegExp(r'\s+')),
            onDone: (built) {
              String n(String s) => s.toLowerCase().replaceAll(RegExp(r"[^a-z0-9' ]"), '').trim();
              _answer(n(built) == n('${q['sentence']}'));
            },
          )
        else
          ...List.generate(opts.length, (k) {
            final state = _right == null ? 0 : (k == ans ? 1 : (k == _picked ? -1 : 0));
            return _Option(label: opts[k], state: state, onTap: _right == null ? () => _answer(k == ans, picked: k) : null);
          }),
        if (_right != null) ...[
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: _right! ? const Color(0xFFE3F6EE) : const Color(0xFFFFEEF0),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Icon(_right! ? Icons.check_circle_rounded : Icons.lightbulb_rounded, color: _right! ? IvoraColors.green : IvoraColors.red),
              const SizedBox(width: 10),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(_right! ? 'Correct! +5 XP' : 'Not quite — this will come back for revision.', style: const TextStyle(fontWeight: FontWeight.w700)),
                  if ('${q['explain'] ?? ''}'.isNotEmpty) ...[
                    const SizedBox(height: 4),
                    Text('${q['explain']}', style: const TextStyle(height: 1.4)),
                  ],
                ]),
              ),
            ]),
          ),
          const SizedBox(height: 16),
          PrimaryButton(label: _i + 1 < _qs.length ? 'Next question' : 'See my score', onPressed: _next),
        ],
      ]);
    }
    return Scaffold(appBar: AppBar(title: Text(widget.title)), body: body);
  }

  static String _label(dynamic type) => switch ('$type') {
        'fill' => 'Fill the blank',
        'translate' => 'Hindi → English',
        'order' => 'Make the sentence',
        _ => 'Choose',
      };
}

class _Tag extends StatelessWidget {
  final String text;
  final Color color;
  const _Tag(this.text, {this.color = IvoraColors.mist});
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(10)),
        child: Text(text, style: const TextStyle(fontSize: 12, color: IvoraColors.slate, fontWeight: FontWeight.w500)),
      );
}

class _Option extends StatelessWidget {
  final String label;
  final int state; // 1 right, -1 wrong pick, 0 other
  final VoidCallback? onTap;
  const _Option({required this.label, required this.state, this.onTap});
  @override
  Widget build(BuildContext context) {
    final color = state == 1 ? IvoraColors.green : state == -1 ? IvoraColors.red : IvoraColors.line;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Material(
        color: state == 1 ? const Color(0xFFE3F6EE) : state == -1 ? const Color(0xFFFFEEF0) : IvoraColors.paper,
        borderRadius: BorderRadius.circular(18),
        child: InkWell(
          borderRadius: BorderRadius.circular(18),
          onTap: onTap,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 15),
            decoration: BoxDecoration(borderRadius: BorderRadius.circular(18), border: Border.all(color: color, width: state == 0 ? 1.2 : 1.8)),
            child: Row(children: [
              Expanded(child: Text(label, style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600))),
              if (state != 0) Icon(state == 1 ? Icons.check_circle_rounded : Icons.cancel_rounded, color: color),
            ]),
          ),
        ),
      ),
    );
  }
}

class _Result extends StatelessWidget {
  final Map<String, dynamic> r;
  final int xp;
  final VoidCallback onAgain, onClose;
  const _Result({required this.r, required this.xp, required this.onAgain, required this.onClose});
  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final pct = ((r['pct'] ?? 0) as num).toInt();
    final bonus = ((r['bonus'] ?? 0) as num).toInt();
    final badges = List<Map<String, dynamic>>.from(r['badges'] ?? const []);
    return ListView(padding: const EdgeInsets.fromLTRB(24, 28, 24, 28), children: [
      Center(child: Icon3D(pct >= 80 ? 'trophy' : 'target', size: 110)),
      const SizedBox(height: 16),
      Text('${r['score']} / ${r['total']} correct', textAlign: TextAlign.center, style: t.headlineMedium?.copyWith(fontWeight: FontWeight.w800)),
      const SizedBox(height: 6),
      Text('${r['message'] ?? ''}', textAlign: TextAlign.center, style: t.bodyLarge?.copyWith(color: IvoraColors.slate, height: 1.4)),
      const SizedBox(height: 16),
      Center(
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          decoration: BoxDecoration(color: const Color(0xFFFFF6E0), borderRadius: BorderRadius.circular(16)),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            const Icon3D('xp', size: 26),
            const SizedBox(width: 8),
            Text('+${xp + bonus} XP${bonus > 0 ? '  (incl. $bonus bonus)' : ''}', style: const TextStyle(fontWeight: FontWeight.w700)),
          ]),
        ),
      ),
      if (badges.isNotEmpty) ...[
        const SizedBox(height: 14),
        ...badges.map((b) => Text('🏅 New badge: ${b['title']}', textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w600))),
      ],
      const SizedBox(height: 28),
      PrimaryButton(label: 'Play another round', onPressed: onAgain),
      const SizedBox(height: 10),
      SecondaryButton(label: 'Back to topics', onPressed: onClose),
    ]);
  }
}
