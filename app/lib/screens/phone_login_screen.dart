import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import '../services/app_state.dart';
import '../theme.dart';
import '../widgets/media.dart';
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
    return Scaffold(
      appBar: AppBar(title: const IvoraWordmark(width: 96), centerTitle: true),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 12, 24, 20),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Center(child: Illus('phone_otp', height: 150)),
            const SizedBox(height: 18),
            Text('What\'s your WhatsApp number?', style: t.headlineLarge),
            const SizedBox(height: 10),
            Text('We\'ll send a 6-digit code on WhatsApp. No password needed.',
                style: t.bodyLarge?.copyWith(color: IvoraColors.slate)),
            const SizedBox(height: 28),
            Container(
              decoration: BoxDecoration(color: IvoraColors.mist, borderRadius: BorderRadius.circular(16)),
              padding: const EdgeInsets.only(left: 12),
              child: Row(children: [
                DropdownButtonHideUnderline(
                  child: DropdownButton<String>(
                    value: _cc,
                    borderRadius: BorderRadius.circular(14),
                    items: _codes
                        .map((c) => DropdownMenuItem(value: c.$1, child: Text('${c.$2} +${c.$1}', style: t.titleMedium)))
                        .toList(),
                    onChanged: (v) => setState(() => _cc = v ?? '91'),
                  ),
                ),
                Container(width: 1, height: 28, color: IvoraColors.line, margin: const EdgeInsets.symmetric(horizontal: 6)),
                Expanded(
                  child: TextField(
                    controller: _phone,
                    autofocus: true,
                    keyboardType: TextInputType.phone,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(14)],
                    style: t.titleLarge?.copyWith(letterSpacing: 1.2),
                    decoration: const InputDecoration(hintText: 'Mobile number', fillColor: Colors.transparent),
                    onChanged: (_) => setState(() {}),
                    onSubmitted: (_) => _send(),
                  ),
                ),
              ]),
            ),
            const Spacer(),
            Text('By continuing you agree to our Terms of Use and Privacy Policy.',
                textAlign: TextAlign.center, style: t.bodySmall),
            const SizedBox(height: 14),
            PrimaryButton(
              label: 'Send code on WhatsApp',
              loading: _loading,
              onPressed: _valid ? _send : null,
            ),
          ]),
        ),
      ),
    );
  }
}
