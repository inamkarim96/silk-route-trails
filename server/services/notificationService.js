// ============================================================
// ENHANCED NOTIFICATION SERVICE
// In-app + Email (Nodemailer) + SMS + WhatsApp (Twilio)
// ============================================================
const nodemailer = require('nodemailer');
const { Notification, NotificationPreference } = require('../models/OperationsModels');
const { User } = require('../models/AuthModels');

// ----------------------------------------------------------------
// 1. EMAIL (Nodemailer)
// ----------------------------------------------------------------
let _mailTransporter = null;
function getMailTransporter() {
  if (_mailTransporter) return _mailTransporter;
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    _mailTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_PORT === '465',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return _mailTransporter;
}

async function sendEmailIfConfigured({ to, subject, html, text }) {
  const tx = getMailTransporter();
  if (!tx || !to) return { sent: false, channel: 'email', reason: 'SMTP not configured' };
  try {
    await tx.sendMail({
      from: process.env.SMTP_FROM || 'Silk Route Trails Pakistan <noreply@silkroutetrails.pk>',
      to, subject,
      text: text || '',
      html: html || `<p>${text}</p>`,
    });
    return { sent: true, channel: 'email' };
  } catch (err) {
    console.error('Email send error:', err.message);
    return { sent: false, channel: 'email', reason: err.message };
  }
}

// ----------------------------------------------------------------
// 2. TWILIO (SMS + WhatsApp)
// ----------------------------------------------------------------
let _twilioClient = null;
function getTwilioClient() {
  if (_twilioClient) return _twilioClient;
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (accountSid && authToken) {
    try {
      _twilioClient = require('twilio')(accountSid, authToken);
    } catch (err) {
      console.warn('Twilio client init error:', err.message);
    }
  }
  return _twilioClient;
}

async function sendSMS({ to, body }) {
  const client = getTwilioClient();
  if (!client || !to) return { sent: false, channel: 'sms', reason: 'Twilio not configured or no phone number' };
  const from = process.env.TWILIO_PHONE_NUMBER;
  if (!from) return { sent: false, channel: 'sms', reason: 'TWILIO_PHONE_NUMBER not set' };
  try {
    const msg = await client.messages.create({ body, from, to });
    return { sent: true, channel: 'sms', sid: msg.sid };
  } catch (err) {
    console.error('SMS send error:', err.message);
    return { sent: false, channel: 'sms', reason: err.message };
  }
}

async function sendWhatsApp({ to, body, templateSid = null, templateVariables = null }) {
  const client = getTwilioClient();
  if (!client || !to) return { sent: false, channel: 'whatsapp', reason: 'Twilio not configured or no WhatsApp number' };
  const from = process.env.TWILIO_WHATSAPP_NUMBER || `whatsapp:${process.env.TWILIO_PHONE_NUMBER}`;
  if (!from) return { sent: false, channel: 'whatsapp', reason: 'TWILIO_WHATSAPP_NUMBER not set' };

  try {
    const payload = {
      from: from.startsWith('whatsapp:') ? from : `whatsapp:${from}`,
      to: to.startsWith('whatsapp:') ? to : `whatsapp:${to}`,
    };

    if (templateSid) {
      // Template-based message (for WhatsApp Business API)
      payload.contentSid = templateSid;
      if (templateVariables) payload.contentVariables = JSON.stringify(templateVariables);
    } else {
      // Free-form message (Twilio sandbox / registered templates)
      payload.body = body;
    }

    const msg = await client.messages.create(payload);
    return { sent: true, channel: 'whatsapp', sid: msg.sid };
  } catch (err) {
    console.error('WhatsApp send error:', err.message);
    return { sent: false, channel: 'whatsapp', reason: err.message };
  }
}

// ----------------------------------------------------------------
// 3. MULTI-CHANNEL NOTIFICATION ENGINE
// ----------------------------------------------------------------

/**
 * Send notification via all enabled channels for a user.
 * Checks user's NotificationPreference to decide which channels to use.
 */
async function notifyUser({
  userId,
  type,
  title,
  message,
  link = '',
  emailSubject = null,
  whatsappTemplate = null,
  whatsappVars = null,
  smsBody = null,
}) {
  const results = [];
  try {
    const [pref, user] = await Promise.all([
      NotificationPreference.findOne({ userId }).lean(),
      User.findById(userId).select('email fullName phone whatsapp').lean(),
    ]);

    // In-app notification (always, unless explicitly disabled)
    if (!pref || pref.inAppEnabled !== false) {
      await Notification.create({ recipientId: userId, type, title, message, link });
      results.push({ channel: 'in_app', sent: true });
    }

    // Email
    if (emailSubject && (!pref || pref.emailEnabled !== false) && user?.email) {
      const emailResult = await sendEmailIfConfigured({
        to: user.email,
        subject: emailSubject,
        html: _buildEmailHtml({ title, message, link }),
        text: `${title}\n\n${message}${link ? `\n\nView: ${link}` : ''}`,
      });
      results.push(emailResult);
    }

    // SMS
    if (smsBody && (!pref || pref.smsEnabled !== false)) {
      const phone = user?.phone || user?.whatsapp;
      if (phone) {
        const smsResult = await sendSMS({ to: phone, body: smsBody });
        results.push(smsResult);
      }
    }

    // WhatsApp
    if ((!pref || pref.whatsappEnabled !== false)) {
      const waNumber = user?.whatsapp || user?.phone;
      if (waNumber) {
        const waResult = await sendWhatsApp({
          to: waNumber,
          body: message,
          templateSid: whatsappTemplate,
          templateVariables: whatsappVars,
        });
        results.push(waResult);
      }
    }
  } catch (err) {
    console.error('notifyUser error:', err.message);
    results.push({ channel: 'error', reason: err.message });
  }

  return results;
}

