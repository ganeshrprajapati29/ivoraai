import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/media.dart';
import 'call_screen.dart';
import 'chat_screen.dart';
import 'quiz_screen.dart';
import 'vocab_screen.dart';
import 'certificates_screen.dart';
import 'lesson_screen.dart';
import 'placement_screen.dart';

/// The course as a city map: each unit is a neighbourhood, each lesson a stop at a real-life place.
class LearnScreen extends StatefulWidget {
  const LearnScreen({super.key});
  @override
  State<LearnScreen> createState() => LearnScreenState();
}

class LearnScreenState extends State<LearnScreen> {
  LearnPath? _path;
  String? _error;
  String? _level;

  @override
  void initState() {
    super.initState();
    reload();
  }

  Future<void> reload() async {
    try {
      final j = await context.read<AppState>().api.get('/api/learn');
      if (!mounted) return;
      final p = LearnPath.fromJson(j);
      setState(() {
        _path = p;
        _error = null;
        _level ??= p.levels.firstWhere((l) => l.current, orElse: () => p.levels.first).id;
      });
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  Future<void> _afterLesson(Future<void> f) async {
    await f;
    await reload();
    if (mounted) {
      final s = context.read<AppState>();
      s.refreshMe().catchError((_) {});
      s.refreshHome();
    }
  }

  void _open(LessonNode l, UnitNode u) {
    if (l.locked) {
      showSnack(context, 'Finish the stop before this one to unlock ${l.place}.');
      return;
    }
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
      builder: (c) => _StopSheet(
        lesson: l,
        unit: u,
        onLesson: () {
          Navigator.pop(c);
          _afterLesson(Navigator.push(context, MaterialPageRoute(builder: (_) => LessonScreen(lessonId: l.id))));
        },
        onVideo: () {
          Navigator.pop(c);
          _afterLesson(startLessonCall(context, l.id));
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final u = context.watch<AppState>().user!;
    final p = _path;
    final level = p?.levels.where((l) => l.id == _level).firstOrNull;
    return SafeArea(
      child: RefreshIndicator(
        color: IvoraColors.blue,
        onRefresh: reload,
        child: ListView(padding: const EdgeInsets.fromLTRB(20, 16, 20, 28), children: [
          Row(children: [
            Expanded(child: Text('Learn', style: t.headlineMedium)),
            TextButton.icon(
              onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const CertificatesScreen())),
              icon: const Icon3D('certificate', size: 24),
              label: Text('${u.certificates}'),
            ),
          ]),
          Text('Walk through the city, one real-life place at a time.', style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
          const SizedBox(height: 14),
          Row(children: [
            if (context.read<AppState>().feature('chat'))
              Expanded(
                child: _MiniTile(
                  icon: 'translate',
                  title: 'Chat',
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ChatHomeScreen())),
                ),
              ),
            if (context.read<AppState>().feature('quiz')) ...[
              const SizedBox(width: 8),
              Expanded(
                child: _MiniTile(
                  icon: 'target',
                  title: 'Quiz',
                  onTap: () async {
                    await Navigator.push(context, MaterialPageRoute(builder: (_) => const QuizZoneScreen()));
                    reload();
                  },
                ),
              ),
            ],
            const SizedBox(width: 8),
            Expanded(
              child: _MiniTile(
                icon: 'vocabulary',
                title: 'My words',
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const VocabScreen())),
              ),
            ),
          ]),
          const SizedBox(height: 14),
          if (!u.placementDone)
            Padding(
              padding: const EdgeInsets.only(bottom: 14),
              child: Panel(
                onTap: () async {
                  await Navigator.push(context, MaterialPageRoute(builder: (_) => const PlacementScreen()));
                  _level = null;
                  reload();
                },
                child: Row(children: [
                  const Illus('assessment', height: 52),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text('Find your level', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                      Text('A 3-minute test so you start in the right place', style: t.bodySmall),
                    ]),
                  ),
                  const Icon(Icons.chevron_right_rounded, color: IvoraColors.slate),
                ]),
              ),
            ),
          if (p == null)
            Padding(
              padding: const EdgeInsets.all(40),
              child: Center(
                child: _error != null
                    ? Column(children: [
                        Text(_error!, textAlign: TextAlign.center),
                        TextButton(onPressed: reload, child: const Text('Try again')),
                      ])
                    : const CircularProgressIndicator(),
              ),
            )
          else ...[
            if (p.next != null) ...[
              _NextCard(
                next: p.next!,
                onTap: () {
                  final hit = _find(p, p.next!.id);
                  if (hit != null) _open(hit.$1, hit.$2);
                },
              ),
              const SizedBox(height: 18),
            ],
            SizedBox(
              height: 40,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: p.levels.length,
                separatorBuilder: (_, __) => const SizedBox(width: 8),
                itemBuilder: (_, i) {
                  final lv = p.levels[i];
                  final done = lv.units.fold<int>(0, (s, x) => s + x.done);
                  final total = lv.units.fold<int>(0, (s, x) => s + x.total);
                  return ChoiceChip(
                    label: Text('${lv.title}${lv.current ? ' ★' : ''}  $done/$total'),
                    selected: _level == lv.id,
                    onSelected: (_) => setState(() => _level = lv.id),
                  );
                },
              ),
            ),
            if (level != null) ...[
              const SizedBox(height: 12),
              PhotoCard(
                asset: Media.level(level.id),
                height: 150,
                alignment: const Alignment(0, -.3),
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.end, children: [
                    Text(level.title, style: t.headlineMedium?.copyWith(color: Colors.white)),
                    Text(level.subtitle, maxLines: 2, overflow: TextOverflow.ellipsis, style: t.bodyMedium?.copyWith(color: Colors.white.withValues(alpha: .9))),
                  ]),
                ),
              ),
              const SizedBox(height: 18),
              for (var i = 0; i < level.units.length; i++) _area(level.units[i], i),
            ],
          ],
        ]),
      ),
    );
  }

  (LessonNode, UnitNode)? _find(LearnPath p, String id) {
    for (final lv in p.levels) {
      for (final u in lv.units) {
        for (final l in u.lessons) {
          if (l.id == id) return (l, u);
        }
      }
    }
    return null;
  }

  Widget _area(UnitNode u, int index) {
    final t = Theme.of(context).textTheme;
    final nextId = _path?.next?.id;
    return Padding(
      padding: const EdgeInsets.only(bottom: 22),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
            decoration: BoxDecoration(color: IvoraColors.ink, borderRadius: BorderRadius.circular(20)),
            child: Text('📍 ${u.area}', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600, fontSize: 12.5)),
          ),
          const Spacer(),
          if (u.certificateCode != null)
            const Row(children: [
              Icon(Icons.workspace_premium_rounded, color: IvoraColors.amber, size: 20),
              SizedBox(width: 4),
              Text('Certified', style: TextStyle(color: IvoraColors.amber, fontWeight: FontWeight.w600, fontSize: 13)),
            ])
          else
            Text('${u.done}/${u.total} stops', style: t.bodySmall),
        ]),
        const SizedBox(height: 8),
        Text('${u.emoji}  ${u.title}', style: t.titleLarge),
        const SizedBox(height: 4),
        ClipRRect(
          borderRadius: BorderRadius.circular(6),
          child: LinearProgressIndicator(
            value: u.total == 0 ? 0 : u.done / u.total,
            minHeight: 6,
            backgroundColor: IvoraColors.mistDeep,
          ),
        ),
        const SizedBox(height: 10),
        _CityMap(unit: u, seed: index, nextId: nextId, onTap: (l) => _open(l, u)),
        if (u.certificateCode == null && u.done < u.total)
          Row(children: [
            const Icon(Icons.workspace_premium_outlined, size: 18, color: IvoraColors.slate),
            const SizedBox(width: 6),
            Expanded(child: Text('Finish all ${u.total} stops to earn a certificate', style: t.bodySmall)),
          ]),
      ]),
    );
  }
}

