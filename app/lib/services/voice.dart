import 'dart:async';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter_tts/flutter_tts.dart';
import 'package:just_audio/just_audio.dart';
import 'package:speech_to_text/speech_to_text.dart' as stt;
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
      if (s.processingState == ProcessingState.completed) {
        speaking.value = null;
        speakingTutor.value = null;
      }
    });
  }

  /// Which tutor is speaking (set by AppState). Male tutors get a male Indian-English voice.
  String Function() currentTutor = () => 'ivora';
  static const _maleTutors = {'arjun', 'kabir'};

  /// Tutor whose voice is playing (null when silent) — the talking avatar shows this tutor.
  final ValueNotifier<String?> speakingTutor = ValueNotifier(null);

  final FlutterTts _tts = FlutterTts();
  bool _ttsReady = false;
  Map<String, String>? _femaleVoice, _maleVoice;
  DateTime _serverTtsDownUntil = DateTime.fromMillisecondsSinceEpoch(0);

  /// Plays the tutor saying [text] — the server voice when available, otherwise the phone's own Indian-English voice.
  /// Returns when playback finishes (or fails quietly).
  Future<void> say(String text, {bool slow = false, String? tutorId}) async {
    if (!enabled || text.trim().isEmpty || AppConfig.demo) return;
    final tutor = tutorId ?? currentTutor();
    await stop();
    speaking.value = text;
    speakingTutor.value = tutor;
    try {
      if (DateTime.now().isAfter(_serverTtsDownUntil)) {
        try {
          final r = await api.post('/api/voice/say', {'text': text, 'slow': slow, 'tutorId': tutor});
          final url = '${AppConfig.apiBaseUrl}${r['url']}';
          if (speaking.value != text) return; // stopped meanwhile
          await _player.setUrl(url);
          await _player.play(); // completes when playback finishes or is stopped
          return;
        } catch (_) {
          // Server voice unavailable (e.g. AI credits) — use the phone's voice for the next few minutes
          _serverTtsDownUntil = DateTime.now().add(const Duration(minutes: 5));
        }
      }
      if (speaking.value != text) return;
      await _deviceSay(text, slow: slow, male: _maleTutors.contains(tutor));
    } catch (_) {
      // Voice is a bonus — never block the lesson if it fails
    } finally {
      if (speaking.value == text) {
        speaking.value = null;
        speakingTutor.value = null;
      }
    }
  }

  Future<void> _initTts() async {
    if (_ttsReady) return;
    _ttsReady = true;
    try {
      await _tts.awaitSpeakCompletion(true);
      final voices = ((await _tts.getVoices) as List?) ?? const [];
      final list = voices.map((v) => Map<String, String>.from((v as Map).map((k, val) => MapEntry('$k', '$val')))).toList();
      bool isIn(Map<String, String> v) => (v['locale'] ?? '').toLowerCase().replaceAll('_', '-').startsWith('en-in');
      final indian = list.where(isIn).toList();
      String g(Map<String, String> v) => '${v['gender'] ?? ''} ${v['name'] ?? ''}'.toLowerCase();
      bool male(Map<String, String> v) => g(v).contains('male') && !g(v).contains('female') || RegExp(r'en-in-x-(end|ene)').hasMatch(g(v));
      bool female(Map<String, String> v) => g(v).contains('female') || RegExp(r'en-in-x-(ena|ahp|cxx)').hasMatch(g(v));
      Map<String, String>? pick(bool Function(Map<String, String>) f) {
        final m = indian.where(f).toList();
        if (m.isEmpty) return null;
        m.sort((a, b) => (a['network_required'] == '1' ? 1 : 0).compareTo(b['network_required'] == '1' ? 1 : 0));
        return m.first;
      }
      _maleVoice = pick(male);
      _femaleVoice = pick(female) ?? (indian.isNotEmpty ? indian.first : null);
    } catch (_) {}
  }

  Future<void> _deviceSay(String text, {required bool slow, required bool male}) async {
    await _initTts();
    final voice = male ? _maleVoice : _femaleVoice;
    if (voice != null) {
      await _tts.setVoice({'name': voice['name']!, 'locale': voice['locale']!});
    } else {
      await _tts.setLanguage('en-IN');
    }
    // No male Indian voice on this phone: lower the pitch of the default one
    await _tts.setPitch(male && _maleVoice == null ? 0.78 : 1.0);
    await _tts.setSpeechRate(slow ? 0.36 : 0.47);
    await _tts.speak(text);
  }

  Future<void> stop() async {
    speaking.value = null;
    speakingTutor.value = null;
    await _player.stop();
    try {
      await _tts.stop();
    } catch (_) {}
  }

  // ---------- Listening: the phone's own speech recognition (works without AI credits) ----------
  final stt.SpeechToText _speech = stt.SpeechToText();
  bool? _speechOk;
  String _heard = '';
  final ValueNotifier<String> partial = ValueNotifier('');

  /// Starts listening with on-device speech recognition. Returns false if the phone can't do it.
  Future<bool> startListening() async {
    await stop();
    try {
      _speechOk ??= await _speech.initialize(onError: (_) {}, onStatus: (_) {});
    } catch (_) {
      _speechOk = false;
    }
    if (_speechOk != true) return false;
    _heard = '';
    partial.value = '';
    await _speech.listen(
      onResult: (r) {
        _heard = r.recognizedWords;
        partial.value = r.recognizedWords;
      },
      listenOptions: stt.SpeechListenOptions(
        localeId: 'en_IN',
        listenFor: const Duration(seconds: 30),
        pauseFor: const Duration(seconds: 4),
        partialResults: true,
        cancelOnError: true,
        listenMode: stt.ListenMode.dictation,
      ),
    );
    recording.value = true;
    return true;
  }

  bool get listening => _speech.isListening;

  /// Stops listening and returns what was heard (for typing by voice in chat).
  Future<String> stopListeningText() async {
    try {
      await _speech.stop();
    } catch (_) {}
    await Future.delayed(const Duration(milliseconds: 300));
    recording.value = false;
    return _heard.trim();
  }

  /// Stops listening and scores what was heard against [expected] (word by word, on the server).
  Future<SpeechResult> stopListeningAndCheck(String expected) async {
    try {
      await _speech.stop();
    } catch (_) {}
    await Future.delayed(const Duration(milliseconds: 350)); // last words arrive just after stop
    recording.value = false;
    final heard = _heard.trim();
    if (heard.isEmpty) throw ApiException('I could not hear you. Tap the mic and speak a little louder.', 0);
    final r = await api.post('/api/voice/compare', {'expected': expected, 'heard': heard});
    return SpeechResult.fromJson(r);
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
    try {
      await _rec.cancel();
    } catch (_) {}
    try {
      await _speech.cancel();
    } catch (_) {}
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
