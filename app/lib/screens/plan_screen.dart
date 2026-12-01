import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../services/app_state.dart';
import '../services/voice.dart';
import '../theme.dart';
import '../widgets/brand_art.dart';
import '../widgets/common.dart';
import '../widgets/media.dart';

/// Shown right after setup (welcome call or manual): your level, a "where you'll be" timeline,
/// when to remind you every day, your city for the leaderboard and an optional invite code.
class PlanScreen extends StatefulWidget {
  const PlanScreen({super.key});
  @override
  State<PlanScreen> createState() => _PlanScreenState();
}

class _PlanScreenState extends State<PlanScreen> {
  static const _times = [
    ('Morning', 8, 0, '🌅'),
    ('Lunch', 13, 0, '🍱'),
    ('Evening', 19, 0, '🌆'),
    ('Night', 22, 0, '🌙'),
  ];
  static const _cities = ['Delhi', 'Mumbai', 'Bengaluru', 'Hyderabad', 'Pune', 'Jaipur', 'Lucknow', 'Kolkata', 'Chennai', 'Patna', 'Indore', 'Ahmedabad'];

  late int _hour, _minute;
  final _city = TextEditingController();
  final _code = TextEditingController();
  bool _showCode = false;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final u = context.read<AppState>().user!;
    _hour = u.reminderHour;
    _minute = u.reminderMinute;
    _city.text = u.city ?? '';
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final first = u.firstName;
      IvoraVoice.instance.say(
          'Great${first.isEmpty ? '' : ', $first'}! Here is your plan. Pick a time every day when I can remind you to practise.');
    });
  }

  @override
  void dispose() {
    IvoraVoice.instance.stop();
    super.dispose();
  }

  static const _levelNames = {'beginner': 'Beginner', 'elementary': 'Elementary', 'intermediate': 'Intermediate', 'advanced': 'Advanced'};
  static const _nextLevel = {'beginner': 'Elementary', 'elementary': 'Intermediate', 'intermediate': 'Advanced', 'advanced': 'Fluent'};

  /// Rough estimate of weeks to the next level, so the learner sees a real target.
  int _weeks(String level, int minutes) {
    final base = {'beginner': 6, 'elementary': 8, 'intermediate': 10, 'advanced': 12}[level] ?? 8;
    return (base * 10 / (minutes <= 0 ? 10 : minutes)).clamp(3, 24).round();
  }

  String _fmt(int h, int m) {
    final hh = h % 12 == 0 ? 12 : h % 12;
    return '$hh:${m.toString().padLeft(2, '0')} ${h < 12 ? 'AM' : 'PM'}';
  }

  Future<void> _custom() async {
    final t = await showTimePicker(context: context, initialTime: TimeOfDay(hour: _hour, minute: _minute));
    if (t != null) {
      setState(() {
        _hour = t.hour;
        _minute = t.minute;
      });
    }
  }

  Future<void> _finish() async {
    final s = context.read<AppState>();
    setState(() => _saving = true);
    try {
      await s.updateProfile({
        'reminderHour': _hour,
        'reminderMinute': _minute,
        if (_city.text.trim().isNotEmpty) 'city': _city.text.trim(),
        'notify': true,
      });
      if (_code.text.trim().isNotEmpty) {
        try {
          final r = await s.api.post('/api/referral/apply', {'code': _code.text.trim()});
          s.applyUserJson(r['user']);
          if (mounted) showSnack(context, '₹${r['bonus']} added to your wallet 🎉');
        } catch (e) {
          if (mounted) showSnack(context, '$e');
          setState(() => _saving = false);
          return;
        }
      }
      s.enableReminders();
      s.refreshHome();
      s.openLink('learn');
      if (mounted) Navigator.of(context).popUntil((r) => r.isFirst);
    } catch (e) {
      if (mounted) showSnack(context, '$e');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final s = context.watch<AppState>();
    final u = s.user!;
    final weeks = _weeks(u.level, u.dailyGoalMinutes);
    final preset = _times.any((x) => x.$2 == _hour && x.$3 == _minute);

    return PopScope(
      canPop: false,
      child: Scaffold(
        body: GlowBackground(
          child: SafeArea(
            child: Column(children: [
              Expanded(
                child: ListView(padding: const EdgeInsets.fromLTRB(22, 20, 22, 20), children: [
                  Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    TutorAvatar(tutorId: s.tutor.id, size: 56, listenToVoice: true),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Container(
                        padding: const EdgeInsets.fromLTRB(16, 12, 16, 14),
                        decoration: const BoxDecoration(
                          color: IvoraColors.paper,
                          borderRadius: BorderRadius.only(
                            topRight: Radius.circular(20),
                            bottomLeft: Radius.circular(20),
                            bottomRight: Radius.circular(20),
                            topLeft: Radius.circular(6),
                          ),
                        ),
                        child: Text.rich(TextSpan(style: t.bodyLarge, children: [
                          TextSpan(text: 'Your level: '),
                          TextSpan(text: _levelNames[u.level] ?? u.level, style: const TextStyle(fontWeight: FontWeight.w600)),
                          TextSpan(text: '. With ${u.dailyGoalMinutes} minutes a day you can reach '),
                          TextSpan(text: _nextLevel[u.level], style: const TextStyle(fontWeight: FontWeight.w600)),
                          TextSpan(text: ' in about $weeks weeks.'),
                        ])),
                      ),
                    ),
                  ]),
                  const SizedBox(height: 22),
                  Panel(
                    color: IvoraColors.paper,
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [
                        const Icon3D('target', size: 30),
                        const SizedBox(width: 10),
                        Text('Your plan', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                      ]),
                      const SizedBox(height: 14),
                      _Timeline(weeks: weeks, from: _levelNames[u.level] ?? '', to: _nextLevel[u.level] ?? ''),
                      const SizedBox(height: 16),
                      _row('minutes', '${u.dailyGoalMinutes} min video practice with ${s.tutor.name} every day'),
                      _row('lessons', 'One short lesson at a real-life place'),
                      _row('vocabulary', 'Feedback and new words after every call'),
                    ]),
                  ),
                  const SizedBox(height: 24),
                  Row(children: [
                    Expanded(child: Text('When should we remind you?', style: t.titleLarge)),
                    const Illus('notifications', height: 52),
                  ]),
                  const SizedBox(height: 4),
                  Text('Same time every day builds the habit.', style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
                  const SizedBox(height: 14),
                  GridView.count(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    crossAxisCount: 2,
                    mainAxisSpacing: 10,
                    crossAxisSpacing: 10,
                    childAspectRatio: 2.6,
                    children: _times.map((x) {
                      final on = x.$2 == _hour && x.$3 == _minute;
                      return _TimeTile(
                        emoji: x.$4,
                        label: x.$1,
                        time: _fmt(x.$2, x.$3),
                        selected: on,
                        onTap: () => setState(() {
                          _hour = x.$2;
                          _minute = x.$3;
                        }),
                      );
                    }).toList(),
                  ),
                  const SizedBox(height: 10),
                  _TimeTile(
                    emoji: '⏰',
                    label: preset ? 'Pick another time' : 'Custom',
                    time: preset ? '' : _fmt(_hour, _minute),
                    selected: !preset,
                    onTap: _custom,
                  ),
                  const SizedBox(height: 26),
                  Row(children: [
                    Expanded(child: Text('Your city', style: t.titleLarge)),
                    const Icon3D('trophy', size: 44),
                  ]),
                  const SizedBox(height: 4),
                  Text('Compete with learners near you on the weekly leaderboard.',
                      style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _city,
                    textCapitalization: TextCapitalization.words,
                    decoration: const InputDecoration(hintText: 'e.g. Jaipur', fillColor: IvoraColors.paper, prefixIcon: Icon(Icons.location_city_rounded)),
                    onChanged: (_) => setState(() {}),
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: _cities
                        .map((c) => ChoiceChip(
                              label: Text(c),
                              selected: _city.text.trim().toLowerCase() == c.toLowerCase(),
                              onSelected: (_) => setState(() => _city.text = c),
                            ))
                        .toList(),
                  ),
                  const SizedBox(height: 22),
                  if (!u.referred)
                    _showCode
                        ? TextField(
                            controller: _code,
                            textCapitalization: TextCapitalization.characters,
                            decoration: const InputDecoration(
                                hintText: 'Friend\'s invite code', fillColor: IvoraColors.paper, prefixIcon: Icon(Icons.card_giftcard_rounded)),
                          )
                        : TextButton.icon(
                            onPressed: () => setState(() => _showCode = true),
                            icon: const Icon(Icons.card_giftcard_rounded),
                            label: const Text('Have a friend\'s invite code?'),
                          ),
                ]),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(22, 4, 22, 18),
                child: PrimaryButton(label: 'Start my first lesson', loading: _saving, onPressed: _finish),
              ),
            ]),
          ),
        ),
      ),
    );
  }

  Widget _row(String icon, String text) => Padding(
        padding: const EdgeInsets.only(top: 8),
        child: Row(children: [
          Icon3D(icon, size: 26),
          const SizedBox(width: 10),
          Expanded(child: Text(text, style: const TextStyle(fontSize: 14.5))),
        ]),
      );
}

