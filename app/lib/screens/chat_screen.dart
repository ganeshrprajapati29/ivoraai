import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../services/api.dart';
import '../services/app_state.dart';
import '../services/voice.dart';
import '../theme.dart';
import '../widgets/brand_art.dart';
import '../widgets/common.dart';
import '../widgets/media.dart';
import 'paywall_screen.dart';

/// Text chat home: pick what to chat about, or continue an earlier chat.
class ChatHomeScreen extends StatefulWidget {
  const ChatHomeScreen({super.key});
  @override
  State<ChatHomeScreen> createState() => _ChatHomeScreenState();
}

class _ChatHomeScreenState extends State<ChatHomeScreen> {
  List<Map<String, dynamic>> _modes = const [];
  List<Map<String, dynamic>> _threads = const [];
  Map<String, dynamic>? _usage;
  bool _loading = true;
  String? _starting;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final api = context.read<AppState>().api;
    try {
      final r = await Future.wait([api.get('/api/chat/modes'), api.get('/api/chat/threads')]);
      if (!mounted) return;
      setState(() {
        _modes = List<Map<String, dynamic>>.from(r[0]['modes'] ?? const []);
        _threads = List<Map<String, dynamic>>.from(r[1]['threads'] ?? const []);
        _usage = r[1]['usage'] as Map<String, dynamic>?;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _loading = false);
      showSnack(context, '$e');
    }
  }

  Future<void> _start(String mode, {String? scenarioId}) async {
    setState(() => _starting = scenarioId ?? mode);
    try {
      final r = await context.read<AppState>().api.post('/api/chat/threads', {'mode': mode, if (scenarioId != null) 'scenarioId': scenarioId});
      if (!mounted) return;
      final id = '${r['thread']['id']}';
      await Navigator.push(
          context, MaterialPageRoute(builder: (_) => ChatScreen(threadId: id, initial: List<Map<String, dynamic>>.from(r['messages'] ?? const []))));
      _load();
    } catch (e) {
      if (mounted) showSnack(context, '$e');
    } finally {
      if (mounted) setState(() => _starting = null);
    }
  }

  Future<void> _open(String id) async {
    await Navigator.push(context, MaterialPageRoute(builder: (_) => ChatScreen(threadId: id)));
    _load();
  }

