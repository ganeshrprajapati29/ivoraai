import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../config.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../theme.dart';
import '../widgets/media.dart';
import '../widgets/common.dart';

/// Weekly XP leaderboard — learners in your city, or all of India. Resets every Monday.
class LeaderboardScreen extends StatefulWidget {
  const LeaderboardScreen({super.key});
  @override
  State<LeaderboardScreen> createState() => _LeaderboardScreenState();
}

class _LeaderboardScreenState extends State<LeaderboardScreen> {
  String _scope = 'city';
  Leaderboard? _b;
  String? _error;

  @override
  void initState() {
    super.initState();
    final u = context.read<AppState>().user;
    if (u?.city == null) _scope = 'india';
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await context.read<AppState>().api.get('/api/leaderboard?scope=$_scope');
      if (mounted) setState(() => _b = Leaderboard.fromJson(r));
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  Future<void> _setCity() async {
    final city = await askCity(context);
    if (city == null || !mounted) return;
    await context.read<AppState>().updateProfile({'city': city});
    setState(() {
      _scope = 'city';
      _b = null;
    });
    _load();
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final u = context.watch<AppState>().user!;
    final b = _b;
    return Scaffold(
      appBar: AppBar(title: const Text('Leaderboard')),
      body: RefreshIndicator(
        color: IvoraColors.blue,
        onRefresh: _load,
        child: ListView(padding: const EdgeInsets.fromLTRB(20, 4, 20, 28), children: [
          Row(children: [
            ChoiceChip(
              label: Text(u.city ?? 'My city'),
              selected: _scope == 'city',
              onSelected: (_) {
                if (u.city == null) {
                  _setCity();
                  return;
                }
                setState(() {
                  _scope = 'city';
                  _b = null;
                });
                _load();
              },
            ),
            const SizedBox(width: 8),
            ChoiceChip(
              label: const Text('All India'),
              selected: _scope == 'india',
              onSelected: (_) {
                setState(() {
                  _scope = 'india';
                  _b = null;
                });
                _load();
              },
            ),
            const Spacer(),
            if (u.city != null) TextButton(onPressed: _setCity, child: const Text('Change city')),
          ]),
          const SizedBox(height: 16),
          if (b == null)
            Padding(
              padding: const EdgeInsets.all(40),
              child: Center(child: _error != null ? Text(_error!) : const CircularProgressIndicator()),
            )
          else ...[
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(gradient: IvoraColors.brandDiagonal, borderRadius: BorderRadius.circular(22)),
              child: Row(children: [
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('Your rank this week', style: TextStyle(color: Colors.white.withValues(alpha: .85), fontSize: 13)),
                  Text(b.myRank == null ? '—' : '#${b.myRank}',
                      style: const TextStyle(color: Colors.white, fontSize: 34, fontWeight: FontWeight.w600)),
                  Text(b.myRank == null ? 'Earn XP to join the board' : 'of ${b.total} learners',
                      style: TextStyle(color: Colors.white.withValues(alpha: .85), fontSize: 13)),
                ]),
                const Spacer(),
                const Icon3D('trophy', size: 64),
                const SizedBox(width: 10),
                Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
                  Text('${b.myXp} XP', style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w600)),
                  Text('${b.daysLeft} day${b.daysLeft == 1 ? '' : 's'} left', style: TextStyle(color: Colors.white.withValues(alpha: .85), fontSize: 13)),
                ]),
              ]),
            ),
            const SizedBox(height: 10),
            Text('Earn XP from calls, lessons and word revision. The board resets every Monday.', style: t.bodySmall),
            const SizedBox(height: 16),
            if (b.rows.length >= 3) _Podium(rows: b.rows.take(3).toList()),
            if (b.rows.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 30),
                child: Text('No one has earned XP yet this week. Be the first!',
                    textAlign: TextAlign.center, style: t.bodyLarge?.copyWith(color: IvoraColors.slate)),
              ),
            ...b.rows.skip(b.rows.length >= 3 ? 3 : 0).map((r) => LeaderTile(row: r)),
          ],
        ]),
      ),
    );
  }
}