/// A winding road with stops. Done stops are filled, the next one glows, locked ones are grey.
class _CityMap extends StatelessWidget {
  final UnitNode unit;
  final int seed;
  final String? nextId;
  final ValueChanged<LessonNode> onTap;
  const _CityMap({required this.unit, required this.seed, required this.nextId, required this.onTap});

  static const _rowH = 118.0;
  static const _stop = 62.0;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(builder: (_, c) {
      final w = c.maxWidth;
      final n = unit.lessons.length;
      final h = n * _rowH + 20;
      final xs = List.generate(n, (i) => (i + seed).isEven ? w * .2 : w * .8);
      final pts = List.generate(n, (i) => Offset(xs[i], 20 + i * _rowH + _stop / 2));
      return Container(
        height: h,
        margin: const EdgeInsets.only(bottom: 12),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(26),
          gradient: const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xFFF2F6FF), Color(0xFFF8F1FF)],
          ),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(26),
          child: Stack(children: [
            Positioned.fill(child: CustomPaint(painter: _MapPainter(pts: pts, unit: unit, seed: seed))),
            for (var i = 0; i < n; i++) ..._stopWidgets(context, unit.lessons[i], pts[i], w),
          ]),
        ),
      );
    });
  }

  List<Widget> _stopWidgets(BuildContext context, LessonNode l, Offset p, double w) {
    final isNext = l.id == nextId;
    final left = p.dx < w / 2;
    final labelW = w - _stop - 56;
    return [
      Positioned(
        left: p.dx - _stop / 2,
        top: p.dy - _stop / 2,
        child: GestureDetector(onTap: () => onTap(l), child: _Stop(lesson: l, isNext: isNext, size: _stop)),
      ),
      Positioned(
        top: p.dy - 28,
        left: left ? p.dx + _stop / 2 + 12 : null,
        right: left ? null : (w - p.dx) + _stop / 2 + 12,
        width: math.min(labelW, 210),
        child: GestureDetector(
          onTap: () => onTap(l),
          child: Container(
            padding: const EdgeInsets.fromLTRB(12, 8, 12, 9),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: l.locked ? .6 : .95),
              borderRadius: BorderRadius.circular(14),
              boxShadow: l.locked ? null : [BoxShadow(color: IvoraColors.ink.withValues(alpha: .06), blurRadius: 10, offset: const Offset(0, 4))],
            ),
            child: Column(crossAxisAlignment: left ? CrossAxisAlignment.start : CrossAxisAlignment.end, mainAxisSize: MainAxisSize.min, children: [
              Text(l.place,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14, color: l.locked ? IvoraColors.slate : IvoraColors.ink)),
              Text(l.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12, color: IvoraColors.slate)),
              if (l.done)
                Text('Best ${l.bestScore}%', style: TextStyle(fontSize: 11.5, color: scoreColor(l.bestScore), fontWeight: FontWeight.w600))
              else if (isNext)
                const Text('Start here →', style: TextStyle(fontSize: 11.5, color: IvoraColors.blue, fontWeight: FontWeight.w600)),
            ]),
          ),
        ),
      ),
    ];
  }
}

