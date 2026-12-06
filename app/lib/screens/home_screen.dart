import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../services/voice.dart';
import '../theme.dart';
import '../widgets/brand_art.dart';
import '../widgets/common.dart';
import '../widgets/media.dart';
import '../widgets/progress_widgets.dart';
import '../widgets/home_content.dart';
import 'call_screen.dart';
import 'chat_screen.dart';
import 'quiz_screen.dart';
import 'lesson_screen.dart';
import 'notifications_screen.dart';
import 'paywall_screen.dart';
import 'tutors_screen.dart';
import 'vocab_screen.dart';
import 'voice_chat_screen.dart';

/// Home: one big moment (your tutor + today's question), then today's plan, your week and role-plays.
class HomeScreen extends StatefulWidget {
  final VoidCallback? onOpenLearn;
  final VoidCallback? onOpenProgress;
  const HomeScreen({super.key, this.onOpenLearn, this.onOpenProgress});
  @override
  State<HomeScreen> createState() => HomeScreenState();
}

class HomeScreenState extends State<HomeScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => refresh());
  }

  Future<void> refresh() async {
    final s = context.read<AppState>();
    await Future.wait([s.refreshHome(), s.refreshUnread(), s.loadAppConfig()]);
    if (s.scenarios.isEmpty) await s.loadScenarios();
  }

  String _greeting() {
    final h = DateTime.now().hour;
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  }

  Future<void> _then(Future<void> f) async {
    await f;
    if (mounted) refresh();
  }

  void _openTask(HomeTask task) {
    switch (task.type) {
      case 'lesson':
        _then(Navigator.push(context, MaterialPageRoute(builder: (_) => LessonScreen(lessonId: task.id))));
      case 'vocab':
        {
          final due = context.read<AppState>().home?.vocabDue ?? 0;
          _then(Navigator.push(
              context, MaterialPageRoute(builder: (_) => due > 0 ? const VocabReviewScreen() : const VocabScreen())));
        }
      case 'roleplay':
        _then(startScenarioCall(context, task.id));
      default:
        _then(startCall(context, null));
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final u = s.user!;
    final h = s.home;
    final t = Theme.of(context).textTheme;
    final tutor = s.tutor;
    final usedMin = (s.usage.usedSeconds / 60).floor();
    final leftMin = (s.usage.remainingSeconds / 60).floor();
    final opener = h?.opener ?? (u.nextOpener.isNotEmpty ? u.nextOpener : 'Shall we practise some English today?');
    final tasks = h?.tasks ?? [];
    final done = tasks.where((x) => x.done).length;
    final roleplays = s.scenarios.where((x) => x.id != 'free_talk').toList();

    return GlowBackground(
      child: SafeArea(
        child: RefreshIndicator(
          color: IvoraColors.blue,
          onRefresh: refresh,
          child: ListView(padding: const EdgeInsets.fromLTRB(20, 10, 20, 28), children: [
            // Top bar
            Row(children: [
              const IvoraWordmark(width: 86),
              const Spacer(),
              _Pill(icon: 'streak', value: '${u.streak}', onTap: widget.onOpenProgress),
              const SizedBox(width: 6),
              _Pill(icon: 'xp', value: '${u.xp}', onTap: widget.onOpenProgress),
              IconButton(
                onPressed: () => _then(Navigator.push(context, MaterialPageRoute(builder: (_) => const NotificationsScreen()))),
                icon: Badge(
                  isLabelVisible: s.unread > 0,
                  label: Text('${s.unread}'),
                  backgroundColor: IvoraColors.red,
                  child: const Icon(Icons.notifications_none_rounded, color: IvoraColors.ink),
                ),
              ),
            ]),
            const SizedBox(height: 14),
            Text('${_greeting()}${u.firstName.isEmpty ? '' : ', ${u.firstName}'}', style: t.headlineMedium),
            Text(DateFormat('EEEE, d MMMM').format(DateTime.now()), style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
            const SizedBox(height: 16),
            if (s.feature('banners') && (s.content?.banners.isNotEmpty ?? false)) ...[
              BannerCarousel(banners: s.content!.banners),
              const SizedBox(height: 16),
            ],

            // Tutor hero
            _TutorHero(
              tutorId: tutor.id,
              tutorName: tutor.name,
              opener: opener,
              onCall: () => _then(startCall(context, null)),
              onAvatar: () => IvoraVoice.instance.say(
                  '${_greeting()}${u.firstName.isEmpty ? '' : ', ${u.firstName}'}! $opener You can answer in Hindi if you get stuck.'),
              onChangeTutor: () => _then(Navigator.push(context, MaterialPageRoute(builder: (_) => const TutorsScreen()))),
            ),
            const SizedBox(height: 12),
            Row(children: [
              Expanded(
                child: _QuickTile(
                  icon: 'grammar',
                  title: 'Ask a doubt',
                  sub: 'Grammar, words, emails',
                  onTap: () => _then(startHelpCall(context)),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _QuickTile(
                  icon: 'vocabulary',
                  title: 'My words',
                  sub: (h?.vocabDue ?? 0) > 0 ? '${h!.vocabDue} to revise' : '${h?.vocabTotal ?? 0} saved',
                  badge: (h?.vocabDue ?? 0) > 0,
                  onTap: () => _then(Navigator.push(context, MaterialPageRoute(builder: (_) => const VocabScreen()))),
                ),
              ),
            ]),
            if (s.feature('chat') || s.feature('quiz')) ...[
              const SizedBox(height: 10),
              Row(children: [
                if (s.feature('chat'))
                  Expanded(
                    child: _QuickTile(
                      icon: 'translate',
                      title: 'Chat & learn',
                      sub: 'Type to ${tutor.name} anytime',
                      onTap: () => _then(Navigator.push(context, MaterialPageRoute(builder: (_) => const ChatHomeScreen()))),
                    ),
                  ),
                if (s.feature('chat') && s.feature('quiz')) const SizedBox(width: 10),
                if (s.feature('quiz'))
                  Expanded(
                    child: _QuickTile(
                      icon: 'target',
                      title: 'Quiz zone',
                      sub: 'Smart quizzes, all levels',
                      onTap: () => _then(Navigator.push(context, MaterialPageRoute(builder: (_) => const QuizZoneScreen()))),
                    ),
                  ),
              ]),
            ],
            if (s.announcement.isNotEmpty)
              Container(
                margin: const EdgeInsets.only(top: 10),
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                decoration: BoxDecoration(
                  color: const Color(0xFFFFF6E0),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: const Color(0xFFF5DDA0)),
                ),
                child: Row(children: [
                  const Text('📣', style: TextStyle(fontSize: 18)),
                  const SizedBox(width: 10),
                  Expanded(child: Text(s.announcement, style: const TextStyle(fontSize: 14, height: 1.35))),
                ]),
              ),
            const SizedBox(height: 10),
            if (s.feature('voiceChat')) _VoiceCard(onTap: () => _then(Navigator.push(context, MaterialPageRoute(builder: (_) => const VoiceChatScreen())))),
            if (s.feature('dailyChallenge') && s.content?.challenge != null) ...[
              const SizedBox(height: 10),
              ChallengeCard(c: s.content!.challenge!, onDone: () => s.refreshContent()),
            ],
            if (s.feature('wordOfDay') && s.content?.word != null) ...[
              const SizedBox(height: 10),
              WordOfDayCard(w: s.content!.word!),
            ],
            const SizedBox(height: 24),

            // Today's plan
            Row(children: [
              Text('Today\'s plan', style: t.titleLarge),
              const Spacer(),
              if (tasks.isNotEmpty) Text('$done of ${tasks.length} done', style: t.bodySmall),
            ]),
            const SizedBox(height: 10),
            if (h == null)
              const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator()))
            else
              ...tasks.map((task) => _TaskRow(task: task, onTap: () => _openTask(task))),
            const SizedBox(height: 6),
            InkWell(
              borderRadius: BorderRadius.circular(12),
              onTap: u.isPremium ? null : () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PaywallScreen())),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    Text('Talk time today: $usedMin / ${u.dailyGoalMinutes} min', style: t.bodyMedium),
                    const Spacer(),
                    Text(
                      leftMin > 0 ? '$leftMin min left' : (u.isPremium ? 'Back tomorrow' : 'Get more minutes →'),
                      style: t.bodyMedium?.copyWith(
                          color: leftMin > 0 || u.isPremium ? IvoraColors.slate : IvoraColors.blue, fontWeight: FontWeight.w500),
                    ),
                  ]),
                  const SizedBox(height: 8),
                  _GoalBar(fraction: u.dailyGoalMinutes == 0 ? 0 : (usedMin / u.dailyGoalMinutes).clamp(0, 1).toDouble()),
                ]),
              ),
            ),
            const SizedBox(height: 18),

            // Week + confidence
            if (h != null)
              Panel(
                onTap: widget.onOpenProgress,
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    const Icon3D('streak', size: 24),
                    const SizedBox(width: 8),
                    Text('This week', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                    const Spacer(),
                    Text('${h.weekPractised}/7 days', style: t.bodySmall),
                  ]),
                  const SizedBox(height: 12),
                  WeekStrip(days: h.week),
                  if (h.confidence != null) ...[
                    const Padding(padding: EdgeInsets.symmetric(vertical: 16), child: Divider()),
                    ConfidenceMeter(c: h.confidence!, compact: true),
                  ],
                  if (h.todayScore != null) ...[
                    const SizedBox(height: 12),
                    Text('Today\'s fluency: ${h.todayScore}', style: t.bodySmall?.copyWith(color: scoreColor(h.todayScore!))),
                  ],
                ]),
              ),

            // Role-plays
            if (roleplays.isNotEmpty && s.feature('roleplay')) ...[
              const SizedBox(height: 26),
              Row(children: [
                Text('Real-life role-plays', style: t.titleLarge),
                const Spacer(),
                TextButton(onPressed: widget.onOpenLearn, child: const Text('Lessons')),
              ]),
              const SizedBox(height: 8),
              SizedBox(
                height: 196,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: roleplays.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 10),
                  itemBuilder: (_, i) => _RoleplayCard(
                      sc: roleplays[i],
                      forYou: roleplays[i].level == u.level,
                      locked: roleplays[i].premium && !u.isPremium,
                      onTap: () => _then(startCall(context, roleplays[i]))),
                ),
              ),
            ],
          ]),
        ),
      ),
    );
  }
}

