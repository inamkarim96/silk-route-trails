const express = require('express');
const crypto = require('crypto');
const { Destination, TourPackage, Service } = require('../models/CatalogModels');
const { CustomerProfile, User } = require('../models/AuthModels');
const { CustomTripRequest, TripQuotation, Booking, StaffAssignment, REQUEST_STATUSES } = require('../models/OperationsModels');
const { authenticate, requireRole } = require('../middleware/auth');
const { recordAudit, isValidObjectId } = require('../middleware/security');
const { notifyAdmins, notifyUser } = require('../services/notificationService');

const router = express.Router();

function generateRef(prefix = 'SRT') {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${rand}`;
}

// ================================================================
// CUSTOM TRIP REQUESTS (/api/custom-trip-requests)
// ================================================================

// POST /api/custom-trip-requests — Customer creates custom trip plan
router.post('/custom-trip-requests', authenticate, async (req, res, next) => {
  try {
    const {
      idempotencyKey,
      isDraft = false,
      destinationIds = [],
      destinationNames = [],
      startingLocation,
      startDate,
      endDate,
      adults = 1,
      children = 0,
      travelCategory,
      preferredAccommodation,
      transportationPreference,
      activities = [],
      serviceIds = [],
      estimatedBudget,
      specialRequirements,
      additionalInstructions,
      phone,
      whatsapp,
      country,
    } = req.body;

    if (idempotencyKey) {
      const existingReq = await CustomTripRequest.findOne({ idempotencyKey: String(idempotencyKey), customerId: req.user.id }).lean();
      if (existingReq) {
        return res.status(200).json({
          success: true,
          duplicatePrevented: true,
          message: 'Duplicate submission prevented; returning existing request.',
          data: existingReq,
        });
      }
    }

    if (!startingLocation || !startDate || !endDate) {
      return res.status(400).json({ success: false, message: 'Starting location, start date, and end date are required.' });
    }
    if ((!Array.isArray(destinationIds) || !destinationIds.length) && (!Array.isArray(destinationNames) || !destinationNames.length)) {
      return res.status(400).json({ success: false, message: 'Please select at least one destination.' });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) {
      return res.status(400).json({ success: false, message: 'Invalid travel dates. End date must be on or after start date.' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (start < today) {
      return res.status(400).json({ success: false, message: 'Start date cannot be in the past.' });
    }

    const adultCount = Math.max(1, parseInt(adults, 10) || 1);
    const childCount = Math.max(0, parseInt(children, 10) || 0);
    const totalTravelers = adultCount + childCount;
    const days = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1);

    // Resolve destination names & check published packages/services availability
    const validDestIds = (destinationIds || []).filter(isValidObjectId);
    let resolvedNames = Array.isArray(destinationNames) ? destinationNames.filter(Boolean) : [];
    if (validDestIds.length) {
      const destDocs = await Destination.find({ _id: { $in: validDestIds }, status: 'published', deletedAt: null }).select('name').lean();
      if (destDocs.length) {
        resolvedNames = [...new Set([...destDocs.map((d) => d.name), ...resolvedNames])];
      }
    }

    const [matchingPackagesCount, activeServicesCount] = await Promise.all([
      validDestIds.length
        ? TourPackage.countDocuments({ destinationId: { $in: validDestIds }, status: 'published', deletedAt: null })
        : 0,
      Service.countDocuments({ status: 'published', availability: true, deletedAt: null }),
    ]);

    const availabilitySummary = `Checked ${resolvedNames.length} destination(s): ${matchingPackagesCount} published package(s) and ${activeServicesCount} active travel service(s) available for review. Final itinerary & availability will be confirmed in your quotation.`;

    const profile = await CustomerProfile.findOne({ userId: req.user.id }).lean();
    const referenceNumber = generateRef('SRT');

    const request = await CustomTripRequest.create({
      referenceNumber,
      ...(idempotencyKey ? { idempotencyKey: String(idempotencyKey) } : {}),
      customerId: req.user.id,
      contactSnapshot: {
        fullName: req.user.fullName,
        email: req.user.email,
        phone: phone || profile?.phone || '',
        whatsapp: whatsapp || profile?.whatsapp || '',
        country: country || profile?.country || '',
      },
      destinationIds: validDestIds,
      destinationNames: resolvedNames,
      startingLocation: String(startingLocation).trim(),
      startDate: start,
      endDate: end,
      days,
      travelers: totalTravelers,
      adults: adultCount,
      children: childCount,
      travelCategory: travelCategory || 'Family',
      preferredAccommodation: preferredAccommodation || '3-Star Hotel',
      transportationPreference: transportationPreference || 'Private 4x4 / Van',
      activities: Array.isArray(activities) ? activities : [],
      serviceIds: (serviceIds || []).filter(isValidObjectId),
      estimatedBudget: estimatedBudget || '',
      specialRequirements: specialRequirements || '',
      additionalInstructions: additionalInstructions || '',
      availabilitySummary,
      status: isDraft ? 'Draft' : 'Pending',
      statusHistory: [{
        status: isDraft ? 'Draft' : 'Pending',
        changedBy: req.user.id,
        changedByName: req.user.fullName,
        note: isDraft ? 'Saved as draft by customer.' : 'Custom trip request submitted by customer.',
      }],
    });

    await notifyAdmins({
      type: 'trip_request_new',
      title: `New Custom Trip Request (${referenceNumber})`,
      message: `${req.user.fullName} requested a ${days}-day trip to ${resolvedNames.join(', ')} for ${totalTravelers} traveller(s).`,
      link: `/admin.html#requests`,
    });

    await notifyUser({
      userId: req.user.id,
      type: 'trip_request_submitted',
      title: `Trip Request Received (${referenceNumber})`,
      message: `Your custom trip request (${referenceNumber}) for ${resolvedNames.join(', ')} has been received and is Pending review.`,
      link: '/customer.html',
      emailSubject: `Trip Request Received — ${referenceNumber} | Silk Route Trails Pakistan`,
    });

    res.status(201).json({
      success: true,
      message: 'Custom trip request submitted successfully.',
      data: request,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/custom-trip-requests — Admin sees all (with filters); Customer sees own only
router.get('/custom-trip-requests', authenticate, async (req, res, next) => {
  try {
    const isAdminUser = ['super_admin', 'admin'].includes(req.user.roleName);
    const { status, search, destination, from, to, page = 1, limit = 50 } = req.query;

    const filter = {};
    if (!isAdminUser) {
      filter.customerId = req.user.id;
    }

    if (status) filter.status = status;
    if (destination) filter.destinationNames = { $regex: String(destination), $options: 'i' };
    if (search) {
      filter.$or = [
        { referenceNumber: { $regex: String(search), $options: 'i' } },
        { 'contactSnapshot.fullName': { $regex: String(search), $options: 'i' } },
        { 'contactSnapshot.email': { $regex: String(search), $options: 'i' } },
      ];
    }
    if (from || to) {
      filter.startDate = {};
      if (from) filter.startDate.$gte = new Date(from);
      if (to) filter.startDate.$lte = new Date(to);
    }

    const lim = Math.min(100, parseInt(limit, 10));
    const skip = (Math.max(1, parseInt(page, 10)) - 1) * lim;

    const [items, total] = await Promise.all([
      CustomTripRequest.find(filter)
        .populate('assignedStaffId', 'fullName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(lim)
        .lean(),
      CustomTripRequest.countDocuments(filter),
    ]);

    res.json({ success: true, data: items, total, statuses: REQUEST_STATUSES });
  } catch (err) {
    next(err);
  }
});

// GET /api/custom-trip-requests/:id — Ownership or Admin/Assigned Staff
router.get('/custom-trip-requests/:id', authenticate, async (req, res, next) => {
  try {
    const key = req.params.id;
    const query = isValidObjectId(key) ? { _id: key } : { referenceNumber: key };
    const request = await CustomTripRequest.findOne(query)
      .populate('assignedStaffId', 'fullName email')
      .lean();
    if (!request) return res.status(404).json({ success: false, message: 'Trip request not found.' });

    const isAdminUser = ['super_admin', 'admin'].includes(req.user.roleName);
    const isOwner = request.customerId.toString() === req.user.id;

    if (!isAdminUser && !isOwner) {
      return res.status(403).json({ success: false, message: 'Forbidden: you cannot access this trip request.' });
    }

    // Hide internal notes from customers
    if (!isAdminUser) {
      delete request.internalNotes;
    }

    const quotations = await TripQuotation.find({ requestId: request._id }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: request, quotations });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/custom-trip-requests/:id/status — Admin/Manager updates status
router.patch('/custom-trip-requests/:id/status', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const { status, note } = req.body;
    if (!REQUEST_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value.' });
    }
    const request = await CustomTripRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: 'Trip request not found.' });

    request.status = status;
    request.statusHistory.push({
      status,
      changedBy: req.user.id,
      changedByName: req.user.fullName,
      note: note || '',
      changedAt: new Date(),
    });
    await request.save();

    await recordAudit(req, 'STATUS_CHANGE', 'CustomTripRequest', request._id, { status, note });
    await notifyUser({
      userId: request.customerId,
      type: 'request_status_changed',
      title: `Trip Request ${request.referenceNumber} Updated`,
      message: `Your trip request status is now "${status}".${note ? ' Note: ' + note : ''}`,
      link: '/customer.html',
      emailSubject: `Trip Request Update (${request.referenceNumber}) — ${status}`,
    });

    res.json({ success: true, data: request });
  } catch (err) {
    next(err);
  }
});

// POST /api/custom-trip-requests/:id/notes — Admin adds internal note
router.post('/custom-trip-requests/:id/notes', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const { note } = req.body;
    if (!note || !String(note).trim()) {
      return res.status(400).json({ success: false, message: 'Note text is required.' });
    }
    const request = await CustomTripRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: 'Trip request not found.' });

    request.internalNotes.push({
      note: String(note).trim(),
      authorId: req.user.id,
      authorName: req.user.fullName,
      createdAt: new Date(),
    });
    await request.save();
    res.json({ success: true, data: request.internalNotes });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// QUOTATIONS (/api/quotations)
