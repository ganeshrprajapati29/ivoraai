import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'call_screen.dart';
import 'paywall_screen.dart';
import 'placement_screen.dart';
import '../widgets/voice_widgets.dart';
import '../services/voice.dart';
import '../widgets/brand_art.dart';
import 'notifications_screen.dart';
import 'tutors_screen.dart';

class HomeScreen extends StatelessWidget {
  final VoidCallback? onOpenLearn;
  const HomeScreen({super.key, this.onOpenLearn});

  String _greeting() {
    final h = DateTime.now().hour;
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final u = s.user!;
    final t = Theme.of(context).textTheme;
    final usedMin = (s.usage.usedSeconds / 60).floor();
    final leftMin = (s.usage.remainingSeconds / 60).floor();
    final forYou = s.scenarios.where((x) => x.level == 'all' || x.level == u.level).toList();
    final more = s.scenarios.where((x) => !forYou.contains(x)).toList();
    final tutor = s.tutor;

    return GlowBackground(child: SafeArea(
      child: RefreshIndicator(
        color: IvoraColors.blue,
        onRefresh: () async {
          await s.refreshMe();
          await s.loadScenarios();
        },
        child: ListView(padding: const EdgeInsets.fromLTRB(20, 10, 20, 28), children: [
          Row(children: [
            const IvoraWordmark(width: 92),
            const Spacer(),
            _Stat(icon: Icons.local_fire_department_rounded, color: IvoraColors.amber, value: '${u.streak}'),
            const SizedBox(width: 8),
            _Stat(icon: Icons.bolt_rounded, color: IvoraColors.blue, value: '${u.xp}'),
            const SizedBox(width: 4),
            IconButton(
              onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const NotificationsScreen())),
              icon: Badge(
                isLabelVisible: s.unread > 0,
                label: Text('${s.unread}'),
                backgroundColor: IvoraColors.red,
                child: const Icon(Icons.notifications_none_rounded, color: IvoraColors.ink),
              ),
            ),
          ]),
          const SizedBox(height: 26),

          // The tutor — the one big moment on this screen
          Center(
            child: GestureDetector(
              onTap: () => IvoraVoice.instance.say(
                  '${_greeting()}${u.firstName.isEmpty ? '' : ', ${u.firstName}'}! I\'m ${tutor.name}. Shall we practise some English today? You can even talk to me in Hindi — I\'ll teach you how to say it in English.'),
              child: TutorAvatar(tutorId: tutor.id, size: 156, listenToVoice: true),
            ),
          ),
          const SizedBox(height: 8),
          Center(
            child: ActionChip(
              avatar: const Icon(Icons.swap_horiz_rounded, size: 18, color: IvoraColors.blue),
              label: Text('${tutor.name} · change tutor'),
              onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const TutorsScreen())),
            ),
          ),
          const SizedBox(height: 18),
          Text('${_greeting()}${u.firstName.isEmpty ? '' : ', ${u.firstName}'}',
              textAlign: TextAlign.center, style: t.headlineMedium),
          const SizedBox(height: 6),
          Text('${tutor.name} is ready to talk. Speak in English — or Hindi if you get stuck.',
              textAlign: TextAlign.center, style: t.bodyLarge?.copyWith(color: IvoraColors.slate)),
          const SizedBox(height: 22),
          PrimaryButton(label: 'Video call ${tutor.name}', icon: Icons.videocam_rounded, onPressed: () => startCall(context, null)),
          const SizedBox(height: 10),
          SecondaryButton(label: '💡 Ask ${tutor.name} any English doubt', onPressed: () => startHelpCall(context)),
          const SizedBox(height: 18),

          // Today's minutes
          InkWell(
            borderRadius: BorderRadius.circular(12),
            onTap: u.isPremium ? null : () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PaywallScreen())),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  Text('Today: $usedMin of ${u.dailyGoalMinutes} min goal', style: t.bodyMedium),
                  const Spacer(),
                  Text(
                    leftMin > 0 ? '$leftMin min left' : (u.isPremium ? 'Back tomorrow' : 'Get more minutes'),
                    style: t.bodyMedium?.copyWith(
                        color: leftMin > 0 || u.isPremium ? IvoraColors.slate : IvoraColors.blue, fontWeight: FontWeight.w500),
                  ),
                ]),
                const SizedBox(height: 8),
                _GoalBar(fraction: u.dailyGoalMinutes == 0 ? 0 : (usedMin / u.dailyGoalMinutes).clamp(0, 1).toDouble()),
              ]),
            ),
          ),

          const SizedBox(height: 22),
          if (!u.placementDone)
            _Banner(
              icon: Icons.explore_rounded,
              title: 'Find your level',
              sub: '3-minute test so your lessons start in the right place',
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PlacementScreen())),
            ),
          _Banner(
            icon: Icons.school_rounded,
            title: u.lessonsCompleted == 0 ? 'Start your first lesson' : 'Continue your lessons',
            sub: '${u.lessonsCompleted} lessons done · ${u.certificates} certificates',
            onTap: onOpenLearn,
          ),

          if (forYou.isNotEmpty) ...[
            const SizedBox(height: 18),
            Text('Practice for you', style: t.titleLarge),
            const SizedBox(height: 4),
            ...forYou.map((sc) => _ScenarioRow(sc)),
          ],
          if (more.isNotEmpty) ...[
            const SizedBox(height: 26),
            Text('More real-life situations', style: t.titleLarge),
            const SizedBox(height: 4),
            ...more.map((sc) => _ScenarioRow(sc)),
          ],
        ]),
      ),
    ));
  }
}

