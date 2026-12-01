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
  // Coupon (Admin → Money → Coupons)
  final _couponCtl = TextEditingController();
  String? _coupon; // applied code
  int? _couponPrice; // ₹ after discount for the applied plan
  String? _couponPlan;
  String? _couponMsg;
  bool _couponOpen = false;
  bool _checking = false;

  @override
  void dispose() {
    _couponCtl.dispose();
    super.dispose();
  }

  Future<void> _applyCoupon() async {
    final code = _couponCtl.text.trim();
    if (code.isEmpty) return;
    setState(() => _checking = true);
    try {
      final r = await context.read<AppState>().api.post('/api/billing/coupon', {'code': code, 'planId': _planId});
      setState(() {
        _coupon = '${r['code']}';
        _couponPrice = (r['finalPrice'] as num).toInt();
        _couponPlan = _planId;
        _couponMsg = 'Code ${r['code']} applied — you save ₹${r['discount']}';
      });
    } catch (e) {
      setState(() {
        _coupon = null;
        _couponPrice = null;
        _couponMsg = '$e';
      });
    } finally {
      if (mounted) setState(() => _checking = false);
    }
  }

  /// Price to pay for [p], after a coupon applied to that plan.
  int _priceFor(Plan p) => (_coupon != null && _couponPlan == p.id && _couponPrice != null) ? _couponPrice! : p.price;
  String? get _activeCoupon => _coupon != null && _couponPlan == _planId ? _coupon : null;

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
        final r = await s.api.post('/api/billing/plan-from-wallet', {'planId': _planId, if (_activeCoupon != null) 'coupon': _activeCoupon});
        s.applyUserJson(r['user']);
      } else {
        final r = await Payments.instance.checkout(s.api, purpose: 'plan', planId: _planId, coupon: _activeCoupon);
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
    final price = plan == null ? 0 : _priceFor(plan);
    final walletEnough = plan != null && _wallet >= price * 100;
    final couponsOn = context.watch<AppState>().feature('coupons');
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
                      if (_priceFor(p) != p.price)
                        Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
                          Text('₹${p.price}', style: t.bodySmall?.copyWith(decoration: TextDecoration.lineThrough)),
                          Text('₹${_priceFor(p)}', style: t.titleLarge?.copyWith(color: IvoraColors.green)),
                        ])
                      else
                        Text('₹${p.price}', style: t.titleLarge),
                    ]),
                  ),
                );
              }),
            if (couponsOn && _plans.isNotEmpty) ...[
              if (!_couponOpen && _coupon == null)
                Center(
                  child: TextButton.icon(
                    onPressed: () => setState(() => _couponOpen = true),
                    icon: const Icon(Icons.local_offer_outlined, size: 18),
                    label: const Text('Have a coupon code?'),
                  ),
                )
              else
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Row(children: [
                    Expanded(
                      child: TextField(
                        controller: _couponCtl,
                        textCapitalization: TextCapitalization.characters,
                        decoration: InputDecoration(
                          hintText: 'Coupon code',
                          isDense: true,
                          filled: true,
                          fillColor: IvoraColors.mist,
                          prefixIcon: const Icon(Icons.local_offer_outlined, size: 20),
                          border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    FilledButton(
                      style: FilledButton.styleFrom(backgroundColor: IvoraColors.ink, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
                      onPressed: _checking ? null : _applyCoupon,
                      child: _checking
                          ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                          : const Text('Apply'),
                    ),
                  ]),
                ),
              if (_couponMsg != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Text(_couponMsg!,
                      textAlign: TextAlign.center,
                      style: t.bodySmall?.copyWith(color: _activeCoupon != null ? IvoraColors.green : IvoraColors.red)),
                ),
            ],
            const SizedBox(height: 8),
            PrimaryButton(
              label: _enabled ? 'Pay ₹$price with Razorpay' : 'Payments not set up yet',
              loading: _busy,
              onPressed: _enabled && plan != null ? () => _pay(fromWallet: false) : null,
            ),
            const SizedBox(height: 10),
            SecondaryButton(
              label: walletEnough ? 'Pay ₹$price from wallet (${rupees(_wallet)})' : 'Wallet balance: ${rupees(_wallet)}',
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