class _Stop extends StatefulWidget {
  final LessonNode lesson;
  final bool isNext;
  final double size;
  const _Stop({required this.lesson, required this.isNext, required this.size});
  @override
  State<_Stop> createState() => _StopState();
}

class _StopState extends State<_Stop> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1500));

  @override
  void initState() {
    super.initState();
    if (widget.isNext) _c.repeat();
  }

  @override
  void didUpdateWidget(covariant _Stop old) {
    super.didUpdateWidget(old);
    if (widget.isNext && !_c.isAnimating) _c.repeat();
    if (!widget.isNext && _c.isAnimating) _c.stop();
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = widget.lesson;
    final s = widget.size;
    final core = Container(
      width: s,
      height: s,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: l.done ? IvoraColors.brandDiagonal : null,
        color: l.done ? null : (l.locked ? const Color(0xFFE6E8F3) : Colors.white),
        border: l.done ? null : Border.all(color: l.locked ? const Color(0xFFD3D6E6) : IvoraColors.blue, width: 3),
        boxShadow: l.locked ? null : [BoxShadow(color: IvoraColors.blue.withValues(alpha: .25), blurRadius: 14, offset: const Offset(0, 6))],
      ),
      child: l.locked
          ? const Icon(Icons.lock_rounded, color: Color(0xFFA3A7C2), size: 22)
          : Stack(alignment: Alignment.center, clipBehavior: Clip.none, children: [
              Text(l.emoji, style: const TextStyle(fontSize: 26)),
              if (l.done)
                Positioned(
                  right: -8,
                  bottom: -8,
                  child: Container(
                    width: 22,
                    height: 22,
                    decoration: BoxDecoration(shape: BoxShape.circle, color: Colors.white, border: Border.all(color: IvoraColors.green, width: 2)),
                    child: const Icon(Icons.check_rounded, size: 13, color: IvoraColors.green),
                  ),
                ),
            ]),
    );
    if (!widget.isNext) return core;
    return AnimatedBuilder(
      animation: _c,
      builder: (_, child) => Stack(alignment: Alignment.center, clipBehavior: Clip.none, children: [
        Container(
          width: s + 26 * _c.value,
          height: s + 26 * _c.value,
          decoration: BoxDecoration(shape: BoxShape.circle, color: IvoraColors.blue.withValues(alpha: .25 * (1 - _c.value))),
        ),
        child!,
      ]),
      child: core,
    );
  }
}

