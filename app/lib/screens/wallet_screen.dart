import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../services/payments.dart';
import '../theme.dart';
import '../widgets/brand_art.dart';
import '../widgets/common.dart';
import 'paywall_screen.dart';

class WalletScreen extends StatefulWidget {
  const WalletScreen({super.key});
  @override
  State<WalletScreen> createState() => _WalletScreenState();
}

class _WalletScreenState extends State<WalletScreen> {
  int? _balance;
  List<WalletTxn> _txns = [];
  List<int> _topups = [100, 200, 500, 1000];
  bool _enabled = false;
  bool _testMode = false;
  int _amount = 200;
  bool _paying = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final api = context.read<AppState>().api;
    try {
      final w = await api.get('/api/wallet');
      final p = await api.get('/api/billing/plans');
      if (!mounted) return;
      setState(() {
        _balance = (w['balance'] as num).toInt();
        _txns = ((w['transactions'] as List?) ?? []).map((e) => WalletTxn.fromJson(e)).toList();
        _topups = ((p['topups'] as List?) ?? _topups).map((e) => (e as num).toInt()).toList();
        _enabled = p['enabled'] == true;
        _testMode = p['testMode'] == true;
        _error = null;
      });
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  Future<void> _addMoney() async {
    setState(() => _paying = true);
    final s = context.read<AppState>();
    try {
      await Payments.instance.checkout(s.api, purpose: 'wallet', amount: _amount);
      await s.refreshMe();
      await _load();
      if (mounted) showSnack(context, '₹$_amount added to your wallet');
    } catch (e) {
      if (mounted) showSnack(context, '$e');
    } finally {
      if (mounted) setState(() => _paying = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Wallet')),
      body: RefreshIndicator(
        color: IvoraColors.blue,
        onRefresh: _load,
        child: ListView(padding: const EdgeInsets.fromLTRB(20, 4, 20, 28), children: [
          // Balance card
          ClipRRect(
            borderRadius: BorderRadius.circular(24),
            child: SizedBox(
              height: 170,
              child: Stack(children: [
                const Positioned.fill(child: Art('wallet_card', fit: BoxFit.cover)),
                Padding(
                  padding: const EdgeInsets.all(22),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [
                      const Icon(Icons.account_balance_wallet_rounded, color: Colors.white),
                      const SizedBox(width: 8),
                      Text('Ivora wallet', style: t.titleMedium?.copyWith(color: Colors.white)),
                      const Spacer(),
                      if (_testMode)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(color: Colors.white.withValues(alpha: .22), borderRadius: BorderRadius.circular(20)),
                          child: const Text('Test mode', style: TextStyle(color: Colors.white, fontSize: 11.5)),
                        ),
                    ]),
                    const Spacer(),
                    Text('Balance', style: t.bodyMedium?.copyWith(color: Colors.white.withValues(alpha: .85))),
                    Text(_balance == null ? '…' : rupees(_balance!),
                        style: t.headlineLarge?.copyWith(color: Colors.white, fontSize: 38)),
                  ]),
                ),
              ]),
            ),
          ),
          const SizedBox(height: 22),
          Text('Add money', style: t.titleLarge),
          const SizedBox(height: 10),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: _topups
                .map((a) => ChoiceChip(
                      label: Text('₹$a'),
                      selected: _amount == a,
                      onSelected: (_) => setState(() => _amount = a),
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                    ))
                .toList(),
          ),
          const SizedBox(height: 16),
          PrimaryButton(
            label: _enabled ? 'Add ₹$_amount with Razorpay' : 'Payments not set up yet',
            icon: Icons.add_rounded,
            loading: _paying,
            onPressed: _enabled ? _addMoney : null,
          ),
          const SizedBox(height: 10),
          SecondaryButton(
            label: 'Use wallet for Premium',
            onPressed: () async {
              await Navigator.push(context, MaterialPageRoute(builder: (_) => const PaywallScreen()));
              _load();
            },
          ),
          if (_error != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(_error!, style: const TextStyle(color: IvoraColors.red))),
          const SizedBox(height: 26),
          Text('Transactions', style: t.titleLarge),
          const SizedBox(height: 6),
          if (_txns.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 16),
              child: Text('No transactions yet.', style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
            ),
          ..._txns.map((x) => Container(
                padding: const EdgeInsets.symmetric(vertical: 14),
                decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: IvoraColors.line))),
                child: Row(children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: (x.credit ? IvoraColors.green : IvoraColors.red).withValues(alpha: .1),
                    ),
                    child: Icon(x.credit ? Icons.south_west_rounded : Icons.north_east_rounded,
                        color: x.credit ? IvoraColors.green : IvoraColors.red, size: 20),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(x.title, style: t.titleMedium),
                      Text(DateFormat('d MMM, h:mm a').format(x.date), style: t.bodySmall),
                    ]),
                  ),
                  Text('${x.credit ? '+' : '−'}${rupees(x.amount)}',
                      style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600, color: x.credit ? IvoraColors.green : IvoraColors.ink)),
                ]),
              )),
        ]),
      ),
    );
  }
}
