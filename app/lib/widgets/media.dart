import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';
import '../theme.dart';

/// Designer artwork, in one place so every screen uses the same files.
///   `assets/tutors/<id>.webp`        round portrait (head + shoulders, transparent)
///   `assets/tutors/<id>_full.webp`   full character (transparent)
///   `assets/video/tutor_<id>.mp4`    short looping clip of the tutor (muted) + _poster.jpg
///   `assets/icons3d/<name>.webp`     glossy 3D icons (streak, xp, trophy, lessons…)
///   `assets/illus/<name>.webp`       3D illustrations (phone_otp, progress, vocabulary…)
///   `assets/photos/<name>.webp`      lifestyle photos (stages, goals, heroes) + mesh backgrounds
///   `assets/roleplay/<name>.webp`    square role-play artwork
class Media {
  static const tutorIds = {'ivora', 'meera', 'arjun', 'kabir', 'anaya'};
  static String tid(String id) => tutorIds.contains(id) ? id : 'ivora';
  static String portrait(String id) => 'assets/tutors/${tid(id)}.webp';
  static String full(String id) => 'assets/tutors/${tid(id)}_full.webp';
  static String tutorVideo(String id) => 'assets/video/tutor_${tid(id)}.mp4';
  static String tutorPoster(String id) => 'assets/video/tutor_${tid(id)}_poster.jpg';
  static const _iconAlias = {'mic': 'pronunciation', 'star': 'premium', 'award': 'certificate', 'book': 'lessons', 'words': 'vocabulary', 'calls': 'roleplay', 'invites': 'premium', 'challenges': 'target'};
  static String icon(String name) => 'assets/icons3d/${_iconAlias[name] ?? name}.webp';
  static String illus(String name) => 'assets/illus/$name.webp';
  static String photo(String name) => 'assets/photos/$name.webp';

  /// Artwork for role-play / scenario cards.
  static String scenario(String id) {
    switch (id) {
      case 'job_interview':
        return 'assets/roleplay/interview.webp';
      case 'office_meeting':
      case 'presentation':
      case 'phone_call':
        return 'assets/roleplay/office.webp';
      case 'introduce_yourself':
      case 'debate':
        return 'assets/roleplay/confident.webp';
      case 'shopping':
      case 'restaurant':
      case 'free_talk':
      case 'small_talk':
        return 'assets/roleplay/daily.webp';
      case 'travel_airport':
      case 'hotel':
        return photo('stage_listening');
      case 'doctor':
        return photo('goal_daily');
      default:
        return 'assets/roleplay/daily.webp';
    }
  }

  /// Hero photo for each course level.
  static String level(String levelId) => photo(const {
        'beginner': 'stage_speaking',
        'elementary': 'stage_listening',
        'intermediate': 'stage_interview',
        'advanced': 'stage_professional',
      }[levelId] ??
      'stage_speaking');

  /// Photo for each learning goal.
  static String goal(String goal) {
    final g = goal.toLowerCase();
    if (g.contains('interview')) return photo('goal_interview');
    if (g.contains('office') || g.contains('career')) return photo('onboarding_career');
    if (g.contains('confidence')) return photo('goal_confidence');
    if (g.contains('ielts') || g.contains('study')) return photo('stage_grammar');
    if (g.contains('travel')) return photo('dashboard_hero');
    return photo('goal_daily');
  }
}

/// A glossy 3D icon from the designer set.
class Icon3D extends StatelessWidget {
  final String name;
  final double size;
  const Icon3D(this.name, {super.key, this.size = 28});
  @override
  Widget build(BuildContext context) => Image.asset(
        Media.icon(name),
        width: size,
        height: size,
        fit: BoxFit.contain,
        filterQuality: FilterQuality.medium,
        errorBuilder: (_, __, ___) => SizedBox(width: size, height: size),
      );
}

/// A 3D illustration from the designer set.
class Illus extends StatelessWidget {
  final String name;
  final double? width, height;
  const Illus(this.name, {super.key, this.width, this.height});
  @override
  Widget build(BuildContext context) => Image.asset(
        Media.illus(name),
        width: width,
        height: height,
        fit: BoxFit.contain,
        filterQuality: FilterQuality.medium,
        errorBuilder: (_, __, ___) => SizedBox(width: width, height: height),
      );
}