  Future<void> _delete(String id) async {
    setState(() => _threads = _threads.where((t) => '${t['id']}' != id).toList());
    try {
      await context.read<AppState>().api.delete('/api/chat/threads/$id');
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final tutor = context.watch<AppState>().tutor;
    return Scaffold(
      appBar: AppBar(title: const Text('Chat with your tutor')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(padding: const EdgeInsets.fromLTRB(20, 4, 20, 32), children: [
                Panel(
                  color: IvoraColors.mist,
                  child: Row(children: [
                    TutorAvatar(tutorId: tutor.id, size: 56),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text('Type to ${tutor.name}', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                        const SizedBox(height: 2),
                        Text('Chat about anything in English, Hindi or Hinglish. Mistakes get a gentle “say it better”.',
                            style: t.bodySmall?.copyWith(color: IvoraColors.slate, height: 1.35)),
                      ]),
                    ),
                  ]),
                ),
                if (_usage != null) ...[
                  const SizedBox(height: 8),
                  Text('Today: ${_usage!['used']} of ${_usage!['limit']} messages', style: t.bodySmall?.copyWith(color: IvoraColors.slate)),
                ],
                const SizedBox(height: 18),
                Text('Start a new chat', style: t.titleLarge),
                const SizedBox(height: 10),
                ..._modes.map((m) => Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Panel(
                        color: IvoraColors.paper,
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                        onTap: _starting == null ? () => _start('${m['id']}') : null,
                        child: Row(children: [
                          Text('${m['emoji'] ?? '💬'}', style: const TextStyle(fontSize: 26)),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Text('${m['title']}', style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15)),
                              Text('${m['desc'] ?? ''}', style: const TextStyle(color: IvoraColors.slate, fontSize: 12.5)),
                            ]),
                          ),
                          if (_starting == m['id'])
                            const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
                          else
                            const Icon(Icons.chevron_right_rounded, color: IvoraColors.slate),
                        ]),
                      ),
                    )),
                Builder(builder: (context) {
                  final st = context.read<AppState>();
                  final free = st.scenarios.where((x) => !x.premium || (st.user?.isPremium ?? false)).take(8).toList();
                  if (free.isEmpty) return const SizedBox.shrink();
                  return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    const SizedBox(height: 10),
                    Text('Role-play by typing', style: t.titleLarge),
                    const SizedBox(height: 4),
                    Text('Practise a real situation — the tutor plays the other person.', style: t.bodySmall?.copyWith(color: IvoraColors.slate)),
                    const SizedBox(height: 10),
                    SizedBox(
                      height: 92,
                      child: ListView.separated(
                        scrollDirection: Axis.horizontal,
                        itemCount: free.length,
                        separatorBuilder: (_, __) => const SizedBox(width: 8),
                        itemBuilder: (_, i) {
                          final sc = free[i];
                          return SizedBox(
                            width: 132,
                            child: Panel(
                              color: IvoraColors.paper,
                              padding: const EdgeInsets.all(12),
                              onTap: _starting == null ? () => _start('roleplay', scenarioId: sc.id) : null,
                              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                _starting == sc.id
                                    ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2))
                                    : Text(sc.emoji, style: const TextStyle(fontSize: 22)),
                                const Spacer(),
                                Text(sc.title, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 12.5, height: 1.2)),
                              ]),
                            ),
                          );
                        },
                      ),
                    ),
                  ]);
                }),
                if (_threads.isNotEmpty) ...[
                  const SizedBox(height: 18),
                  Text('Your chats', style: t.titleLarge),
                  const SizedBox(height: 10),
                  ..._threads.map((th) => Dismissible(
                        key: ValueKey('${th['id']}'),
                        direction: DismissDirection.endToStart,
                        background: Container(
                          alignment: Alignment.centerRight,
                          padding: const EdgeInsets.only(right: 20),
                          color: IvoraColors.red.withValues(alpha: .1),
                          child: const Icon(Icons.delete_outline_rounded, color: IvoraColors.red),
                        ),
                        onDismissed: (_) => _delete('${th['id']}'),
                        child: ListTile(
                          contentPadding: EdgeInsets.zero,
                          leading: CircleAvatar(
                            backgroundColor: IvoraColors.mist,
                            child: Text('${th['emoji'] ?? '💬'}', style: const TextStyle(fontSize: 20)),
                          ),
                          title: Text('${th['title'] ?? 'Chat'}', style: const TextStyle(fontWeight: FontWeight.w600)),
                          subtitle: Text('${th['lastText'] ?? ''}', maxLines: 1, overflow: TextOverflow.ellipsis),
                          trailing: Text(_ago(th['lastAt']), style: t.bodySmall),
                          onTap: () => _open('${th['id']}'),
                        ),
                      )),
                  Text('Swipe left to delete a chat', style: t.bodySmall?.copyWith(color: IvoraColors.slate)),
                ],
              ]),
            ),
    );
  }
}

String _ago(dynamic iso) {
  final d = DateTime.tryParse('${iso ?? ''}');
  if (d == null) return '';
  final m = DateTime.now().difference(d.toLocal()).inMinutes;
  if (m < 1) return 'now';
  if (m < 60) return '${m}m';
  if (m < 1440) return '${m ~/ 60}h';
  return '${m ~/ 1440}d';
}

/// One chat: WhatsApp-style bubbles, corrections, reply ideas, voice typing and read-aloud.
class ChatScreen extends StatefulWidget {
  final String threadId;
  final List<Map<String, dynamic>>? initial;
  const ChatScreen({super.key, required this.threadId, this.initial});
  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  final _text = TextEditingController();
  final _scroll = ScrollController();
  final List<Map<String, dynamic>> _msgs = [];
  String _title = 'Chat';
  String? _tutorId;
  String _tutorName = 'Tutor';
  bool _sending = false;
  bool _listening = false;
  bool _speakReplies = true;

  @override
  void initState() {
    super.initState();
    final s = context.read<AppState>();
    _tutorId = s.tutor.id;
    _tutorName = s.tutor.name;
    if (widget.initial != null) {
      _msgs.addAll(widget.initial!);
      WidgetsBinding.instance.addPostFrameCallback((_) => _speakLastTutor());
    }
    _load();
  }

