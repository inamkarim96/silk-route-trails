const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const { recordAudit } = require('../middleware/security');
const { Payment, PaymentSettings } = require('../models/PaymentModels');
const { Booking } = require('../models/OperationsModels');
const paymentService = require('../services/paymentService');

const router = express.Router();

// ================================================================
// PUBLIC: Stripe webhook (raw body needed)
// ================================================================
router.post('/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res, next) => {
  try {
    const sig = req.headers['stripe-signature'];
    const result = await paymentService.handleStripeWebhook(req.body, sig);
    res.json(result);
  } catch (err) {
    console.error('Stripe webhook error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// ================================================================
// CUSTOMER: Create payment
// ================================================================
router.post('/payments/create', authenticate, async (req, res, next) => {
  try {
    const { bookingId, provider, paymentType = 'deposit' } = req.body;

    const booking = await Booking.findById(bookingId);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found.' });

    // Authorization: customer can only pay for their own booking
    if (booking.customerId.toString() !== req.user.id && !['super_admin', 'admin'].includes(req.user.roleName)) {
      return res.status(403).json({ success: false, message: 'Forbidden.' });
    }

    const settings = await paymentService.getPaymentSettings();
    const amount = paymentType === 'full'
      ? booking.totalAmount
      : Math.ceil(booking.totalAmount * (settings.depositPercentage / 100));

    let result;
    switch (provider) {
      case 'stripe':
        result = await paymentService.createStripePaymentIntent({
          bookingId: booking._id,
          customerId: booking.customerId,
          amount,
          currency: booking.currency,
          metadata: { paymentType, bookingNumber: booking.bookingNumber },
        });
        break;
      case 'jazzcash':
        result = await paymentService.createJazzCashPayment({
          bookingId: booking._id,
          customerId: booking.customerId,
          amount,
          description: `Booking ${booking.bookingNumber}`,
        });
        break;
      case 'easypaisa':
        result = await paymentService.createEasypaisaPayment({
          bookingId: booking._id,
          customerId: booking.customerId,
          amount,
          description: `Booking ${booking.bookingNumber}`,
        });
        break;
      default:
        return res.status(400).json({ success: false, message: 'Invalid payment provider. Use stripe, jazzcash, or easypaisa.' });
    }

    await recordAudit(req, 'PAYMENT_INITIATED', 'Payment', result.paymentId, { provider, amount, bookingId });
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// CALLBACKS: JazzCash & Easypaisa
// ================================================================
router.post('/payments/jazzcash/callback', async (req, res, next) => {
  try {
    const result = await paymentService.handleJazzCashCallback(req.body);
    // Redirect to frontend payment result page
    const redirectUrl = result.success
      ? `/payment/success?id=${result.paymentId}`
      : `/payment/failed?id=${result.paymentId}`;
    res.redirect(redirectUrl);
  } catch (err) {
    next(err);
  }
});

router.post('/payments/easypaisa/callback', async (req, res, next) => {
  try {
    const result = await paymentService.handleEasypaisaCallback(req.body);
    const redirectUrl = result.success
      ? `/payment/success?id=${result.paymentId}`
      : `/payment/failed?id=${result.paymentId}`;
    res.redirect(redirectUrl);
  } catch (err) {
    next(err);
  }
});

// ================================================================
// CUSTOMER: Get payment history for a booking
// ================================================================
router.get('/payments/booking/:bookingId', authenticate, async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.bookingId);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found.' });

    if (booking.customerId.toString() !== req.user.id && !['super_admin', 'admin'].includes(req.user.roleName)) {
      return res.status(403).json({ success: false, message: 'Forbidden.' });
    }

    const payments = await paymentService.getPaymentsByBooking(req.params.bookingId);
    res.json({ success: true, data: payments });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// ADMIN: Payment management
// ================================================================
router.get('/admin/payments', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const { status, provider, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (provider) filter.provider = provider;

    const skip = (Number(page) - 1) * Number(limit);
    const [data, total] = await Promise.all([
      Payment.find(filter)
        .populate('customerId', 'fullName email')
        .populate('bookingId', 'bookingNumber totalAmount')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Payment.countDocuments(filter),
    ]);

    res.json({ success: true, data, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (err) {
    next(err);
  }
});

router.get('/admin/payments/stats', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const [totalRevenue, providerBreakdown, statusBreakdown] = await Promise.all([
      Payment.aggregate([
        { $match: { status: 'completed' } },
        { $group: { _id: '$currency', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      Payment.aggregate([
        { $group: { _id: '$provider', total: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, '$amount', 0] } }, count: { $sum: 1 } } },
      ]),
      Payment.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    res.json({ success: true, data: { totalRevenue, providerBreakdown, statusBreakdown } });
  } catch (err) {
    next(err);
  }
});

// Admin: Record manual payment
router.post('/admin/payments/manual', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const { bookingId, amount, currency, provider = 'bank_transfer', transactionId, notes } = req.body;
    const booking = await Booking.findById(bookingId);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found.' });

    const payment = await Payment.create({
      bookingId: booking._id,
      customerId: booking.customerId,
      amount,
      currency: currency || booking.currency,
      provider,
      paymentType: 'deposit',
      transactionId: transactionId || '',
      notes: notes || '',
      status: 'completed',
      paidAt: new Date(),
      processedBy: req.user.id,
    });

    // Update booking balances
    const payments = await Payment.find({ bookingId: booking._id, status: 'completed' });
    const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
    booking.depositAmount = Math.min(totalPaid, booking.totalAmount);
    booking.balanceAmount = Math.max(0, booking.totalAmount - totalPaid);
    if (totalPaid > 0) booking.status = 'confirmed';
    await booking.save();

    await recordAudit(req, 'MANUAL_PAYMENT', 'Payment', payment._id, { amount, provider, bookingId });
    res.status(201).json({ success: true, data: payment });
  } catch (err) {
    next(err);
  }
});

// Admin: Payment settings
router.get('/admin/payment-settings', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const settings = await paymentService.getPaymentSettings();
    res.json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
});

router.put('/admin/payment-settings', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const allowedFields = [
      'stripeEnabled', 'stripeMode',
      'jazzCashEnabled', 'jazzCashMode', 'jazzCashMerchantId', 'jazzCashReturnUrl',
      'easypaisaEnabled', 'easypaisaMode', 'easypaisaStoreId', 'easypaisaReturnUrl',
      'bankTransferEnabled', 'bankDetails',
      'defaultCurrency', 'depositPercentage', 'taxPercentage',
      'enableAutoCapture', 'paymentInstructions',
    ];

    const update = {};
    for (const f of allowedFields) {
      if (req.body[f] !== undefined) update[f] = req.body[f];
    }

    const settings = await PaymentSettings.findOneAndUpdate(
      { singletonKey: 'payment_settings' },
      update,
      { new: true, upsert: true, runValidators: true }
    );

    await recordAudit(req, 'UPDATE_PAYMENT_SETTINGS', 'PaymentSettings', settings._id, {});
    res.json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