/// A rounded photo with an optional dark gradient at the bottom (for text on top).
class PhotoCard extends StatelessWidget {
  final String asset;
  final double height;
  final double radius;
  final Widget? child;
  final Alignment alignment;
  final bool shade;
  const PhotoCard({
    super.key,
    required this.asset,
    this.height = 160,
    this.radius = 24,
    this.child,
    this.alignment = Alignment.center,
    this.shade = true,
  });
  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(radius),
        child: SizedBox(
          height: height,
          width: double.infinity,
          child: Stack(fit: StackFit.expand, children: [
            Image.asset(asset, fit: BoxFit.cover, alignment: alignment, errorBuilder: (_, __, ___) => Container(color: IvoraColors.mist)),
            if (shade)
              const DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [Color(0x00000000), Color(0x0F000000), Color(0xB3141632)],
                    stops: [0, .45, 1],
                  ),
                ),
              ),
            if (child != null) child!,
          ]),
        ),
      );
}

/// A muted, looping video from assets. Shows [poster] until the first frame is ready (and if video fails).
class LoopVideo extends StatefulWidget {
  final String asset;
  final String? poster;
  final BoxFit fit;
  final Alignment alignment;
  const LoopVideo({super.key, required this.asset, this.poster, this.fit = BoxFit.cover, this.alignment = Alignment.center});
  @override
  State<LoopVideo> createState() => _LoopVideoState();
}

class _LoopVideoState extends State<LoopVideo> {
  VideoPlayerController? _c;
  bool _ready = false;

  @override
  void initState() {
    super.initState();
    _init();
  }

  @override
  void didUpdateWidget(covariant LoopVideo old) {
    super.didUpdateWidget(old);
    if (old.asset != widget.asset) {
      _c?.dispose();
      _c = null;
      _ready = false;
      _init();
    }
  }

  Future<void> _init() async {
    final c = VideoPlayerController.asset(widget.asset, videoPlayerOptions: VideoPlayerOptions(mixWithOthers: true));
    _c = c;
    try {
      await c.initialize();
      await c.setVolume(0);
      await c.setLooping(true);
      await c.play();
      if (mounted && _c == c) setState(() => _ready = true);
    } catch (_) {
      // Keep showing the poster
    }
  }

  @override
  void dispose() {
    _c?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = _c;
    final poster = widget.poster == null
        ? Container(color: IvoraColors.mist)
        : Image.asset(widget.poster!, fit: widget.fit, alignment: widget.alignment, errorBuilder: (_, __, ___) => Container(color: IvoraColors.mist));
    return Stack(fit: StackFit.expand, children: [
      poster,
      if (_ready && c != null)
        FittedBox(
          fit: widget.fit,
          alignment: widget.alignment,
          clipBehavior: Clip.hardEdge,
          child: SizedBox(width: c.value.size.width, height: c.value.size.height, child: VideoPlayer(c)),
        ),
    ]);
  }
}

/// The tutor, alive: a looping clip of the character in a rounded frame (portrait image as fallback).
class TutorVideo extends StatelessWidget {
  final String tutorId;
  final double width, height;
  final double radius;
  const TutorVideo({super.key, required this.tutorId, this.width = 120, this.height = 160, this.radius = 22});
  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(radius),
        child: SizedBox(
          width: width,
          height: height,
          child: LoopVideo(
            key: ValueKey(tutorId),
            asset: Media.tutorVideo(tutorId),
            poster: Media.tutorPoster(tutorId),
            alignment: const Alignment(0, -.55),
          ),
        ),
      );
}

/// Soft mesh background from the designer set.
class MeshBackground extends StatelessWidget {
  final Widget child;
  final double opacity;
  const MeshBackground({super.key, required this.child, this.opacity = .55});
  @override
  Widget build(BuildContext context) => Stack(children: [
        Positioned.fill(child: Container(color: IvoraColors.paper)),
        Positioned.fill(
          child: Opacity(
            opacity: opacity,
            child: Image.asset(Media.photo('bg_mesh_light'), fit: BoxFit.cover, errorBuilder: (_, __, ___) => const SizedBox()),
          ),
        ),
        child,
      ]);
}