class _TutorHero extends StatelessWidget {
  final String tutorId, tutorName, opener;
  final VoidCallback onCall, onAvatar, onChangeTutor;
  const _TutorHero({
    required this.tutorId,
    required this.tutorName,
    required this.opener,
    required this.onCall,
    required this.onAvatar,
    required this.onChangeTutor,
  });

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.fromLTRB(18, 18, 18, 16),
      decoration: BoxDecoration(
        gradient: IvoraColors.brandDiagonal,
        borderRadius: BorderRadius.circular(28),
        boxShadow: [BoxShadow(color: IvoraColors.blue.withValues(alpha: .25), blurRadius: 24, offset: const Offset(0, 12))],
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          GestureDetector(
            onTap: onAvatar,
            child: Container(
              padding: const EdgeInsets.all(3),
              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(22)),
              child: TutorVideo(tutorId: tutorId, width: 92, height: 118, radius: 19),
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Container(width: 8, height: 8, decoration: const BoxDecoration(shape: BoxShape.circle, color: Color(0xFF5CF2B0))),
                const SizedBox(width: 6),
                Text('$tutorName is online', style: TextStyle(color: Colors.white.withValues(alpha: .9), fontSize: 13)),
                const Spacer(),
                GestureDetector(
                  onTap: onChangeTutor,
                  child: const Icon(Icons.swap_horiz_rounded, color: Colors.white, size: 22),
                ),
              ]),
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
                decoration: const BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.only(
                    topRight: Radius.circular(16),
                    bottomLeft: Radius.circular(16),
                    bottomRight: Radius.circular(16),
                    topLeft: Radius.circular(4),
                  ),
                ),
                child: Text('“$opener”', style: t.bodyMedium?.copyWith(color: IvoraColors.ink, height: 1.4)),
              ),
            ]),
          ),
        ]),
        const SizedBox(height: 16),
        SizedBox(
          width: double.infinity,
          height: 52,
          child: FilledButton.icon(
            style: FilledButton.styleFrom(
              backgroundColor: Colors.white,
              foregroundColor: IvoraColors.ink,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(40)),
            ),
            onPressed: onCall,
            icon: const Icon(Icons.videocam_rounded, color: IvoraColors.blue),
            label: Text('Video call $tutorName', style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 16)),
          ),
        ),
        const SizedBox(height: 6),
        Center(
          child: Text('Speak in English — or Hindi when you\'re stuck',
              style: TextStyle(color: Colors.white.withValues(alpha: .85), fontSize: 12.5)),
        ),
      ]),
    );
  }
}

