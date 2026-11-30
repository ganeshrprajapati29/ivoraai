import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../services/app_state.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/media.dart';
import 'call_screen.dart';

/// A Voice Chat mode (who is learning). Comes from GET /api/voice/audiences, with a built-in fallback.
class VoiceAudience {
  final String id, title, subtitle, emoji, icon;
  final List<String> starters;
  const VoiceAudience(this.id, this.title, this.subtitle, this.emoji, this.icon, this.starters);
  factory VoiceAudience.fromJson(Map<String, dynamic> j) => VoiceAudience(
        '${j['id']}',
        j['title'] ?? '',
        j['subtitle'] ?? '',
        j['emoji'] ?? '💬',
        j['icon'] ?? 'roleplay',
        ((j['starters'] as List?) ?? []).map((e) => '$e').toList(),
      );

  static const fallback = [
    VoiceAudience('kids', 'Kids', 'Fun English for ages 6–12', '🧒', 'kids_learning',
        ['Tell me a short story', 'Let\'s play a word game', 'What animals do you know?']),
    VoiceAudience('home', 'Ghar & daily life', 'For homemakers — market, school, doctor', '🏡', 'daily_goal',
        ['Help me talk to my child\'s teacher', 'How to talk to a doctor', 'Practise a phone call']),
    VoiceAudience('student', 'Students', 'School, college, exams & presentations', '🎓', 'lesson',
        ['Practise introducing myself in class', 'Help me with a presentation']),
    VoiceAudience('work', 'Office & jobs', 'Interviews, meetings, calls, emails', '💼', 'interview',
        ['Mock job interview', 'Tell me about yourself — practise']),
    VoiceAudience('everyday', 'Everyday talk', 'Anyone — chat about anything', '💬', 'roleplay',
        ['Let\'s just chat', 'Talk about my day', 'Correct my English while we talk']),
  ];
}

/// The animated voice orb (designer video in a circle, gradient sphere underneath).
class VoiceOrb extends StatelessWidget {
  final double size;
  const VoiceOrb({super.key, this.size = 120});
  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          gradient: const RadialGradient(
            center: Alignment(-.3, -.4),
            colors: [Color(0xFFCFE1FF), Color(0xFF6D9CF2), Color(0xFF2F6FE0), Color(0xFF2A56C9)],
            stops: [0, .4, .75, 1],
          ),
          boxShadow: [BoxShadow(color: const Color(0xFF2F6FE0).withValues(alpha: .35), blurRadius: size * .3, offset: Offset(0, size * .12))],
        ),
        child: ClipOval(
          child: LoopVideo(asset: 'assets/video/voice_orb.mp4', poster: 'assets/video/voice_orb_poster.jpg'),
        ),
      );
}

/// Voice Chat home: pick who is learning, see how it works, start talking.
class VoiceChatScreen extends StatefulWidget {
  final String? initialAudience;
  const VoiceChatScreen({super.key, this.initialAudience});
  @override
  State<VoiceChatScreen> createState() => _VoiceChatScreenState();
}

