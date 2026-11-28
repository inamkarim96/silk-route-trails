// ============================================================
// PAYMENT SERVICE — Stripe, JazzCash, Easypaisa
// ============================================================
const crypto = require('crypto');
const { Payment, PaymentSettings } = require('../models/PaymentModels');
const { Booking } = require('../models/OperationsModels');

// ----------------------------------------------------------------
// 1. STRIPE
// ----------------------------------------------------------------
let _stripe = null;
function getStripe() {
  if (_stripe) return _stripe;
  if (process.env.STRIPE_SECRET_KEY) {
    _stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
  }
  return _stripe;
}

async function createStripePaymentIntent({ bookingId, customerId, amount, currency = 'usd', metadata = {} }) {
  const stripe = getStripe();
  if (!stripe) throw new Error('Stripe not configured. Set STRIPE_SECRET_KEY in .env');

  const paymentIntent = await stripe.paymentIntents.create({
    amount: Math.round(amount * 100), // Stripe uses cents
    currency: currency.toLowerCase(),
    metadata: {
      bookingId: bookingId.toString(),
      customerId: customerId.toString(),
      ...metadata,
    },
    automatic_payment_methods: { enabled: true },
  });

  const payment = await Payment.create({
    bookingId,
    customerId,
    amount,
    currency: currency.toUpperCase(),
    provider: 'stripe',
    paymentType: metadata.paymentType || 'deposit',
    stripePaymentIntentId: paymentIntent.id,
    status: 'pending',
  });

  return { clientSecret: paymentIntent.client_secret, paymentId: payment._id, paymentIntentId: paymentIntent.id };
}

async function handleStripeWebhook(rawBody, signature) {
  const stripe = getStripe();
  if (!stripe) throw new Error('Stripe not configured');
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!endpointSecret) throw new Error('STRIPE_WEBHOOK_SECRET not configured');

  const event = stripe.webhooks.constructEvent(rawBody, signature, endpointSecret);

  switch (event.type) {
    case 'payment_intent.succeeded': {
      const pi = event.data.object;
      const payment = await Payment.findOne({ stripePaymentIntentId: pi.id });
      if (payment) {
        payment.status = 'completed';
        payment.paidAt = new Date();
        payment.stripeChargeId = pi.latest_charge || '';
        payment.gatewayResponse = pi;
        await payment.save();
        await _updateBookingOnPayment(payment);
      }
      break;
    }
    case 'payment_intent.payment_failed': {
      const pi = event.data.object;
      const payment = await Payment.findOne({ stripePaymentIntentId: pi.id });
      if (payment) {
        payment.status = 'failed';
        payment.failedAt = new Date();
        payment.failureReason = pi.last_payment_error?.message || 'Payment failed';
        payment.gatewayResponse = pi;
        await payment.save();
      }
      break;
    }
    case 'charge.refunded': {
      const charge = event.data.object;
      const payment = await Payment.findOne({ stripeChargeId: charge.id });
      if (payment) {
        payment.status = charge.amount_refunded >= charge.amount ? 'refunded' : 'partially_refunded';
        payment.refundAmount = charge.amount_refunded / 100;
        payment.refundedAt = new Date();
        await payment.save();
      }
      break;
    }
  }

  return { received: true, type: event.type };
}

// ----------------------------------------------------------------
// 2. JAZZCASH
// ----------------------------------------------------------------
function _jazzCashHash(data, integritySalt) {
  const sortedKeys = Object.keys(data).filter(k => data[k] !== '').sort();
  const hashString = integritySalt + '&' + sortedKeys.map(k => data[k]).join('&');
  return crypto.createHmac('sha256', integritySalt).update(hashString).digest('hex');
}

