import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import 'package:share_plus/share_plus.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../theme.dart';
import '../widgets/media.dart';
import '../widgets/common.dart';

/// Invite a friend: share your code, your friend gets wallet money, you get paid when they practise.
class InviteScreen extends StatefulWidget {
  const InviteScreen({super.key});
  @override
  State<InviteScreen> createState() => _InviteScreenState();
}

class _InviteScreenState extends State<InviteScreen> {
  ReferralInfo? _r;
  String? _error;
  final _code = TextEditingController();
  bool _applying = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final j = await context.read<AppState>().api.get('/api/referral');
      if (mounted) setState(() => _r = ReferralInfo.fromJson(j));
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  Future<void> _apply() async {
    final s = context.read<AppState>();
    setState(() => _applying = true);
    try {
      final r = await s.api.post('/api/referral/apply', {'code': _code.text.trim()});
      s.applyUserJson(r['user']);
      if (mounted) showSnack(context, '₹${r['bonus']} added to your wallet 🎉');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, '$e');
    } finally {
      if (mounted) setState(() => _applying = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final r = _r;
    return Scaffold(
      appBar: AppBar(title: const Text('Invite friends')),
      body: r == null
          ? Center(child: _error != null ? Text(_error!) : const CircularProgressIndicator())
          : ListView(padding: const EdgeInsets.fromLTRB(20, 4, 20, 28), children: [
              PhotoCard(asset: Media.photo('goal_daily'), height: 170, alignment: const Alignment(0, -.2), shade: false),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.fromLTRB(22, 20, 22, 22),
                decoration: BoxDecoration(gradient: IvoraColors.brandDiagonal, borderRadius: BorderRadius.circular(26)),
                child: Column(children: [
                  const Icon3D('premium', size: 52),
                  const SizedBox(height: 8),
                  Text('Give ₹${r.friendBonus}, get ₹${r.inviterBonus}',
                      textAlign: TextAlign.center, style: t.headlineMedium?.copyWith(color: Colors.white)),
                  const SizedBox(height: 6),
                  Text('Your friend gets ₹${r.friendBonus} in their wallet. You get ₹${r.inviterBonus} when they finish their first practice.',
                      textAlign: TextAlign.center, style: t.bodyMedium?.copyWith(color: Colors.white.withValues(alpha: .9))),
                  const SizedBox(height: 18),
                  GestureDetector(
                    onTap: () {
                      Clipboard.setData(ClipboardData(text: r.code));
                      showSnack(context, 'Code copied');
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16)),
                      child: Row(mainAxisSize: MainAxisSize.min, children: [
                        Text(r.code, style: t.headlineMedium?.copyWith(letterSpacing: 3, color: IvoraColors.ink)),
                        const SizedBox(width: 12),
                        const Icon(Icons.copy_rounded, color: IvoraColors.blue),
                      ]),
                    ),
                  ),
                ]),
              ),
              const SizedBox(height: 16),
              PrimaryButton(label: 'Share on WhatsApp', icon: Icons.share_rounded, onPressed: () => Share.share(r.message)),
              const SizedBox(height: 24),
              Row(children: [
                _stat('${r.joined}', 'friends joined'),
                _stat('${r.rewarded}', 'practised'),
                _stat(rupees(r.earned * 100), 'earned'),
              ]),
              const SizedBox(height: 26),
              Text('How it works', style: t.titleLarge),
              const SizedBox(height: 10),
              _step('1', 'Share your code with a friend'),
              _step('2', 'They sign up and enter the code — ₹${r.friendBonus} goes to their wallet'),
              _step('3', 'When they finish a call or a lesson, ₹${r.inviterBonus} comes to yours'),
              if (r.canApply) ...[
                const SizedBox(height: 26),
                Text('Got a code from a friend?', style: t.titleLarge),
                const SizedBox(height: 10),
                Row(children: [
                  Expanded(
                    child: TextField(
                      controller: _code,
                      textCapitalization: TextCapitalization.characters,
                      decoration: const InputDecoration(hintText: 'Enter code'),
                      onChanged: (_) => setState(() {}),
                    ),
                  ),
                  const SizedBox(width: 10),
                  SizedBox(
                    height: 56,
                    child: FilledButton(
                      style: FilledButton.styleFrom(backgroundColor: IvoraColors.ink, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
                      onPressed: _code.text.trim().length >= 4 && !_applying ? _apply : null,
                      child: _applying
                          ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                          : const Text('Apply'),
                    ),
                  ),
                ]),
              ],
            ]),
    );
  }

  Widget _stat(String v, String l) => Expanded(
        child: Column(children: [
          Text(v, style: Theme.of(context).textTheme.headlineMedium),
          Text(l, style: Theme.of(context).textTheme.bodySmall),
        ]),
      );

  Widget _step(String n, String text) => Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: Row(children: [
          Container(
            width: 30,
            height: 30,
            alignment: Alignment.center,
            decoration: const BoxDecoration(shape: BoxShape.circle, color: IvoraColors.mist),
            child: Text(n, style: const TextStyle(fontWeight: FontWeight.w600, color: IvoraColors.blue)),
          ),
          const SizedBox(width: 12),
          Expanded(child: Text(text, style: const TextStyle(fontSize: 15))),
        ]),
      );
}
