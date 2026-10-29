import 'dart:async';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:just_audio/just_audio.dart';
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';
import '../config.dart';
import 'api.dart';

/// Ivora's voice (text-to-speech from the server) and the learner's microphone recordings.
class IvoraVoice {
  IvoraVoice._();
  static final IvoraVoice instance = IvoraVoice._();

  final AudioPlayer _player = AudioPlayer();
  final AudioRecorder _rec = AudioRecorder();
  late Api api;

  /// Text Ivora is currently saying (null when silent). Widgets listen to animate the tutor.
  final ValueNotifier<String?> speaking = ValueNotifier(null);
  final ValueNotifier<bool> recording = ValueNotifier(false);
  bool enabled = true;

  StreamSubscription<PlayerState>? _sub;

  void attach(Api a) {
    api = a;
    _sub ??= _player.playerStateStream.listen((s) {
      if (s.processingState == ProcessingState.completed || (!s.playing && s.processingState == ProcessingState.idle)) {
        speaking.value = null;
      }
    });
  }

  /// Plays Ivora saying [text]. Returns when playback finishes (or fails quietly).
  Future<void> say(String text, {bool slow = false}) async {
    if (!enabled || text.trim().isEmpty || AppConfig.demo) return;
    try {
      await _player.stop();
      final r = await api.post('/api/voice/say', {'text': text, 'slow': slow});
      final url = '${AppConfig.apiBaseUrl}${r['url']}';
      speaking.value = text;
      await _player.setUrl(url);
      await _player.play(); // completes when playback finishes or is stopped
    } catch (_) {
      // Voice is a bonus — never block the lesson if it fails
    } finally {
      speaking.value = null;
    }
  }

  Future<void> stop() async {
    await _player.stop();
    speaking.value = null;
  }

  Future<bool> startRecording() async {
    await stop();
    if (!await _rec.hasPermission()) return false;
    final dir = await getTemporaryDirectory();
    final path = '${dir.path}/ivora_${DateTime.now().millisecondsSinceEpoch}.m4a';
    await _rec.start(const RecordConfig(encoder: AudioEncoder.aacLc, sampleRate: 16000, numChannels: 1), path: path);
    recording.value = true;
    return true;
  }

  /// Stops recording and asks the server how close it was to [expected].
  Future<SpeechResult> stopAndCheck(String expected) async {
    final path = await _rec.stop();
    recording.value = false;
    if (path == null) throw ApiException('No recording', 0);
    try {
      final r = await api.postFile('/api/voice/check', 'audio', path, {'expected': expected});
      return SpeechResult.fromJson(r);
    } finally {
      try {
        await File(path).delete();
      } catch (_) {}
    }
  }

  Future<void> cancelRecording() async {
    await _rec.cancel();
    recording.value = false;
  }
}

class SpeechResult {
  final int score;
  final String heard;
  final List<(String, bool)> words;
  SpeechResult.fromJson(Map<String, dynamic> j)
      : score = (j['score'] as num?)?.toInt() ?? 0,
        heard = '${j['heard'] ?? ''}',
        words = ((j['words'] as List?) ?? []).map((w) => ('${w['word']}', w['ok'] == true)).toList();
}
