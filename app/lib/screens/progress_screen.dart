import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'feedback_screen.dart';

class ProgressScreen extends StatefulWidget {
  const ProgressScreen({super.key});
  @override
  State<ProgressScreen> createState() => _ProgressScreenState();
}

class _ProgressScreenState extends State<ProgressScreen> {
  ProgressData? _p;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final j = await context.read<AppState>().api.get('/api/progress');
      if (mounted) setState(() => _p = ProgressData.fromJson(j));
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final u = s.user!;
    final t = Theme.of(context).textTheme;
    final p = _p;
    final titles = {for (final sc in s.scenarios) sc.id: '${sc.emoji}  ${sc.title}'};

    return SafeArea(
      child: RefreshIndicator(
        color: IvoraColors.blue,
        onRefresh: _load,
        child: ListView(padding: const EdgeInsets.fromLTRB(20, 16, 20, 28), children: [
          Text('Your progress', style: t.headlineMedium),
          const SizedBox(height: 20),
          Row(children: [
            Expanded(child: _big(Icons.local_fire_department_rounded, IvoraColors.amber, '${u.streak}', 'day streak')),
            Expanded(child: _big(Icons.schedule_rounded, IvoraColors.cyan, '${u.totalMinutes}', 'minutes spoken')),
            Expanded(child: _big(Icons.bolt_rounded, IvoraColors.violet, '${u.xp}', 'XP')),
          ]),
          const SizedBox(height: 24),
          if (p == null)
            Padding(
              padding: const EdgeInsets.all(40),
              child: Center(child: _error != null ? Text(_error!) : const CircularProgressIndicator()),
            )
          else ...[
            Panel(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('This week', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                Text('Goal: ${u.dailyGoalMinutes} min a day', style: t.bodySmall),
                const SizedBox(height: 16),
                SizedBox(height: 140, child: _WeekChart(week: p.week, goal: u.dailyGoalMinutes)),
              ]),
            ),
            const SizedBox(height: 26),
            Text('Your speaking scores', style: t.titleLarge),
            Text('Average of your recent calls', style: t.bodySmall),
            const SizedBox(height: 16),
            Row(mainAxisAlignment: MainAxisAlignment.spaceAround, children: [
              ScoreRing(score: p.averages['fluency'] ?? 0, size: 88, label: 'fluency', color: IvoraColors.cyan),
              ScoreRing(score: p.averages['grammar'] ?? 0, size: 88, label: 'grammar', color: IvoraColors.blue),
              ScoreRing(score: p.averages['vocabulary'] ?? 0, size: 88, label: 'vocabulary', color: IvoraColors.violet),
            ]),
            const SizedBox(height: 30),
            Text('Past calls', style: t.titleLarge),
            const SizedBox(height: 6),
            if (p.history.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 12),
                child: Text('Your calls will show up here. Start one from Home.',
                    style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
              ),
            ...p.history.map((h) => InkWell(
                  borderRadius: BorderRadius.circular(12),
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => FeedbackScreen(callId: h.id))),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    child: Row(children: [
                      Expanded(
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(h.title ?? titles[h.scenarioId] ?? 'Call', style: t.titleMedium),
                          Text('${DateFormat('d MMM, h:mm a').format(h.date)}  ·  ${h.minutes} min', style: t.bodySmall),
                        ]),
                      ),
                      Text('${h.score}', style: t.titleLarge?.copyWith(color: scoreColor(h.score))),
                      const SizedBox(width: 4),
                      const Icon(Icons.chevron_right_rounded, color: IvoraColors.slate),
                    ]),
                  ),
                )),
          ],
        ]),
      ),
    );
  }

  Widget _big(IconData icon, Color c, String v, String l) => Column(children: [
        Icon(icon, color: c, size: 26),
        const SizedBox(height: 4),
        Text(v, style: Theme.of(context).textTheme.headlineMedium),
        Text(l, style: Theme.of(context).textTheme.bodySmall),
      ]);
}

class _WeekChart extends StatelessWidget {
  final List<MapEntry<String, int>> week;
  final int goal;
  const _WeekChart({required this.week, required this.goal});

  @override
  Widget build(BuildContext context) {
    final maxV = [goal, ...week.map((e) => e.value)].reduce((a, b) => a > b ? a : b).clamp(1, 999);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: week.map((e) {
        final d = DateTime.tryParse(e.key) ?? DateTime.now();
        final hit = goal > 0 && e.value >= goal;
        return Expanded(
          child: Column(mainAxisAlignment: MainAxisAlignment.end, children: [
            Text(e.value > 0 ? '${e.value}' : '', style: const TextStyle(fontSize: 11, color: IvoraColors.slate)),
            const SizedBox(height: 4),
            Container(
              margin: const EdgeInsets.symmetric(horizontal: 7),
              height: 86 * (e.value / maxV) + 4,
              decoration: BoxDecoration(
                gradient: hit
                    ? const LinearGradient(
                        begin: Alignment.bottomCenter, end: Alignment.topCenter, colors: [IvoraColors.cyan, IvoraColors.violet])
                    : null,
                color: hit ? null : IvoraColors.mistDeep,
                borderRadius: BorderRadius.circular(8),
              ),
            ),
            const SizedBox(height: 6),
            Text(DateFormat('E').format(d).substring(0, 1), style: const TextStyle(color: IvoraColors.slate, fontSize: 12)),
          ]),
        );
      }).toList(),
    );
  }
}
