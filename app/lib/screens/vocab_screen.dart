import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../services/voice.dart';
import '../theme.dart';
import '../widgets/media.dart';
import '../widgets/brand_art.dart';
import '../widgets/common.dart';
import '../widgets/voice_widgets.dart';

/// "My words": every useful word from calls and lessons, saved automatically, revised with flashcards.
class VocabScreen extends StatefulWidget {
  const VocabScreen({super.key});
  @override
  State<VocabScreen> createState() => _VocabScreenState();
}

class _VocabScreenState extends State<VocabScreen> {
  String _filter = 'all';
  List<VocabItem>? _items;
  int _due = 0, _total = 0, _mastered = 0;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await context.read<AppState>().api.get('/api/vocab?filter=$_filter');
      if (!mounted) return;
      setState(() {
        _items = ((r['items'] as List?) ?? []).map((e) => VocabItem.fromJson(e)).toList();
        _due = (r['due'] as num?)?.toInt() ?? 0;
        _total = (r['total'] as num?)?.toInt() ?? 0;
        _mastered = (r['mastered'] as num?)?.toInt() ?? 0;
        _error = null;
      });
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  Future<void> _review() async {
    await Navigator.push(context, MaterialPageRoute(builder: (_) => const VocabReviewScreen()));
    _load();
    if (mounted) context.read<AppState>().refreshHome();
  }

  Future<void> _add() async {
    final word = TextEditingController();
    final meaning = TextEditingController();
    final ok = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (c) => Padding(
        padding: EdgeInsets.fromLTRB(24, 22, 24, 24 + MediaQuery.of(c).viewInsets.bottom),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('Save a word', style: Theme.of(c).textTheme.titleLarge),
          const SizedBox(height: 14),
          TextField(controller: word, autofocus: true, decoration: const InputDecoration(hintText: 'Word or phrase in English')),
          const SizedBox(height: 10),
          TextField(controller: meaning, decoration: const InputDecoration(hintText: 'Meaning (optional)')),
          const SizedBox(height: 18),
          PrimaryButton(label: 'Save', onPressed: () => Navigator.pop(c, true)),
        ]),
      ),
    );
    if (ok != true || word.text.trim().length < 2 || !mounted) return;
    try {
      await context.read<AppState>().api.post('/api/vocab', {'word': word.text.trim(), 'meaning': meaning.text.trim()});
      _load();
    } catch (e) {
      if (mounted) showSnack(context, '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final items = _items;
    return Scaffold(
      appBar: AppBar(title: const Text('My words'), actions: [
        IconButton(onPressed: _add, icon: const Icon(Icons.add_rounded), tooltip: 'Save a word'),
      ]),
      body: RefreshIndicator(
        color: IvoraColors.blue,
        onRefresh: _load,
        child: ListView(padding: const EdgeInsets.fromLTRB(20, 4, 20, 28), children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(gradient: IvoraColors.brandDiagonal, borderRadius: BorderRadius.circular(24)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                const Illus('saved_words', height: 64),
                const SizedBox(width: 12),
                _stat('$_total', 'saved'),
                _stat('$_due', 'to revise'),
                _stat('$_mastered', 'mastered'),
              ]),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                height: 50,
                child: FilledButton.icon(
                  style: FilledButton.styleFrom(
                    backgroundColor: Colors.white,
                    foregroundColor: IvoraColors.blue,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(40)),
                  ),
                  onPressed: _due > 0 ? _review : null,
                  icon: const Icon(Icons.style_rounded),
                  label: Text(_due > 0 ? 'Revise $_due words · 2 min' : 'All revised for now ✓',
                      style: const TextStyle(fontWeight: FontWeight.w600)),
                ),
              ),
            ]),
          ),
          const SizedBox(height: 18),
          Row(children: [
            for (final f in const [('all', 'All'), ('due', 'To revise'), ('mastered', 'Mastered')]) ...[
              ChoiceChip(
                label: Text(f.$2),
                selected: _filter == f.$1,
                onSelected: (_) {
                  setState(() {
                    _filter = f.$1;
                    _items = null;
                  });
                  _load();
                },
              ),
              const SizedBox(width: 8),
            ],
          ]),
          const SizedBox(height: 12),
          if (items == null)
            Padding(
              padding: const EdgeInsets.all(40),
              child: Center(child: _error != null ? Text(_error!, textAlign: TextAlign.center) : const CircularProgressIndicator()),
            )
          else if (items.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 40),
              child: Column(children: [
                const Illus('saved_words', height: 130),
                const SizedBox(height: 14),
                Text(_filter == 'all' ? 'No words yet' : 'Nothing here', style: t.titleLarge),
                const SizedBox(height: 6),
                Text('Words from your calls and lessons are saved here automatically.',
                    textAlign: TextAlign.center, style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
              ]),
            )
          else
            ...items.map((w) => _WordTile(
                  item: w,
                  onDelete: () async {
                    await context.read<AppState>().api.delete('/api/vocab/${w.id}');
                    _load();
                  },
                )),
        ]),
      ),
    );
  }

  Widget _stat(String v, String l) => Expanded(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(v, style: const TextStyle(color: Colors.white, fontSize: 26, fontWeight: FontWeight.w600)),
          Text(l, style: TextStyle(color: Colors.white.withValues(alpha: .85), fontSize: 13)),
        ]),
      );
}

