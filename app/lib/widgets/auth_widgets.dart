import 'package:flutter/material.dart';
import '../theme.dart';
import 'brand_art.dart';

const whatsappGreen = Color(0xFF25D366);
const whatsappDark = Color(0xFF128C7E);

/// Gradient hero + white sheet that overlaps it — shared by the phone and OTP screens.
class AuthLayout extends StatelessWidget {
  final Widget hero;
  final List<Widget> children;
  final Widget? bottom;
  final bool showBack;
  const AuthLayout({super.key, required this.hero, required this.children, this.bottom, this.showBack = true});

  @override
  Widget build(BuildContext context) {
    final top = MediaQuery.of(context).padding.top;
    return Scaffold(
      backgroundColor: IvoraColors.paper,
      resizeToAvoidBottomInset: true,
      body: Column(children: [
        Expanded(
          child: SingleChildScrollView(
            child: Column(children: [
              Container(
                width: double.infinity,
                padding: EdgeInsets.fromLTRB(20, top + 6, 20, 44),
                decoration: const BoxDecoration(gradient: IvoraColors.brandDiagonal),
                child: Stack(children: [
                  Positioned(right: -30, top: -10, child: _Blob(size: 140, opacity: .12)),
                  Positioned(left: -40, bottom: -30, child: _Blob(size: 120, opacity: .10)),
                  Column(children: [
                    SizedBox(
                      height: 44,
                      child: Row(children: [
                        if (showBack && Navigator.of(context).canPop())
                          IconButton(
                            onPressed: () => Navigator.pop(context),
                            icon: const Icon(Icons.arrow_back_rounded, color: Colors.white),
                          ),
                      ]),
                    ),
                    hero,
                  ]),
                ]),
              ),
              Transform.translate(
                offset: const Offset(0, -26),
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.fromLTRB(22, 26, 22, 8),
                  decoration: const BoxDecoration(
                    color: IvoraColors.paper,
                    borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
                  ),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: children),
                ),
              ),
            ]),
          ),
        ),
        if (bottom != null) SafeArea(top: false, child: Padding(padding: const EdgeInsets.fromLTRB(22, 4, 22, 14), child: bottom!)),
      ]),
    );
  }
}

class _Blob extends StatelessWidget {
  final double size, opacity;
  const _Blob({required this.size, required this.opacity});
  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        decoration: BoxDecoration(shape: BoxShape.circle, color: Colors.white.withValues(alpha: opacity)),
      );
}

/// Row of the tutors' faces, overlapping, with a white ring.
class TutorFaces extends StatelessWidget {
  final double size;
  const TutorFaces({super.key, this.size = 52});
  static const ids = ['ivora', 'arjun', 'anaya', 'meera', 'kabir'];
  @override
  Widget build(BuildContext context) => SizedBox(
        height: size,
        width: size + (ids.length - 1) * size * .68,
        child: Stack(children: [
          for (var i = 0; i < ids.length; i++)
            Positioned(
              left: i * size * .68,
              child: Container(
                padding: const EdgeInsets.all(2.5),
                decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle),
                child: TutorAvatar(tutorId: ids[i], size: size - 5, ring: false),
              ),
            ),
        ]),
      );
}

/// Small white pill on the gradient (e.g. "via WhatsApp").
class HeroPill extends StatelessWidget {
  final IconData icon;
  final String text;
  final Color color;
  const HeroPill({super.key, required this.icon, required this.text, this.color = whatsappGreen});
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(30)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(icon, size: 16, color: color),
          const SizedBox(width: 6),
          Text(text, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: IvoraColors.ink)),
        ]),
      );
}

/// "No password · Secure · Free" style trust chips.
class TrustRow extends StatelessWidget {
  final List<(IconData, String)> items;
  const TrustRow({super.key, required this.items});
  @override
  Widget build(BuildContext context) => Wrap(
        spacing: 8,
        runSpacing: 8,
        children: items
            .map((it) => Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                  decoration: BoxDecoration(color: IvoraColors.mist, borderRadius: BorderRadius.circular(12)),
                  child: Row(mainAxisSize: MainAxisSize.min, children: [
                    Icon(it.$1, size: 15, color: IvoraColors.blue),
                    const SizedBox(width: 6),
                    Text(it.$2, style: const TextStyle(fontSize: 12, color: IvoraColors.ink, fontWeight: FontWeight.w500)),
                  ]),
                ))
            .toList(),
      );
}

/// Green WhatsApp-style primary button.
class WhatsAppButton extends StatelessWidget {
  final String label;
  final bool loading;
  final VoidCallback? onPressed;
  const WhatsAppButton({super.key, required this.label, this.loading = false, this.onPressed});
  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null && !loading;
    return AnimatedOpacity(
      duration: const Duration(milliseconds: 150),
      opacity: enabled || loading ? 1 : .45,
      child: Material(
        color: Colors.transparent,
        child: Ink(
          height: 56,
          decoration: BoxDecoration(
            gradient: const LinearGradient(colors: [whatsappGreen, whatsappDark]),
            borderRadius: BorderRadius.circular(18),
            boxShadow: enabled ? [BoxShadow(color: whatsappGreen.withValues(alpha: .35), blurRadius: 16, offset: const Offset(0, 6))] : null,
          ),
          child: InkWell(
            borderRadius: BorderRadius.circular(18),
            onTap: enabled ? onPressed : null,
            child: Center(
              child: loading
                  ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.4, color: Colors.white))
                  : Row(mainAxisSize: MainAxisSize.min, children: [
                      const Icon(Icons.chat_rounded, color: Colors.white, size: 20),
                      const SizedBox(width: 10),
                      Text(label, style: const TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w700)),
                    ]),
            ),
          ),
        ),
      ),
    );
  }
}
