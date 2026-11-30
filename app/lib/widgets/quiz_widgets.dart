import 'dart:math';
import 'package:flutter/material.dart';
import '../services/voice.dart';
import '../theme.dart';

/// "Put the words in order": tap words to build the sentence, then check.
class OrderQuiz extends StatefulWidget {
  final List<String> words; // correct order
  final ValueChanged<String> onDone; // the sentence the learner built
  const OrderQuiz({super.key, required this.words, required this.onDone});
  @override
  State<OrderQuiz> createState() => _OrderQuizState();
}

class _OrderQuizState extends State<OrderQuiz> {
  late List<int> _pool;
  final List<int> _built = [];
  bool? _correct;

  @override
  void initState() {
    super.initState();
    _pool = List.generate(widget.words.length, (i) => i)..shuffle(Random());
    // Never start already solved
    if (_pool.length > 1 && List.generate(_pool.length, (i) => i).every((i) => _pool[i] == i)) _pool = _pool.reversed.toList();
  }

  String get _sentence => _built.map((i) => widget.words[i]).join(' ');
  String get _target => widget.words.join(' ');
  String _norm(String s) => s.toLowerCase().replaceAll(RegExp(r"[^a-z0-9' ]"), '').trim();

  void _check() {
    final ok = _norm(_sentence) == _norm(_target);
    setState(() => _correct = ok);
    IvoraVoice.instance.say(ok ? 'Perfect! $_target' : 'Almost. The right order is: $_target');
    widget.onDone(_sentence);
  }

  Widget _chip(int i, {required bool inAnswer}) {
    final done = _correct != null;
    return GestureDetector(
      onTap: done
          ? null
          : () => setState(() {
                if (inAnswer) {
                  _built.remove(i);
                  _pool.add(i);
                } else {
                  _pool.remove(i);
                  _built.add(i);
                }
              }),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 140),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: inAnswer ? IvoraColors.paper : IvoraColors.mist,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: inAnswer ? IvoraColors.blue.withValues(alpha: .5) : IvoraColors.line),
          boxShadow: inAnswer ? null : [BoxShadow(color: IvoraColors.ink.withValues(alpha: .06), offset: const Offset(0, 3), blurRadius: 0)],
        ),
        child: Text(widget.words[i], style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w500)),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final c = _correct;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Container(
        constraints: const BoxConstraints(minHeight: 96),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(18),
          border: Border.all(
            color: c == null ? IvoraColors.line : (c ? IvoraColors.green : IvoraColors.red),
            width: c == null ? 1 : 2,
          ),
          color: c == null ? Colors.white : (c ? IvoraColors.green : IvoraColors.red).withValues(alpha: .06),
        ),
        child: _built.isEmpty
            ? Center(child: Text('Tap the words below in the right order', style: t.bodyMedium?.copyWith(color: IvoraColors.slate)))
            : Wrap(spacing: 8, runSpacing: 8, children: _built.map((i) => _chip(i, inAnswer: true)).toList()),
      ),
      const SizedBox(height: 18),
      Wrap(spacing: 8, runSpacing: 10, alignment: WrapAlignment.center, children: _pool.map((i) => _chip(i, inAnswer: false)).toList()),
      const SizedBox(height: 18),
      if (c == null)
        OutlinedButton(
          onPressed: _pool.isEmpty ? _check : null,
          style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(30))),
          child: const Text('Check'),
        )
      else
        Row(children: [
          Icon(c ? Icons.check_circle_rounded : Icons.info_rounded, color: c ? IvoraColors.green : IvoraColors.red),
          const SizedBox(width: 8),
          Expanded(child: Text(c ? 'Correct!' : 'Right order: $_target', style: t.bodyLarge)),
        ]),
    ]);
  }
}

/// "Match the pairs": tap an English phrase, then its meaning.
class MatchQuiz extends StatefulWidget {
  final List<MapEntry<String, String>> pairs; // English → meaning
  final ValueChanged<int> onDone; // pairs matched on the first try
  const MatchQuiz({super.key, required this.pairs, required this.onDone});
  @override
  State<MatchQuiz> createState() => _MatchQuizState();
}

class _MatchQuizState extends State<MatchQuiz> {
  late final List<int> _right = List.generate(widget.pairs.length, (i) => i)..shuffle(Random());
  final Set<int> _done = {};
  final Set<int> _missed = {};
  int? _left;
  int? _wrongRight;

  void _tapRight(int r) {
    final l = _left;
    if (l == null || _done.contains(r)) return;
    if (l == r) {
      setState(() {
        _done.add(r);
        _left = null;
      });
      IvoraVoice.instance.say(widget.pairs[r].key);
      if (_done.length == widget.pairs.length) widget.onDone(widget.pairs.length - _missed.length);
    } else {
      setState(() {
        _missed.add(l);
        _wrongRight = r;
      });
      Future.delayed(const Duration(milliseconds: 500), () {
        if (mounted) setState(() => _wrongRight = null);
      });
    }
  }

  Widget _cell(String text, {required bool done, required bool selected, required bool wrong, required VoidCallback onTap}) {
    final color = done ? IvoraColors.green : wrong ? IvoraColors.red : selected ? IvoraColors.blue : IvoraColors.line;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: GestureDetector(
        onTap: done ? null : onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 150),
          constraints: const BoxConstraints(minHeight: 56),
          alignment: Alignment.center,
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
          decoration: BoxDecoration(
            color: done ? IvoraColors.green.withValues(alpha: .08) : selected ? IvoraColors.blue.withValues(alpha: .08) : Colors.white,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: color, width: selected || done || wrong ? 2 : 1),
          ),
          child: Text(text, textAlign: TextAlign.center, style: TextStyle(fontSize: 14.5, color: done ? IvoraColors.slate : IvoraColors.ink)),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Column(children: [
      Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Expanded(
          child: Column(
            children: List.generate(
              widget.pairs.length,
              (i) => _cell(widget.pairs[i].key,
                  done: _done.contains(i), selected: _left == i, wrong: false, onTap: () => setState(() => _left = i)),
            ),
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            children: _right
                .map((r) => _cell(widget.pairs[r].value,
                    done: _done.contains(r), selected: false, wrong: _wrongRight == r, onTap: () => _tapRight(r)))
                .toList(),
          ),
        ),
      ]),
      if (_done.length == widget.pairs.length)
        Padding(
          padding: const EdgeInsets.only(top: 6),
          child: Text(
            _missed.isEmpty ? 'All matched on the first try! 🎉' : '${widget.pairs.length - _missed.length} of ${widget.pairs.length} on the first try',
            style: const TextStyle(color: IvoraColors.green, fontWeight: FontWeight.w600),
          ),
        ),
    ]);
  }
}
