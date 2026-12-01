import 'package:flutter/material.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/media.dart';

// Screens for content managed in the admin console: badges, help centre + tickets, pages (privacy, terms…).

// ---------------------------------------------------------------- Badges
class BadgesScreen extends StatefulWidget {
  const BadgesScreen({super.key});
  @override
  State<BadgesScreen> createState() => _BadgesScreenState();
}

class _BadgesScreenState extends State<BadgesScreen> {
  List<BadgeItem>? _items;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await context.read<AppState>().api.get('/api/content/badges');
      if (mounted) setState(() => _items = ((r['badges'] as List?) ?? []).map((e) => BadgeItem.fromJson(e)).toList());
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final items = _items;
    final earned = items?.where((b) => b.earned).length ?? 0;
    return Scaffold(
      appBar: AppBar(title: const Text('Badges')),
      body: items == null
          ? Center(child: _error == null ? const CircularProgressIndicator() : _Retry(msg: _error!, onRetry: _load))
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(padding: const EdgeInsets.fromLTRB(20, 6, 20, 30), children: [
                Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(gradient: IvoraColors.brandDiagonal, borderRadius: BorderRadius.circular(24)),
                  child: Row(children: [
                    const Icon3D('trophy', size: 64),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text('$earned of ${items.length} earned',
                            style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w700)),
                        const SizedBox(height: 4),
                        Text('Practise every day to collect them all.',
                            style: TextStyle(color: Colors.white.withValues(alpha: .88), fontSize: 13.5)),
                        const SizedBox(height: 10),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(8),
                          child: LinearProgressIndicator(
                            value: items.isEmpty ? 0 : earned / items.length,
                            minHeight: 7,
                            backgroundColor: Colors.white.withValues(alpha: .25),
                            color: Colors.white,
                          ),
                        ),
                      ]),
                    ),
                  ]),
                ),
                const SizedBox(height: 18),
                GridView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: items.length,
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: 3, mainAxisSpacing: 12, crossAxisSpacing: 12, childAspectRatio: .72),
                  itemBuilder: (_, i) => _BadgeTile(b: items[i]),
                ),
              ]),
            ),
    );
  }
}

class _BadgeTile extends StatelessWidget {
  final BadgeItem b;
  const _BadgeTile({required this.b});
  @override
  Widget build(BuildContext context) => InkWell(
        borderRadius: BorderRadius.circular(20),
        onTap: () => showModalBottomSheet(
          context: context,
          backgroundColor: IvoraColors.paper,
          shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
          builder: (_) => Padding(
            padding: const EdgeInsets.fromLTRB(24, 24, 24, 32),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              Opacity(opacity: b.earned ? 1 : .35, child: Icon3D(b.icon, size: 92)),
              const SizedBox(height: 10),
              Text(b.title, style: Theme.of(context).textTheme.headlineSmall),
              const SizedBox(height: 4),
              Text(b.description, textAlign: TextAlign.center, style: const TextStyle(color: IvoraColors.slate)),
              const SizedBox(height: 14),
              Text(
                b.earned
                    ? 'Earned ${b.earnedAt == null ? '' : DateFormat('d MMM yyyy').format(b.earnedAt!.toLocal())}'
                    : '${b.current} / ${b.threshold}${b.xpReward > 0 ? '  ·  +${b.xpReward} XP' : ''}',
                style: const TextStyle(fontWeight: FontWeight.w600, color: IvoraColors.blue),
              ),
            ]),
          ),
        ),
        child: Container(
          padding: const EdgeInsets.fromLTRB(8, 12, 8, 10),
          decoration: BoxDecoration(
            color: b.earned ? IvoraColors.paper : IvoraColors.mist,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: b.earned ? IvoraColors.blue.withValues(alpha: .35) : IvoraColors.line),
          ),
          child: Column(children: [
            Expanded(
              child: ColorFiltered(
                colorFilter: b.earned
                    ? const ColorFilter.mode(Colors.transparent, BlendMode.dst)
                    : const ColorFilter.matrix([.33, .33, .33, 0, 0, .33, .33, .33, 0, 0, .33, .33, .33, 0, 0, 0, 0, 0, .45, 0]),
                child: Icon3D(b.icon, size: 60),
              ),
            ),
            const SizedBox(height: 6),
            Text(b.title, maxLines: 2, textAlign: TextAlign.center, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, height: 1.2)),
            const SizedBox(height: 6),
            if (!b.earned)
              ClipRRect(
                borderRadius: BorderRadius.circular(6),
                child: LinearProgressIndicator(value: b.progress, minHeight: 4, backgroundColor: IvoraColors.mistDeep, color: IvoraColors.blue),
              )
            else
              const Icon(Icons.verified_rounded, color: IvoraColors.blue, size: 16),
          ]),
        ),
      );
}

