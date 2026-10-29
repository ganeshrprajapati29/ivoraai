import 'package:flutter/material.dart';
import '../theme.dart';
import '../widgets/common.dart';

/// Premium screen.
/// Payments are not connected yet — add Google Play Billing / App Store (e.g. RevenueCat)
/// and on success set the user's plan to premium on the backend.
class PaywallScreen extends StatefulWidget {
  final bool limitReached;
  const PaywallScreen({super.key, this.limitReached = false});
  @override
  State<PaywallScreen> createState() => _PaywallScreenState();
}

class _PaywallScreenState extends State<PaywallScreen> {
  int _plan = 1;

  static const _plans = [
    ('Monthly', '₹499', 'per month', null),
    ('Yearly', '₹2,999', '₹250 a month, billed yearly', 'Save 50%'),
  ];

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    const perks = [
      'Up to 60 minutes of face-to-face calls a day',
      'Every role-play: interviews, office, travel and more',
      'Full feedback after each call, in your language',
      'Progress reports and speaking scores',
    ];
    return Scaffold(
      appBar: AppBar(),
      body: SafeArea(
        child: ListView(padding: const EdgeInsets.fromLTRB(24, 0, 24, 24), children: [
          const Center(child: TutorBadge(size: 110, speaking: true)),
          const SizedBox(height: 20),
          Text(widget.limitReached ? 'You\'ve used today\'s free minutes' : 'Talk more with Ivora',
              textAlign: TextAlign.center, style: t.headlineMedium),
          const SizedBox(height: 8),
          Text(widget.limitReached ? 'Come back tomorrow, or go Premium to keep talking now.' : 'More practice means faster fluency.',
              textAlign: TextAlign.center, style: t.bodyLarge?.copyWith(color: IvoraColors.slate)),
          const SizedBox(height: 24),
          ...perks.map((p) => Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Row(children: [
                  const Icon(Icons.check_circle_rounded, color: IvoraColors.blue, size: 22),
                  const SizedBox(width: 12),
                  Expanded(child: Text(p, style: t.bodyLarge)),
                ]),
              )),
          const SizedBox(height: 16),
          ...List.generate(_plans.length, (i) {
            final p = _plans[i];
            final on = _plan == i;
            return GestureDetector(
              onTap: () => setState(() => _plan = i),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 160),
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: on ? IvoraColors.paper : IvoraColors.mist,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: on ? IvoraColors.blue : Colors.transparent, width: 1.8),
                ),
                child: Row(children: [
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [
                        Text(p.$1, style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                        if (p.$4 != null) ...[
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                            decoration: BoxDecoration(gradient: IvoraColors.brand, borderRadius: BorderRadius.circular(20)),
                            child: Text(p.$4!, style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w600)),
                          ),
                        ],
                      ]),
                      Text(p.$3, style: t.bodySmall),
                    ]),
                  ),
                  Text(p.$2, style: t.titleLarge),
                ]),
              ),
            );
          }),
          const SizedBox(height: 10),
          PrimaryButton(label: 'Continue', onPressed: () => showSnack(context, 'Payments will be enabled before launch.')),
          const SizedBox(height: 8),
          Center(
            child: TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Not now', style: TextStyle(color: IvoraColors.slate)),
            ),
          ),
        ]),
      ),
    );
  }
}