class _MapPainter extends CustomPainter {
  final List<Offset> pts;
  final UnitNode unit;
  final int seed;
  _MapPainter({required this.pts, required this.unit, required this.seed});

  @override
  void paint(Canvas canvas, Size size) {
    // Soft "blocks" of the neighbourhood
    final rnd = math.Random(unit.id.hashCode + seed);
    const tints = [Color(0x1A22C8FF), Color(0x148B1CFF), Color(0x1A19B37D), Color(0x14F5A524)];
    for (var i = 0; i < 7; i++) {
      final r = 30.0 + rnd.nextDouble() * 50;
      canvas.drawCircle(
        Offset(rnd.nextDouble() * size.width, rnd.nextDouble() * size.height),
        r,
        Paint()..color = tints[i % tints.length],
      );
    }
    if (pts.length < 2) return;
    final road = Path()..moveTo(pts.first.dx, pts.first.dy);
    for (var i = 1; i < pts.length; i++) {
      final a = pts[i - 1], b = pts[i];
      final my = (a.dy + b.dy) / 2;
      road.cubicTo(a.dx, my, b.dx, my, b.dx, b.dy);
    }
    // Road body
    canvas.drawPath(
      road,
      Paint()
        ..color = Colors.white
        ..style = PaintingStyle.stroke
        ..strokeWidth = 22
        ..strokeCap = StrokeCap.round,
    );
    // Done part of the road in brand colour, the rest dashed
    final doneCount = unit.lessons.where((l) => l.done).length;
    final metrics = road.computeMetrics().toList();
    if (metrics.isEmpty) return;
    final m = metrics.first;
    final segLen = m.length / (pts.length - 1);
    final doneLen = (doneCount.clamp(0, pts.length - 1)) * segLen;
    if (doneLen > 0) {
      canvas.drawPath(
        m.extractPath(0, doneLen),
        Paint()
          ..shader = IvoraColors.brand.createShader(Offset.zero & size)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 6
          ..strokeCap = StrokeCap.round,
      );
    }
    final dash = Paint()
      ..color = const Color(0xFFB8C1FF)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round;
    for (var d = doneLen; d < m.length; d += 14) {
      canvas.drawPath(m.extractPath(d, math.min(d + 7, m.length)), dash);
    }
  }

  @override
  bool shouldRepaint(covariant _MapPainter old) => old.unit != unit || old.pts.length != pts.length;
}