// ---------------------------------------------------------------- Help centre
class HelpCenterScreen extends StatefulWidget {
  const HelpCenterScreen({super.key});
  @override
  State<HelpCenterScreen> createState() => _HelpCenterScreenState();
}

class _HelpCenterScreenState extends State<HelpCenterScreen> {
  List<FaqGroup>? _faq;
  List<Ticket> _tickets = [];
  String _q = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final api = context.read<AppState>().api;
    try {
      final r = await Future.wait([api.get('/api/content/faq'), api.get('/api/support/tickets')]);
      if (!mounted) return;
      setState(() {
        _faq = ((r[0]['groups'] as List?) ?? []).map((e) => FaqGroup.fromJson(e)).toList();
        _tickets = ((r[1]['tickets'] as List?) ?? []).map((e) => Ticket.fromJson(e)).toList();
      });
    } catch (_) {
      if (mounted) setState(() => _faq ??= []);
    }
  }

  Future<void> _newTicket() async {
    final t = await Navigator.push<Ticket>(context, MaterialPageRoute(builder: (_) => const NewTicketScreen()));
    if (t != null && mounted) {
      await Navigator.push(context, MaterialPageRoute(builder: (_) => TicketScreen(id: t.id)));
      _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final t = Theme.of(context).textTheme;
    final q = _q.toLowerCase();
    final groups = (_faq ?? [])
        .map((g) => (g.title, g.items.where((x) => q.isEmpty || x.$1.toLowerCase().contains(q) || x.$2.toLowerCase().contains(q)).toList()))
        .where((g) => g.$2.isNotEmpty)
        .toList();
    return Scaffold(
      appBar: AppBar(title: const Text('Help & support')),
      floatingActionButton: s.feature('helpDesk')
          ? FloatingActionButton.extended(
              onPressed: _newTicket,
              backgroundColor: IvoraColors.blue,
              foregroundColor: Colors.white,
              icon: const Icon(Icons.chat_bubble_outline_rounded),
              label: const Text('Contact us'),
            )
          : null,
      body: _faq == null
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(padding: const EdgeInsets.fromLTRB(20, 4, 20, 100), children: [
                Row(children: [
                  const Illus('ai_tutor', width: 86, height: 86),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text('How can we help?', style: t.titleLarge),
                      const SizedBox(height: 2),
                      Text('Search common questions or write to our team. We reply in Hindi or English.',
                          style: t.bodySmall?.copyWith(height: 1.35)),
                    ]),
                  ),
                ]),
                const SizedBox(height: 12),
                TextField(
                  onChanged: (v) => setState(() => _q = v),
                  decoration: InputDecoration(
                    hintText: 'Search help',
                    prefixIcon: const Icon(Icons.search_rounded),
                    filled: true,
                    fillColor: IvoraColors.mist,
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide.none),
                  ),
                ),
                if (_tickets.isNotEmpty) ...[
                  const SizedBox(height: 22),
                  Text('Your requests', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                  const SizedBox(height: 8),
                  ..._tickets.map((tk) => _TicketRow(
                        t: tk,
                        onTap: () async {
                          await Navigator.push(context, MaterialPageRoute(builder: (_) => TicketScreen(id: tk.id)));
                          _load();
                        },
                      )),
                ],
                const SizedBox(height: 22),
                if (groups.isEmpty)
                  Padding(
                    padding: const EdgeInsets.all(24),
                    child: Text(_q.isEmpty ? 'No questions yet.' : 'Nothing found. Tap "Contact us" and ask our team.',
                        textAlign: TextAlign.center, style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
                  ),
                ...groups.map((g) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Padding(
                        padding: const EdgeInsets.only(top: 6, bottom: 6),
                        child: Text(g.$1.toUpperCase(),
                            style: const TextStyle(color: IvoraColors.slate, fontSize: 12, letterSpacing: .8, fontWeight: FontWeight.w600)),
                      ),
                      Container(
                        decoration: BoxDecoration(borderRadius: BorderRadius.circular(18), border: Border.all(color: IvoraColors.line)),
                        child: Column(
                          children: [
                            for (var i = 0; i < g.$2.length; i++) ...[
                              if (i > 0) const Divider(height: 1),
                              Theme(
                                data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
                                child: ExpansionTile(
                                  title: Text(g.$2[i].$1, style: const TextStyle(fontWeight: FontWeight.w500, fontSize: 14.5)),
                                  childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
                                  expandedAlignment: Alignment.centerLeft,
                                  children: [Text(g.$2[i].$2, style: const TextStyle(color: IvoraColors.slate, height: 1.45))],
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),
                    ])),
                if (s.supportEmail.isNotEmpty || s.supportPhone.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(
                    [if (s.supportEmail.isNotEmpty) 'Email: ${s.supportEmail}', if (s.supportPhone.isNotEmpty) 'WhatsApp: ${s.supportPhone}'].join('   ·   '),
                    textAlign: TextAlign.center,
                    style: t.bodySmall,
                  ),
                ],
              ]),
            ),
    );
  }
}