class _WordTile extends StatelessWidget {
  final VocabItem item;
  final VoidCallback onDelete;
  const _WordTile({required this.item, required this.onDelete});
  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Dismissible(
      key: ValueKey(item.id),
      direction: DismissDirection.endToStart,
      onDismissed: (_) => onDelete(),
      background: Container(
        alignment: Alignment.centerRight,
        padding: const EdgeInsets.only(right: 20),
        child: const Icon(Icons.delete_outline_rounded, color: IvoraColors.red),
      ),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 14),
        decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: IvoraColors.line))),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Flexible(child: Text(item.word, style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600))),
                const SizedBox(width: 8),
                _Strength(box: item.box, mastered: item.mastered),
              ]),
              if (item.meaning.isNotEmpty) Text(item.meaning, style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
              if (item.example.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 2),
                  child: Text('“${item.example}”', style: t.bodySmall?.copyWith(fontStyle: FontStyle.italic)),
                ),
              if (item.sourceTitle.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text('${item.source == 'lesson' ? '📘' : '🎥'}  ${item.sourceTitle}', style: t.bodySmall),
                ),
            ]),
          ),
          SayButton(item.word, size: 36),
        ]),
      ),
    );
  }
}

class _Strength extends StatelessWidget {
  final int box;
  final bool mastered;
  const _Strength({required this.box, required this.mastered});
  @override
  Widget build(BuildContext context) => Row(
        mainAxisSize: MainAxisSize.min,
        children: List.generate(
          5,
          (i) => Container(
            width: 6,
            height: 6,
            margin: const EdgeInsets.only(right: 2),
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: mastered || i < box ? IvoraColors.green : IvoraColors.mistDeep,
            ),
          ),
        ),
      );
}

/// Flashcards: see the word, try to remember it, flip, then "I knew it" / "Still learning".
class VocabReviewScreen extends StatefulWidget {
  const VocabReviewScreen({super.key});
  @override
  State<VocabReviewScreen> createState() => _VocabReviewScreenState();
}

