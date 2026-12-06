import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../services/app_state.dart';
import '../theme.dart';
import 'media.dart';

/// Full IVORA wordmark with tagline.
class IvoraWordmark extends StatelessWidget {
  final double width;
  const IvoraWordmark({super.key, this.width = 220});
  @override
  Widget build(BuildContext context) =>
      Image.asset('assets/brand/wordmark_tagline.webp', width: width, filterQuality: FilterQuality.high);
}

/// The IVORA "V" app mark (designer tile).
class IvoraMark extends StatelessWidget {
  final double size;
  const IvoraMark({super.key, this.size = 40});
  @override
  Widget build(BuildContext context) =>
      Image.asset('assets/brand/v_tile.webp', width: size, height: size, fit: BoxFit.contain, filterQuality: FilterQuality.high);
}

/// Kept for older call sites.
class IvoraLogo extends StatelessWidget {
  final double size;
  const IvoraLogo({super.key, this.size = 72});
  @override
  Widget build(BuildContext context) => IvoraMark(size: size);
}

/// The tutor's portrait: a gradient ring around the Ivora mark. The ring breathes when [speaking].
class TutorBadge extends StatefulWidget {
  final double size;
  final bool speaking;
  final String? tutorId;
  const TutorBadge({super.key, this.size = 120, this.speaking = false, this.tutorId});
  @override
  State<TutorBadge> createState() => _TutorBadgeState();
}

class _TutorBadgeState extends State<TutorBadge> with SingleTickerProviderStateMixin {
  String _tutorId(BuildContext context) {
    if (widget.tutorId != null) return widget.tutorId!;
    try {
      return Provider.of<AppState>(context).tutor.id;
    } catch (_) {
      return 'ivora';
    }
  }

  late final AnimationController _c =
      AnimationController(vsync: this, duration: const Duration(milliseconds: 1400));

  @override
  void didUpdateWidget(covariant TutorBadge old) {
    super.didUpdateWidget(old);
    _sync();
  }

  @override
  void initState() {
    super.initState();
    _sync();
  }

