import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'certificates_screen.dart';
import 'lesson_screen.dart';
import 'placement_screen.dart';

/// The course path: levels → units → lessons, unlocking one by one.
class LearnScreen extends StatefulWidget {
  const LearnScreen({super.key});
  @override
  State<LearnScreen> createState() => LearnScreenState();
}

class LearnScreenState extends State<LearnScreen> {
  LearnPath? _path;
  String? _error;
  String? _openLevel;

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
        _openLevel ??= p.levels.firstWhere((l) => l.current, orElse: () => p.levels.first).id;
      });
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  Future<void> _openLesson(LessonNode l) async {
    if (l.locked) {
      showSnack(context, 'Finish the lesson before this one to unlock it.');
      return;
    }
    await Navigator.push(context, MaterialPageRoute(builder: (_) => LessonScreen(lessonId: l.id)));
    reload();
    if (mounted) context.read<AppState>().refreshMe().catchError((_) {});
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final u = context.watch<AppState>().user!;
    final p = _path;
    return SafeArea(
      child: RefreshIndicator(
        color: IvoraColors.blue,
        onRefresh: reload,
        child: ListView(padding: const EdgeInsets.fromLTRB(20, 16, 20, 28), children: [
          Row(children: [
            Expanded(child: Text('Learn', style: t.headlineMedium)),
            TextButton.icon(
              onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const CertificatesScreen())),
              icon: const Icon(Icons.workspace_premium_rounded),
              label: Text('${u.certificates}'),
            ),
          ]),
          Text('${u.lessonsCompleted} lessons done  ·  Level: ${u.level[0].toUpperCase()}${u.level.substring(1)}', style: t.bodySmall),
          const SizedBox(height: 18),
          if (!u.placementDone)
            Panel(
              onTap: () async {
                await Navigator.push(context, MaterialPageRoute(builder: (_) => const PlacementScreen()));
                _openLevel = null;
                reload();
              },
              child: Row(children: [
                const Icon(Icons.explore_rounded, color: IvoraColors.blue, size: 30),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('Find your level', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                    Text('A 3-minute test so Ivora starts you in the right place', style: t.bodySmall),
                  ]),
                ),
                const Icon(Icons.chevron_right_rounded, color: IvoraColors.slate),
              ]),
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
              const SizedBox(height: 16),
              _NextCard(next: p.next!, onTap: () => _openLesson(_find(p, p.next!.id)!)),
            ],
            const SizedBox(height: 24),
            ...p.levels.map((lv) => _level(lv)),
          ],
        ]),
      ),
    );
  }

  LessonNode? _find(LearnPath p, String id) {
    for (final lv in p.levels) {
      for (final u in lv.units) {
        for (final l in u.lessons) {
          if (l.id == id) return l;
        }
      }
    }
    return null;
  }

  Widget _level(LevelNode lv) {
    final t = Theme.of(context).textTheme;
    final open = _openLevel == lv.id;
    final done = lv.units.fold<int>(0, (s, u) => s + u.done);
    final total = lv.units.fold<int>(0, (s, u) => s + u.total);
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: () => setState(() => _openLevel = open ? null : lv.id),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 10),
            child: Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    Text(lv.title, style: t.titleLarge),
                    if (lv.current) ...[
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                        decoration: BoxDecoration(gradient: IvoraColors.brand, borderRadius: BorderRadius.circular(20)),
                        child: const Text('Your level', style: TextStyle(color: Colors.white, fontSize: 11.5, fontWeight: FontWeight.w600)),
                      ),
                    ],
                  ]),
                  Text('${lv.subtitle}  ·  $done/$total', style: t.bodySmall),
                ]),
              ),
              Icon(open ? Icons.expand_less_rounded : Icons.expand_more_rounded, color: IvoraColors.slate),
            ]),
          ),
        ),
        if (open) ...lv.units.map(_unit),
        const Divider(),
      ]),
    );
  }

  Widget _unit(UnitNode u) {
    final t = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(top: 6, bottom: 14),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Text(u.emoji, style: const TextStyle(fontSize: 22)),
          const SizedBox(width: 10),
          Expanded(child: Text(u.title, style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600))),
          if (u.certificateCode != null)
            const Icon(Icons.workspace_premium_rounded, color: IvoraColors.amber)
          else
            Text('${u.done}/${u.total}', style: t.bodySmall),
        ]),
        const SizedBox(height: 8),
        // The path: a line of lesson nodes
        ...List.generate(u.lessons.length, (i) {
          final l = u.lessons[i];
          final last = i == u.lessons.length - 1;
          return IntrinsicHeight(
            child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              SizedBox(
                width: 44,
                child: Column(children: [
                  _node(l),
                  if (!last)
                    Expanded(
                      child: Container(width: 3, color: l.done ? IvoraColors.blue : IvoraColors.mistDeep),
                    ),
                ]),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: InkWell(
                  borderRadius: BorderRadius.circular(14),
                  onTap: () => _openLesson(l),
                  child: Padding(
                    padding: const EdgeInsets.only(top: 6, bottom: 18),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text('${l.emoji}  ${l.title}',
                          style: t.titleMedium?.copyWith(color: l.locked ? IvoraColors.slate : IvoraColors.ink)),
                      Text(l.done ? 'Best score ${l.bestScore}%' : l.goal, style: t.bodySmall),
                    ]),
                  ),
                ),
              ),
            ]),
          );
        }),
      ]),
    );
  }

  Widget _node(LessonNode l) {
    if (l.done) {
      return Container(
        width: 36,
        height: 36,
        decoration: const BoxDecoration(shape: BoxShape.circle, gradient: IvoraColors.brandDiagonal),
        child: const Icon(Icons.check_rounded, color: Colors.white, size: 20),
      );
    }
    if (l.locked) {
      return Container(
        width: 36,
        height: 36,
        decoration: const BoxDecoration(shape: BoxShape.circle, color: IvoraColors.mist),
        child: const Icon(Icons.lock_rounded, color: IvoraColors.slate, size: 17),
      );
    }
    return Container(
      width: 36,
      height: 36,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: IvoraColors.paper,
        border: Border.all(color: IvoraColors.blue, width: 3),
      ),
      child: const Icon(Icons.play_arrow_rounded, color: IvoraColors.blue, size: 20),
    );
  }
}

class _NextCard extends StatelessWidget {
  final NextLesson next;
  final VoidCallback onTap;
  const _NextCard({required this.next, required this.onTap});
  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Container(
      decoration: BoxDecoration(gradient: IvoraColors.brand, borderRadius: BorderRadius.circular(22)),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: BorderRadius.circular(22),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Row(children: [
              Text(next.emoji, style: const TextStyle(fontSize: 40)),
              const SizedBox(width: 16),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('Up next', style: t.bodySmall?.copyWith(color: Colors.white.withValues(alpha: .85))),
                  Text(next.title, style: t.titleLarge?.copyWith(color: Colors.white)),
                  Text('${next.levelTitle}  ·  ${next.unitTitle}', style: t.bodySmall?.copyWith(color: Colors.white.withValues(alpha: .85))),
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
