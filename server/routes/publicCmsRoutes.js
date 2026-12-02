const express = require('express');
const bcrypt = require('bcryptjs');
const { User, Role, CustomerProfile } = require('../models/AuthModels');
const { Destination, TourPackage, Service } = require('../models/CatalogModels');
const { HomepageSection, AboutContent, CompanySettings, Review, GalleryItem, BlogPost, Faq } = require('../models/CmsModels');
const { CustomTripRequest, Booking, ContactInquiry, Notification, AuditLog } = require('../models/OperationsModels');
const { authenticate, requireRole, ROLE_PERMISSIONS } = require('../middleware/auth');
const { recordAudit } = require('../middleware/security');
const { withTourCoverImages, withDestinationCoverImages } = require('../utils/coverImages');

const router = express.Router();

// ================================================================
// PUBLIC BOOTSTRAP (Settings, Homepage, About)
// ================================================================

// GET /api/public/bootstrap — Single call for public layout & homepage
router.get('/public/bootstrap', async (req, res, next) => {
  try {
    const [settings, about, sections, featuredDestinations, featuredTours, services, reviews, faqs, destinationCount, tourCount, serviceCount, reviewStats] = await Promise.all([
      CompanySettings.findOne({ singletonKey: 'settings' }).lean(),
      AboutContent.findOne({ singletonKey: 'about', status: 'published' }).lean(),
      HomepageSection.find({ isEnabled: true, status: 'published' }).sort({ order: 1 }).lean(),
      Destination.find({ status: 'published', deletedAt: null }).sort({ isFeatured: -1, createdAt: -1 }).limit(8).lean(),
      TourPackage.find({ status: 'published', deletedAt: null })
        .populate('destinationId', 'featuredImage gallery')
        .sort({ isFeatured: -1, isPopular: -1, createdAt: -1 })
        .limit(6)
        .lean(),
      Service.find({ status: 'published', deletedAt: null }).sort({ createdAt: 1 }).limit(6).lean(),
      Review.find({ status: 'approved', isVerifiedTestimonial: true }).sort({ createdAt: -1 }).limit(6).lean(),
      Faq.find({ isPublished: true }).sort({ order: 1 }).limit(10).lean(),
      Destination.countDocuments({ status: 'published', deletedAt: null }),
      TourPackage.countDocuments({ status: 'published', deletedAt: null }),
      Service.countDocuments({ status: 'published', deletedAt: null }),
      Review.aggregate([
        { $match: { status: 'approved' } },
        { $group: { _id: null, count: { $sum: 1 }, average: { $avg: '$rating' } } },
      ]),
    ]);

    res.json({
      success: true,
      data: {
        settings: settings || {},
        about: about || null,
        homepageSections: sections,
        featuredDestinations: withDestinationCoverImages(featuredDestinations, settings?.defaultCardImageUrl),
        featuredTours: withTourCoverImages(featuredTours, settings?.defaultCardImageUrl),
        services,
        reviews,
        faqs,
        stats: {
          destinations: destinationCount,
          tours: tourCount,
          services: serviceCount,
          reviews: reviewStats[0]?.count || 0,
          rating: Number((reviewStats[0]?.average || 0).toFixed(1)),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/public/settings', async (req, res, next) => {
  try {
    const settings = await CompanySettings.findOne({ singletonKey: 'settings' }).lean();
    res.json({ success: true, data: settings || {} });
  } catch (err) {
    next(err);
  }
});

router.get('/public/about', async (req, res, next) => {
  try {
    const about = await AboutContent.findOne({ singletonKey: 'about', status: 'published' }).lean();
    res.json({ success: true, data: about || null });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// ADMIN DASHBOARD OVERVIEW
// ================================================================
router.get('/admin/dashboard', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const { from, to } = req.query;
    const dateFilter = {};
    if (from || to) {
      dateFilter.createdAt = {};
      if (from) dateFilter.createdAt.$gte = new Date(from);
      if (to) dateFilter.createdAt.$lte = new Date(to);
    }

    const [
      totalCustomers,
      totalRegisteredUsers,
      totalDestinations,
      totalPublishedPackages,
      totalActiveServices,
      totalTripRequests,
      pendingTripRequests,
      confirmedBookings,
      cancelledBookings,
      recentInquiries,
      recentRequests,
      recentBookings,
      unreadNotifications,
      statusBreakdown,
    ] = await Promise.all([
      User.countDocuments({ roleName: 'customer', deletedAt: null, ...dateFilter }),
      User.countDocuments({ deletedAt: null, ...dateFilter }),
      Destination.countDocuments({ deletedAt: null }),
      TourPackage.countDocuments({ status: 'published', deletedAt: null }),
      Service.countDocuments({ status: 'published', availability: true, deletedAt: null }),
      CustomTripRequest.countDocuments(dateFilter),
      CustomTripRequest.countDocuments({ status: 'Pending', ...dateFilter }),
      Booking.countDocuments({ status: { $in: ['confirmed', 'in_progress', 'completed'] }, ...dateFilter }),
      Booking.countDocuments({ status: 'cancelled', ...dateFilter }),
      ContactInquiry.find({}).sort({ createdAt: -1 }).limit(5).lean(),
      CustomTripRequest.find({}).sort({ createdAt: -1 }).limit(6).lean(),
      Booking.find({}).populate('customerId', 'fullName email').sort({ createdAt: -1 }).limit(5).lean(),
      Notification.find({ recipientId: req.user.id, isRead: false }).sort({ createdAt: -1 }).limit(10).lean(),
      CustomTripRequest.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    res.json({
      success: true,
      stats: {
        totalCustomers,
        totalRegisteredUsers,
        totalDestinations,
        totalPublishedPackages,
        totalActiveServices,
        totalTripRequests,
        pendingTripRequests,
        confirmedBookings,
        cancelledBookings,
      },
      statusBreakdown,
      recentInquiries,
      recentRequests,
      recentBookings,
      unreadNotifications,
    });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// ADMIN HOMEPAGE MANAGEMENT
// ================================================================
router.get('/admin/homepage', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const sections = await HomepageSection.find({}).sort({ order: 1 }).lean();
    res.json({ success: true, data: sections });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/homepage', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const section = await HomepageSection.create(req.body);
    await recordAudit(req, 'CREATE', 'HomepageSection', section._id, { key: section.key });
    res.status(201).json({ success: true, data: section });
  } catch (err) {
    next(err);
  }
});

router.put('/admin/homepage/:id', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const section = await HomepageSection.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!section) return res.status(404).json({ success: false, message: 'Section not found.' });
    await recordAudit(req, 'UPDATE', 'HomepageSection', section._id, { key: section.key });
    res.json({ success: true, data: section });
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/homepage/:id', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const section = await HomepageSection.findByIdAndDelete(req.params.id);
    if (!section) return res.status(404).json({ success: false, message: 'Section not found.' });
    await recordAudit(req, 'DELETE', 'HomepageSection', req.params.id);
    res.json({ success: true, message: 'Section deleted.' });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// ADMIN ABOUT US MANAGEMENT
// ================================================================
router.get('/admin/about', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const about = await AboutContent.findOne({ singletonKey: 'about' }).lean();
    res.json({ success: true, data: about || {} });
  } catch (err) {
    next(err);
  }
});

router.put('/admin/about', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const about = await AboutContent.findOneAndUpdate(
      { singletonKey: 'about' },
      { ...req.body, singletonKey: 'about' },
      { new: true, upsert: true, runValidators: true }
    );
    await recordAudit(req, 'UPDATE', 'AboutContent', about._id);
    res.json({ success: true, data: about });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// ADMIN COMPANY & CONTACT SETTINGS
// ================================================================
router.get('/admin/settings', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const settings = await CompanySettings.findOne({ singletonKey: 'settings' }).lean();
    res.json({ success: true, data: settings || {} });
  } catch (err) {
    next(err);
  }
});

const DEFAULT_SEEDED_MAP_MARKERS = [
  '2zMzPCsDQyJzM3LjQiTiA3M8KwMDMnMTguNCJF',
  '2d73.0551!3d33.7104',
];

function buildEmbedMapUrl(address) {
  return `https://maps.google.com/maps?q=${encodeURIComponent(address.trim())}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
}

router.put('/admin/settings', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const existing = await CompanySettings.findOne({ singletonKey: 'settings' }).lean();
    const payload = { ...req.body, singletonKey: 'settings' };
    const nextAddress = typeof payload.officeAddress === 'string' ? payload.officeAddress.trim() : '';
    const prevAddress = typeof existing?.officeAddress === 'string' ? existing.officeAddress.trim() : '';
    const submittedMap = typeof payload.googleMapsEmbedUrl === 'string' ? payload.googleMapsEmbedUrl.trim() : '';
    const isSeededOrEmpty =
      !submittedMap ||
      DEFAULT_SEEDED_MAP_MARKERS.some((marker) => submittedMap.includes(marker));
    const mapUnchangedFromPrev = existing && submittedMap === (existing.googleMapsEmbedUrl || '').trim();

    if (nextAddress && (isSeededOrEmpty || (nextAddress !== prevAddress && mapUnchangedFromPrev))) {
      payload.googleMapsEmbedUrl = buildEmbedMapUrl(nextAddress);
    }

    const settings = await CompanySettings.findOneAndUpdate(
      { singletonKey: 'settings' },
      payload,
      { new: true, upsert: true, runValidators: true }
    );
    await recordAudit(req, 'UPDATE', 'CompanySettings', settings._id);
    res.json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// USER & CUSTOMER MANAGEMENT (Super Admin & Admin)
// ================================================================
router.get('/users', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const { role, search } = req.query;
    // This screen manages customer accounts only. Staff and manager roles are
    // intentionally not exposed as assignable accounts.
    const filter = { deletedAt: null, roleName: 'customer' };
    if (role && role !== 'customer') return res.json({ success: true, data: [] });
    if (search) {
      filter.$or = [
        { fullName: { $regex: String(search), $options: 'i' } },
        { email: { $regex: String(search), $options: 'i' } },
      ];
    }
    const users = await User.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: users });
  } catch (err) {
    next(err);
  }
});

router.post('/users', authenticate, requireRole('super_admin'), async (req, res, next) => {
  try {
    const { fullName, email, password, roleName = 'customer' } = req.body;
    if (!fullName || !email || !password) {
      return res.status(400).json({ success: false, message: 'fullName, email, and password are required.' });
    }
    if (roleName !== 'customer') {
      return res.status(400).json({ success: false, message: 'Only customer accounts can be created. Admin access is configured in .env.' });
    }
    const customerRole = await Role.findOne({ name: 'customer' });
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      fullName,
      email: String(email).toLowerCase().trim(),
      passwordHash,
      roleName: 'customer',
      roleId: customerRole ? customerRole._id : null,
      isActive: true,
    });
    await CustomerProfile.create({ userId: user._id, fullName: user.fullName });
    await recordAudit(req, 'CREATE', 'User', user._id, { roleName: user.roleName });
    res.status(201).json({ success: true, data: { id: user._id, email: user.email, fullName: user.fullName, roleName: user.roleName } });
  } catch (err) {
    next(err);
  }
});

router.put('/users/:id', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const { fullName, isActive } = req.body;
    const updates = {};
    if (fullName !== undefined) updates.fullName = fullName;
    if (isActive !== undefined) updates.isActive = Boolean(isActive);
    const user = await User.findOneAndUpdate(
      { _id: req.params.id, roleName: 'customer' },
      updates,
      { new: true }
    );
    if (!user) return res.status(404).json({ success: false, message: 'Customer not found.' });
    await recordAudit(req, 'UPDATE', 'User', user._id, updates);
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
});

router.get('/admin/audit-logs', authenticate, requireRole('super_admin'), async (req, res, next) => {
  try {
    const logs = await AuditLog.find({}).sort({ createdAt: -1 }).limit(100).lean();
    res.json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
