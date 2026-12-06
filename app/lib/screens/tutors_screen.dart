import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../services/app_state.dart';
import '../services/voice.dart';
import '../theme.dart';
import '../widgets/media.dart';
import '../widgets/brand_art.dart';
import '../widgets/common.dart';

/// Choose which AI tutor you talk to.
class TutorsScreen extends StatelessWidget {
  const TutorsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final t = Theme.of(context).textTheme;
    final current = s.user?.tutorId ?? 'ivora';
    return Scaffold(
      appBar: AppBar(title: const Text('Your tutor')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
        children: [
          Text('Each tutor has their own face, voice and teaching style.', style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
          const SizedBox(height: 16),
          ...s.tutors.map((tu) {
            final on = tu.id == current;
            return Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: InkWell(
                borderRadius: BorderRadius.circular(22),
                onTap: () async {
                  try {
                    await s.updateProfile({'tutorId': tu.id});
                    IvoraVoice.instance.say('Hi! I\'m ${tu.name}. Let\'s practise together.', tutorId: tu.id);
                  } catch (e) {
                    if (context.mounted) showSnack(context, '$e');
                  }
                },
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 160),
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: IvoraColors.paper,
                    borderRadius: BorderRadius.circular(22),
                    border: Border.all(color: on ? IvoraColors.blue : IvoraColors.line, width: on ? 2 : 1),
                  ),
                  child: Row(children: [
                    on
                        ? TutorVideo(tutorId: tu.id, width: 76, height: 96, radius: 18)
                        : ClipRRect(
                            borderRadius: BorderRadius.circular(18),
                            child: Container(
                              width: 76,
                              height: 96,
                              color: IvoraColors.mist,
                              child: Image.asset(Media.full(tu.id), fit: BoxFit.cover, alignment: Alignment.topCenter,
                                  errorBuilder: (_, __, ___) => TutorAvatar(tutorId: tu.id, size: 64, ring: false)),
                            ),
                          ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(tu.name, style: t.titleLarge),
                        Text(tu.tagline, style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
                      ]),
                    ),
                    if (on) const Icon(Icons.check_circle_rounded, color: IvoraColors.blue),
                  ]),
                ),
              ),
            );
          }),
        ],
      ),
    );
  }
}
