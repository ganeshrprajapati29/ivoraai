import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/voice_widgets.dart';
import '../services/voice.dart';

class FeedbackScreen extends StatefulWidget {
  final String callId;
  const FeedbackScreen({super.key, required this.callId});
  @override
  State<FeedbackScreen> createState() => _FeedbackScreenState();
}

class _FeedbackScreenState extends State<FeedbackScreen> {
  CallResult? _r;
  String? _error;
  bool _native = false;
  bool _transcript = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final j = await context.read<AppState>().api.get('/api/calls/${widget.callId}');
      if (!mounted) return;
      final r = CallResult.fromJson(j['call']);
      setState(() => _r = r);
      if (r.summary.isNotEmpty) IvoraVoice.instance.say(r.summary);
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  @override
  void dispose() {
    IvoraVoice.instance.stop();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final r = _r;
    if (r == null) {
      return Scaffold(
        appBar: AppBar(),
        body: Center(
          child: _error != null
              ? Padding(padding: const EdgeInsets.all(24), child: Text(_error!, textAlign: TextAlign.center))
              : Column(mainAxisSize: MainAxisSize.min, children: [
                  const TutorBadge(size: 96, speaking: true),
                  const SizedBox(height: 18),
                  Text('Ivora is reviewing your call…', style: t.bodyLarge?.copyWith(color: IvoraColors.slate)),
                ]),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(title: Text('${r.scenarioEmoji}  ${r.scenarioTitle}')),
      body: ListView(padding: const EdgeInsets.fromLTRB(20, 4, 20, 32), children: [
        Center(child: ScoreRing(score: r.overall, size: 150, label: 'overall', color: scoreColor(r.overall))),
        const SizedBox(height: 12),
        Text('${(r.durationSeconds / 60).ceil()} min call  ·  +${r.xpEarned} XP',
            textAlign: TextAlign.center, style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
        const SizedBox(height: 22),
        _bar('Fluency', r.fluency),
        _bar('Grammar', r.grammar),
        _bar('Vocabulary', r.vocabulary),
        _bar('Confidence', r.confidence),

        if (r.summary.isNotEmpty) ...[
          const SizedBox(height: 22),
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const LiveTutor(size: 40),
            const SizedBox(width: 12),
            Expanded(
              child: Panel(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(_native && r.summaryNative.isNotEmpty ? r.summaryNative : r.summary, style: t.bodyLarge),
                  const SizedBox(height: 8),
                  SayButton(_native && r.summaryNative.isNotEmpty ? r.summaryNative : r.summary, size: 34),
                  if (r.summaryNative.isNotEmpty)
                    GestureDetector(
                      onTap: () => setState(() => _native = !_native),
                      child: Padding(
                        padding: const EdgeInsets.only(top: 8),
                        child: Text(_native ? 'Show in English' : 'Show in my language',
                            style: t.bodyMedium?.copyWith(color: IvoraColors.blue, fontWeight: FontWeight.w500)),
                      ),
                    ),
                ]),
              ),
            ),
          ]),
        ],

        if (r.corrections.isNotEmpty) ...[
          _heading('Say it better', '${r.corrections.length} fixes from this call'),
          ...r.corrections.map(_correction),
        ],
        if (r.newWords.isNotEmpty) ...[
          _heading('Words to keep', 'Try one in your next call'),
          ...r.newWords.map(_word),
        ],
        if (r.tips.isNotEmpty) ...[
          _heading('For next time', null),
          ...r.tips.map((tip) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Container(
                      margin: const EdgeInsets.only(top: 8, right: 12),
                      width: 7,
                      height: 7,
                      decoration: const BoxDecoration(shape: BoxShape.circle, gradient: IvoraColors.brandDiagonal)),
                  Expanded(child: Text(tip, style: t.bodyLarge)),
                ]),
              )),
        ],
        if (r.transcript.isNotEmpty) ...[
          const SizedBox(height: 14),
          TextButton(
            onPressed: () => setState(() => _transcript = !_transcript),
            child: Text(_transcript ? 'Hide conversation' : 'Read the full conversation'),
          ),
          if (_transcript) ...r.transcript.map(_turn),
        ],
        const SizedBox(height: 24),
        PrimaryButton(label: 'Done', onPressed: () => Navigator.pop(context)),
      ]),
    );
  }

  Widget _heading(String title, String? sub) {
    final t = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(top: 30, bottom: 12),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(title, style: t.titleLarge),
        if (sub != null) Text(sub, style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
      ]),
    );
  }

  Widget _bar(String label, int v) => Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: Row(children: [
          SizedBox(width: 100, child: Text(label, style: const TextStyle(color: IvoraColors.slate))),
          Expanded(
            child: ClipRRect(
              borderRadius: BorderRadius.circular(6),
              child: LinearProgressIndicator(
                  value: v / 100, minHeight: 8, backgroundColor: IvoraColors.mistDeep, valueColor: AlwaysStoppedAnimation(scoreColor(v))),
            ),
          ),
          SizedBox(width: 40, child: Text('$v', textAlign: TextAlign.right, style: const TextStyle(fontWeight: FontWeight.w600))),
        ]),
      );

  Widget _correction(Correction c) {
    final t = Theme.of(context).textTheme;
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(borderRadius: BorderRadius.circular(18), border: Border.all(color: IvoraColors.line)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 10),
          child: Text(c.original,
              style: t.bodyLarge?.copyWith(color: IvoraColors.slate, decoration: TextDecoration.lineThrough, decorationColor: IvoraColors.red)),
        ),
        Container(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 14),
          decoration: const BoxDecoration(
            color: IvoraColors.mist,
            borderRadius: BorderRadius.vertical(bottom: Radius.circular(17)),
          ),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(c.corrected, style: t.bodyLarge?.copyWith(fontWeight: FontWeight.w600, color: IvoraColors.ink)),
            if (c.explanation.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text(c.explanation, style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
            ],
          ]),
        ),
      ]),
    );
  }

  Widget _word(NewWord w) {
    final t = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          ShaderMask(
            shaderCallback: (b) => IvoraColors.brand.createShader(b),
            child: Text(w.word, style: t.titleLarge?.copyWith(color: Colors.white)),
          ),
          if (w.meaning.isNotEmpty) ...[
            const SizedBox(width: 10),
            Flexible(child: Text(w.meaning, style: t.bodyMedium?.copyWith(color: IvoraColors.slate))),
          ],
        ]),
        if (w.example.isNotEmpty) Text('“${w.example}”', style: t.bodyMedium?.copyWith(fontStyle: FontStyle.italic)),
      ]),
    );
  }

  Widget _turn(Turn turn) {
    final me = turn.role == 'user';
    return Align(
      alignment: me ? Alignment.centerRight : Alignment.centerLeft,
      child: Container(
        margin: const EdgeInsets.only(bottom: 8),
        constraints: const BoxConstraints(maxWidth: 300),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          gradient: me ? IvoraColors.brand : null,
          color: me ? null : IvoraColors.mist,
          borderRadius: BorderRadius.circular(18),
        ),
        child: Text(turn.text, style: TextStyle(color: me ? Colors.white : IvoraColors.ink, height: 1.4)),
      ),
    );
  }
}