class _TicketRow extends StatelessWidget {
  final Ticket t;
  final VoidCallback onTap;
  const _TicketRow({required this.t, required this.onTap});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Material(
          color: IvoraColors.paper,
          borderRadius: BorderRadius.circular(16),
          child: InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: onTap,
            child: Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: t.unread ? IvoraColors.blue : IvoraColors.line)),
              child: Row(children: [
                Badge(
                  isLabelVisible: t.unread,
                  smallSize: 9,
                  backgroundColor: IvoraColors.red,
                  child: const Icon(Icons.forum_outlined, color: IvoraColors.blue),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(t.subject, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600)),
                    Text(t.last, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: IvoraColors.slate, fontSize: 12.5)),
                  ]),
                ),
                const SizedBox(width: 8),
                _StatusChip(t.status),
              ]),
            ),
          ),
        ),
      );
}

class _StatusChip extends StatelessWidget {
  final String status;
  const _StatusChip(this.status);
  @override
  Widget build(BuildContext context) {
    final (label, color) = switch (status) {
      'pending' => ('Replied', IvoraColors.blue),
      'resolved' => ('Solved', IvoraColors.green),
      'closed' => ('Closed', IvoraColors.slate),
      _ => ('Open', IvoraColors.amber),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
      decoration: BoxDecoration(color: color.withValues(alpha: .12), borderRadius: BorderRadius.circular(20)),
      child: Text(label, style: TextStyle(color: color, fontSize: 11.5, fontWeight: FontWeight.w600)),
    );
  }
}

class NewTicketScreen extends StatefulWidget {
  const NewTicketScreen({super.key});
  @override
  State<NewTicketScreen> createState() => _NewTicketScreenState();
}

class _NewTicketScreenState extends State<NewTicketScreen> {
  static const _cats = ['Payment', 'Calls & tutor', 'Lessons', 'Account', 'Suggestion', 'Other'];
  String _cat = 'Calls & tutor';
  final _subject = TextEditingController();
  final _msg = TextEditingController();
  bool _sending = false;

  @override
  void dispose() {
    _subject.dispose();
    _msg.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    setState(() => _sending = true);
    try {
      final r = await context.read<AppState>().api.post('/api/support/tickets', {'subject': _subject.text, 'category': _cat, 'message': _msg.text});
      if (mounted) Navigator.pop(context, Ticket.fromJson(r['ticket']));
    } catch (e) {
      if (mounted) showSnack(context, '$e');
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final ok = _subject.text.trim().length >= 3 && _msg.text.trim().length >= 5;
    InputDecoration deco(String hint) => InputDecoration(
          hintText: hint,
          filled: true,
          fillColor: IvoraColors.mist,
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide.none),
        );
    return Scaffold(
      appBar: AppBar(title: const Text('Contact us')),
      body: ListView(padding: const EdgeInsets.fromLTRB(20, 6, 20, 30), children: [
        const Text('What is it about?', style: TextStyle(fontWeight: FontWeight.w600)),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: _cats
              .map((c) => ChoiceChip(
                    label: Text(c),
                    selected: _cat == c,
                    onSelected: (_) => setState(() => _cat = c),
                    selectedColor: IvoraColors.mistDeep,
                    labelStyle: TextStyle(color: _cat == c ? IvoraColors.blue : IvoraColors.ink, fontWeight: FontWeight.w500),
                  ))
              .toList(),
        ),
        const SizedBox(height: 18),
        TextField(controller: _subject, onChanged: (_) => setState(() {}), maxLength: 120, decoration: deco('Short subject, e.g. "Premium not active"')),
        const SizedBox(height: 6),
        TextField(
          controller: _msg,
          onChanged: (_) => setState(() {}),
          minLines: 5,
          maxLines: 10,
          decoration: deco('Tell us what happened. Hindi or English is fine.'),
        ),
        const SizedBox(height: 22),
        PrimaryButton(label: 'Send', icon: Icons.send_rounded, loading: _sending, onPressed: ok ? _send : null),
      ]),
    );
  }
}

