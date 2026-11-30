import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../theme.dart';
import '../widgets/media.dart';
import '../widgets/brand_art.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});
  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  List<InboxItem>? _items;

  static const _icons = {
    'reminder': ('minutes', IvoraColors.blue),
    'streak': ('streak', IvoraColors.amber),
    'certificate': ('certificate', IvoraColors.violet),
    'lesson': ('lessons', IvoraColors.cyan),
    'payment': ('premium', IvoraColors.green),
    'info': ('roleplay', IvoraColors.blue),
  };

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final s = context.read<AppState>();
    try {
      final r = await s.api.get('/api/notifications');
      if (!mounted) return;
      setState(() => _items = ((r['items'] as List?) ?? []).map((e) => InboxItem.fromJson(e)).toList());
      await s.api.post('/api/notifications/read');
      s.refreshUnread();
    } catch (_) {
      if (mounted) setState(() => _items = []);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final items = _items;
    return Scaffold(
      appBar: AppBar(title: const Text('Notifications')),
      body: items == null
          ? const Center(child: CircularProgressIndicator())
          : items.isEmpty
              ? Center(
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    const Illus('notifications', height: 150),
                    const SizedBox(height: 14),
                    Text('All caught up', style: t.titleLarge),
                    Text('Reminders and achievements will show up here.', style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
                  ]),
                )
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView.separated(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    itemCount: items.length,
                    separatorBuilder: (_, __) => const Divider(indent: 76),
                    itemBuilder: (_, i) {
                      final n = items[i];
                      final ic = _icons[n.type] ?? ('roleplay', IvoraColors.blue);
                      return ListTile(
                        contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 6),
                        leading: Container(
                          width: 44,
                          height: 44,
                          padding: const EdgeInsets.all(7),
                          decoration: BoxDecoration(shape: BoxShape.circle, color: ic.$2.withValues(alpha: .12)),
                          child: Icon3D(ic.$1, size: 30),
                        ),
                        title: Text(n.title, style: t.titleMedium?.copyWith(fontWeight: n.read ? FontWeight.w400 : FontWeight.w600)),
                        subtitle: Text('${n.body}\n${DateFormat('d MMM, h:mm a').format(n.date)}', style: t.bodySmall),
                        isThreeLine: true,
                        onTap: n.link.isEmpty
                            ? null
                            : () {
                                context.read<AppState>().openLink(n.link);
                                Navigator.pop(context);
                              },
                      );
                    },
                  ),
                ),
    );
  }
}
