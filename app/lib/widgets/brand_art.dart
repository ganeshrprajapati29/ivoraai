import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import '../services/voice.dart';
import '../theme.dart';
import 'media.dart';

/// The tutor's portrait (designer 3D character), with a gradient ring that glows while speaking.
class TutorAvatar extends StatelessWidget {
  final String tutorId;
  final double size;
  final bool ring;
  final bool listenToVoice;
  const TutorAvatar({super.key, required this.tutorId, this.size = 64, this.ring = true, this.listenToVoice = false});

  @override
  Widget build(BuildContext context) {
    final img = ClipOval(
      child: Container(
        width: size,
        height: size,
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xFFE6F6FF), Color(0xFFEDE6FF)],
          ),
        ),
        child: Image.asset(
          Media.portrait(tutorId),
          width: size,
          height: size,
          fit: BoxFit.cover,
          alignment: Alignment.topCenter,
          filterQuality: FilterQuality.medium,
          errorBuilder: (_, __, ___) => SvgPicture.asset('assets/svg/tutor_$tutorId.svg', width: size, height: size, fit: BoxFit.cover),
        ),
      ),
    );
    if (!ring) return img;
    Widget framed(bool speaking) => AnimatedContainer(
          duration: const Duration(milliseconds: 300),
          padding: EdgeInsets.all(size * (speaking ? .055 : .035)),
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: IvoraColors.brandDiagonal,
            boxShadow: [
              BoxShadow(
                color: IvoraColors.blue.withValues(alpha: speaking ? .45 : .2),
                blurRadius: size * (speaking ? .35 : .18),
                offset: Offset(0, size * .05),
              ),
            ],
          ),
          child: Container(
            padding: EdgeInsets.all(size * .025),
            decoration: const BoxDecoration(shape: BoxShape.circle, color: IvoraColors.paper),
            child: img,
          ),
        );
    if (!listenToVoice) return framed(false);
    return ValueListenableBuilder<String?>(
      valueListenable: IvoraVoice.instance.speaking,
      builder: (_, s, __) => framed(s != null),
    );
  }
}

/// Soft brand-coloured mesh behind a screen's content (designer background).
class GlowBackground extends StatelessWidget {
  final Widget child;
  const GlowBackground({super.key, required this.child});
  @override
  Widget build(BuildContext context) => MeshBackground(child: child);
}

class Art extends StatelessWidget {
  final String name;
  final double? width, height;
  final BoxFit fit;
  const Art(this.name, {super.key, this.width, this.height, this.fit = BoxFit.contain});
  @override
  Widget build(BuildContext context) => SvgPicture.asset('assets/svg/$name.svg', width: width, height: height, fit: fit);
}
