import 'package:flutter/material.dart';
import '../theme.dart';
import '../widgets/brand_art.dart';
import '../widgets/common.dart';
import '../widgets/media.dart';
import 'phone_login_screen.dart';

/// First screen: the designer's welcome video on top, the promise and one button below.
class WelcomeScreen extends StatelessWidget {
  const WelcomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final h = MediaQuery.of(context).size.height;
    return Scaffold(
      backgroundColor: IvoraColors.paper,
      body: Stack(children: [
        // Hero video (designer: welcome-hero.mp4)
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          height: h * .6,
          child: LoopVideo(
            asset: 'assets/video/welcome_hero.mp4',
            poster: 'assets/video/welcome_hero_poster.jpg',
            alignment: const Alignment(0, -.3),
          ),
        ),
        // Fade the video into the white page
        Positioned(
          top: h * .32,
          left: 0,
          right: 0,
          height: h * .29,
          child: const DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [Color(0x00FFFFFF), Color(0xFFFFFFFF)],
              ),
            ),
          ),
        ),
        SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(24, 12, 24, 20),
            child: Column(children: [
              Align(
                alignment: Alignment.topLeft,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(color: Colors.white.withValues(alpha: .88), borderRadius: BorderRadius.circular(16)),
                  child: const IvoraWordmark(width: 110),
                ),
              ),
              const Spacer(),
              // The four tutors
              SizedBox(
                height: 64,
                child: Stack(alignment: Alignment.center, children: [
                  for (final (i, id) in const ['meera', 'ivora', 'arjun', 'kabir'].indexed)
                    Transform.translate(offset: Offset((i - 1.5) * 46, 0), child: TutorAvatar(tutorId: id, size: 58)),
                ]),
              ),
              const SizedBox(height: 18),
              Text('Speak English like you\'re\non a call with a friend', textAlign: TextAlign.center, style: t.headlineLarge),
              const SizedBox(height: 12),
              Text(
                'Video-call practice with 4 AI tutors. Speak Hindi when you\'re stuck — they\'ll teach you the English.',
                textAlign: TextAlign.center,
                style: t.bodyLarge?.copyWith(color: IvoraColors.slate),
              ),
              const SizedBox(height: 26),
              PrimaryButton(
                label: 'Get started',
                onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PhoneLoginScreen())),
              ),
              const SizedBox(height: 12),
              Text('Your tutors are AI, not real people.', style: t.bodySmall),
            ]),
          ),
        ),
      ]),
    );
  }
}
