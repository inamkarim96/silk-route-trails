const mongoose = require('mongoose');

// ============================================================
// PAYMENT TRANSACTION MODEL
// Supports Stripe, JazzCash, Easypaisa and manual payments
// ============================================================

const PaymentSchema = new mongoose.Schema({
  // References
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

  // Amount
  amount: { type: Number, required: true, min: 0 },
  currency: { type: String, enum: ['USD', 'PKR', 'EUR', 'GBP'], default: 'PKR' },
  paymentType: { type: String, enum: ['deposit', 'full', 'balance', 'refund'], default: 'deposit' },

  // Provider
  provider: {
    type: String,
    enum: ['stripe', 'jazzcash', 'easypaisa', 'bank_transfer', 'cash', 'manual'],
    required: true,
    index: true,
  },

  // Stripe-specific
  stripePaymentIntentId: { type: String, default: '', index: true },
  stripeChargeId: { type: String, default: '' },
  stripeReceiptUrl: { type: String, default: '' },
  stripeConnectedAccountId: { type: String, default: '' },

  // JazzCash-specific
  jazzCashTxnRefNo: { type: String, default: '', index: true },
  jazzCashResponseCode: { type: String, default: '' },
  jazzCashResponseMessage: { type: String, default: '' },

  // Easypaisa-specific
  easypaisaTxnId: { type: String, default: '', index: true },
  easypaisaResponseCode: { type: String, default: '' },
  easypaisaResponseMessage: { type: String, default: '' },

  // Generic
  transactionId: { type: String, default: '' },
  gatewayResponse: { type: mongoose.Schema.Types.Mixed, default: {} },

  // Status
  status: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed', 'refunded', 'partially_refunded', 'cancelled'],
    default: 'pending',
    index: true,
  },

  // Refund tracking
  refundAmount: { type: Number, default: 0, min: 0 },
  refundReason: { type: String, default: '' },
  refundedAt: { type: Date, default: null },

  // Metadata
  paidAt: { type: Date, default: null },
  failedAt: { type: Date, default: null },
  failureReason: { type: String, default: '' },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  ipAddress: { type: String, default: '' },
  userAgent: { type: String, default: '' },
  notes: { type: String, default: '' },
  processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

// ============================================================
// PAYMENT SETTINGS (singleton)
// ============================================================

const PaymentSettingsSchema = new mongoose.Schema({
  singletonKey: { type: String, default: 'payment_settings', unique: true },

  // Stripe
  stripeEnabled: { type: Boolean, default: false },
  stripeMode: { type: String, enum: ['test', 'live'], default: 'test' },
  // Keys stored in .env, not DB for security

  // JazzCash
  jazzCashEnabled: { type: Boolean, default: false },
  jazzCashMode: { type: String, enum: ['sandbox', 'production'], default: 'sandbox' },
  jazzCashMerchantId: { type: String, default: '' },
  jazzCashReturnUrl: { type: String, default: '' },

  // Easypaisa
  easypaisaEnabled: { type: Boolean, default: false },
  easypaisaMode: { type: String, enum: ['sandbox', 'production'], default: 'sandbox' },
  easypaisaStoreId: { type: String, default: '' },
  easypaisaReturnUrl: { type: String, default: '' },

  // Bank Transfer
  bankTransferEnabled: { type: Boolean, default: true },
  bankDetails: [{
    bankName: { type: String, default: '' },
    accountTitle: { type: String, default: '' },
    accountNumber: { type: String, default: '' },
    iban: { type: String, default: '' },
    branchCode: { type: String, default: '' },
  }],

  // General
  defaultCurrency: { type: String, enum: ['USD', 'PKR', 'EUR', 'GBP'], default: 'PKR' },
  depositPercentage: { type: Number, default: 25, min: 0, max: 100 },
  taxPercentage: { type: Number, default: 0, min: 0, max: 100 },
  enableAutoCapture: { type: Boolean, default: true },
  paymentInstructions: { type: String, default: '' },
}, { timestamps: true });

const Payment = mongoose.model('Payment', PaymentSchema);
const PaymentSettings = mongoose.model('PaymentSettings', PaymentSettingsSchema);

module.exports = { Payment, PaymentSettings };
