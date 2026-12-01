import 'dart:async';
import 'package:razorpay_flutter/razorpay_flutter.dart';
import 'api.dart';

/// Razorpay checkout: the server creates the order, the phone pays, the server verifies the signature.
class Payments {
  Payments._();
  static final Payments instance = Payments._();

  Razorpay? _rzp;
  Completer<Map<String, dynamic>>? _pending;
  late Api _api;

  void _ensure() {
    if (_rzp != null) return;
    final r = Razorpay();
    r.on(Razorpay.EVENT_PAYMENT_SUCCESS, (PaymentSuccessResponse res) async {
      final c = _pending;
      if (c == null || c.isCompleted) return;
      try {
        final v = await _api.post('/api/billing/verify', {
          'orderId': res.orderId,
          'paymentId': res.paymentId,
          'signature': res.signature,
        });
        c.complete(v);
      } catch (e) {
        c.completeError(e);
      }
    });
    r.on(Razorpay.EVENT_PAYMENT_ERROR, (PaymentFailureResponse res) {
      final c = _pending;
      if (c == null || c.isCompleted) return;
      c.completeError(ApiException(
          res.code == Razorpay.PAYMENT_CANCELLED ? 'Payment cancelled' : (res.message ?? 'Payment failed'), 0));
    });
    r.on(Razorpay.EVENT_EXTERNAL_WALLET, (ExternalWalletResponse res) {});
    _rzp = r;
  }

  /// purpose: 'plan' (planId) or 'wallet' (amount in ₹). Returns the server's verify result.
  Future<Map<String, dynamic>> checkout(Api api, {required String purpose, String? planId, int? amount, String? coupon}) async {
    _api = api;
    _ensure();
    final o = await api.post('/api/billing/order', {
      'purpose': purpose,
      if (planId != null) 'planId': planId,
      if (amount != null) 'amount': amount,
      if (coupon != null && coupon.isNotEmpty) 'coupon': coupon,
    });
    final c = Completer<Map<String, dynamic>>();
    _pending = c;
    _rzp!.open({
      'key': o['keyId'],
      'amount': o['amount'],
      'currency': o['currency'] ?? 'INR',
      'order_id': o['orderId'],
      'name': o['name'] ?? 'Ivora AI',
      'description': o['description'] ?? '',
      'prefill': o['prefill'] ?? {},
      'theme': {'color': '#5B6BFF'},
      'retry': {'enabled': true, 'max_count': 2},
    });
    return c.future.timeout(const Duration(minutes: 15));
  }
}