async function createJazzCashPayment({ bookingId, customerId, amount, description = 'Tour Booking Payment' }) {
  const merchantId = process.env.JAZZCASH_MERCHANT_ID;
  const password = process.env.JAZZCASH_PASSWORD;
  const integritySalt = process.env.JAZZCASH_INTEGRITY_SALT;
  const returnUrl = process.env.JAZZCASH_RETURN_URL || 'http://localhost:3000/payment/jazzcash/callback';
  const isProduction = process.env.JAZZCASH_MODE === 'production';

  if (!merchantId || !password || !integritySalt) {
    throw new Error('JazzCash not configured. Set JAZZCASH_MERCHANT_ID, JAZZCASH_PASSWORD, JAZZCASH_INTEGRITY_SALT in .env');
  }

  const txnRefNo = `T${Date.now()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const txnDateTime = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const expiryDateTime = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().replace(/[-:T]/g, '').slice(0, 14);

  const data = {
    pp_Version: '1.1',
    pp_TxnType: 'MWALLET',
    pp_Language: 'EN',
    pp_MerchantID: merchantId,
    pp_SubMerchantID: '',
    pp_Password: password,
    pp_BankID: 'TBANK',
    pp_ProductID: 'RETL',
    pp_TxnRefNo: txnRefNo,
    pp_Amount: String(Math.round(amount * 100)),
    pp_TxnCurrency: 'PKR',
    pp_TxnDateTime: txnDateTime,
    pp_TxnExpiryDateTime: expiryDateTime,
    pp_BillReference: `BK-${bookingId}`,
    pp_Description: description,
    pp_ReturnURL: returnUrl,
  };

  data.pp_SecureHash = _jazzCashHash(data, integritySalt);

  const payment = await Payment.create({
    bookingId,
    customerId,
    amount,
    currency: 'PKR',
    provider: 'jazzcash',
    paymentType: 'deposit',
    jazzCashTxnRefNo: txnRefNo,
    status: 'pending',
    metadata: data,
  });

  const baseUrl = isProduction
    ? 'https://payments.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/'
    : 'https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/';

  return { paymentId: payment._id, formData: data, postUrl: baseUrl, txnRefNo };
}

async function handleJazzCashCallback(callbackData) {
  const { pp_TxnRefNo, pp_ResponseCode, pp_ResponseMessage } = callbackData;
  const payment = await Payment.findOne({ jazzCashTxnRefNo: pp_TxnRefNo });
  if (!payment) return { success: false, message: 'Payment not found' };

  payment.jazzCashResponseCode = pp_ResponseCode || '';
  payment.jazzCashResponseMessage = pp_ResponseMessage || '';
  payment.gatewayResponse = callbackData;

  if (pp_ResponseCode === '000') {
    payment.status = 'completed';
    payment.paidAt = new Date();
    await payment.save();
    await _updateBookingOnPayment(payment);
  } else {
    payment.status = 'failed';
    payment.failedAt = new Date();
    payment.failureReason = pp_ResponseMessage || 'Payment failed';
    await payment.save();
  }

  return { success: pp_ResponseCode === '000', paymentId: payment._id };
}

// ----------------------------------------------------------------
// 3. EASYPAISA
// ----------------------------------------------------------------
async function createEasypaisaPayment({ bookingId, customerId, amount, description = 'Tour Booking Payment' }) {
  const storeId = process.env.EASYPAISA_STORE_ID;
  const hashKey = process.env.EASYPAISA_HASH_KEY;
  const returnUrl = process.env.EASYPAISA_RETURN_URL || 'http://localhost:3000/payment/easypaisa/callback';
  const isProduction = process.env.EASYPAISA_MODE === 'production';

  if (!storeId || !hashKey) {
    throw new Error('Easypaisa not configured. Set EASYPAISA_STORE_ID, EASYPAISA_HASH_KEY in .env');
  }

  const orderId = `EP${Date.now()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const txnDateTime = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const expiryDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10).replace(/-/g, '');

  const data = {
    storeId,
    amount: String(amount.toFixed(2)),
    postBackURL: returnUrl,
    orderRefNum: orderId,
    expiryDate: `${expiryDate} 235959`,
    autoRedirect: '1',
    paymentMethod: 'InitialRequest',
    emailAddr: '',
    mobileNum: '',
  };

  const hashString = Object.values(data).join('&');
  data.merchantHashedReq = crypto.createHmac('sha256', hashKey).update(hashString).digest('hex');

  const payment = await Payment.create({
    bookingId,
    customerId,
    amount,
    currency: 'PKR',
    provider: 'easypaisa',
    paymentType: 'deposit',
    easypaisaTxnId: orderId,
    status: 'pending',
    metadata: data,
  });

  const baseUrl = isProduction
    ? 'https://easypay.easypaisa.com.pk/easypay/Index.jsf'
    : 'https://easypaystg.easypaisa.com.pk/easypay/Index.jsf';

  return { paymentId: payment._id, formData: data, postUrl: baseUrl, orderId };
}

async function handleEasypaisaCallback(callbackData) {
  const { orderRefNumber, responseCode, responseDesc } = callbackData;
  const payment = await Payment.findOne({ easypaisaTxnId: orderRefNumber });
  if (!payment) return { success: false, message: 'Payment not found' };

  payment.easypaisaResponseCode = responseCode || '';
  payment.easypaisaResponseMessage = responseDesc || '';
  payment.gatewayResponse = callbackData;

  if (responseCode === '0000') {
    payment.status = 'completed';
    payment.paidAt = new Date();
    await payment.save();
    await _updateBookingOnPayment(payment);
  } else {
    payment.status = 'failed';
    payment.failedAt = new Date();
    payment.failureReason = responseDesc || 'Payment failed';
    await payment.save();
  }

  return { success: responseCode === '0000', paymentId: payment._id };
}

// ----------------------------------------------------------------
// 4. SHARED HELPERS
// ----------------------------------------------------------------
async function _updateBookingOnPayment(payment) {
  try {
    const booking = await Booking.findById(payment.bookingId);
    if (!booking) return;

    const payments = await Payment.find({ bookingId: booking._id, status: 'completed' });
    const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);

    booking.depositAmount = Math.min(totalPaid, booking.totalAmount);
    booking.balanceAmount = Math.max(0, booking.totalAmount - totalPaid);

    if (totalPaid >= booking.totalAmount) {
      booking.status = 'confirmed';
    } else if (totalPaid > 0) {
      booking.status = 'confirmed'; // Partial deposit accepted
    }

    await booking.save();
  } catch (err) {
    console.error('_updateBookingOnPayment error:', err.message);
  }
}

async function getPaymentsByBooking(bookingId) {
  return Payment.find({ bookingId }).sort({ createdAt: -1 }).lean();
}

async function getPaymentSettings() {
  let settings = await PaymentSettings.findOne({ singletonKey: 'payment_settings' }).lean();
  if (!settings) {
    settings = await PaymentSettings.create({ singletonKey: 'payment_settings' });
    settings = settings.toObject();
  }
  return settings;
}

module.exports = {
  createStripePaymentIntent,
  handleStripeWebhook,
  createJazzCashPayment,
  handleJazzCashCallback,
  createEasypaisaPayment,
  handleEasypaisaCallback,
  getPaymentsByBooking,
  getPaymentSettings,
};