class TicketScreen extends StatefulWidget {
  final String id;
  const TicketScreen({super.key, required this.id});
  @override
  State<TicketScreen> createState() => _TicketScreenState();
}

class _TicketScreenState extends State<TicketScreen> {
  Ticket? _t;
  final _msg = TextEditingController();
  bool _sending = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _msg.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final r = await context.read<AppState>().api.get('/api/support/tickets/${widget.id}');
      if (mounted) setState(() => _t = Ticket.fromJson(r['ticket']));
    } catch (e) {
      if (mounted) showSnack(context, '$e');
    }
  }

  Future<void> _send() async {
    final text = _msg.text.trim();
    if (text.isEmpty) return;
    setState(() => _sending = true);
    try {
      final r = await context.read<AppState>().api.post('/api/support/tickets/${widget.id}/reply', {'message': text});
      _msg.clear();
      if (mounted) setState(() => _t = Ticket.fromJson(r['ticket']));
    } catch (e) {
      if (mounted) showSnack(context, '$e');
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = _t;
    return Scaffold(
      appBar: AppBar(title: Text(t?.subject ?? 'Request'), actions: [if (t != null) Padding(padding: const EdgeInsets.only(right: 14), child: Center(child: _StatusChip(t.status)))]),
      body: t == null
          ? const Center(child: CircularProgressIndicator())
          : Column(children: [
              Expanded(
                child: RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
                    children: t.messages.map((m) {
                      final mine = m.from == 'user';
                      return Align(
                        alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
                        child: Container(
                          constraints: BoxConstraints(maxWidth: MediaQuery.of(context).size.width * .8),
                          margin: const EdgeInsets.only(bottom: 10),
                          padding: const EdgeInsets.fromLTRB(14, 10, 14, 8),
                          decoration: BoxDecoration(
                            gradient: mine ? IvoraColors.brand : null,
                            color: mine ? null : IvoraColors.mist,
                            borderRadius: BorderRadius.only(
                              topLeft: const Radius.circular(18),
                              topRight: const Radius.circular(18),
                              bottomLeft: Radius.circular(mine ? 18 : 4),
                              bottomRight: Radius.circular(mine ? 4 : 18),
                            ),
                          ),
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            if (!mine)
                              Text(m.by.isEmpty ? 'Ivora support' : m.by,
                                  style: const TextStyle(color: IvoraColors.blue, fontSize: 12, fontWeight: FontWeight.w600)),
                            Text(m.text, style: TextStyle(color: mine ? Colors.white : IvoraColors.ink, height: 1.4)),
                            const SizedBox(height: 4),
                            Text(DateFormat('d MMM, h:mm a').format(m.at),
                                style: TextStyle(color: mine ? Colors.white70 : IvoraColors.slate, fontSize: 10.5)),
                          ]),
                        ),
                      );
                    }).toList(),
                  ),
                ),
              ),
              if (t.status != 'closed')
                SafeArea(
                  top: false,
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(12, 6, 12, 10),
                    child: Row(children: [
                      Expanded(
                        child: TextField(
                          controller: _msg,
                          minLines: 1,
                          maxLines: 4,
                          decoration: InputDecoration(
                            hintText: 'Write a message',
                            filled: true,
                            fillColor: IvoraColors.mist,
                            contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                            border: OutlineInputBorder(borderRadius: BorderRadius.circular(24), borderSide: BorderSide.none),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      IconButton.filled(
                        style: IconButton.styleFrom(backgroundColor: IvoraColors.blue),
                        onPressed: _sending ? null : _send,
                        icon: _sending
                            ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                            : const Icon(Icons.send_rounded, color: Colors.white),
                      ),
                    ]),
                  ),
                )
              else
                const SafeArea(top: false, child: Padding(padding: EdgeInsets.all(16), child: Text('This request is closed.', style: TextStyle(color: IvoraColors.slate)))),
            ]),
    );
  }
}

