import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../services/voice.dart';
import '../theme.dart';
import 'media.dart';
import 'voice_widgets.dart';

/// Picture for admin-set images: an https URL, or an app asset like "roleplay/interview", "photo/goal_daily", "illus/learn".
Widget contentImage(String src, {double? width, double? height, BoxFit fit = BoxFit.cover}) {
  Widget fallback() => SizedBox(width: width, height: height);
  if (src.startsWith('http')) {
    return Image.network(src, width: width, height: height, fit: fit, errorBuilder: (_, __, ___) => fallback());
  }
  final parts = src.split('/');
  if (parts.length == 2) {
    final path = switch (parts[0]) {
      'photo' || 'photos' => Media.photo(parts[1]),
      'illus' => Media.illus(parts[1]),
      'icon' || 'icons3d' => Media.icon(parts[1]),
      'roleplay' => 'assets/roleplay/${parts[1]}.webp',
      'tutor' || 'tutors' => Media.portrait(parts[1]),
      _ => '',
    };
    if (path.isNotEmpty) {
      return Image.asset(path, width: width, height: height, fit: fit, errorBuilder: (_, __, ___) => fallback());
    }
  }
  return fallback();
}

/// Auto-sliding promo banners on Home (Admin → Engagement → Home banners).
class BannerCarousel extends StatefulWidget {
  final List<HomeBanner> banners;
  const BannerCarousel({super.key, required this.banners});
  @override
  State<BannerCarousel> createState() => _BannerCarouselState();
}

class _BannerCarouselState extends State<BannerCarousel> {
  final _pc = PageController(viewportFraction: .92);
  int _i = 0;
  Timer? _t;

  @override
  void initState() {
    super.initState();
    _t = Timer.periodic(const Duration(seconds: 5), (_) {
      if (!mounted || widget.banners.length < 2 || !_pc.hasClients) return;
      _pc.animateToPage((_i + 1) % widget.banners.length, duration: const Duration(milliseconds: 450), curve: Curves.easeOutCubic);
    });
  }

  @override
  void dispose() {
    _t?.cancel();
    _pc.dispose();
    super.dispose();
  }

  void _tap(HomeBanner b) {
    final s = context.read<AppState>();
    if (b.id.isNotEmpty) s.api.post('/api/content/banners/${b.id}/click').catchError((_) => <String, dynamic>{});
    s.openLink(b.link);
  }

  @override
  Widget build(BuildContext context) {
    final list = widget.banners;
    if (list.isEmpty) return const SizedBox.shrink();
    return Column(children: [
      SizedBox(
        height: 132,
        child: PageView.builder(
          controller: _pc,
          padEnds: false,
          itemCount: list.length,
          onPageChanged: (i) => setState(() => _i = i),
          itemBuilder: (_, i) {
            final b = list[i];
            return Padding(
              padding: const EdgeInsets.only(right: 10),
              child: Material(
                borderRadius: BorderRadius.circular(22),
                clipBehavior: Clip.antiAlias,
                color: b.color,
                child: InkWell(
                  onTap: () => _tap(b),
                  child: Container(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        colors: [b.color, Color.lerp(b.color, IvoraColors.violet, .45)!],
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                    ),
                    child: Stack(children: [
                      if (b.image.isNotEmpty)
                        Positioned(
                          right: 0,
                          top: 0,
                          bottom: 0,
                          width: 128,
                          child: ShaderMask(
                            shaderCallback: (r) => const LinearGradient(colors: [Colors.transparent, Colors.black], stops: [0, .35])
                                .createShader(r),
                            blendMode: BlendMode.dstIn,
                            child: contentImage(b.image, height: 132),
                          ),
                        ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(18, 16, 130, 14),
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(b.title,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(color: Colors.white, fontSize: 17, fontWeight: FontWeight.w700, height: 1.2)),
                          const SizedBox(height: 4),
                          Text(b.subtitle,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(color: Colors.white.withValues(alpha: .88), fontSize: 12.5, height: 1.3)),
                          const Spacer(),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20)),
                            child: Text(b.cta, style: TextStyle(color: b.color, fontWeight: FontWeight.w600, fontSize: 12.5)),
                          ),
                        ]),
                      ),
                    ]),
                  ),
                ),
              ),
            );
          },
        ),
      ),
      if (list.length > 1) ...[
        const SizedBox(height: 8),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: List.generate(
            list.length,
            (i) => AnimatedContainer(
              duration: const Duration(milliseconds: 250),
              margin: const EdgeInsets.symmetric(horizontal: 3),
              width: i == _i ? 18 : 6,
              height: 6,
              decoration: BoxDecoration(
                color: i == _i ? IvoraColors.blue : IvoraColors.mistDeep,
                borderRadius: BorderRadius.circular(6),
              ),
            ),
          ),
        ),
      ],
    ]);
  }
}

