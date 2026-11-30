import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import '../config.dart';
import '../services/app_state.dart';
import '../services/demo_backend.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/media.dart';

class OtpScreen extends StatefulWidget {
  final String countryCode;
  final String phone;
  final int resendIn;
  const OtpScreen({super.key, required this.countryCode, required this.phone, this.resendIn = 30});

  @override
  State<OtpScreen> createState() => _OtpScreenState();
}

class _OtpScreenState extends State<OtpScreen> {
  static const _len = 6;
  final _ctrl = TextEditingController();
  final _focus = FocusNode();
  bool _loading = false;
  String? _error;
  int _seconds = 0;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _startTimer(widget.resendIn);
    _focus.addListener(() => setState(() {}));
  }

  void _startTimer(int s) {
    _seconds = s;
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (_seconds <= 1) t.cancel();
      if (mounted) setState(() => _seconds = (_seconds - 1).clamp(0, 999));
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _ctrl.dispose();
    _focus.dispose();
    super.dispose();
  }

  Future<void> _verify() async {
    if (_ctrl.text.length != _len || _loading) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await context.read<AppState>().verifyOtp(widget.countryCode, widget.phone, _ctrl.text);
      if (!mounted) return;
      Navigator.of(context).popUntil((r) => r.isFirst);
    } catch (e) {
      if (mounted) {
        setState(() => _error = '$e');
        _ctrl.clear();
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _resend() async {
    try {
      final r = await context.read<AppState>().sendOtp(widget.countryCode, widget.phone);
      _startTimer((r['resendIn'] as num?)?.toInt() ?? 30);
      if (mounted) showSnack(context, 'New code sent on WhatsApp');
    } catch (e) {
      if (mounted) showSnack(context, '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final digits = _ctrl.text;
    return Scaffold(
      appBar: AppBar(),
      body: SafeArea(
        child: ListView(padding: const EdgeInsets.fromLTRB(24, 4, 24, 24), children: [
          const Center(child: Illus('secure_login', height: 130)),
          const SizedBox(height: 16),
          Text('Enter the code', style: t.headlineLarge),
          const SizedBox(height: 10),
          Text.rich(TextSpan(style: t.bodyLarge?.copyWith(color: IvoraColors.slate), children: [
            const TextSpan(text: 'Sent on WhatsApp to '),
            TextSpan(
                text: '+${widget.countryCode} ${widget.phone}',
                style: const TextStyle(color: IvoraColors.ink, fontWeight: FontWeight.w600)),
          ])),
          if (AppConfig.demo) ...[
            const SizedBox(height: 12),
            Panel(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              child: Text('Demo mode: use code ${DemoBackend.demoOtp}', style: t.bodyMedium),
            ),
          ],
          const SizedBox(height: 30),
          GestureDetector(
            onTap: () => _focus.requestFocus(),
            child: Stack(children: [
              Opacity(
                opacity: 0,
                child: TextField(
                  controller: _ctrl,
                  focusNode: _focus,
                  autofocus: true,
                  keyboardType: TextInputType.number,
                  autofillHints: const [AutofillHints.oneTimeCode],
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(_len)],
                  onChanged: (v) {
                    setState(() => _error = null);
                    if (v.length == _len) _verify();
                  },
                ),
              ),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: List.generate(_len, (i) {
                  final filled = i < digits.length;
                  final active = i == digits.length && _focus.hasFocus;
                  return AnimatedContainer(
                    duration: const Duration(milliseconds: 140),
                    width: 48,
                    height: 58,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: filled || active ? IvoraColors.paper : IvoraColors.mist,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                        color: _error != null
                            ? IvoraColors.red
                            : active
                                ? IvoraColors.blue
                                : filled
                                    ? IvoraColors.line
                                    : Colors.transparent,
                        width: active ? 1.8 : 1.2,
                      ),
                    ),
                    child: Text(filled ? digits[i] : '', style: t.headlineMedium),
                  );
                }),
              ),
            ]),
          ),
          if (_error != null) ...[
            const SizedBox(height: 14),
            Text(_error!, style: t.bodyMedium?.copyWith(color: IvoraColors.red)),
          ],
          const SizedBox(height: 28),
          PrimaryButton(label: 'Verify', loading: _loading, onPressed: digits.length == _len ? _verify : null),
          const SizedBox(height: 14),
          Center(
            child: _seconds > 0
                ? Text('Resend code in ${_seconds}s', style: t.bodyMedium?.copyWith(color: IvoraColors.slate))
                : TextButton(onPressed: _resend, child: const Text('Resend code')),
          ),
          Center(
            child: TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Change number', style: TextStyle(color: IvoraColors.slate)),
            ),
          ),
        ]),
      ),
    );
  }
}