class _QuickTile extends StatelessWidget {
  final String icon, title, sub;
  final bool badge;
  final VoidCallback onTap;
  const _QuickTile({required this.icon, required this.title, required this.sub, required this.onTap, this.badge = false});
  @override
  Widget build(BuildContext context) => Panel(
        color: IvoraColors.paper,
        padding: const EdgeInsets.all(14),
        onTap: onTap,
        child: Row(children: [
          Badge(
            isLabelVisible: badge,
            smallSize: 10,
            backgroundColor: IvoraColors.red,
            child: Icon3D(icon, size: 34),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14.5)),
              Text(sub, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: IvoraColors.slate, fontSize: 12)),
            ]),
          ),
        ]),
      );
}

class _TaskRow extends StatelessWidget {
  final HomeTask task;
  final VoidCallback onTap;
  const _TaskRow({required this.task, required this.onTap});
  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Material(
        color: IvoraColors.paper,
        borderRadius: BorderRadius.circular(18),
        child: InkWell(
          borderRadius: BorderRadius.circular(18),
          onTap: onTap,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            decoration: BoxDecoration(borderRadius: BorderRadius.circular(18), border: Border.all(color: IvoraColors.line)),
            child: Row(children: [
              Container(
                width: 46,
                height: 46,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: IvoraColors.mist, borderRadius: BorderRadius.circular(14)),
                child: Icon3D(const {'lesson': 'lessons', 'call': 'roleplay', 'vocab': 'saved', 'roleplay': 'interview'}[task.type] ?? 'target', size: 32),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(task.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: t.titleMedium?.copyWith(
                        fontWeight: FontWeight.w600,
                        color: task.done ? IvoraColors.slate : IvoraColors.ink,
                        decoration: task.done ? TextDecoration.lineThrough : null,
                      )),
                  Text(task.subtitle, maxLines: 1, overflow: TextOverflow.ellipsis, style: t.bodySmall),
                ]),
              ),
              const SizedBox(width: 8),
              task.done
                  ? Container(
                      width: 28,
                      height: 28,
                      decoration: const BoxDecoration(shape: BoxShape.circle, gradient: IvoraColors.brandDiagonal),
                      child: const Icon(Icons.check_rounded, color: Colors.white, size: 17),
                    )
                  : Container(
                      width: 28,
                      height: 28,
                      decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: IvoraColors.line, width: 2)),
                      child: const Icon(Icons.chevron_right_rounded, color: IvoraColors.slate, size: 18),
                    ),
            ]),
          ),
        ),
      ),
    );
  }
}

