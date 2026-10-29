import 'package:flutter/material.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'phone_login_screen.dart';

class WelcomeScreen extends StatelessWidget {
  const WelcomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 20, 24, 20),
          child: Column(children: [
            const IvoraWordmark(width: 150),
            const Spacer(),
            // Tutor + a live-looking opening line
            Stack(clipBehavior: Clip.none, alignment: Alignment.center, children: [
              const TutorBadge(size: 190, speaking: true),
              Positioned(
                top: -18,
                right: -64,
                child: _Bubble('Hi! I\'m Ivora.\nHow was your day?'),
              ),
            ]),
            const SizedBox(height: 44),
            Text('Speak English like you\'re\non a call with a friend',
                textAlign: TextAlign.center, style: t.headlineLarge),
            const SizedBox(height: 12),
            Text(
              'Face-to-face practice with your AI coach. Corrections in your language, whenever you want.',
              textAlign: TextAlign.center,
              style: t.bodyLarge?.copyWith(color: IvoraColors.slate),
            ),
            const Spacer(),
            PrimaryButton(
              label: 'Get started',
              onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PhoneLoginScreen())),
            ),
            const SizedBox(height: 14),
            Text('Ivora is an AI tutor, not a person.', style: t.bodySmall),
          ]),
        ),
      ),
    );
  }
}

class _Bubble extends StatelessWidget {
  final String text;
  const _Bubble(this.text);
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: IvoraColors.paper,
          borderRadius: const BorderRadius.only(
            topLeft: Radius.circular(18),
            topRight: Radius.circular(18),
            bottomRight: Radius.circular(18),
            bottomLeft: Radius.circular(4),
          ),
          boxShadow: [BoxShadow(color: IvoraColors.ink.withValues(alpha: .08), blurRadius: 20, offset: const Offset(0, 8))],
        ),
        child: Text(text, style: const TextStyle(fontSize: 13.5, height: 1.35, color: IvoraColors.ink)),
      );
}