/// Word of the day: tap to hear it, with Hindi meaning and an example.
class WordOfDayCard extends StatelessWidget {
  final WordOfDay w;
  const WordOfDayCard({super.key, required this.w});
  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: IvoraColors.paper,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: IvoraColors.line),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          const Icon3D('vocabulary', size: 26),
          const SizedBox(width: 8),
          const Text('Word of the day', style: TextStyle(color: IvoraColors.slate, fontSize: 12.5, fontWeight: FontWeight.w500)),
          const Spacer(),
          InkWell(
            borderRadius: BorderRadius.circular(30),
            onTap: () => IvoraVoice.instance.say('${w.word}. ${w.example}'),
            child: Container(
              padding: const EdgeInsets.all(8),
              decoration: const BoxDecoration(shape: BoxShape.circle, color: IvoraColors.mist),
              child: const Icon(Icons.volume_up_rounded, color: IvoraColors.blue, size: 20),
            ),
          ),
        ]),
        const SizedBox(height: 6),
        ShaderMask(
          shaderCallback: (r) => IvoraColors.brand.createShader(r),
          child: Text(w.word, style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w700, color: Colors.white)),
        ),
        if (w.pronunciation.isNotEmpty)
          Text('/${w.pronunciation}/', style: const TextStyle(color: IvoraColors.slate, fontSize: 13, fontStyle: FontStyle.italic)),
        const SizedBox(height: 6),
        Text(w.meaning + (w.hindi.isNotEmpty ? '  ·  ${w.hindi}' : ''), style: const TextStyle(fontSize: 14.5, height: 1.35)),
        if (w.example.isNotEmpty) ...[
          const SizedBox(height: 8),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(color: IvoraColors.mist, borderRadius: BorderRadius.circular(12)),
            child: Text('“${w.example}”', style: const TextStyle(fontSize: 13.5, height: 1.35, color: IvoraColors.ink)),
          ),
        ],
      ]),
    );
  }
}

/// Daily speaking challenge: say one sentence well → XP. Shows a checkmark when done today.
class ChallengeCard extends StatelessWidget {
  final DailyChallenge c;
  final VoidCallback onDone;
  const ChallengeCard({super.key, required this.c, required this.onDone});

  @override
  Widget build(BuildContext context) {
    return Material(
      borderRadius: BorderRadius.circular(22),
      color: IvoraColors.ink,
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: c.done ? null : () => openChallenge(context, c, onDone),
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: const BoxDecoration(
            gradient: LinearGradient(colors: [Color(0xFF141632), Color(0xFF2A2F86)], begin: Alignment.topLeft, end: Alignment.bottomRight),
          ),
          child: Row(children: [
            Container(
              width: 54,
              height: 54,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: Colors.white.withValues(alpha: .1), borderRadius: BorderRadius.circular(16)),
              child: const Icon3D('target', size: 40),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('Daily challenge · +${c.xp} XP',
                    style: TextStyle(color: Colors.white.withValues(alpha: .7), fontSize: 12, fontWeight: FontWeight.w500)),
                const SizedBox(height: 2),
                Text(c.title, style: const TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w600)),
                const SizedBox(height: 2),
                Text(c.done ? 'Done today — score ${c.score ?? 0}%. Come back tomorrow!' : 'Say one sentence clearly',
                    style: TextStyle(color: Colors.white.withValues(alpha: .8), fontSize: 12.5)),
              ]),
            ),
            c.done
                ? Container(
                    width: 34,
                    height: 34,
                    decoration: const BoxDecoration(shape: BoxShape.circle, gradient: IvoraColors.brandDiagonal),
                    child: const Icon(Icons.check_rounded, color: Colors.white, size: 20),
                  )
                : Container(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                    decoration: BoxDecoration(gradient: IvoraColors.brand, borderRadius: BorderRadius.circular(30)),
                    child: const Text('Start', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
                  ),
          ]),
        ),
      ),
    );
  }
}

Future<void> openChallenge(BuildContext context, DailyChallenge c, VoidCallback onDone) async {
  await showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    backgroundColor: IvoraColors.paper,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
    builder: (_) => _ChallengeSheet(c: c),
  );
  onDone();
}

class _ChallengeSheet extends StatefulWidget {
  final DailyChallenge c;
  const _ChallengeSheet({required this.c});
  @override
  State<_ChallengeSheet> createState() => _ChallengeSheetState();
}

class _ChallengeSheetState extends State<_ChallengeSheet> {
  Map<String, dynamic>? _result;
  bool _sending = false;

