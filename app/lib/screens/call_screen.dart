import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:provider/provider.dart';
import 'package:wakelock_plus/wakelock_plus.dart';
import '../config.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../services/voice.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'demo_call_screen.dart';
import 'feedback_screen.dart';
import 'paywall_screen.dart';
import 'plan_screen.dart';

/// Opens a live face-to-face call with the chosen AI tutor (Simli face + OpenAI voice in the /call page).
Future<void> startCall(BuildContext context, Scenario? scenario) => _start(context, scenarioId: scenario?.id ?? 'free_talk');

/// Role-play by scenario id (e.g. "job_interview").
Future<void> startScenarioCall(BuildContext context, String scenarioId) => _start(context, scenarioId: scenarioId);

/// A guided video lesson: the tutor teaches the lesson's phrases and grammar face to face.
Future<void> startLessonCall(BuildContext context, String lessonId) => _start(context, scenarioId: 'lesson', lessonId: lessonId);

/// "Ask me anything": clear any English doubt on a video call.
Future<void> startHelpCall(BuildContext context) => _start(context, scenarioId: 'help', mode: 'help');

/// The free welcome call right after sign-up, where the tutor sets up the learner's profile.
Future<void> startWelcomeCall(BuildContext context, String tutorId) =>
    _start(context, scenarioId: 'onboarding', mode: 'onboarding', tutorId: tutorId, free: true);

/// ChatGPT/Gemini-style voice chat (audio only, animated orb). [audience]: kids, home, student, work, everyday.
Future<void> startVoiceChat(BuildContext context, String audience) =>
    _start(context, scenarioId: 'voice', mode: 'voice', audience: audience);

Future<void> _start(BuildContext context,
    {required String scenarioId, String? lessonId, String? mode, String? tutorId, String? audience, bool free = false}) async {
  final status = await Permission.microphone.request();
  if (!context.mounted) return;
  if (!status.isGranted) {
    showSnack(context, 'Your tutor needs microphone access to hear you.');
    if (status.isPermanentlyDenied) openAppSettings();
    return;
  }
  final s = context.read<AppState>();
  final locked = s.scenarios.where((x) => x.id == scenarioId && x.premium).isNotEmpty && !(s.user?.isPremium ?? false);
  if (locked) {
    showSnack(context, 'This role-play is for Premium members.');
    Navigator.push(context, MaterialPageRoute(builder: (_) => const PaywallScreen()));
    return;
  }
  if (!free && s.usage.remainingSeconds < 20) {
    Navigator.push(context, MaterialPageRoute(builder: (_) => const PaywallScreen(limitReached: true)));
    return;
  }
  await IvoraVoice.instance.stop();
  if (!context.mounted) return;
  await Navigator.push(
    context,
    MaterialPageRoute(
      builder: (_) => AppConfig.demo
          ? DemoCallScreen(scenarioId: scenarioId)
          : CallScreen(scenarioId: scenarioId, lessonId: lessonId, mode: mode, tutorId: tutorId ?? s.user?.tutorId, audience: audience),
    ),
  );
}

class CallScreen extends StatefulWidget {
  final String scenarioId;
  final String? lessonId, mode, tutorId, audience;
  const CallScreen({super.key, required this.scenarioId, this.lessonId, this.mode, this.tutorId, this.audience});
  @override
  State<CallScreen> createState() => _CallScreenState();
}

/// Sends call audio to the loudspeaker (Android otherwise plays WebView calls through the quiet earpiece).
const _audio = MethodChannel('ivora/audio');
Future<void> callSpeaker(bool on) async {
  try {
    await _audio.invokeMethod('speaker', on);
  } catch (_) {}
}

class _CallScreenState extends State<CallScreen> {
  InAppWebViewController? _web;
  bool _done = false;

  @override
  void initState() {
    super.initState();
    WakelockPlus.enable();
  }

  @override
  void dispose() {
    WakelockPlus.disable();
    callSpeaker(false);
    super.dispose();
  }

  /// Android may switch the route back when the tutor's audio starts, so set it a few times.
  void _speakerOn() {
    callSpeaker(true);
    for (final ms in [800, 2500, 6000]) {
      Future.delayed(Duration(milliseconds: ms), () {
        if (mounted && !_done) callSpeaker(true);
      });
    }
  }