class _StopSheet extends StatelessWidget {
  final LessonNode lesson;
  final UnitNode unit;
  final VoidCallback onLesson, onVideo;
  const _StopSheet({required this.lesson, required this.unit, required this.onLesson, required this.onVideo});
  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(24, 12, 24, 20),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Center(
            child: Container(width: 40, height: 4, decoration: BoxDecoration(color: IvoraColors.line, borderRadius: BorderRadius.circular(4))),
          ),
          const SizedBox(height: 18),
          Row(children: [
            Container(
              width: 64,
              height: 64,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: IvoraColors.mist, borderRadius: BorderRadius.circular(20)),
              child: Text(lesson.emoji, style: const TextStyle(fontSize: 32)),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('📍 ${lesson.place} · ${unit.area}', style: t.bodySmall),
                Text(lesson.title, style: t.titleLarge),
              ]),
            ),
          ]),
          const SizedBox(height: 16),
          _line(Icons.flag_rounded, 'Goal', lesson.goal),
          if (lesson.grammar.isNotEmpty) _line(Icons.auto_fix_high_rounded, 'Grammar', lesson.grammar),
          _line(Icons.timer_outlined, 'Time', 'About 8 minutes · speak, listen, quiz'),
          if (lesson.done) _line(Icons.emoji_events_outlined, 'Best score', '${lesson.bestScore}%'),
          const SizedBox(height: 20),
          PrimaryButton(label: lesson.done ? 'Practise again' : 'Start lesson', icon: Icons.play_arrow_rounded, onPressed: onLesson),
          const SizedBox(height: 10),
          SecondaryButton(label: '🎥  Learn it on a video call', onPressed: onVideo),
        ]),
      ),
    );
  }

  Widget _line(IconData i, String label, String v) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon(i, size: 19, color: IvoraColors.blue),
          const SizedBox(width: 10),
          SizedBox(width: 78, child: Text(label, style: const TextStyle(color: IvoraColors.slate, fontSize: 14))),
          Expanded(child: Text(v, style: const TextStyle(fontSize: 14.5))),
        ]),
      );
}

class _NextCard extends StatelessWidget {
  final NextLesson next;
  final VoidCallback onTap;
  const _NextCard({required this.next, required this.onTap});
  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Container(
      decoration: BoxDecoration(
        gradient: IvoraColors.brand,
        borderRadius: BorderRadius.circular(24),
        boxShadow: [BoxShadow(color: IvoraColors.blue.withValues(alpha: .25), blurRadius: 20, offset: const Offset(0, 10))],
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: BorderRadius.circular(24),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Row(children: [
              Container(
                width: 58,
                height: 58,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: Colors.white.withValues(alpha: .2), borderRadius: BorderRadius.circular(18)),
                child: Text(next.emoji, style: const TextStyle(fontSize: 30)),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('Up next${next.place.isEmpty ? '' : ' · ${next.place}'}',
                      style: t.bodySmall?.copyWith(color: Colors.white.withValues(alpha: .9))),
                  Text(next.title, style: t.titleLarge?.copyWith(color: Colors.white)),
                  Text('${next.levelTitle} · ${next.unitTitle}', style: t.bodySmall?.copyWith(color: Colors.white.withValues(alpha: .85))),
                ]),
              ),
              Container(
                width: 46,
                height: 46,
                decoration: const BoxDecoration(shape: BoxShape.circle, color: Colors.white),
                child: const Icon(Icons.play_arrow_rounded, color: IvoraColors.blue, size: 28),
              ),
            ]),
          ),
        ),
      ),
    );
  }
}


class _MiniTile extends StatelessWidget {
  final String icon, title;
  final VoidCallback onTap;
  const _MiniTile({required this.icon, required this.title, required this.onTap});
  @override
  Widget build(BuildContext context) => Panel(
        color: IvoraColors.paper,
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 12),
        onTap: onTap,
        child: Column(children: [
          Icon3D(icon, size: 34),
          const SizedBox(height: 6),
          Text(title, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13), maxLines: 1, overflow: TextOverflow.ellipsis),
        ]),
      );
}
