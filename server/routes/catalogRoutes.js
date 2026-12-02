const express = require('express');
const { Destination, TourPackage, Service } = require('../models/CatalogModels');
const { CompanySettings } = require('../models/CmsModels');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth');
const { toSlug, recordAudit, isValidObjectId } = require('../middleware/security');
const { saveVersionSnapshot, canManageCatalog, validateStaffPublishAttempt } = require('../services/cmsWorkflowService');
const { withTourCoverImages, withDestinationCoverImages } = require('../utils/coverImages');

const router = express.Router();

async function getDefaultCardImage() {
  const settings = await CompanySettings.findOne({ singletonKey: 'settings' }).select('defaultCardImageUrl').lean();
  return settings?.defaultCardImageUrl || '';
}

function isAdminUser(req) {
  return req.user && ['super_admin', 'admin'].includes(req.user.roleName);
}

// ================================================================
// DESTINATIONS (/api/destinations)
// ================================================================
router.get('/destinations', optionalAuth, async (req, res, next) => {
  try {
    const { region, featured, search, includeDrafts, page = 1, limit = 50 } = req.query;
    const filter = { deletedAt: null };
    if (!(includeDrafts === 'true' && isAdminUser(req))) {
      filter.status = 'published';
    }
    if (region) filter.region = region;
    if (featured === 'true') filter.isFeatured = true;
    if (search) {
      filter.$or = [
        { name: { $regex: String(search), $options: 'i' } },
        { shortDescription: { $regex: String(search), $options: 'i' } },
      ];
    }
    const skip = (Math.max(1, parseInt(page, 10)) - 1) * Math.min(100, parseInt(limit, 10));
    const [items, total, defaultCardImage] = await Promise.all([
      Destination.find(filter).sort({ isFeatured: -1, createdAt: -1 }).skip(skip).limit(Math.min(100, parseInt(limit, 10))).lean(),
      Destination.countDocuments(filter),
      getDefaultCardImage(),
    ]);
    res.json({ success: true, data: withDestinationCoverImages(items, defaultCardImage), total });
  } catch (err) {
    next(err);
  }
});

router.get('/destinations/:slugOrId', optionalAuth, async (req, res, next) => {
  try {
    const key = req.params.slugOrId;
    const query = isValidObjectId(key) ? { _id: key, deletedAt: null } : { slug: key, deletedAt: null };
    if (!isAdminUser(req)) query.status = 'published';
    const [dest, defaultCardImage] = await Promise.all([
      Destination.findOne(query).lean(),
      getDefaultCardImage(),
    ]);
    if (!dest) return res.status(404).json({ success: false, message: 'Destination not found.' });
    const relatedPackages = await TourPackage.find({
      destinationId: dest._id,
      status: 'published',
      deletedAt: null,
    }).lean();
    res.json({ success: true, data: withDestinationCoverImages([dest], defaultCardImage)[0], relatedPackages });
  } catch (err) {
    next(err);
  }
});

router.post('/destinations', authenticate, async (req, res, next) => {
  try {
    if (!canManageCatalog(req, 'destination_manager')) {
      return res.status(403).json({ success: false, message: 'Forbidden: destination management permission required.' });
    }
    const pubCheck = validateStaffPublishAttempt(req, req.body.status);
    if (!pubCheck.allowed) return res.status(403).json({ success: false, message: pubCheck.message });

    const payload = { ...req.body, createdBy: req.user.id, updatedBy: req.user.id };
    payload.slug = payload.slug ? toSlug(payload.slug) : toSlug(payload.name);
    if (payload.status === 'published') payload.publishedAt = new Date();
    const dest = await Destination.create(payload);
    await saveVersionSnapshot('Destination', dest, req, 'update', 'Initial creation');
    await recordAudit(req, 'CREATE', 'Destination', dest._id, { name: dest.name });
    res.status(201).json({ success: true, data: dest });
  } catch (err) {
    next(err);
  }
});