// ================================================================

// POST /api/quotations — Admin prepares customized quotation
router.post('/quotations', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const {
      requestId,
      accommodationCost = 0,
      transportationCost = 0,
      activityCost = 0,
      guideCharges = 0,
      otherExpenses = 0,
      discount = 0,
      currency = 'USD',
      validUntil,
      conditions = '',
      items = [],
    } = req.body;

    const request = await CustomTripRequest.findById(requestId);
    if (!request) return res.status(404).json({ success: false, message: 'Trip request not found.' });

    const acc = Math.max(0, Number(accommodationCost) || 0);
    const trn = Math.max(0, Number(transportationCost) || 0);
    const act = Math.max(0, Number(activityCost) || 0);
    const gui = Math.max(0, Number(guideCharges) || 0);
    const oth = Math.max(0, Number(otherExpenses) || 0);
    const dis = Math.max(0, Number(discount) || 0);
    const itemsSum = Array.isArray(items) ? items.reduce((s, i) => s + (Number(i.amount) || 0), 0) : 0;
    const finalPrice = Math.max(0, acc + trn + act + gui + oth + itemsSum - dis);

    const quotation = await TripQuotation.create({
      requestId: request._id,
      referenceNumber: request.referenceNumber,
      customerId: request.customerId,
      preparedBy: req.user.id,
      selectedDestinations: request.destinationNames,
      startDate: request.startDate,
      endDate: request.endDate,
      travelers: request.travelers,
      items: Array.isArray(items) ? items : [],
      accommodationCost: acc,
      transportationCost: trn,
      activityCost: act,
      guideCharges: gui,
      otherExpenses: oth,
      discount: dis,
      finalPrice,
      currency,
      validUntil: validUntil ? new Date(validUntil) : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      conditions,
      status: 'sent',
    });

    request.status = 'Awaiting Customer Approval';
    request.statusHistory.push({
      status: 'Quotation Prepared',
      changedBy: req.user.id,
      changedByName: req.user.fullName,
      note: `Quotation prepared: ${currency} ${finalPrice}`,
    }, {
      status: 'Awaiting Customer Approval',
      changedBy: req.user.id,
      changedByName: req.user.fullName,
      note: 'Quotation sent to customer for approval.',
    });
    await request.save();

    await recordAudit(req, 'CREATE', 'TripQuotation', quotation._id, { requestId: request._id, finalPrice, currency });
    await notifyUser({
      userId: request.customerId,
      type: 'quotation_prepared',
      title: `Quotation Ready for ${request.referenceNumber}`,
      message: `Your customized quotation of ${currency} ${finalPrice.toLocaleString()} is ready. Log in to review and accept or reject.`,
      link: '/customer.html',
      emailSubject: `Your Customized Quotation (${request.referenceNumber}) | Silk Route Trails Pakistan`,
    });

    res.status(201).json({ success: true, data: quotation });
  } catch (err) {
    next(err);
  }
});