class LeaderTile extends StatelessWidget {
  final LeaderRow row;
  const LeaderTile({super.key, required this.row});
  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: row.me ? IvoraColors.paper : IvoraColors.mist,
        borderRadius: BorderRadius.circular(16),
        border: row.me ? Border.all(color: IvoraColors.blue, width: 1.6) : null,
      ),
      child: Row(children: [
        SizedBox(width: 30, child: Text('${row.rank}', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600))),
        _Avatar(row: row, size: 36),
        const SizedBox(width: 12),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(row.me ? '${row.name} (you)' : row.name, style: t.titleMedium),
            if (row.city.isNotEmpty) Text(row.city, style: t.bodySmall),
          ]),
        ),
        Text('${row.xp} XP', style: t.titleMedium?.copyWith(color: IvoraColors.blue, fontWeight: FontWeight.w600)),
      ]),
    );
  }
}

class _Avatar extends StatelessWidget {
  final LeaderRow row;
  final double size;
  const _Avatar({required this.row, required this.size});
  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          gradient: IvoraColors.brandDiagonal,
          image: row.photoUrl == null ? null : DecorationImage(image: NetworkImage('${AppConfig.apiBaseUrl}${row.photoUrl}'), fit: BoxFit.cover),
        ),
        child: row.photoUrl != null
            ? null
            : Text(row.name.isEmpty ? '?' : row.name[0].toUpperCase(),
                style: TextStyle(color: Colors.white, fontWeight: FontWeight.w600, fontSize: size * .42)),
      );
}

class _Podium extends StatelessWidget {
  final List<LeaderRow> rows;
  const _Podium({required this.rows});
  @override
  Widget build(BuildContext context) {
    Widget col(LeaderRow r, double h, String medal) => Expanded(
          child: Column(mainAxisAlignment: MainAxisAlignment.end, children: [
            Text(medal, style: const TextStyle(fontSize: 26)),
            const SizedBox(height: 4),
            _Avatar(row: r, size: 52),
            const SizedBox(height: 6),
            Text(r.me ? 'You' : r.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600)),
            Text('${r.xp} XP', style: const TextStyle(color: IvoraColors.slate, fontSize: 12.5)),
            const SizedBox(height: 6),
            Container(
              height: h,
              margin: const EdgeInsets.symmetric(horizontal: 6),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [IvoraColors.blue.withValues(alpha: r.rank == 1 ? .9 : .5), IvoraColors.violet.withValues(alpha: r.rank == 1 ? .9 : .4)],
                ),
                borderRadius: const BorderRadius.vertical(top: Radius.circular(14)),
              ),
              alignment: Alignment.center,
              child: Text('${r.rank}', style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w600)),
            ),
          ]),
        );
    return Padding(
      padding: const EdgeInsets.only(bottom: 18),
      child: SizedBox(
        height: 230,
        child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
          col(rows[1], 70, '🥈'),
          col(rows[0], 100, '🥇'),
          col(rows[2], 52, '🥉'),
        ]),
      ),
    );
  }
}

/// Asks for the learner's city (used by the leaderboard).
Future<String?> askCity(BuildContext context) async {
  final ctrl = TextEditingController(text: context.read<AppState>().user?.city ?? '');
  final v = await showDialog<String>(
    context: context,
    builder: (c) => AlertDialog(
      title: const Text('Your city'),
      content: TextField(
        controller: ctrl,
        autofocus: true,
        textCapitalization: TextCapitalization.words,
        decoration: const InputDecoration(hintText: 'e.g. Jaipur'),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(c), child: const Text('Cancel')),
        TextButton(onPressed: () => Navigator.pop(c, ctrl.text.trim()), child: const Text('Save')),
      ],
    ),
  );
  if (v == null || v.length < 2) {
    if (v != null && context.mounted) showSnack(context, 'Please enter your city');
    return null;
  }
  return v;
}