class _RoleplayCard extends StatelessWidget {
  final Scenario sc;
  final bool forYou, locked;
  final VoidCallback onTap;
  const _RoleplayCard({required this.sc, required this.forYou, required this.onTap, this.locked = false});
  @override
  Widget build(BuildContext context) => SizedBox(
        width: 156,
        child: Material(
          color: IvoraColors.paper,
          borderRadius: BorderRadius.circular(20),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: Container(
              decoration: BoxDecoration(borderRadius: BorderRadius.circular(20), border: Border.all(color: IvoraColors.line)),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Stack(children: [
                  if (sc.image.isNotEmpty)
                    contentImage(sc.image, height: 112, width: 156)
                  else
                    Image.asset(Media.scenario(sc.id), height: 112, width: double.infinity, fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) => Container(height: 112, color: IvoraColors.mist, alignment: Alignment.center, child: Text(sc.emoji, style: const TextStyle(fontSize: 34)))),
                  if (locked)
                    Positioned(
                      top: 8,
                      right: 8,
                      child: Container(
                        padding: const EdgeInsets.all(5),
                        decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle),
                        child: const Icon3D('premium', size: 18),
                      ),
                    ),
                  if (forYou)
                    Positioned(
                      top: 8,
                      left: 8,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(gradient: IvoraColors.brand, borderRadius: BorderRadius.circular(20)),
                        child: const Text('For you', style: TextStyle(color: Colors.white, fontSize: 10.5, fontWeight: FontWeight.w600)),
                      ),
                    ),
                ]),
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('${sc.emoji}  ${sc.title}', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14.5)),
                    const SizedBox(height: 2),
                    Text(sc.subtitle, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(color: IvoraColors.slate, fontSize: 12, height: 1.3)),
                  ]),
                ),
              ]),
            ),
          ),
        ),
      );
}

class _Pill extends StatelessWidget {
  final String icon;
  final String value;
  final VoidCallback? onTap;
  const _Pill({required this.icon, required this.value, this.onTap});
  @override
  Widget build(BuildContext context) => GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.fromLTRB(8, 6, 12, 6),
          decoration: BoxDecoration(color: IvoraColors.mist, borderRadius: BorderRadius.circular(40)),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            Icon3D(icon, size: 20),
            const SizedBox(width: 4),
            Text(value, style: const TextStyle(fontWeight: FontWeight.w600, color: IvoraColors.ink)),
          ]),
        ),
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


/// Entry to the ChatGPT/Gemini-style voice chat: animated orb + "Type / Talk" bar look.
class _VoiceCard extends StatelessWidget {
  final VoidCallback onTap;
  const _VoiceCard({required this.onTap});
  @override
  Widget build(BuildContext context) => Material(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        child: InkWell(
          borderRadius: BorderRadius.circular(24),
          onTap: onTap,
          child: Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(borderRadius: BorderRadius.circular(24), border: Border.all(color: IvoraColors.line)),
            child: Row(children: [
              const VoiceOrb(size: 62),
              const SizedBox(width: 14),
              const Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('Voice chat', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 16)),
                  SizedBox(height: 2),
                  Text('Talk like a phone call — Kids, Ghar, Students, Office', style: TextStyle(color: IvoraColors.slate, fontSize: 12.5, height: 1.3)),
                ]),
              ),
              Container(
                width: 44,
                height: 44,
                decoration: const BoxDecoration(shape: BoxShape.circle, color: Color(0xFF2F6FE0)),
                child: const Icon(Icons.graphic_eq_rounded, color: Colors.white),
              ),
            ]),
          ),
        ),
      );
}
