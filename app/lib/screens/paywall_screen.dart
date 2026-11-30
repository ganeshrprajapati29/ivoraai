import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../services/payments.dart';
import '../theme.dart';
import '../widgets/media.dart';
import '../widgets/brand_art.dart';
import '../widgets/common.dart';

/// Ivora Premium: plans from the server, paid with Razorpay or the in-app wallet.
class PaywallScreen extends StatefulWidget {
  final bool limitReached;
  const PaywallScreen({super.key, this.limitReached = false});
  @override
  State<PaywallScreen> createState() => _PaywallScreenState();
}

class _PaywallScreenState extends State<PaywallScreen> {
  List<Plan> _plans = [];
  String _planId = 'quarterly';
  int _wallet = 0;
  bool _enabled = false;
  bool _testMode = false;
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final p = await context.read<AppState>().api.get('/api/billing/plans');
      if (!mounted) return;
      setState(() {
        _plans = ((p['plans'] as List?) ?? []).map((e) => Plan.fromJson(e)).toList();
        _wallet = (p['wallet'] as num?)?.toInt() ?? 0;
        _enabled = p['enabled'] == true;
        _testMode = p['testMode'] == true;
        if (_plans.isNotEmpty && !_plans.any((x) => x.id == _planId)) _planId = _plans.first.id;
      });
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  Plan? get _plan => _plans.where((p) => p.id == _planId).firstOrNull;

  Future<void> _pay({required bool fromWallet}) async {
    final s = context.read<AppState>();
    setState(() => _busy = true);
    try {
      if (fromWallet) {
        final r = await s.api.post('/api/billing/plan-from-wallet', {'planId': _planId});
        s.applyUserJson(r['user']);
      } else {
        final r = await Payments.instance.checkout(s.api, purpose: 'plan', planId: _planId);
        s.applyUserJson(r['user']);
      }
      await s.refreshMe();
      if (!mounted) return;
      await showDialog(
        context: context,
        builder: (c) => AlertDialog(
          title: const Text('Premium activated ✨'),
          content: Text(s.user?.premiumUntil == null
              ? 'Enjoy more practice every day.'
              : 'Valid till ${DateFormat('d MMM yyyy').format(s.user!.premiumUntil!)}. Enjoy more practice every day!'),
          actions: [TextButton(onPressed: () => Navigator.pop(c), child: const Text('Start practising'))],
        ),
      );
      if (mounted) Navigator.pop(context);
    } catch (e) {
      if (mounted) showSnack(context, '$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final plan = _plan;
    final walletEnough = plan != null && _wallet >= plan.price * 100;
    const perks = [
      'Up to 60 minutes of video calls with your tutor every day',
      'All 4 AI tutors and every role-play',
      'Full feedback in your language after each call',
      'Certificates for every unit you complete',
    ];
    return Scaffold(
      appBar: AppBar(),
      body: GlowBackground(
        child: SafeArea(
          child: ListView(padding: const EdgeInsets.fromLTRB(24, 0, 24, 24), children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(26),
              child: SizedBox(
                height: 230,
                child: Stack(fit: StackFit.expand, children: [
                  const LoopVideo(asset: 'assets/video/premium_hero.mp4', poster: 'assets/video/premium_hero_poster.jpg', alignment: Alignment(0, -.2)),
                  Align(
                    alignment: Alignment.bottomCenter,
                    child: Transform.translate(offset: const Offset(0, 4), child: const Icon3D('premium', size: 64)),
                  ),
                ]),
              ),
            ),
            const SizedBox(height: 14),
            Text(widget.limitReached ? 'You\'ve used today\'s free minutes' : 'Ivora Premium',
                textAlign: TextAlign.center, style: t.headlineMedium),
            const SizedBox(height: 6),
            Text(widget.limitReached ? 'Go Premium to keep talking now, or come back tomorrow.' : 'Practise more, speak confidently faster.',
                textAlign: TextAlign.center, style: t.bodyLarge?.copyWith(color: IvoraColors.slate)),
            const SizedBox(height: 22),
            ...perks.map((p) => Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Row(children: [
                    const Icon(Icons.check_circle_rounded, color: IvoraColors.blue, size: 22),
                    const SizedBox(width: 12),
                    Expanded(child: Text(p, style: t.bodyLarge)),
                  ]),
                )),
            const SizedBox(height: 14),
            if (_plans.isEmpty)
              Center(child: Padding(padding: const EdgeInsets.all(20), child: _error != null ? Text(_error!) : const CircularProgressIndicator()))
            else
              ..._plans.map((p) {
                final on = p.id == _planId;
                return GestureDetector(
                  onTap: () => setState(() => _planId = p.id),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 160),
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(18),
                    decoration: BoxDecoration(
                      color: IvoraColors.paper,
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(color: on ? IvoraColors.blue : IvoraColors.line, width: on ? 2 : 1),
                    ),
                    child: Row(children: [
                      Expanded(
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Row(children: [
                            Text(p.title, style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                            if (p.badge != null) ...[
                              const SizedBox(width: 8),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                decoration: BoxDecoration(gradient: IvoraColors.brand, borderRadius: BorderRadius.circular(20)),
                                child: Text(p.badge!, style: const TextStyle(color: Colors.white, fontSize: 11.5, fontWeight: FontWeight.w600)),
                              ),
                            ],
                          ]),
                          Text(p.note, style: t.bodySmall),
                        ]),
                      ),
                      Text('₹${p.price}', style: t.titleLarge),
                    ]),
                  ),
                );
              }),
            const SizedBox(height: 8),
            PrimaryButton(
              label: _enabled ? 'Pay with Razorpay' : 'Payments not set up yet',
              loading: _busy,
              onPressed: _enabled && plan != null ? () => _pay(fromWallet: false) : null,
            ),
            const SizedBox(height: 10),
            SecondaryButton(
              label: walletEnough ? 'Pay ₹${plan!.price} from wallet (${rupees(_wallet)})' : 'Wallet balance: ${rupees(_wallet)}',
              onPressed: walletEnough && !_busy ? () => _pay(fromWallet: true) : null,
            ),
            if (_testMode)
              Padding(
                padding: const EdgeInsets.only(top: 12),
                child: Text('Test mode: use Razorpay test cards/UPI — no real money is charged.',
                    textAlign: TextAlign.center, style: t.bodySmall),
              ),
          ]),
        ),
      ),
    );
  }
}
