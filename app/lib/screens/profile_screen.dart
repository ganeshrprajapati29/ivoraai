import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../config.dart';
import '../services/app_state.dart';
import '../theme.dart';
import '../widgets/media.dart';
import '../widgets/common.dart';
import 'paywall_screen.dart';
import 'content_screens.dart';
import 'certificates_screen.dart';
import 'placement_screen.dart';
import 'wallet_screen.dart';
import 'tutors_screen.dart';
import '../models.dart';
import '../services/notifications.dart';
import 'package:image_picker/image_picker.dart';
import 'invite_screen.dart';
import 'leaderboard_screen.dart';
import 'vocab_screen.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  static const _levels = {
    'beginner': 'Beginner',
    'elementary': 'Elementary',
    'intermediate': 'Intermediate',
    'advanced': 'Advanced',
  };

  Future<void> _pick(BuildContext context, String title, Map<String, String> options, String current, String field,
      {bool numeric = false}) async {
    final s = context.read<AppState>();
    final v = await showModalBottomSheet<String>(
      context: context,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (c) => SafeArea(
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 22, 24, 8),
            child: Text(title, style: Theme.of(c).textTheme.titleLarge),
          ),
          ...options.entries.map((e) => ListTile(
                contentPadding: const EdgeInsets.symmetric(horizontal: 24),
                title: Text(e.value),
                trailing: current == e.key ? const Icon(Icons.check_rounded, color: IvoraColors.blue) : null,
                onTap: () => Navigator.pop(c, e.key),
              )),
          const SizedBox(height: 12),
        ]),
      ),
    );
    if (v == null) return;
    try {
      await s.updateProfile({field: numeric ? int.parse(v) : v});
    } catch (e) {
      if (context.mounted) showSnack(context, '$e');
    }
  }

  Future<void> _editName(BuildContext context) async {
    final s = context.read<AppState>();
    final ctrl = TextEditingController(text: s.user?.name ?? '');
    final v = await showDialog<String>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Your name'),
        content: TextField(controller: ctrl, autofocus: true, textCapitalization: TextCapitalization.words),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c), child: const Text('Cancel')),
          TextButton(onPressed: () => Navigator.pop(c, ctrl.text.trim()), child: const Text('Save')),
        ],
      ),
    );
    if (v != null && v.length >= 2) await s.updateProfile({'name': v});
  }

  Future<void> _pickPhoto(BuildContext context) async {
    final s = context.read<AppState>();
    final x = await ImagePicker().pickImage(source: ImageSource.gallery, maxWidth: 720, maxHeight: 720, imageQuality: 85);
    if (x == null) return;
    try {
      final r = await s.api.postFile('/api/me/photo', 'photo', x.path);
      s.applyUserJson(r['user']);
      if (context.mounted) showSnack(context, 'Photo updated');
    } catch (e) {
      if (context.mounted) showSnack(context, '$e');
    }
  }

  Future<void> _pickReminder(BuildContext context) async {
    final s = context.read<AppState>();
    final u = s.user!;
    final t = await showTimePicker(
      context: context,
      initialTime: TimeOfDay(hour: u.reminderHour, minute: u.reminderMinute),
      helpText: 'Daily reminder time',
    );
    if (t == null) return;
    await s.updateProfile({'reminderHour': t.hour, 'reminderMinute': t.minute});
    if (s.user?.notify ?? false) s.enableReminders();
    if (context.mounted) showSnack(context, 'We\'ll remind you every day at ${t.format(context)}');
  }

  Future<void> _deleteAccount(BuildContext context) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Delete your account?'),
        content: const Text('Your profile, progress and call history will be deleted for good.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Keep account')),
          TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Delete', style: TextStyle(color: IvoraColors.red))),
        ],
      ),
    );
    if (ok == true && context.mounted) {
      try {
        await context.read<AppState>().deleteAccount();
      } catch (e) {
        if (context.mounted) showSnack(context, '$e');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final u = s.user!;
    final t = Theme.of(context).textTheme;
    return SafeArea(
      child: ListView(padding: const EdgeInsets.fromLTRB(20, 16, 20, 28), children: [
        Row(children: [
          GestureDetector(
            onTap: () => _pickPhoto(context),
            child: Stack(children: [
              Container(
                width: 68,
                height: 68,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: IvoraColors.brandDiagonal,
                  image: u.photoUrl == null
                      ? null
                      : DecorationImage(image: NetworkImage('${AppConfig.apiBaseUrl}${u.photoUrl}'), fit: BoxFit.cover),
                ),
                child: u.photoUrl != null
                    ? null
                    : Text((u.firstName.isEmpty ? '?' : u.firstName[0]).toUpperCase(),
                        style: t.headlineMedium?.copyWith(color: Colors.white)),
              ),
              Positioned(
                right: 0,
                bottom: 0,
                child: Container(
                  padding: const EdgeInsets.all(4),
                  decoration: BoxDecoration(shape: BoxShape.circle, color: IvoraColors.paper, border: Border.all(color: IvoraColors.line)),
                  child: const Icon(Icons.photo_camera_rounded, size: 14, color: IvoraColors.blue),
                ),
              ),
            ]),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(u.name ?? '', style: t.titleLarge),
              Text('+${u.phone}', style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
            ]),
          ),
          IconButton(onPressed: () => _editName(context), icon: const Icon(Icons.edit_outlined, color: IvoraColors.slate)),
        ]),
        const SizedBox(height: 22),
        if (!u.isPremium)
          Container(
            decoration: BoxDecoration(gradient: IvoraColors.brand, borderRadius: BorderRadius.circular(20)),
            child: Material(
              color: Colors.transparent,
              child: InkWell(
                borderRadius: BorderRadius.circular(20),
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PaywallScreen())),
                child: Padding(
                  padding: const EdgeInsets.all(18),
                  child: Row(children: [
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text('Ivora Premium', style: t.titleLarge?.copyWith(color: Colors.white)),
                        Text('Talk up to 60 minutes every day', style: t.bodyMedium?.copyWith(color: Colors.white)),
                      ]),
                    ),
                    const Icon(Icons.chevron_right_rounded, color: Colors.white),
                  ]),
                ),
              ),
            ),
          ),
        const SizedBox(height: 18),
        Text('Learning', style: t.titleMedium?.copyWith(color: IvoraColors.slate)),
        _tutorRow(context, s.tutor.id, s.tutor.name),
        _row(context, 'English level', _levels[u.level] ?? u.level,
            () => _pick(context, 'Your English level', _levels, u.level, 'level')),
        _row(context, 'Explain mistakes in', u.nativeLanguage, () => _pick(
            context,
            'Explain mistakes in',
            {for (final l in ['Hindi', 'Marathi', 'Bengali', 'Tamil', 'Telugu', 'Gujarati', 'Punjabi', 'Kannada', 'Malayalam', 'Urdu']) l: l},
            u.nativeLanguage,
            'nativeLanguage')),
        _row(context, 'Daily goal', '${u.dailyGoalMinutes} min', () => _pick(
            context,
            'Daily goal',
            {for (final m in [5, 10, 15, 20, 30]) '$m': '$m minutes'},
            '${u.dailyGoalMinutes}',
            'dailyGoalMinutes',
            numeric: true)),
        _row(context, 'Main goal', u.goal, null),
        _row(context, 'My words', '',
            () => Navigator.push(context, MaterialPageRoute(builder: (_) => const VocabScreen()))),
        _row(context, 'Certificates', '${u.certificates}',
            () => Navigator.push(context, MaterialPageRoute(builder: (_) => const CertificatesScreen()))),
        if (s.feature('badges'))
          _row(context, 'Badges', '',
              () => Navigator.push(context, MaterialPageRoute(builder: (_) => const BadgesScreen()))),
        _row(context, 'Retake level test', '',
            () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PlacementScreen()))),
        const SizedBox(height: 22),
        Text('Community', style: t.titleMedium?.copyWith(color: IvoraColors.slate)),
        if (s.feature('referral'))
          _row(context, 'Invite friends', 'Earn wallet money',
              () => Navigator.push(context, MaterialPageRoute(builder: (_) => const InviteScreen()))),
        if (s.feature('leaderboard'))
          _row(context, 'Leaderboard', '',
              () => Navigator.push(context, MaterialPageRoute(builder: (_) => const LeaderboardScreen()))),
        _row(context, 'City', u.city ?? 'Add', () async {
          final c = await askCity(context);
          if (c != null && context.mounted) await context.read<AppState>().updateProfile({'city': c});
        }),
        const SizedBox(height: 22),
        Text('Account', style: t.titleMedium?.copyWith(color: IvoraColors.slate)),
        _row(context, 'Wallet', rupees(u.wallet),
            () => Navigator.push(context, MaterialPageRoute(builder: (_) => const WalletScreen()))),
        _row(context, 'Plan', u.isPremium ? 'Premium ✨' : 'Free',
            () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PaywallScreen()))),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: Text('Daily reminders', style: t.titleMedium),
          subtitle: Text('Practice reminders and streak alerts with sound', style: t.bodySmall),
          value: u.notify,
          activeThumbColor: IvoraColors.blue,
          onChanged: (v) async {
            await s.updateProfile({'notify': v});
            if (v) {
              s.enableReminders();
            } else {
              Notifications.instance.disable();
            }
          },
        ),
        if (u.notify)
          _row(context, 'Reminder time', TimeOfDay(hour: u.reminderHour, minute: u.reminderMinute).format(context),
              () => _pickReminder(context)),
        const SizedBox(height: 22),
        Text('Help & legal', style: t.titleMedium?.copyWith(color: IvoraColors.slate)),
        _row(context, 'Help & support', '',
            () => Navigator.push(context, MaterialPageRoute(builder: (_) => const HelpCenterScreen()))),
        _row(context, 'About Ivora AI', '',
            () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ContentPageScreen(slug: 'about', title: 'About Ivora AI')))),
        _row(context, 'Privacy policy', '',
            () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ContentPageScreen(slug: 'privacy', title: 'Privacy policy')))),
        _row(context, 'Terms of use', '',
            () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ContentPageScreen(slug: 'terms', title: 'Terms of use')))),
        _row(context, 'Refund policy', '',
            () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ContentPageScreen(slug: 'refund', title: 'Refund policy')))),
        const SizedBox(height: 22),
        _row(context, 'Log out', '', () => s.logout()),
        _row(context, 'Delete account', '', () => _deleteAccount(context), danger: true),
        const SizedBox(height: 30),
        const Center(child: IvoraWordmark(width: 110)),
        const SizedBox(height: 8),
        Center(
          child: Text('Version ${AppConfig.appVersion}${AppConfig.demo ? ' (demo)' : ''}  ·  Ivora is an AI tutor', style: t.bodySmall),
        ),
      ]),
    );
  }

  Widget _tutorRow(BuildContext context, String id, String name) => InkWell(
        onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const TutorsScreen())),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 12),
          decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: IvoraColors.line))),
          child: Row(children: [
            TutorVideo(tutorId: id, width: 44, height: 56, radius: 12),
            const SizedBox(width: 12),
            Expanded(child: Text('Your tutor', style: Theme.of(context).textTheme.titleMedium)),
            Text(name, style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: IvoraColors.slate)),
            const Icon(Icons.chevron_right_rounded, color: IvoraColors.slate),
          ]),
        ),
      );

  static const _rowIcons = {
    'English level': 'level',
    'Explain mistakes in': 'translate',
    'Daily goal': 'target',
    'Main goal': 'interview',
    'My words': 'vocabulary',
    'Certificates': 'certificate',
    'Retake level test': 'grammar',
    'Invite friends': 'premium',
    'Leaderboard': 'trophy',
    'City': 'roleplay',
    'Wallet': 'xp',
    'Plan': 'premium',
    'Reminder time': 'minutes',
    'Badges': 'trophy',
    'Help & support': 'grammar',
    'About Ivora AI': 'level',
    'Privacy policy': 'certificate',
    'Terms of use': 'lessons',
    'Refund policy': 'xp',
  };

  Widget _row(BuildContext context, String title, String value, VoidCallback? onTap, {bool danger = false}) {
    final t = Theme.of(context).textTheme;
    return InkWell(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 16),
        decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: IvoraColors.line))),
        child: Row(children: [
          if (_rowIcons[title] != null) ...[Icon3D(_rowIcons[title]!, size: 28), const SizedBox(width: 12)],
          Expanded(child: Text(title, style: t.titleMedium?.copyWith(color: danger ? IvoraColors.red : IvoraColors.ink))),
          if (value.isNotEmpty) Text(value, style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
          if (onTap != null && !danger) const Icon(Icons.chevron_right_rounded, color: IvoraColors.slate),
        ]),
      ),
    );
  }
}