  void _onMessage(List<dynamic> args) {
    if (_done || args.isEmpty || args.first is! Map) return;
    final msg = Map<String, dynamic>.from(args.first as Map);
    final nav = Navigator.of(context);
    switch (msg['type']) {
      case 'audio':
      case 'started':
        _speakerOn();
      case 'ended':
        _done = true;
        context.read<AppState>().refreshMe().catchError((_) {});
        nav.pushReplacement(MaterialPageRoute(builder: (_) => FeedbackScreen(callId: '${msg['callId']}')));
        break;
      case 'profile':
        {
          // The tutor saved the learner's profile during the welcome call
          final u = msg['user'];
          if (u is Map) context.read<AppState>().applyUserJson(Map<String, dynamic>.from(u));
        }
        break;
      case 'onboarded':
        {
          _done = true;
          final st = context.read<AppState>();
          st.refreshMe().catchError((_) {});
          st.refreshUnread();
          nav.pushReplacement(MaterialPageRoute(builder: (_) => const PlanScreen()));
        }
        break;
      case 'limit':
        _done = true;
        nav.pushReplacement(MaterialPageRoute(builder: (_) => const PaywallScreen(limitReached: true)));
        break;
      case 'auth':
        _done = true;
        context.read<AppState>().logout();
        nav.popUntil((r) => r.isFirst);
        break;
      case 'closed':
        _done = true;
        nav.pop();
        break;
    }
  }

  Future<void> _confirmLeave() async {
    final leave = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(widget.mode == 'voice' ? 'End this voice chat?' : 'End this call?'),
        content: Text(widget.mode == 'onboarding' ? 'You can finish setting up without video.' : 'You\'ll get your feedback right after.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Keep talking')),
          TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('End call', style: TextStyle(color: IvoraColors.red))),
        ],
      ),
    );
    if (leave == true) {
      await _web?.evaluateJavascript(source: 'window.ivoraEndCall && window.ivoraEndCall()');
      // If the page didn't answer (e.g. never connected), close anyway.
      Future.delayed(const Duration(seconds: 8), () {
        if (mounted && !_done) Navigator.of(context).pop();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final token = context.read<AppState>().token ?? '';
    final tid = widget.tutorId ?? context.read<AppState>().user?.tutorId;
    final voice = widget.mode == 'voice';
    final url = voice
        ? '${AppConfig.apiBaseUrl}/voice#token=${Uri.encodeComponent(token)}&audience=${widget.audience ?? 'everyday'}${tid == null ? '' : '&tutor=$tid'}'
        : '${AppConfig.apiBaseUrl}/call#token=${Uri.encodeComponent(token)}&scenario=${widget.scenarioId}${widget.lessonId == null ? '' : '&lesson=${widget.lessonId}'}${widget.mode == null ? '' : '&mode=${widget.mode}'}${tid == null ? '' : '&tutor=$tid'}';

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _confirmLeave();
      },
      child: Scaffold(
        backgroundColor: voice ? const Color(0xFFFBFBFC) : IvoraColors.paper,
        body: SafeArea(
          top: voice,
          bottom: voice,
          child: InAppWebView(
          initialUrlRequest: URLRequest(url: WebUri(url)),
          initialSettings: InAppWebViewSettings(
            javaScriptEnabled: true,
            mediaPlaybackRequiresUserGesture: false,
            allowsInlineMediaPlayback: true,
            transparentBackground: true,
            supportZoom: false,
            useHybridComposition: true,
            iframeAllowFullscreen: false,
          ),
          onWebViewCreated: (c) {
            _web = c;
            c.addJavaScriptHandler(handlerName: 'ivora', callback: _onMessage);
          },
          // Allow the page to use the microphone (permission already granted at OS level)
          onPermissionRequest: (c, req) async =>
              PermissionResponse(resources: req.resources, action: PermissionResponseAction.GRANT),
          onReceivedError: (c, req, err) {
            if (req.isForMainFrame == true && mounted && !_done) {
              showSnack(context, 'Could not reach Ivora. Check your internet.');
            }
          },
        ),
        ),
      ),
    );
  }
}