  @override
  void dispose() {
    IvoraVoice.instance.stop();
    _text.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final r = await context.read<AppState>().api.get('/api/chat/threads/${widget.threadId}');
      if (!mounted) return;
      setState(() {
        _title = '${r['thread']['title'] ?? 'Chat'}';
        _tutorId = '${r['thread']['tutorId'] ?? _tutorId}';
        _tutorName = '${r['thread']['tutorName'] ?? _tutorName}';
        _msgs
          ..clear()
          ..addAll(List<Map<String, dynamic>>.from(r['messages'] ?? const []));
      });
      _toBottom();
    } catch (e) {
      if (mounted && _msgs.isEmpty) showSnack(context, '$e');
    }
  }

  void _speakLastTutor() {
    if (!_speakReplies) return;
    final last = _msgs.lastWhere((m) => m['role'] == 'tutor', orElse: () => const {});
    if (last.isNotEmpty) IvoraVoice.instance.say('${last['text']}', tutorId: _tutorId);
  }

  void _toBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) _scroll.animateTo(_scroll.position.maxScrollExtent + 200, duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
    });
  }

  Future<void> _send([String? preset]) async {
    final text = (preset ?? _text.text).trim();
    if (text.isEmpty || _sending) return;
    IvoraVoice.instance.stop();
    _text.clear();
    final pending = {'role': 'user', 'text': text, 'pending': true};
    setState(() {
      _msgs.add(pending);
      _sending = true;
    });
    _toBottom();
    try {
      final r = await context.read<AppState>().api.post('/api/chat/threads/${widget.threadId}/messages', {'text': text});
      if (!mounted) return;
      setState(() {
        final i = _msgs.indexOf(pending);
        if (i >= 0) _msgs[i] = Map<String, dynamic>.from(r['mine']);
        _msgs.add(Map<String, dynamic>.from(r['reply']));
      });
      _toBottom();
      _speakLastTutor();
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _msgs.remove(pending);
        _text.text = text;
      });
      if (e.code == 'LIMIT_REACHED' && !context.read<AppState>().user!.isPremium) {
        Navigator.push(context, MaterialPageRoute(builder: (_) => const PaywallScreen(limitReached: true)));
      }
      showSnack(context, e.message);
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _mic() async {
    final v = IvoraVoice.instance;
    if (_listening) {
      final heard = await v.stopListeningText();
      if (!mounted) return;
      setState(() => _listening = false);
      if (heard.isNotEmpty) {
        _text.text = heard;
        _text.selection = TextSelection.collapsed(offset: heard.length);
      }
      return;
    }
    final ok = await v.startListening();
    if (!mounted) return;
    if (!ok) {
      showSnack(context, 'Voice typing is not available on this phone. Please type instead.');
      return;
    }
    setState(() => _listening = true);
  }

  @override
  Widget build(BuildContext context) {
    final lastTutor = _msgs.lastWhere((m) => m['role'] == 'tutor', orElse: () => const {});
    final ideas = _sending ? const <String>[] : List<String>.from(lastTutor['suggestions'] ?? const []);
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 0,
        title: Row(children: [
          if (_tutorId != null) TutorAvatar(tutorId: _tutorId!, size: 38, ring: false, listenToVoice: true),
          const SizedBox(width: 10),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(_tutorName, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 16)),
              Text(_sending ? 'typing…' : _title,
                  style: TextStyle(fontSize: 12, color: _sending ? IvoraColors.green : IvoraColors.slate), overflow: TextOverflow.ellipsis),
            ]),
          ),
        ]),
        actions: [
          IconButton(
            tooltip: _speakReplies ? 'Reading replies aloud' : 'Replies are silent',
            icon: Icon(_speakReplies ? Icons.volume_up_rounded : Icons.volume_off_rounded),
            onPressed: () {
              setState(() => _speakReplies = !_speakReplies);
              if (!_speakReplies) IvoraVoice.instance.stop();
            },
          ),
        ],
      ),
      body: Column(children: [
        Expanded(
          child: ListView.builder(
            controller: _scroll,
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
            itemCount: _msgs.length + (_sending ? 1 : 0),
            itemBuilder: (_, i) {
              if (i == _msgs.length) return const _Typing();
              final m = _msgs[i];
              return m['role'] == 'user' ? _MyBubble(m: m, tutorId: _tutorId) : _TutorBubble(m: m, tutorId: _tutorId);
            },
          ),
        ),
        if (ideas.isNotEmpty)
          SizedBox(
            height: 46,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
              children: ideas
                  .map((s) => Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ActionChip(
                          avatar: const Icon(Icons.lightbulb_outline_rounded, size: 16, color: IvoraColors.amber),
                          label: Text(s, style: const TextStyle(fontSize: 13)),
                          onPressed: () => _send(s),
                        ),
                      ))
                  .toList(),
            ),
          ),
        if (_listening)
          ValueListenableBuilder<String>(
            valueListenable: IvoraVoice.instance.partial,
            builder: (_, p, __) => Padding(
              padding: const EdgeInsets.fromLTRB(18, 6, 18, 0),
              child: Row(children: [
                const Icon(Icons.graphic_eq_rounded, color: IvoraColors.red, size: 18),
                const SizedBox(width: 8),
                Expanded(child: Text(p.isEmpty ? 'Listening… speak now' : p, style: const TextStyle(color: IvoraColors.slate))),
              ]),
            ),
          ),
        SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(10, 6, 10, 10),
            child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
              Expanded(
                child: Container(
                  decoration: BoxDecoration(color: IvoraColors.mist, borderRadius: BorderRadius.circular(24)),
                  padding: const EdgeInsets.only(left: 16, right: 4),
                  child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                    Expanded(
                      child: TextField(
                        controller: _text,
                        minLines: 1,
                        maxLines: 5,
                        textCapitalization: TextCapitalization.sentences,
                        decoration: const InputDecoration(
                          hintText: 'Type in English, Hindi or Hinglish…',
                          border: InputBorder.none,
                          enabledBorder: InputBorder.none,
                          focusedBorder: InputBorder.none,
                          filled: false,
                          contentPadding: EdgeInsets.symmetric(vertical: 12),
                        ),
                        onSubmitted: (_) => _send(),
                      ),
                    ),
                    IconButton(
                      tooltip: 'Speak to type',
                      icon: Icon(_listening ? Icons.stop_circle_rounded : Icons.mic_none_rounded, color: _listening ? IvoraColors.red : IvoraColors.slate),
                      onPressed: _mic,
                    ),
                  ]),
                ),
              ),
              const SizedBox(width: 8),
              Material(
                shape: const CircleBorder(),
                clipBehavior: Clip.antiAlias,
                child: Ink(
                  decoration: const BoxDecoration(gradient: IvoraColors.brand),
                  child: IconButton(
                    icon: const Icon(Icons.send_rounded, color: Colors.white),
                    onPressed: _sending ? null : () => _send(),
                  ),
                ),
              ),
            ]),
          ),
        ),
      ]),
    );
  }
}

