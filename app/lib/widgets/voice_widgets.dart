import 'package:flutter/material.dart';
import '../services/api.dart';
import '../services/voice.dart';
import '../theme.dart';
import 'common.dart';

/// The tutor badge that animates whenever Ivora is talking.
class LiveTutor extends StatelessWidget {
  final double size;
  final VoidCallback? onTap;
  const LiveTutor({super.key, this.size = 120, this.onTap});
  @override
  Widget build(BuildContext context) => GestureDetector(
        onTap: onTap,
        child: ValueListenableBuilder<String?>(
          valueListenable: IvoraVoice.instance.speakingTutor,
          builder: (_, who, __) => TutorBadge(size: size, speaking: who != null, tutorId: who),
        ),
      );
}

/// Small round "play" button that makes Ivora say [text].
class SayButton extends StatelessWidget {
  final String text;
  final bool slow;
  final double size;
  const SayButton(this.text, {super.key, this.slow = false, this.size = 40});
  @override
  Widget build(BuildContext context) => ValueListenableBuilder<String?>(
        valueListenable: IvoraVoice.instance.speaking,
        builder: (_, s, __) {
          final on = s == text;
          return Material(
            color: on ? IvoraColors.blue : IvoraColors.mist,
            shape: const CircleBorder(),
            child: InkWell(
              customBorder: const CircleBorder(),
              onTap: () => on ? IvoraVoice.instance.stop() : IvoraVoice.instance.say(text, slow: slow),
              child: SizedBox(
                width: size,
                height: size,
                child: Icon(
                  on ? Icons.stop_rounded : (slow ? Icons.slow_motion_video_rounded : Icons.volume_up_rounded),
                  size: size * .5,
                  color: on ? Colors.white : IvoraColors.blue,
                ),
              ),
            ),
          );
        },
      );
}

/// Tap to start speaking, tap again to stop — then shows how close it was to [expected].
class SpeakCheck extends StatefulWidget {
  final String expected;
  final ValueChanged<SpeechResult>? onResult;
  const SpeakCheck({super.key, required this.expected, this.onResult});
  @override
  State<SpeakCheck> createState() => _SpeakCheckState();
}

class _SpeakCheckState extends State<SpeakCheck> {
  bool _rec = false;
  bool _device = false; // true = phone speech recognition, false = recording checked on the server
  bool _checking = false;
  SpeechResult? _result;
  String? _error;

  @override
  void dispose() {
    if (_rec) IvoraVoice.instance.cancelRecording();
    super.dispose();
  }

  /// Phone recognition stops by itself after a pause: check the answer then, no extra tap needed.
  Future<void> _watchEnd() async {
    await Future.delayed(const Duration(milliseconds: 1500));
    while (mounted && _rec && _device) {
      if (!IvoraVoice.instance.listening) {
        _toggle();
        return;
      }
      await Future.delayed(const Duration(milliseconds: 400));
    }
  }

  Future<void> _toggle() async {
    if (_checking) return;
    if (!_rec) {
      _device = await IvoraVoice.instance.startListening();
      final ok = _device || await IvoraVoice.instance.startRecording();
      if (!ok) {
        setState(() => _error = 'Please allow the microphone for Ivora AI.');
        return;
      }
      setState(() {
        _rec = true;
        _error = null;
        _result = null;
      });
      if (_device) _watchEnd();
      return;
    }
    setState(() {
      _rec = false;
      _checking = true;
    });
    try {
      final r = _device
          ? await IvoraVoice.instance.stopListeningAndCheck(widget.expected)
          : await IvoraVoice.instance.stopAndCheck(widget.expected);
      if (!mounted) return;
      setState(() => _result = r);
      widget.onResult?.call(r);
    } catch (e) {
      if (mounted) setState(() => _error = e is ApiException ? e.message : 'Could not check that. Please try again.');
    } finally {
      if (mounted) setState(() => _checking = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final r = _result;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(children: [
        GestureDetector(
          onTap: _toggle,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 180),
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
            decoration: BoxDecoration(
              gradient: _rec ? null : IvoraColors.brand,
              color: _rec ? IvoraColors.red : null,
              borderRadius: BorderRadius.circular(30),
            ),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              _checking
                  ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                  : Icon(_rec ? Icons.stop_rounded : Icons.mic_rounded, color: Colors.white, size: 20),
              const SizedBox(width: 8),
              Text(_checking ? 'Checking…' : _rec ? 'Tap to stop' : (r == null ? 'Say it' : 'Try again'),
                  style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
            ]),
          ),
        ),
        if (r != null) ...[
          const SizedBox(width: 12),
          Text('${r.score}%', style: t.titleLarge?.copyWith(color: scoreColor(r.score))),
          const SizedBox(width: 6),
          Text(r.score >= 85 ? 'Excellent!' : r.score >= 60 ? 'Good, almost there' : 'Let\'s try again',
              style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
        ],
      ]),
      if (_rec && _device)
        Padding(
          padding: const EdgeInsets.only(top: 10),
          child: ValueListenableBuilder<String>(
            valueListenable: IvoraVoice.instance.partial,
            builder: (_, p, __) => Text(p.isEmpty ? 'Listening… speak now' : '“$p”',
                style: t.bodyLarge?.copyWith(color: IvoraColors.slate, fontStyle: FontStyle.italic)),
          ),
        ),
      if (r != null && r.words.isNotEmpty) ...[
        const SizedBox(height: 10),
        Wrap(
          spacing: 6,
          runSpacing: 4,
          children: r.words
              .map((w) => Text(w.$1,
                  style: t.bodyLarge?.copyWith(
                    color: w.$2 ? IvoraColors.green : IvoraColors.red,
                    fontWeight: FontWeight.w600,
                    decoration: w.$2 ? null : TextDecoration.underline,
                    decorationColor: IvoraColors.red,
                  )))
              .toList(),
        ),
        if (r.heard.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 4),
            child: Text('Ivora heard: “${r.heard}”', style: t.bodySmall),
          ),
      ],
      if (_error != null)
        Padding(
          padding: const EdgeInsets.only(top: 8),
          child: Text(_error!, style: t.bodyMedium?.copyWith(color: IvoraColors.red)),
        ),
    ]);
  }
}