  Future<void> _submit(SpeechResult r) async {
    setState(() => _sending = true);
    final s = context.read<AppState>();
    try {
      final res = await s.api.post('/api/content/challenge', {'heard': r.heard});
      s.applyUserJson(res['user']);
      if (!mounted) return;
      setState(() => _result = res);
      if (res['passed'] == true && (res['xpEarned'] ?? 0) > 0) {
        IvoraVoice.instance.say('Excellent! You earned ${res['xpEarned']} XP.');
        showNewBadges(context, NewBadge.list(res['newBadges']));
      }
    } catch (_) {
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = widget.c;
    final t = Theme.of(context).textTheme;
    final r = _result;
    return Padding(
      padding: EdgeInsets.fromLTRB(22, 14, 22, 22 + MediaQuery.of(context).viewInsets.bottom),
      child: SafeArea(
        top: false,
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Center(child: Container(width: 40, height: 4, decoration: BoxDecoration(color: IvoraColors.line, borderRadius: BorderRadius.circular(4)))),
          const SizedBox(height: 16),
          Row(children: [
            const Icon3D('target', size: 34),
            const SizedBox(width: 10),
            Expanded(child: Text(c.title, style: t.titleLarge)),
            Text('+${c.xp} XP', style: const TextStyle(color: IvoraColors.violet, fontWeight: FontWeight.w600)),
          ]),
          if (c.prompt.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 6), child: Text(c.prompt, style: t.bodyMedium?.copyWith(color: IvoraColors.slate))),
          const SizedBox(height: 16),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(color: IvoraColors.mist, borderRadius: BorderRadius.circular(18)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Expanded(child: Text(c.sentence, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600, height: 1.35))),
                IconButton(
                  onPressed: () => IvoraVoice.instance.say(c.sentence, slow: true),
                  icon: const Icon(Icons.volume_up_rounded, color: IvoraColors.blue),
                ),
              ]),
              if (c.hint.isNotEmpty) ...[
                const SizedBox(height: 6),
                Text(c.hint, style: const TextStyle(color: IvoraColors.slate, fontSize: 13.5)),
              ],
            ]),
          ),
          const SizedBox(height: 18),
          SpeakCheck(expected: c.sentence, onResult: _submit),
          const SizedBox(height: 14),
          if (_sending) const LinearProgressIndicator(),
          if (r != null)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: r['passed'] == true ? const Color(0xFFE3F6EE) : const Color(0xFFFFF1E6),
                borderRadius: BorderRadius.circular(16),
              ),
              child: Text(
                r['passed'] == true
                    ? ((r['xpEarned'] ?? 0) > 0 ? '🎉 Challenge complete! +${r['xpEarned']} XP' : '✅ Great! You already finished today\'s challenge.')
                    : 'Almost! You need 60% or more. Listen once more and try again.',
                style: const TextStyle(fontWeight: FontWeight.w600),
              ),
            ),
        ]),
      ),
    );
  }
}

/// Celebration popup for newly earned badges.
Future<void> showNewBadges(BuildContext context, List<NewBadge> badges) async {
  for (final b in badges) {
    if (!context.mounted) return;
    await showDialog(
      context: context,
      builder: (ctx) => Dialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(28)),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 28, 24, 20),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Container(
              width: 112,
              height: 112,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: RadialGradient(colors: [IvoraColors.blue.withValues(alpha: .18), Colors.transparent]),
              ),
              child: Icon3D(b.icon, size: 84),
            ),
            const SizedBox(height: 8),
            const Text('New badge!', style: TextStyle(color: IvoraColors.violet, fontWeight: FontWeight.w600)),
            const SizedBox(height: 4),
            Text(b.title, textAlign: TextAlign.center, style: Theme.of(ctx).textTheme.headlineSmall),
            const SizedBox(height: 6),
            Text(b.description, textAlign: TextAlign.center, style: const TextStyle(color: IvoraColors.slate)),
            if (b.xpReward > 0) ...[
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                decoration: BoxDecoration(color: IvoraColors.mist, borderRadius: BorderRadius.circular(20)),
                child: Text('+${b.xpReward} XP', style: const TextStyle(fontWeight: FontWeight.w600, color: IvoraColors.blue)),
              ),
            ],
            const SizedBox(height: 18),
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                style: FilledButton.styleFrom(backgroundColor: IvoraColors.blue, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(30))),
                onPressed: () => Navigator.pop(ctx),
                child: const Padding(padding: EdgeInsets.symmetric(vertical: 12), child: Text('Awesome!')),
              ),
            ),
          ]),
        ),
      ),
    );
  }
}