class _TutorBubble extends StatelessWidget {
  final Map<String, dynamic> m;
  final String? tutorId;
  const _TutorBubble({required this.m, this.tutorId});
  @override
  Widget build(BuildContext context) {
    final words = List<Map<String, dynamic>>.from(m['words'] ?? const []);
    return Align(
      alignment: Alignment.centerLeft,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: MediaQuery.of(context).size.width * .8),
        child: Container(
          margin: const EdgeInsets.only(bottom: 10),
          padding: const EdgeInsets.fromLTRB(14, 10, 6, 10),
          decoration: const BoxDecoration(
            color: IvoraColors.mist,
            borderRadius: BorderRadius.only(topLeft: Radius.circular(4), topRight: Radius.circular(18), bottomLeft: Radius.circular(18), bottomRight: Radius.circular(18)),
          ),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(child: Padding(padding: const EdgeInsets.only(top: 4), child: Text('${m['text']}', style: const TextStyle(fontSize: 15.5, height: 1.4)))),
              IconButton(
                visualDensity: VisualDensity.compact,
                icon: const Icon(Icons.volume_up_rounded, size: 20, color: IvoraColors.blue),
                onPressed: () => IvoraVoice.instance.say('${m['text']}', tutorId: tutorId),
              ),
            ]),
            if (words.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 6, right: 8),
                child: Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: words
                      .map((w) => Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                            decoration: BoxDecoration(color: IvoraColors.paper, borderRadius: BorderRadius.circular(12), border: Border.all(color: IvoraColors.line)),
                            child: Text('📌 ${w['word']}${(w['meaning'] ?? '').toString().isEmpty ? '' : ' — ${w['meaning']}'}',
                                style: const TextStyle(fontSize: 12.5)),
                          ))
                      .toList(),
                ),
              ),
          ]),
        ),
      ),
    );
  }
}