class _VoiceChatScreenState extends State<VoiceChatScreen> {
  static String _lastChoice = 'everyday';
  List<VoiceAudience> _list = VoiceAudience.fallback;
  late String _sel = widget.initialAudience ?? _lastChoice;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await context.read<AppState>().api.get('/api/voice/audiences');
      final list = ((r['audiences'] as List?) ?? []).map((e) => VoiceAudience.fromJson(Map<String, dynamic>.from(e))).toList();
      if (list.isNotEmpty && mounted) setState(() => _list = list);
    } catch (_) {
      // Built-in list is fine
    }
  }

  Future<void> _go() async {
    _lastChoice = _sel;
    await startVoiceChat(context, _sel);
    if (mounted) context.read<AppState>().refreshHome();
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final s = context.watch<AppState>();
    final sel = _list.firstWhere((a) => a.id == _sel, orElse: () => _list.last);
    final left = (s.usage.remainingSeconds / 60).floor();
    return Scaffold(
      backgroundColor: const Color(0xFFFBFBFC),
      appBar: AppBar(title: const Text('Voice chat'), backgroundColor: const Color(0xFFFBFBFC)),
      body: SafeArea(
        child: Column(children: [
          Expanded(
            child: ListView(padding: const EdgeInsets.fromLTRB(20, 4, 20, 20), children: [
              const Center(child: VoiceOrb(size: 132)),
              const SizedBox(height: 18),
              Text('Talk to ${s.tutor.name}, just like a phone call', textAlign: TextAlign.center, style: t.headlineMedium),
              const SizedBox(height: 6),
              Text('No camera, no pressure. Speak in English — or Hindi when you\'re stuck. You can also type.',
                  textAlign: TextAlign.center, style: t.bodyLarge?.copyWith(color: IvoraColors.slate)),
              const SizedBox(height: 26),
              Text('Who is learning?', style: t.titleLarge),
              const SizedBox(height: 4),
              Text('The tutor changes its words, topics and speed for you.', style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
              const SizedBox(height: 12),
              ..._list.map((a) => _AudienceTile(a: a, selected: a.id == _sel, onTap: () => setState(() => _sel = a.id))),
              const SizedBox(height: 18),
              if (sel.starters.isNotEmpty) ...[
                Text('You can say things like', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: sel.starters
                      .map((x) => Container(
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(30), border: Border.all(color: IvoraColors.line)),
                            child: Text('“$x”', style: const TextStyle(fontSize: 13.5)),
                          ))
                      .toList(),
                ),
                const SizedBox(height: 24),
              ],
              Text('How it works', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
              const SizedBox(height: 10),
              const _Step(icon: 'pronunciation', title: 'Just start talking', text: 'The orb moves when your tutor speaks. Talk anytime — even in the middle — and it stops to listen.'),
              const _Step(icon: 'translate', title: 'Stuck? Use Hindi or type', text: 'Say it in Hindi and hear the English way to say it. Tap "Type" to write instead.'),
              const _Step(icon: 'roleplay', title: 'Tap ＋ for help', text: 'Suggestions, slower speech, Hindi explanation, captions on/off.'),
              const _Step(icon: 'grammar', title: 'Get your report', text: 'Tap ✕ to finish. You get corrections, new words and your score.'),
            ]),
          ),
          Container(
            padding: const EdgeInsets.fromLTRB(20, 10, 20, 14),
            decoration: const BoxDecoration(color: Color(0xFFFBFBFC), border: Border(top: BorderSide(color: IvoraColors.line))),
            child: Column(children: [
              PrimaryButton(label: 'Start voice chat · ${sel.title}', icon: Icons.graphic_eq_rounded, onPressed: _go),
              const SizedBox(height: 6),
              Text(left > 0 ? '$left min of talk time left today' : 'Today\'s minutes are used up', style: t.bodySmall),
            ]),
          ),
        ]),
      ),
    );
  }
}

class _AudienceTile extends StatelessWidget {
  final VoiceAudience a;
  final bool selected;
  final VoidCallback onTap;
  const _AudienceTile({required this.a, required this.selected, required this.onTap});
  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: GestureDetector(
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 160),
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: selected ? IvoraColors.blue : IvoraColors.line, width: selected ? 2 : 1),
            boxShadow: selected ? [BoxShadow(color: IvoraColors.blue.withValues(alpha: .14), blurRadius: 16, offset: const Offset(0, 6))] : null,
          ),
          child: Row(children: [
            Container(
              width: 58,
              height: 58,
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(color: IvoraColors.mist, borderRadius: BorderRadius.circular(16)),
              child: Illus(a.icon),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('${a.emoji}  ${a.title}', style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                Text(a.subtitle, style: t.bodySmall),
              ]),
            ),
            Icon(selected ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded,
                color: selected ? IvoraColors.blue : IvoraColors.slate),
          ]),
        ),
      ),
    );
  }
}

class _Step extends StatelessWidget {
  final String icon, title, text;
  const _Step({required this.icon, required this.title, required this.text});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon3D(icon, size: 34),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15)),
              Text(text, style: const TextStyle(color: IvoraColors.slate, fontSize: 13.5, height: 1.35)),
            ]),
          ),
        ]),
      );
}