router.put('/destinations/:id', authenticate, async (req, res, next) => {
  try {
    if (!canManageCatalog(req, 'destination_manager')) {
      return res.status(403).json({ success: false, message: 'Forbidden: destination management permission required.' });
    }
    const pubCheck = validateStaffPublishAttempt(req, req.body.status);
    if (!pubCheck.allowed) return res.status(403).json({ success: false, message: pubCheck.message });

    const existing = await Destination.findOne({ _id: req.params.id, deletedAt: null });
    if (!existing) return res.status(404).json({ success: false, message: 'Destination not found.' });
    await saveVersionSnapshot('Destination', existing, req, 'update', 'Before update');

    const payload = { ...req.body, updatedBy: req.user.id };
    if (payload.name && !payload.slug) payload.slug = toSlug(payload.name);
    const dest = await Destination.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
    await recordAudit(req, 'UPDATE', 'Destination', dest._id, { name: dest.name });
    res.json({ success: true, data: dest });
  } catch (err) {
    next(err);
  }
});

router.delete('/destinations/:id', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const dest = await Destination.findByIdAndUpdate(req.params.id, { deletedAt: new Date(), status: 'draft' }, { new: true });
    if (!dest) return res.status(404).json({ success: false, message: 'Destination not found.' });
    await recordAudit(req, 'DELETE', 'Destination', dest._id);
    res.json({ success: true, message: 'Destination deleted.' });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// TOUR PACKAGES (/api/tour-packages)
// ================================================================
router.get('/tour-packages', optionalAuth, async (req, res, next) => {
  try {
    const { destinationId, category, difficulty, travelType, maxPrice, minDays, maxDays, search, includeDrafts, page = 1, limit = 50 } = req.query;
    const filter = { deletedAt: null };
    if (!(includeDrafts === 'true' && isAdminUser(req))) {
      filter.status = 'published';
    }
    if (destinationId && isValidObjectId(destinationId)) filter.destinationId = destinationId;
    if (category) filter.category = category;
    if (difficulty) filter.difficulty = difficulty;
    if (travelType) filter.travelType = travelType;
    if (maxPrice) filter.startingPrice = { $lte: Number(maxPrice) };
    if (minDays || maxDays) {
      filter.durationDays = {};
      if (minDays) filter.durationDays.$gte = Number(minDays);
      if (maxDays) filter.durationDays.$lte = Number(maxDays);
    }
    if (search) {
      filter.$or = [
        { title: { $regex: String(search), $options: 'i' } },
        { destinationName: { $regex: String(search), $options: 'i' } },
        { shortDescription: { $regex: String(search), $options: 'i' } },
      ];
    }
    const lim = Math.min(100, parseInt(limit, 10));
    const skip = (Math.max(1, parseInt(page, 10)) - 1) * lim;
    const [items, total, defaultCardImage] = await Promise.all([
      TourPackage.find(filter).populate('destinationId', 'name slug region featuredImage gallery').sort({ isFeatured: -1, createdAt: -1 }).skip(skip).limit(lim).lean(),
      TourPackage.countDocuments(filter),
      getDefaultCardImage(),
    ]);
    res.json({ success: true, data: withTourCoverImages(items, defaultCardImage), total });
  } catch (err) {
    next(err);
  }
});

router.get('/tour-packages/:slugOrId', optionalAuth, async (req, res, next) => {
  try {
    const key = req.params.slugOrId;
    const query = isValidObjectId(key) ? { _id: key, deletedAt: null } : { slug: key, deletedAt: null };
    if (!isAdminUser(req)) query.status = 'published';
    const [pkg, defaultCardImage] = await Promise.all([
      TourPackage.findOne(query).populate('destinationId', 'name slug region bestSeason altitude featuredImage gallery').lean(),
      getDefaultCardImage(),
    ]);
    if (!pkg) return res.status(404).json({ success: false, message: 'Tour package not found.' });
    res.json({ success: true, data: withTourCoverImages([pkg], defaultCardImage)[0] });
  } catch (err) {
    next(err);
  }
});

router.post('/tour-packages', authenticate, async (req, res, next) => {
  try {
    if (!canManageCatalog(req, 'tour_manager')) {
      return res.status(403).json({ success: false, message: 'Forbidden: tour management permission required.' });
    }
    const pubCheck = validateStaffPublishAttempt(req, req.body.status);
    if (!pubCheck.allowed) return res.status(403).json({ success: false, message: pubCheck.message });

    const payload = { ...req.body, createdBy: req.user.id, updatedBy: req.user.id };
    payload.slug = payload.slug ? toSlug(payload.slug) : toSlug(payload.title);
    if (payload.destinationId && isValidObjectId(payload.destinationId)) {
      const dest = await Destination.findById(payload.destinationId).lean();
      if (dest) payload.destinationName = dest.name;
    }
    if (Array.isArray(payload.itineraryDays) && !payload.durationDays) {
      payload.durationDays = payload.itineraryDays.length || 1;
    }
    const pkg = await TourPackage.create(payload);
    await saveVersionSnapshot('TourPackage', pkg, req, 'update', 'Initial creation');
    await recordAudit(req, 'CREATE', 'TourPackage', pkg._id, { title: pkg.title });
    res.status(201).json({ success: true, data: pkg });
  } catch (err) {
    next(err);
  }
});

router.put('/tour-packages/:id', authenticate, async (req, res, next) => {
  try {
    if (!canManageCatalog(req, 'tour_manager')) {
      return res.status(403).json({ success: false, message: 'Forbidden: tour management permission required.' });
    }
    const pubCheck = validateStaffPublishAttempt(req, req.body.status);
    if (!pubCheck.allowed) return res.status(403).json({ success: false, message: pubCheck.message });

    const existing = await TourPackage.findOne({ _id: req.params.id, deletedAt: null });
    if (!existing) return res.status(404).json({ success: false, message: 'Tour package not found.' });
    await saveVersionSnapshot('TourPackage', existing, req, 'update', 'Before update');

    const payload = { ...req.body, updatedBy: req.user.id };
    if (payload.destinationId && isValidObjectId(payload.destinationId)) {
      const dest = await Destination.findById(payload.destinationId).lean();
      if (dest) payload.destinationName = dest.name;
    }
    const pkg = await TourPackage.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
    await recordAudit(req, 'UPDATE', 'TourPackage', pkg._id, { title: pkg.title, status: pkg.status });
    res.json({ success: true, data: pkg });
  } catch (err) {
    next(err);
  }
});

router.delete('/tour-packages/:id', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const pkg = await TourPackage.findByIdAndUpdate(req.params.id, { deletedAt: new Date(), status: 'draft' }, { new: true });
    if (!pkg) return res.status(404).json({ success: false, message: 'Tour package not found.' });
    await recordAudit(req, 'DELETE', 'TourPackage', pkg._id);
    res.json({ success: true, message: 'Tour package deleted.' });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// TRAVEL SERVICES (/api/services)
// ================================================================
router.get('/services', optionalAuth, async (req, res, next) => {
  try {
    const { category, includeDrafts } = req.query;
    const filter = { deletedAt: null };
    if (!(includeDrafts === 'true' && isAdminUser(req))) {
      filter.status = 'published';
    }
    if (category) filter.category = category;
    const items = await Service.find(filter)
      .populate('relatedDestinations', 'name slug')
      .populate('relatedPackages', 'title slug')
      .sort({ createdAt: 1 })
      .lean();
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.get('/services/:slugOrId', optionalAuth, async (req, res, next) => {
  try {
    const key = req.params.slugOrId;
    const query = isValidObjectId(key) ? { _id: key, deletedAt: null } : { slug: key, deletedAt: null };
    if (!isAdminUser(req)) query.status = 'published';
    const svc = await Service.findOne(query)
      .populate('relatedDestinations', 'name slug shortDescription')
      .populate('relatedPackages', 'title slug startingPrice duration')
      .lean();
    if (!svc) return res.status(404).json({ success: false, message: 'Service not found.' });
    res.json({ success: true, data: svc });
  } catch (err) {
    next(err);
  }
});

router.post('/services', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const payload = { ...req.body };
    payload.slug = payload.slug ? toSlug(payload.slug) : toSlug(payload.name);
    const svc = await Service.create(payload);
    await recordAudit(req, 'CREATE', 'Service', svc._id, { name: svc.name });
    res.status(201).json({ success: true, data: svc });
  } catch (err) {
    next(err);
  }
});

router.put('/services/:id', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const svc = await Service.findOneAndUpdate({ _id: req.params.id, deletedAt: null }, req.body, { new: true, runValidators: true });
    if (!svc) return res.status(404).json({ success: false, message: 'Service not found.' });
    await recordAudit(req, 'UPDATE', 'Service', svc._id, { name: svc.name });
    res.json({ success: true, data: svc });
  } catch (err) {
    next(err);
  }
});

router.delete('/services/:id', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const svc = await Service.findByIdAndUpdate(req.params.id, { deletedAt: new Date(), status: 'draft' }, { new: true });
    if (!svc) return res.status(404).json({ success: false, message: 'Service not found.' });
    await recordAudit(req, 'DELETE', 'Service', svc._id);
    res.json({ success: true, message: 'Service deleted.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