async function notifyAdmins({ type, title, message, link = '', roles = ['super_admin', 'admin'] }) {
  try {
    const admins = await User.find({ roleName: { $in: roles }, isActive: true, deletedAt: null })
      .select('_id email phone whatsapp')
      .lean();
    if (!admins.length) return;

    const docs = admins.map((a) => ({
      recipientId: a._id,
      recipientRole: 'admin',
      type, title, message, link,
    }));
    await Notification.insertMany(docs);
  } catch (err) {
    console.error('notifyAdmins error:', err.message);
  }
}

// ----------------------------------------------------------------
// BOOKING-SPECIFIC NOTIFICATION HELPERS
// ----------------------------------------------------------------
async function notifyBookingConfirmed(booking, customer) {
  const msg = `Your booking ${booking.bookingNumber} is confirmed! Total: ${booking.currency} ${booking.totalAmount.toLocaleString()}. Thank you for choosing Silk Route Trails Pakistan.`;

  return notifyUser({
    userId: customer._id || customer.userId,
    type: 'booking_confirmed',
    title: 'Booking Confirmed! 🎉',
    message: msg,
    link: `/customer?tab=bookings`,
    emailSubject: `Booking Confirmed — ${booking.bookingNumber}`,
    smsBody: msg,
  });
}

async function notifyPaymentReceived(payment, booking) {
  const msg = `Payment of ${payment.currency} ${payment.amount.toLocaleString()} received via ${payment.provider} for booking ${booking.bookingNumber}. Transaction: ${payment.transactionId || payment.stripePaymentIntentId || payment.jazzCashTxnRefNo || payment.easypaisaTxnId || 'N/A'}.`;

  return notifyUser({
    userId: payment.customerId,
    type: 'payment_received',
    title: 'Payment Received ✅',
    message: msg,
    link: `/customer?tab=bookings`,
    emailSubject: `Payment Confirmed — ${booking.bookingNumber}`,
    smsBody: `Payment of ${payment.currency} ${payment.amount.toLocaleString()} received for ${booking.bookingNumber}. Thank you!`,
  });
}

async function notifyQuotationSent(quotation, customer) {
  const msg = `Your customized trip quotation is ready! Total: ${quotation.currency} ${quotation.finalPrice.toLocaleString()}. Valid until ${new Date(quotation.validUntil).toLocaleDateString()}. Log in to review and accept.`;

  return notifyUser({
    userId: customer._id || customer.userId,
    type: 'quotation_sent',
    title: 'Trip Quotation Ready 📋',
    message: msg,
    link: `/customer?tab=requests`,
    emailSubject: `Your Trip Quotation — ${quotation.referenceNumber}`,
    smsBody: `Your Silk Route Trails trip quotation is ready. Total: ${quotation.currency} ${quotation.finalPrice.toLocaleString()}. Log in to review.`,
  });
}

// ----------------------------------------------------------------
// HTML EMAIL TEMPLATE
// ----------------------------------------------------------------
function _buildEmailHtml({ title, message, link }) {
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title></head>
<body style="font-family:Inter,Arial,sans-serif;background:#f4f6fa;margin:0;padding:40px 0;">
  <div style="max-width:580px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08);">
    <div style="background:linear-gradient(135deg,#1a3a5c,#2a7a8c);padding:28px 32px;">
      <h1 style="color:#fff;margin:0;font-size:1.3rem;font-family:Georgia,serif;">🏔 Silk Route Trails Pakistan</h1>
      <p style="color:#c9a84c;margin:4px 0 0;font-size:0.85rem;">Discover Pakistan. Experience Beyond Borders.</p>
    </div>
    <div style="padding:32px;">
      <h2 style="color:#1a3a5c;margin:0 0 16px;font-size:1.15rem;">${title}</h2>
      <p style="color:#333;line-height:1.65;font-size:0.95rem;">${message}</p>
      ${link ? `<a href="${link}" style="display:inline-block;margin-top:20px;padding:12px 28px;background:#c9a84c;color:#1a3a5c;text-decoration:none;border-radius:8px;font-weight:600;">View Details →</a>` : ''}
    </div>
    <div style="background:#f9fafb;padding:16px 32px;text-align:center;font-size:0.78rem;color:#888;border-top:1px solid #eee;">
      © ${new Date().getFullYear()} Silk Route Trails Pakistan · info@silkroutetrails.pk
    </div>
  </div>
</body>
</html>`;
}

module.exports = {
  sendEmailIfConfigured,
  sendSMS,
  sendWhatsApp,
  notifyUser,
  notifyAdmins,
  notifyBookingConfirmed,
  notifyPaymentReceived,
  notifyQuotationSent,
};