class _VocabReviewScreenState extends State<VocabReviewScreen> {
  List<VocabItem> _cards = [];
  int _i = 0;
  bool _flipped = false;
  bool _loading = true;
  int _knew = 0, _xp = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await context.read<AppState>().api.get('/api/vocab?filter=due');
      final list = ((r['items'] as List?) ?? []).map((e) => VocabItem.fromJson(e)).take(15).toList();
      if (!mounted) return;
      setState(() {
        _cards = list;
        _loading = false;
      });
      if (list.isNotEmpty) IvoraVoice.instance.say(list.first.word);
    } catch (e) {
      if (mounted) {
        setState(() => _loading = false);
        showSnack(context, '$e');
      }
    }
  }

  Future<void> _answer(bool knew) async {
    final c = _cards[_i];
    if (knew) _knew++;
    context.read<AppState>().api.post('/api/vocab/${c.id}/review', {'knew': knew}).then((r) {
      _xp += (r['xpEarned'] as num?)?.toInt() ?? 0;
    }).catchError((_) {});
    setState(() {
      _i++;
      _flipped = false;
    });
    if (_i < _cards.length) IvoraVoice.instance.say(_cards[_i].word);
  }

  @override
  void dispose() {
    IvoraVoice.instance.stop();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    if (_loading) return const Scaffold(body: Center(child: CircularProgressIndicator()));
    final finished = _i >= _cards.length;
    return Scaffold(
      appBar: AppBar(
        title: Text(finished ? 'Done' : '${_i + 1} of ${_cards.length}'),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(6),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(6),
              child: LinearProgressIndicator(
                value: _cards.isEmpty ? 1 : _i / _cards.length,
                minHeight: 6,
                backgroundColor: IvoraColors.mistDeep,
              ),
            ),
          ),
        ),
      ),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 18, 20, 20),
          child: finished
              ? Column(children: [
                  const Spacer(),
                  const Illus('vocabulary', height: 140),
                  const SizedBox(height: 12),
                  Text('Revision done!', style: t.headlineMedium),
                  const SizedBox(height: 6),
                  Text('You remembered $_knew of ${_cards.length} words${_xp > 0 ? ' · +$_xp XP' : ''}.',
                      style: t.bodyLarge?.copyWith(color: IvoraColors.slate)),
                  const SizedBox(height: 6),
                  Text('Words you forgot will come back in a few minutes.', style: t.bodySmall),
                  const Spacer(),
                  PrimaryButton(label: 'Finish', onPressed: () => Navigator.pop(context)),
                ])
              : Column(children: [
                  Expanded(
                    child: GestureDetector(
                      onTap: () => setState(() => _flipped = !_flipped),
                      child: AnimatedSwitcher(
                        duration: const Duration(milliseconds: 260),
                        transitionBuilder: (w, a) => ScaleTransition(scale: Tween(begin: .96, end: 1.0).animate(a), child: FadeTransition(opacity: a, child: w)),
                        child: _card(_cards[_i], key: ValueKey('$_i$_flipped')),
                      ),
                    ),
                  ),
                  const SizedBox(height: 18),
                  if (!_flipped)
                    PrimaryButton(label: 'Show meaning', onPressed: () => setState(() => _flipped = true))
                  else
                    Row(children: [
                      Expanded(child: SecondaryButton(label: 'Still learning', onPressed: () => _answer(false))),
                      const SizedBox(width: 12),
                      Expanded(child: PrimaryButton(label: 'I knew it', onPressed: () => _answer(true))),
                    ]),
                ]),
        ),
      ),
    );
  }

  Widget _card(VocabItem c, {Key? key}) {
    final t = Theme.of(context).textTheme;
    return Container(
      key: key,
      width: double.infinity,
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: _flipped ? IvoraColors.paper : IvoraColors.mist,
        borderRadius: BorderRadius.circular(28),
        border: Border.all(color: _flipped ? IvoraColors.blue : IvoraColors.line, width: _flipped ? 2 : 1),
      ),
      child: Center(child: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, children: [
        ShaderMask(
          shaderCallback: (b) => IvoraColors.brand.createShader(b),
          child: Text(c.word, textAlign: TextAlign.center, style: t.headlineMedium?.copyWith(color: Colors.white)),
        ),
        const SizedBox(height: 14),
        Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          SayButton(c.word, size: 44),
          const SizedBox(width: 12),
          SayButton(c.word, size: 44, slow: true),
        ]),
        if (_flipped) ...[
          const SizedBox(height: 22),
          if (c.meaning.isNotEmpty) Text(c.meaning, textAlign: TextAlign.center, style: t.titleLarge),
          if (c.example.isNotEmpty) ...[
            const SizedBox(height: 10),
            Text('“${c.example}”', textAlign: TextAlign.center, style: t.bodyLarge?.copyWith(fontStyle: FontStyle.italic)),
          ],
          const SizedBox(height: 18),
          SpeakCheck(expected: c.example.isNotEmpty ? c.example : c.word),
        ] else ...[
          const SizedBox(height: 22),
          Text('Do you remember what it means?\nTap the card to check.',
              textAlign: TextAlign.center, style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
        ],
      ]))),
    );
  }
}