// GET /api/quotations — Customer sees own; Admin sees all
router.get('/quotations', authenticate, async (req, res, next) => {
  try {
    const isAdminUser = ['super_admin', 'admin'].includes(req.user.roleName);
    const filter = isAdminUser ? {} : { customerId: req.user.id };
    const items = await TripQuotation.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

// POST /api/quotations/:id/respond — Customer accepts or rejects quotation
router.post('/quotations/:id/respond', authenticate, async (req, res, next) => {
  try {
    const { action, note = '' } = req.body;
    if (!['accept', 'reject'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Action must be "accept" or "reject".' });
    }
    const quotation = await TripQuotation.findById(req.params.id);
    if (!quotation) return res.status(404).json({ success: false, message: 'Quotation not found.' });

    if (quotation.customerId.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Forbidden: you can only respond to your own quotation.' });
    }
    if (quotation.status !== 'sent') {
      return res.status(400).json({ success: false, message: `Quotation has already been ${quotation.status}.` });
    }
    if (action === 'accept' && quotation.validUntil && new Date(quotation.validUntil) < new Date()) {
      return res.status(400).json({ success: false, message: 'This quotation has expired and can no longer be accepted.' });
    }

    quotation.status = action === 'accept' ? 'accepted' : 'rejected';
    quotation.customerResponseAt = new Date();
    quotation.customerNote = note;
    await quotation.save();

    const request = await CustomTripRequest.findById(quotation.requestId);
    let booking = null;

    if (action === 'accept' && request) {
      request.status = 'Confirmed';
      request.statusHistory.push({
        status: 'Confirmed',
        changedBy: req.user.id,
        changedByName: req.user.fullName,
        note: 'Customer accepted quotation. Booking confirmed.',
      });
      await request.save();

      const depositAmount = Math.round(quotation.finalPrice * 0.25);
      booking = await Booking.create({
        bookingNumber: generateRef('BK'),
        bookingType: 'custom_trip',
        requestId: request._id,
        quotationId: quotation._id,
        customerId: req.user.id,
        travelersCount: request.travelers,
        startDate: request.startDate,
        totalAmount: quotation.finalPrice,
        depositAmount,
        balanceAmount: quotation.finalPrice - depositAmount,
        currency: quotation.currency,
        status: 'confirmed',
        notes: note || 'Confirmed via customer quotation acceptance.',
      });

      await notifyAdmins({
        type: 'quotation_accepted',
        title: `Quotation Accepted — ${request.referenceNumber}`,
        message: `${req.user.fullName} accepted quotation (${quotation.currency} ${quotation.finalPrice}). Booking ${booking.bookingNumber} confirmed.`,
        link: '/admin.html#requests',
      });
    } else if (action === 'reject' && request) {
      request.status = 'Under Review';
      request.statusHistory.push({
        status: 'Under Review',
        changedBy: req.user.id,
        changedByName: req.user.fullName,
        note: `Customer declined quotation. ${note}`,
      });
      await request.save();

      await notifyAdmins({
        type: 'quotation_rejected',
        title: `Quotation Declined — ${request.referenceNumber}`,
        message: `${req.user.fullName} declined the quotation. Reason: ${note || 'None given'}`,
        link: '/admin.html#requests',
      });
    }

    res.json({ success: true, data: quotation, booking });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// BOOKINGS (/api/bookings)
// ================================================================
router.get('/bookings', authenticate, async (req, res, next) => {
  try {
    const isAdminUser = ['super_admin', 'admin'].includes(req.user.roleName);
    const filter = isAdminUser ? {} : { customerId: req.user.id };
    const bookings = await Booking.find(filter)
      .populate('customerId', 'fullName email')
      .populate('packageId', 'title slug duration')
      .populate('requestId', 'referenceNumber destinationNames startDate endDate status')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: bookings });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
