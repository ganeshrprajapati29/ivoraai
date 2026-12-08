import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import '../services/app_state.dart';
import '../theme.dart';
import '../widgets/auth_widgets.dart';
import '../widgets/common.dart';
import 'otp_screen.dart';

class PhoneLoginScreen extends StatefulWidget {
  const PhoneLoginScreen({super.key});
  @override
  State<PhoneLoginScreen> createState() => _PhoneLoginScreenState();
}

class _PhoneLoginScreenState extends State<PhoneLoginScreen> {
  final _phone = TextEditingController();
  String _cc = '91';
  bool _loading = false;

  static const _codes = [('91', '🇮🇳'), ('971', '🇦🇪'), ('1', '🇺🇸'), ('44', '🇬🇧'), ('977', '🇳🇵'), ('880', '🇧🇩'), ('966', '🇸🇦')];

  bool get _valid {
    final d = _phone.text.replaceAll(RegExp(r'\D'), '');
    return _cc == '91' ? RegExp(r'^[6-9]\d{9}$').hasMatch(d) : d.length >= 6;
  }

  Future<void> _send() async {
    if (!_valid || _loading) return;
    setState(() => _loading = true);
    try {
      final r = await context.read<AppState>().sendOtp(_cc, _phone.text);
      if (!mounted) return;
      Navigator.push(
        context,
        MaterialPageRoute(
          builder: (_) => OtpScreen(countryCode: _cc, phone: _phone.text, resendIn: (r['resendIn'] as num?)?.toInt() ?? 30),
        ),
      );
    } catch (e) {
      if (mounted) showSnack(context, '$e');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final digits = _phone.text.replaceAll(RegExp(r'\D'), '');
    final showError = _cc == '91' && digits.length >= 10 && !_valid;
    return AuthLayout(
      hero: Column(children: [
        const TutorFaces(size: 58),
        const SizedBox(height: 16),
        const Text('Speak English with confidence',
            textAlign: TextAlign.center, style: TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w800, height: 1.2)),
        const SizedBox(height: 6),
        Text('Your AI tutors are waiting to talk to you',
            textAlign: TextAlign.center, style: TextStyle(color: Colors.white.withValues(alpha: .9), fontSize: 14)),
        const SizedBox(height: 14),
        const HeroPill(icon: Icons.verified_user_rounded, text: 'Login with WhatsApp — no password'),
      ]),
      children: [
        Text('Enter your WhatsApp number', style: t.titleLarge?.copyWith(fontWeight: FontWeight.w700)),
        const SizedBox(height: 4),
        Text('We will send a 6-digit code on WhatsApp.', style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
        const SizedBox(height: 18),
        AnimatedContainer(
          duration: const Duration(milliseconds: 160),
          decoration: BoxDecoration(
            color: IvoraColors.paper,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: showError ? IvoraColors.red : _valid ? whatsappGreen : IvoraColors.line, width: _valid || showError ? 1.8 : 1.3),
            boxShadow: [BoxShadow(color: IvoraColors.blue.withValues(alpha: .06), blurRadius: 14, offset: const Offset(0, 4))],
          ),
          padding: const EdgeInsets.only(left: 10, right: 12),
          child: Row(children: [
            DropdownButtonHideUnderline(
              child: DropdownButton<String>(
                value: _cc,
                borderRadius: BorderRadius.circular(14),
                icon: const Icon(Icons.keyboard_arrow_down_rounded, color: IvoraColors.slate),
                items: _codes.map((c) => DropdownMenuItem(value: c.$1, child: Text('${c.$2}  +${c.$1}', style: t.titleMedium))).toList(),
                onChanged: (v) => setState(() => _cc = v ?? '91'),
              ),
            ),
            Container(width: 1, height: 30, color: IvoraColors.line, margin: const EdgeInsets.symmetric(horizontal: 8)),
            Expanded(
              child: TextField(
                controller: _phone,
                autofocus: true,
                keyboardType: TextInputType.phone,
                autofillHints: const [AutofillHints.telephoneNumberNational],
                inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(14)],
                style: t.titleLarge?.copyWith(letterSpacing: 1.5, fontWeight: FontWeight.w600),
                decoration: const InputDecoration(
                  hintText: '98765 43210',
                  border: InputBorder.none,
                  enabledBorder: InputBorder.none,
                  focusedBorder: InputBorder.none,
                  filled: false,
                  contentPadding: EdgeInsets.symmetric(vertical: 18),
                ),
                onChanged: (_) => setState(() {}),
                onSubmitted: (_) => _send(),
              ),
            ),
            AnimatedSwitcher(
              duration: const Duration(milliseconds: 180),
              child: _valid ? const Icon(Icons.check_circle_rounded, key: ValueKey(1), color: whatsappGreen) : const SizedBox(key: ValueKey(0), width: 24),
            ),
          ]),
        ),
        if (showError) ...[
          const SizedBox(height: 8),
          Text('Please check the number — Indian mobile numbers start with 6, 7, 8 or 9.', style: t.bodySmall?.copyWith(color: IvoraColors.red)),
        ],
        const SizedBox(height: 18),
        const TrustRow(items: [(Icons.lock_rounded, 'Safe & private'), (Icons.bolt_rounded, 'Login in 10 seconds'), (Icons.card_giftcard_rounded, 'Free to start')]),
        const SizedBox(height: 18),
      ],
      bottom: Column(mainAxisSize: MainAxisSize.min, children: [
        WhatsAppButton(label: 'Get code on WhatsApp', loading: _loading, onPressed: _valid ? _send : null),
        const SizedBox(height: 10),
        Text('By continuing you agree to our Terms of Use and Privacy Policy.', textAlign: TextAlign.center, style: t.bodySmall?.copyWith(color: IvoraColors.slate)),
      ]),
    );
  }
}
