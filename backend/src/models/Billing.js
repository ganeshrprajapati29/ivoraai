const mongoose = require('mongoose');

// One Razorpay order (plan purchase or wallet top-up)
const paymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    purpose: { type: String, enum: ['plan', 'wallet'], required: true },
    planId: String,
    coupon: { type: mongoose.Schema.Types.ObjectId, ref: 'Coupon' },
    couponCode: String,
    discount: { type: Number, default: 0 }, // rupees
    amount: { type: Number, required: true }, // paise
    currency: { type: String, default: 'INR' },
    orderId: { type: String, required: true, unique: true },
    paymentId: String,
    status: { type: String, enum: ['created', 'paid', 'failed'], default: 'created' },
    paidAt: Date,
  },
  { timestamps: true }
);

// Wallet ledger: every credit and debit
const walletTxnSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['credit', 'debit'], required: true },
    amount: { type: Number, required: true }, // paise
    balanceAfter: { type: Number, required: true },
    title: { type: String, required: true },
    ref: String, // payment/order id or plan id
  },
  { timestamps: true }
);

module.exports = {
  Payment: mongoose.models.Payment || mongoose.model('Payment', paymentSchema),
  WalletTxn: mongoose.models.WalletTxn || mongoose.model('WalletTxn', walletTxnSchema),
};