class _Banner extends StatelessWidget {
  final IconData icon;
  final String title, sub;
  final VoidCallback? onTap;
  const _Banner({required this.icon, required this.title, required this.sub, this.onTap});
  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Panel(
        onTap: onTap,
        child: Row(children: [
          Container(
            width: 44,
            height: 44,
            decoration: const BoxDecoration(shape: BoxShape.circle, gradient: IvoraColors.brandDiagonal),
            child: Icon(icon, color: Colors.white, size: 22),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
              Text(sub, style: t.bodySmall),
            ]),
          ),
          const Icon(Icons.chevron_right_rounded, color: IvoraColors.slate),
        ]),
      ),
    );
  }
}

class _Stat extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String value;
  const _Stat({required this.icon, required this.color, required this.value});
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.fromLTRB(8, 6, 12, 6),
        decoration: BoxDecoration(color: IvoraColors.mist, borderRadius: BorderRadius.circular(40)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(icon, size: 20, color: color),
          const SizedBox(width: 4),
          Text(value, style: const TextStyle(fontWeight: FontWeight.w600, color: IvoraColors.ink)),
        ]),
      );
}

class _GoalBar extends StatelessWidget {
  final double fraction;
  const _GoalBar({required this.fraction});
  @override
  Widget build(BuildContext context) => LayoutBuilder(
        builder: (_, c) => Stack(children: [
          Container(height: 8, decoration: BoxDecoration(color: IvoraColors.mistDeep, borderRadius: BorderRadius.circular(8))),
          AnimatedContainer(
            duration: const Duration(milliseconds: 500),
            height: 8,
            width: c.maxWidth * fraction,
            decoration: BoxDecoration(gradient: IvoraColors.brand, borderRadius: BorderRadius.circular(8)),
          ),
        ]),
      );
}

class _ScenarioRow extends StatelessWidget {
  final Scenario sc;
  const _ScenarioRow(this.sc);

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return InkWell(
      onTap: () => startCall(context, sc),
      borderRadius: BorderRadius.circular(16),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 12),
        child: Row(children: [
          Container(
            width: 52,
            height: 52,
            alignment: Alignment.center,
            decoration: BoxDecoration(color: IvoraColors.mist, borderRadius: BorderRadius.circular(16)),
            child: Text(sc.emoji, style: const TextStyle(fontSize: 26)),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(sc.title, style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
              const SizedBox(height: 2),
              Text(sc.subtitle, style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
            ]),
          ),
          const Icon(Icons.call_rounded, color: IvoraColors.blue),
        ]),
      ),
    );
  }
}