// ---------------------------------------------------------------- Pages (privacy, terms, about…)
class ContentPageScreen extends StatefulWidget {
  final String slug;
  final String? title;
  const ContentPageScreen({super.key, required this.slug, this.title});
  @override
  State<ContentPageScreen> createState() => _ContentPageScreenState();
}

class _ContentPageScreenState extends State<ContentPageScreen> {
  Map<String, dynamic>? _p;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await context.read<AppState>().api.get('/api/content/pages/${widget.slug}');
      if (mounted) setState(() => _p = r);
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = _p;
    return Scaffold(
      appBar: AppBar(title: Text(p?['title'] ?? widget.title ?? '')),
      body: p == null
          ? Center(child: _error == null ? const CircularProgressIndicator() : _Retry(msg: _error!, onRetry: _load))
          : ListView(padding: const EdgeInsets.fromLTRB(22, 4, 22, 40), children: [
              ...markdownBlocks(context, '${p['body'] ?? ''}'),
              if (p['updatedAt'] != null) ...[
                const SizedBox(height: 20),
                Text('Last updated ${DateFormat('d MMMM yyyy').format(DateTime.parse('${p['updatedAt']}').toLocal())}',
                    style: const TextStyle(color: IvoraColors.slate, fontSize: 12)),
              ],
            ]),
    );
  }
}

/// Tiny markdown: "# heading", "- list", "**bold**", paragraphs.
List<Widget> markdownBlocks(BuildContext context, String md) {
  final t = Theme.of(context).textTheme;
  TextSpan inline(String s, TextStyle? style) {
    final spans = <TextSpan>[];
    final rx = RegExp(r'\*\*(.+?)\*\*');
    var last = 0;
    for (final m in rx.allMatches(s)) {
      if (m.start > last) spans.add(TextSpan(text: s.substring(last, m.start)));
      spans.add(TextSpan(text: m.group(1), style: const TextStyle(fontWeight: FontWeight.w700)));
      last = m.end;
    }
    if (last < s.length) spans.add(TextSpan(text: s.substring(last)));
    return TextSpan(style: style, children: spans);
  }

  final out = <Widget>[];
  for (final raw in md.split('\n')) {
    final l = raw.trim();
    if (l.isEmpty) continue;
    final h = RegExp(r'^(#{1,3}) (.*)$').firstMatch(l);
    if (h != null) {
      final level = h.group(1)!.length;
      out.add(Padding(
        padding: EdgeInsets.only(top: out.isEmpty ? 4 : 18, bottom: 6),
        child: Text(h.group(2)!, style: level == 1 ? t.headlineSmall : t.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
      ));
    } else if (l.startsWith('- ') || l.startsWith('* ')) {
      out.add(Padding(
        padding: const EdgeInsets.only(bottom: 6, left: 4),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Padding(padding: EdgeInsets.only(top: 8, right: 10), child: CircleAvatar(radius: 3, backgroundColor: IvoraColors.blue)),
          Expanded(child: Text.rich(inline(l.substring(2), t.bodyLarge?.copyWith(height: 1.5)))),
        ]),
      ));
    } else {
      out.add(Padding(padding: const EdgeInsets.only(bottom: 10), child: Text.rich(inline(l, t.bodyLarge?.copyWith(height: 1.55)))));
    }
  }
  return out;
}

/// Opens an outside web page inside the app (links from banners and notifications).
class WebPageScreen extends StatelessWidget {
  final String url;
  final String title;
  const WebPageScreen({super.key, required this.url, this.title = ''});
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(title.isEmpty ? Uri.tryParse(url)?.host ?? '' : title)),
        body: InAppWebView(initialUrlRequest: URLRequest(url: WebUri(url))),
      );
}

class _Retry extends StatelessWidget {
  final String msg;
  final VoidCallback onRetry;
  const _Retry({required this.msg, required this.onRetry});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.all(24),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          const Illus('empty_state', width: 120, height: 120),
          const SizedBox(height: 10),
          Text(msg, textAlign: TextAlign.center, style: const TextStyle(color: IvoraColors.slate)),
          const SizedBox(height: 12),
          TextButton(onPressed: onRetry, child: const Text('Try again')),
        ]),
      );
}