class _MyBubble extends StatelessWidget {
  final Map<String, dynamic> m;
  final String? tutorId;
  const _MyBubble({required this.m, this.tutorId});
  @override
  Widget build(BuildContext context) {
    final c = m['correction'] as Map<String, dynamic>?;
    final pending = m['pending'] == true;
    return Align(
      alignment: Alignment.centerRight,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: MediaQuery.of(context).size.width * .8),
        child: Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
          Container(
            margin: EdgeInsets.only(bottom: c == null ? 10 : 4),
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            decoration: BoxDecoration(
              gradient: IvoraColors.brand,
              borderRadius: const BorderRadius.only(topLeft: Radius.circular(18), topRight: Radius.circular(4), bottomLeft: Radius.circular(18), bottomRight: Radius.circular(18)),
            ),
            child: Opacity(
              opacity: pending ? .7 : 1,
              child: Text('${m['text']}', style: const TextStyle(color: Colors.white, fontSize: 15.5, height: 1.4)),
            ),
          ),
          if (c != null && (c['better'] ?? '').toString().isNotEmpty)
            Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.fromLTRB(12, 8, 4, 8),
              decoration: BoxDecoration(
                color: const Color(0xFFE3F6EE),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: IvoraColors.green.withValues(alpha: .4)),
              ),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const Padding(padding: EdgeInsets.only(top: 2), child: Icon3D('pronunciation', size: 22)),
                const SizedBox(width: 8),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    const Text('Say it better', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: IvoraColors.green)),
                    const SizedBox(height: 2),
                    Text('${c['better']}', style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600, height: 1.35)),
                    if ((c['explain'] ?? '').toString().isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.only(top: 3),
                        child: Text('${c['explain']}', style: const TextStyle(fontSize: 12.5, color: IvoraColors.slate, height: 1.35)),
                      ),
                  ]),
                ),
                IconButton(
                  visualDensity: VisualDensity.compact,
                  icon: const Icon(Icons.volume_up_rounded, size: 20, color: IvoraColors.green),
                  onPressed: () => IvoraVoice.instance.say('${c['better']}', slow: true, tutorId: tutorId),
                ),
              ]),
            ),
        ]),
      ),
    );
  }
}

class _Typing extends StatefulWidget {
  const _Typing();
  @override
  State<_Typing> createState() => _TypingState();
}

class _TypingState extends State<_Typing> with SingleTickerProviderStateMixin {
  late final AnimationController _a = AnimationController(vsync: this, duration: const Duration(milliseconds: 900))..repeat();
  @override
  void dispose() {
    _a.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Align(
        alignment: Alignment.centerLeft,
        child: Container(
          margin: const EdgeInsets.only(bottom: 10),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          decoration: BoxDecoration(color: IvoraColors.mist, borderRadius: BorderRadius.circular(18)),
          child: AnimatedBuilder(
            animation: _a,
            builder: (_, __) => Row(
              mainAxisSize: MainAxisSize.min,
              children: List.generate(3, (i) {
                final v = ((_a.value * 3 - i) % 3);
                final up = v < 1 ? v : 0.0;
                return Container(
                  margin: const EdgeInsets.symmetric(horizontal: 2.5),
                  width: 7,
                  height: 7,
                  transform: Matrix4.translationValues(0, -4 * up, 0),
                  decoration: BoxDecoration(color: IvoraColors.slate.withValues(alpha: .5 + .5 * up), shape: BoxShape.circle),
                );
              }),
            ),
          ),
        ),
      );
}
