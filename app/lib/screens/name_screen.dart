import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../services/voice.dart';
import '../theme.dart';
import '../widgets/brand_art.dart';
import '../widgets/common.dart';
import '../widgets/media.dart';
import 'call_screen.dart';
import 'onboarding_screen.dart';

/// First screen after sign-in: your name → pick your tutor → video welcome call where the tutor sets you up.
class NameScreen extends StatefulWidget {
  const NameScreen({super.key});
  @override
  State<NameScreen> createState() => _NameScreenState();
}

class _NameScreenState extends State<NameScreen> {
  final _name = TextEditingController();
  int _step = 0;
  String _tutor = 'ivora';
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final u = context.read<AppState>().user;
    if (u?.name != null) _name.text = u!.name!;
    _tutor = u?.tutorId ?? 'ivora';
  }

  Future<void> _saveName() async {
    if (_name.text.trim().length < 2) return;
    FocusScope.of(context).unfocus();
    setState(() => _saving = true);
    try {
      await context.read<AppState>().updateProfile({'name': _name.text.trim()});
      if (!mounted) return;
      setState(() => _step = 1);
      final first = _name.text.trim().split(' ').first;
      IvoraVoice.instance.say('Nice to meet you, $first! Choose the tutor you\'d like to practise with.', tutorId: 'ivora');
    } catch (e) {
      if (mounted) showSnack(context, '$e');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _startWelcome() async {
    setState(() => _saving = true);
    try {
      await context.read<AppState>().updateProfile({'tutorId': _tutor});
      if (!mounted) return;
      await IvoraVoice.instance.stop();
      if (!mounted) return;
      await startWelcomeCall(context, _tutor);
    } catch (e) {
      if (mounted) showSnack(context, '$e');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final s = context.watch<AppState>();
    final tutors = s.tutors.isEmpty ? [const Tutor.fallback()] : s.tutors;
    final chosen = tutors.firstWhere((x) => x.id == _tutor, orElse: () => tutors.first);

    return Scaffold(
      body: GlowBackground(
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(24, 20, 24, 20),
            child: _step == 0
                ? Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    const IvoraWordmark(width: 100),
                    const Spacer(),
                    Center(
                      child: Container(
                        padding: const EdgeInsets.all(4),
                        decoration: BoxDecoration(gradient: IvoraColors.brandDiagonal, borderRadius: BorderRadius.circular(30)),
                        child: const TutorVideo(tutorId: 'ivora', width: 150, height: 190, radius: 26),
                      ),
                    ),
                    const SizedBox(height: 22),
                    Text('What should we call you?', style: t.headlineLarge),
                    const SizedBox(height: 8),
                    Text('Your tutor will use this name on your video calls.',
                        style: t.bodyLarge?.copyWith(color: IvoraColors.slate)),
                    const SizedBox(height: 24),
                    TextField(
                      controller: _name,
                      autofocus: true,
                      textCapitalization: TextCapitalization.words,
                      style: t.titleLarge,
                      decoration: const InputDecoration(hintText: 'Your name', fillColor: IvoraColors.paper),
                      onChanged: (_) => setState(() {}),
                      onSubmitted: (_) => _saveName(),
                    ),
                    const Spacer(flex: 2),
                    PrimaryButton(label: 'Continue', loading: _saving, onPressed: _name.text.trim().length >= 2 ? _saveName : null),
                  ])
                : Column(children: [
                    Text('Choose your tutor', style: t.headlineMedium),
                    const SizedBox(height: 6),
                    Text('You can switch anytime. Each one has their own style.',
                        textAlign: TextAlign.center, style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
                    const SizedBox(height: 18),
                    Expanded(
                      child: GridView.count(
                        crossAxisCount: 2,
                        mainAxisSpacing: 12,
                        crossAxisSpacing: 12,
                        childAspectRatio: .78,
                        children: tutors
                            .map((tu) => _TutorCard(
                                tutor: tu,
                                selected: tu.id == _tutor,
                                onTap: () {
                                  setState(() => _tutor = tu.id);
                                  // Each tutor introduces themself in their own (male / female) Indian-English voice
                                  IvoraVoice.instance.say('Hi! I am ${tu.name}. ${tu.tagline}.', tutorId: tu.id);
                                }))
                            .toList(),
                      ),
                    ),
                    const SizedBox(height: 12),
                    PrimaryButton(
                      label: 'Start video call with ${chosen.name}',
                      icon: Icons.videocam_rounded,
                      loading: _saving,
                      onPressed: _startWelcome,
                    ),
                    TextButton(
                      onPressed: () async {
                        await context.read<AppState>().updateProfile({'tutorId': _tutor});
                        if (!context.mounted) return;
                        Navigator.push(context, MaterialPageRoute(builder: (_) => const OnboardingScreen()));
                      },
                      child: const Text('Set up without video', style: TextStyle(color: IvoraColors.slate)),
                    ),
                  ]),
          ),
        ),
      ),
    );
  }
}

class _TutorCard extends StatelessWidget {
  final Tutor tutor;
  final bool selected;
  final VoidCallback onTap;
  const _TutorCard({required this.tutor, required this.selected, required this.onTap});
  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: IvoraColors.paper,
          borderRadius: BorderRadius.circular(22),
          border: Border.all(color: selected ? IvoraColors.blue : IvoraColors.line, width: selected ? 2.2 : 1),
          boxShadow: selected ? [BoxShadow(color: IvoraColors.blue.withValues(alpha: .18), blurRadius: 18, offset: const Offset(0, 8))] : null,
        ),
        child: Column(children: [
          Expanded(
            child: ClipRRect(
              borderRadius: BorderRadius.circular(16),
              child: Container(
                width: double.infinity,
                decoration: const BoxDecoration(
                  gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFFE6F6FF), Color(0xFFEDE6FF)]),
                ),
                child: selected
                    ? LoopVideo(asset: Media.tutorVideo(tutor.id), poster: Media.tutorPoster(tutor.id), alignment: const Alignment(0, -.6))
                    : Image.asset(Media.full(tutor.id), fit: BoxFit.cover, alignment: Alignment.topCenter,
                        errorBuilder: (_, __, ___) => Center(child: TutorAvatar(tutorId: tutor.id, size: 90, ring: false))),
              ),
            ),
          ),
          const SizedBox(height: 8),
          Text(tutor.name, style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
          const SizedBox(height: 2),
          Text(tutor.tagline, textAlign: TextAlign.center, maxLines: 2, overflow: TextOverflow.ellipsis, style: t.bodySmall),
        ]),
      ),
    );
  }
}
