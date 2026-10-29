import 'package:flutter/material.dart';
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

/// Opens a live face-to-face call with the Ivora avatar.
/// The call itself (Simli face + OpenAI voice) runs in the backend's /call page inside a WebView.
Future<void> startCall(BuildContext context, Scenario? scenario) => _start(context, scenario?.id ?? 'free_talk', null);

/// A guided video lesson: Ivora teaches the lesson's phrases and grammar face to face.
Future<void> startLessonCall(BuildContext context, String lessonId) => _start(context, 'lesson', lessonId);

Future<void> _start(BuildContext context, String id, String? lessonId) async {
  final status = await Permission.microphone.request();
  if (!context.mounted) return;
  if (!status.isGranted) {
    showSnack(context, 'Ivora needs microphone access to hear you.');
    if (status.isPermanentlyDenied) openAppSettings();
    return;
  }
  final s = context.read<AppState>();
  if (s.usage.remainingSeconds < 20) {
    Navigator.push(context, MaterialPageRoute(builder: (_) => const PaywallScreen(limitReached: true)));
    return;
  }
  await IvoraVoice.instance.stop();
  if (!context.mounted) return;
  Navigator.push(
    context,
    MaterialPageRoute(
        builder: (_) => AppConfig.demo ? DemoCallScreen(scenarioId: id) : CallScreen(scenarioId: id, lessonId: lessonId)),
  );
}

class CallScreen extends StatefulWidget {
  final String scenarioId;
  final String? lessonId;
  const CallScreen({super.key, required this.scenarioId, this.lessonId});
  @override
  State<CallScreen> createState() => _CallScreenState();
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
    super.dispose();
  }

  void _onMessage(List<dynamic> args) {
    if (_done || args.isEmpty || args.first is! Map) return;
    final msg = Map<String, dynamic>.from(args.first as Map);
    final nav = Navigator.of(context);
    switch (msg['type']) {
      case 'ended':
        _done = true;
        context.read<AppState>().refreshMe().catchError((_) {});
        nav.pushReplacement(MaterialPageRoute(builder: (_) => FeedbackScreen(callId: '${msg['callId']}')));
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
        title: const Text('End this call?'),
        content: const Text('You\'ll get your feedback right after.'),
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
    final url = '${AppConfig.apiBaseUrl}/call#token=${Uri.encodeComponent(token)}&scenario=${widget.scenarioId}${widget.lessonId == null ? '' : '&lesson=${widget.lessonId}'}';

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _confirmLeave();
      },
      child: Scaffold(
        backgroundColor: IvoraColors.paper,
        body: InAppWebView(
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
    );
  }
}
