import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import '../config.dart';
import '../services/app_state.dart';
import '../services/demo_backend.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/auth_widgets.dart';

class OtpScreen extends StatefulWidget {
  final String countryCode;
  final String phone;
  final int resendIn;
  const OtpScreen({super.key, required this.countryCode, required this.phone, this.resendIn = 30});

  @override
  State<OtpScreen> createState() => _OtpScreenState();
}

class _OtpScreenState extends State<OtpScreen> with SingleTickerProviderStateMixin {
  static const _len = 6;
  final _ctrl = TextEditingController();
  final _focus = FocusNode();
  bool _loading = false;
  String? _error;
  int _seconds = 0;
  Timer? _timer;
  bool _done = false;
  late final AnimationController _shake = AnimationController(vsync: this, duration: const Duration(milliseconds: 420));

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
    _shake.dispose();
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
      setState(() => _done = true);
      HapticFeedback.lightImpact();
      await Future.delayed(const Duration(milliseconds: 550));
      if (!mounted) return;
      Navigator.of(context).popUntil((r) => r.isFirst);
    } catch (e) {
      if (mounted) {
        setState(() => _error = '$e');
        _ctrl.clear();
        HapticFeedback.mediumImpact();
        _shake.forward(from: 0);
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

  String get _masked {
    final p = widget.phone.replaceAll(RegExp(r'\D'), '');
    if (p.length < 6) return '+${widget.countryCode} $p';
    return '+${widget.countryCode} ${p.substring(0, 2)}••• ••${p.substring(p.length - 3)}';
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final digits = _ctrl.text;
    final total = widget.resendIn <= 0 ? 30 : widget.resendIn;
    return AuthLayout(
      hero: Column(children: [
        AnimatedSwitcher(
          duration: const Duration(milliseconds: 300),
          transitionBuilder: (c, a) => ScaleTransition(scale: a, child: c),
          child: Container(
            key: ValueKey(_done),
            width: 78,
            height: 78,
            decoration: BoxDecoration(color: Colors.white, shape: BoxShape.circle, boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: .12), blurRadius: 18, offset: const Offset(0, 6))]),
            child: Icon(_done ? Icons.check_rounded : Icons.mark_chat_unread_rounded, size: 40, color: _done ? whatsappGreen : whatsappDark),
          ),
        ),
        const SizedBox(height: 14),
        Text(_done ? 'Verified!' : 'Check your WhatsApp',
            style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 6),
        Text('We sent a 6-digit code to $_masked', textAlign: TextAlign.center, style: TextStyle(color: Colors.white.withValues(alpha: .92), fontSize: 14)),
      ]),
      children: [
        Row(children: [
          Expanded(child: Text('Enter the code', style: t.titleLarge?.copyWith(fontWeight: FontWeight.w700))),
          TextButton.icon(
            onPressed: () => Navigator.pop(context),
            icon: const Icon(Icons.edit_rounded, size: 16),
            label: const Text('Change number'),
          ),
        ]),
        if (AppConfig.demo) ...[
          const SizedBox(height: 6),
          Panel(padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10), child: Text('Demo mode: use code ${DemoBackend.demoOtp}', style: t.bodyMedium)),
        ],
        const SizedBox(height: 16),
        AnimatedBuilder(
          animation: _shake,
          builder: (_, child) {
            final v = _shake.value;
            final dx = v == 0 || v == 1 ? 0.0 : 10 * (1 - v) * ((v * 12).floor().isEven ? 1 : -1);
            return Transform.translate(offset: Offset(dx, 0), child: child);
          },
          child: GestureDetector(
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
              LayoutBuilder(builder: (context, c) {
                final w = ((c.maxWidth - 5 * 8) / _len).clamp(36.0, 54.0);
                return Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: List.generate(_len, (i) {
                    final filled = i < digits.length;
                    final active = i == digits.length && _focus.hasFocus && !_done;
                    final border = _error != null
                        ? IvoraColors.red
                        : _done
                            ? whatsappGreen
                            : active
                                ? IvoraColors.blue
                                : filled
                                    ? IvoraColors.blue.withValues(alpha: .35)
                                    : IvoraColors.line;
                    return AnimatedContainer(
                      duration: const Duration(milliseconds: 160),
                      width: w,
                      height: w * 1.22,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: _done ? whatsappGreen.withValues(alpha: .08) : filled ? IvoraColors.mist : IvoraColors.paper,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: border, width: active || _error != null || _done ? 2 : 1.3),
                        boxShadow: active ? [BoxShadow(color: IvoraColors.blue.withValues(alpha: .18), blurRadius: 12, offset: const Offset(0, 4))] : null,
                      ),
                      child: filled
                          ? Text(digits[i], style: t.headlineMedium?.copyWith(fontWeight: FontWeight.w700))
                          : active
                              ? Container(width: 2, height: w * .45, color: IvoraColors.blue)
                              : null,
                    );
                  }),
                );
              }),
            ]),
          ),
        ),
        if (_error != null) ...[
          const SizedBox(height: 12),
          Row(children: [
            const Icon(Icons.error_outline_rounded, size: 18, color: IvoraColors.red),
            const SizedBox(width: 6),
            Expanded(child: Text(_error!, style: t.bodyMedium?.copyWith(color: IvoraColors.red))),
          ]),
        ],
        const SizedBox(height: 22),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: IvoraColors.mist, borderRadius: BorderRadius.circular(16)),
          child: Row(children: [
            SizedBox(
              width: 38,
              height: 38,
              child: Stack(alignment: Alignment.center, children: [
                CircularProgressIndicator(
                  value: _seconds == 0 ? 1 : _seconds / total,
                  strokeWidth: 3,
                  backgroundColor: IvoraColors.line,
                  color: _seconds == 0 ? whatsappGreen : IvoraColors.blue,
                ),
                Text(_seconds == 0 ? '✓' : '$_seconds', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
              ]),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                _seconds > 0 ? "Didn't get it? You can ask for a new code in $_seconds s." : "Didn't get the code? Send a new one.",
                style: t.bodyMedium?.copyWith(color: IvoraColors.slate, height: 1.3),
              ),
            ),
            if (_seconds == 0) TextButton(onPressed: _resend, child: const Text('Resend', style: TextStyle(fontWeight: FontWeight.w700))),
          ]),
        ),
        const SizedBox(height: 12),
        Row(children: [
          const Icon(Icons.info_outline_rounded, size: 16, color: IvoraColors.slate),
          const SizedBox(width: 6),
          Expanded(child: Text('The code comes from Ivora AI on WhatsApp. Never share it with anyone.', style: t.bodySmall?.copyWith(color: IvoraColors.slate))),
        ]),
        const SizedBox(height: 18),
      ],
      bottom: PrimaryButton(label: _done ? 'Verified ✓' : 'Verify & continue', loading: _loading, onPressed: digits.length == _len && !_done ? _verify : null),
    );
  }
}