class _Timeline extends StatelessWidget {
  final int weeks;
  final String from, to;
  const _Timeline({required this.weeks, required this.from, required this.to});
  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Column(children: [
      Row(children: [
        Text('Today', style: t.bodySmall),
        const Spacer(),
        Text('Week ${(weeks / 2).round()}', style: t.bodySmall),
        const Spacer(),
        Text('Week $weeks', style: t.bodySmall),
      ]),
      const SizedBox(height: 8),
      Stack(alignment: Alignment.centerLeft, children: [
        Container(height: 10, decoration: BoxDecoration(color: IvoraColors.mistDeep, borderRadius: BorderRadius.circular(10))),
        TweenAnimationBuilder<double>(
          tween: Tween(begin: 0, end: 1),
          duration: const Duration(milliseconds: 1400),
          curve: Curves.easeOutCubic,
          builder: (_, v, __) => FractionallySizedBox(
            widthFactor: v,
            child: Container(height: 10, decoration: BoxDecoration(gradient: IvoraColors.brand, borderRadius: BorderRadius.circular(10))),
          ),
        ),
      ]),
      const SizedBox(height: 8),
      Row(children: [
        _pill(from, false),
        const Spacer(),
        _pill('More confident', false),
        const Spacer(),
        _pill(to, true),
      ]),
    ]);
  }

  Widget _pill(String s, bool on) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          color: on ? IvoraColors.ink : IvoraColors.mist,
          borderRadius: BorderRadius.circular(20),
        ),
        child: Text(s, style: TextStyle(fontSize: 12, color: on ? Colors.white : IvoraColors.ink, fontWeight: FontWeight.w500)),
      );
}

class _TimeTile extends StatelessWidget {
  final String emoji, label, time;
  final bool selected;
  final VoidCallback onTap;
  const _TimeTile({required this.emoji, required this.label, required this.time, required this.selected, required this.onTap});
  @override
  Widget build(BuildContext context) => GestureDetector(
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 160),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          decoration: BoxDecoration(
            color: IvoraColors.paper,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: selected ? IvoraColors.blue : IvoraColors.line, width: selected ? 2 : 1),
          ),
          child: Row(children: [
            Text(emoji, style: const TextStyle(fontSize: 22)),
            const SizedBox(width: 10),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.center, children: [
                Text(label, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14.5)),
                if (time.isNotEmpty) Text(time, style: const TextStyle(color: IvoraColors.slate, fontSize: 12.5)),
              ]),
            ),
            if (selected) const Icon(Icons.check_circle_rounded, color: IvoraColors.blue, size: 20),
          ]),
        ),
      );
}