  void _sync() {
    if (widget.speaking && !_c.isAnimating) {
      _c.repeat(reverse: true);
    } else if (!widget.speaking && _c.isAnimating) {
      _c.animateTo(0, duration: const Duration(milliseconds: 300));
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.size;
    return AnimatedBuilder(
      animation: _c,
      builder: (_, __) {
        final t = Curves.easeInOut.transform(_c.value);
        return Container(
          width: s,
          height: s,
          padding: EdgeInsets.all(s * (.035 + .025 * t)),
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: IvoraColors.brandDiagonal,
            boxShadow: [
              BoxShadow(
                color: IvoraColors.blue.withValues(alpha: .18 + .22 * t),
                blurRadius: s * (.18 + .14 * t),
                offset: Offset(0, s * .06),
              ),
            ],
          ),
          child: Container(
            decoration: const BoxDecoration(shape: BoxShape.circle, color: IvoraColors.paper),
            padding: EdgeInsets.all(s * .025),
            child: ClipOval(
              child: Container(
                decoration: const BoxDecoration(
                  gradient: LinearGradient(colors: [Color(0xFFE6F6FF), Color(0xFFEDE6FF)]),
                ),
                // Speaking: the tutor's animated talking clip; silent: their portrait
                child: AnimatedSwitcher(
                  duration: const Duration(milliseconds: 250),
                  child: widget.speaking
                      ? LoopVideo(
                          key: ValueKey('talk-${_tutorId(context)}'),
                          asset: Media.tutorVideo(_tutorId(context)),
                          poster: Media.tutorPoster(_tutorId(context)),
                          alignment: const Alignment(0, -.5),
                        )
                      : Image.asset(
                          Media.portrait(_tutorId(context)),
                          key: ValueKey('still-${_tutorId(context)}'),
                          fit: BoxFit.cover,
                          alignment: Alignment.topCenter,
                          width: s,
                          height: s,
                          errorBuilder: (_, __, ___) => Padding(padding: EdgeInsets.all(s * .18), child: const IvoraMark(size: 200)),
                        ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

/// Primary call-to-action: brand gradient pill.
class PrimaryButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final bool loading;
  final IconData? icon;
  const PrimaryButton({super.key, required this.label, this.onPressed, this.loading = false, this.icon});

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null && !loading;
    return AnimatedOpacity(
      duration: const Duration(milliseconds: 150),
      opacity: enabled || loading ? 1 : .4,
      child: Material(
        color: Colors.transparent,
        child: Ink(
          height: 58,
          decoration: BoxDecoration(
            gradient: IvoraColors.brand,
            borderRadius: BorderRadius.circular(40),
            boxShadow: enabled
                ? [BoxShadow(color: IvoraColors.blue.withValues(alpha: .28), blurRadius: 18, offset: const Offset(0, 8))]
                : null,
          ),
          child: InkWell(
            borderRadius: BorderRadius.circular(40),
            onTap: enabled ? onPressed : null,
            child: Center(
              child: loading
                  ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.4, color: Colors.white))
                  : Row(mainAxisSize: MainAxisSize.min, children: [
                      if (icon != null) ...[Icon(icon, size: 22, color: Colors.white), const SizedBox(width: 10)],
                      Text(label,
                          style: Theme.of(context)
                              .textTheme
                              .titleMedium
                              ?.copyWith(color: Colors.white, fontWeight: FontWeight.w600, fontSize: 17)),
                    ]),
            ),
          ),
        ),
      ),
    );
  }
}

/// Quiet secondary button (navy outline).
class SecondaryButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  const SecondaryButton({super.key, required this.label, this.onPressed});
  @override
  Widget build(BuildContext context) => SizedBox(
        height: 54,
        width: double.infinity,
        child: OutlinedButton(
          onPressed: onPressed,
          style: OutlinedButton.styleFrom(
            foregroundColor: IvoraColors.ink,
            side: const BorderSide(color: IvoraColors.line, width: 1.4),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(40)),
            textStyle: Theme.of(context).textTheme.titleMedium,
          ),
          child: Text(label),
        ),
      );
}

/// Soft surface panel. Used sparingly for grouped content.
class Panel extends StatelessWidget {
  final Widget child;
  final EdgeInsets padding;
  final VoidCallback? onTap;
  final Color color;
  const Panel({super.key, required this.child, this.padding = const EdgeInsets.all(18), this.onTap, this.color = IvoraColors.mist});

  @override
  Widget build(BuildContext context) => Material(
        color: color,
        borderRadius: BorderRadius.circular(20),
        child: InkWell(
          borderRadius: BorderRadius.circular(20),
          onTap: onTap,
          child: Padding(padding: padding, child: child),
        ),
      );
}

/// Older name, kept so every screen reads the same way.
class GlassCard extends StatelessWidget {
  final Widget child;
  final EdgeInsets padding;
  final VoidCallback? onTap;
  final Gradient? gradient;
  const GlassCard({super.key, required this.child, this.padding = const EdgeInsets.all(18), this.onTap, this.gradient});
  @override
  Widget build(BuildContext context) => Panel(padding: padding, onTap: onTap, child: child);
}

/// Selectable answer used in onboarding (radio-like).
class ChoiceTile extends StatelessWidget {
  final String label;
  final String? sub;
  final String? emoji;
  final bool selected;
  final VoidCallback onTap;
  const ChoiceTile({super.key, required this.label, required this.selected, required this.onTap, this.sub, this.emoji});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        decoration: BoxDecoration(
          color: selected ? IvoraColors.paper : IvoraColors.mist,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: selected ? IvoraColors.blue : Colors.transparent, width: 1.8),
          boxShadow: selected
              ? [BoxShadow(color: IvoraColors.blue.withValues(alpha: .12), blurRadius: 16, offset: const Offset(0, 6))]
              : null,
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(18),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 15),
            child: Row(children: [
              if (emoji != null) ...[Text(emoji!, style: const TextStyle(fontSize: 24)), const SizedBox(width: 14)],
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(label, style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                  if (sub != null) ...[
                    const SizedBox(height: 2),
                    Text(sub!, style: const TextStyle(color: IvoraColors.slate, fontSize: 13)),
                  ],
                ]),
              ),
              AnimatedContainer(
                duration: const Duration(milliseconds: 160),
                width: 22,
                height: 22,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: selected ? IvoraColors.brandDiagonal : null,
                  border: selected ? null : Border.all(color: IvoraColors.line, width: 2),
                ),
                child: selected ? const Icon(Icons.check_rounded, size: 15, color: Colors.white) : null,
              ),
            ]),
          ),
        ),
      ),
    );
  }
}

class ScoreRing extends StatelessWidget {
  final int score;
  final double size;
  final String? label;
  final Color color;
  const ScoreRing({super.key, required this.score, this.size = 120, this.label, this.color = IvoraColors.blue});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: size,
      height: size,
      child: Stack(alignment: Alignment.center, children: [
        SizedBox(
          width: size,
          height: size,
          child: TweenAnimationBuilder<double>(
            tween: Tween(begin: 0, end: score / 100),
            duration: const Duration(milliseconds: 900),
            curve: Curves.easeOutCubic,
            builder: (_, v, __) => CircularProgressIndicator(
              value: v,
              strokeWidth: size * .075,
              backgroundColor: IvoraColors.mistDeep,
              valueColor: AlwaysStoppedAnimation(color),
              strokeCap: StrokeCap.round,
            ),
          ),
        ),
        Column(mainAxisSize: MainAxisSize.min, children: [
          Text('$score', style: TextStyle(fontSize: size * .28, fontWeight: FontWeight.w600, height: 1, color: IvoraColors.ink)),
          if (label != null) Text(label!, style: TextStyle(fontSize: size * .1, color: IvoraColors.slate)),
        ]),
      ]),
    );
  }
}

Color scoreColor(int s) => s >= 75 ? IvoraColors.green : s >= 50 ? IvoraColors.amber : IvoraColors.red;

void showSnack(BuildContext context, String msg) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(msg)));
}
