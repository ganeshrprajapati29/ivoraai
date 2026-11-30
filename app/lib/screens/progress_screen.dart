import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../theme.dart';
import '../widgets/media.dart';
import '../widgets/common.dart';
import 'feedback_screen.dart';
import 'leaderboard_screen.dart';
import 'vocab_screen.dart';
import '../widgets/progress_widgets.dart';

class ProgressScreen extends StatefulWidget {
  const ProgressScreen({super.key});
  @override
  State<ProgressScreen> createState() => _ProgressScreenState();
}

class _ProgressScreenState extends State<ProgressScreen> {
  ProgressData? _p;
  Leaderboard? _board;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final api = context.read<AppState>().api;
      final hasCity = context.read<AppState>().user?.city != null;
      final j = await api.get('/api/progress');
      if (mounted) setState(() => _p = ProgressData.fromJson(j));
      final b = await api.get('/api/leaderboard?scope=${hasCity ? 'city' : 'india'}');
      if (mounted) setState(() => _board = Leaderboard.fromJson(b));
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
          Row(children: [
            Expanded(child: Text('Your progress', style: t.headlineMedium)),
            const Illus('progress', height: 64),
          ]),
          const SizedBox(height: 16),
          Row(children: [
            Expanded(child: _big('streak', '${u.streak}', 'day streak')),
            Expanded(child: _big('minutes', '${u.totalMinutes}', 'minutes spoken')),
            Expanded(child: _big('xp', '${u.xp}', 'XP')),
          ]),
          const SizedBox(height: 24),
          if (p == null)
            Padding(
              padding: const EdgeInsets.all(40),
              child: Center(child: _error != null ? Text(_error!) : const CircularProgressIndicator()),
            )
          else ...[
            if (p.confidence != null) ...[
              Panel(child: ConfidenceMeter(c: p.confidence!)),
              const SizedBox(height: 14),
            ],
            if (_board != null && context.read<AppState>().feature('leaderboard')) ...[
              _boardCard(_board!),
              const SizedBox(height: 14),
            ],
            Panel(
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const VocabScreen())),
              child: Row(children: [
                const Icon3D('vocabulary', size: 36),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('My words', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                    Text('${p.vocabTotal} saved · ${p.vocabMastered} mastered', style: t.bodySmall),
                  ]),
                ),
                const Icon(Icons.chevron_right_rounded, color: IvoraColors.slate),
              ]),
            ),
            const SizedBox(height: 14),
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
            if (p.trend.length >= 2) ...[
              const SizedBox(height: 26),
              Text('Your score over time', style: t.titleLarge),
              Text('Last ${p.trend.length} calls', style: t.bodySmall),
              const SizedBox(height: 12),
              SizedBox(height: 120, child: TrendLine(values: p.trend)),
            ],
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

  Widget _boardCard(Leaderboard b) {
    final t = Theme.of(context).textTheme;
    return Panel(
      onTap: () async {
        await Navigator.push(context, MaterialPageRoute(builder: (_) => const LeaderboardScreen()));
        _load();
      },
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          const Icon3D('trophy', size: 28),
          const SizedBox(width: 10),
          Expanded(
            child: Text(b.scope == 'city' && b.city != null ? 'This week in ${b.city}' : 'This week in India',
                style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
          ),
          Text(b.myRank == null ? 'Not ranked' : '#${b.myRank}',
              style: t.titleMedium?.copyWith(color: IvoraColors.blue, fontWeight: FontWeight.w600)),
          const Icon(Icons.chevron_right_rounded, color: IvoraColors.slate),
        ]),
        const SizedBox(height: 10),
        ...b.rows.take(3).map((r) => Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Row(children: [
                SizedBox(width: 26, child: Text(['🥇', '🥈', '🥉'][r.rank - 1])),
                Expanded(child: Text(r.me ? '${r.name} (you)' : r.name, style: t.bodyMedium)),
                Text('${r.xp} XP', style: t.bodySmall),
              ]),
            )),
        if (b.rows.isEmpty) Text('Earn XP this week to top the board!', style: t.bodySmall),
        Text('${b.daysLeft} day${b.daysLeft == 1 ? '' : 's'} left · resets Monday', style: t.bodySmall),
      ]),
    );
  }

  Widget _big(String icon, String v, String l) => Column(children: [
        Icon3D(icon, size: 40),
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
