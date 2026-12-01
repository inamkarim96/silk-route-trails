const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { Destination, TourPackage, Service } = require('../models/CatalogModels');
const { BlogCategory, BlogPost, GalleryItem, Review, Faq, Media, HomepageSection, AboutContent, CompanySettings } = require('../models/CmsModels');
const { ContactInquiry, Notification } = require('../models/OperationsModels');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth');
const { toSlug, isValidObjectId } = require('../middleware/security');
const { notifyAdmins } = require('../services/notificationService');
const { isCloudinaryConfigured, uploadToCloudinary, deleteFromCloudinary } = require('../services/cloudinaryService');

const router = express.Router();

// ================================================================
// CONTACT INQUIRIES (/api/contact)
// ================================================================
router.post('/contact', async (req, res, next) => {
  try {
    const { name, email, phone, subject, message } = req.body;
    if (!name || !email || !message) {
      return res.status(400).json({ success: false, message: 'Name, email, and message are required.' });
    }
    const inquiry = await ContactInquiry.create({
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      phone: phone || '',
      subject: subject || 'General Inquiry',
      message: String(message).trim(),
    });
    await notifyAdmins({
      type: 'contact_inquiry',
      title: `New Contact Inquiry from ${inquiry.name}`,
      message: `${inquiry.subject}: ${inquiry.message.slice(0, 120)}`,
      link: '/admin.html#inquiries',
    });
    res.status(201).json({ success: true, message: 'Your inquiry has been received. We will respond within 24 hours.', data: inquiry });
  } catch (err) {
    next(err);
  }
});

router.get('/contact', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (search) {
      filter.$or = [
        { name: { $regex: String(search), $options: 'i' } },
        { email: { $regex: String(search), $options: 'i' } },
        { subject: { $regex: String(search), $options: 'i' } },
      ];
    }
    const inquiries = await ContactInquiry.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: inquiries });
  } catch (err) {
    next(err);
  }
});

router.patch('/contact/:id', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const { status, adminReply } = req.body;
    const updates = {};
    if (status) updates.status = status;
    if (adminReply !== undefined) {
      updates.adminReply = adminReply;
      updates.status = 'responded';
      updates.respondedBy = req.user.id;
      updates.respondedAt = new Date();
    }
    const inquiry = await ContactInquiry.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!inquiry) return res.status(404).json({ success: false, message: 'Inquiry not found.' });
    res.json({ success: true, data: inquiry });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// NOTIFICATIONS (/api/notifications)
// ================================================================
router.get('/notifications', authenticate, async (req, res, next) => {
  try {
    const notifications = await Notification.find({ recipientId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.json({ success: true, data: notifications, unreadCount });
  } catch (err) {
    next(err);
  }
});

router.patch('/notifications/:id/read', authenticate, async (req, res, next) => {
  try {
    const notif = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipientId: req.user.id },
      { isRead: true, readAt: new Date() },
      { new: true }
    );
    if (!notif) return res.status(404).json({ success: false, message: 'Notification not found.' });
    res.json({ success: true, data: notif });
  } catch (err) {
    next(err);
  }
});

router.post('/notifications/mark-all-read', authenticate, async (req, res, next) => {
  try {
    await Notification.updateMany({ recipientId: req.user.id, isRead: false }, { isRead: true, readAt: new Date() });
    res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// BLOG, GALLERY, REVIEWS, FAQS
// ================================================================
router.get('/blog', optionalAuth, async (req, res, next) => {
  try {
    const isAdmin = req.user && ['super_admin', 'admin'].includes(req.user.roleName);
    const filter = { deletedAt: null };
    if (!(req.query.includeDrafts === 'true' && isAdmin)) filter.status = 'published';
    const [posts, categories] = await Promise.all([
      BlogPost.find(filter).sort({ publishedAt: -1, createdAt: -1 }).lean(),
      BlogCategory.find({}).sort({ name: 1 }).lean(),
    ]);
    res.json({ success: true, data: posts, categories });
  } catch (err) {
    next(err);
  }
});

router.get('/blog/:slugOrId', optionalAuth, async (req, res, next) => {
  try {
    const key = req.params.slugOrId;
    const query = isValidObjectId(key) ? { _id: key, deletedAt: null } : { slug: key, deletedAt: null };
    const isAdmin = req.user && ['super_admin', 'admin'].includes(req.user.roleName);
    if (!isAdmin) query.status = 'published';
    const post = await BlogPost.findOne(query).lean();
    if (!post) return res.status(404).json({ success: false, message: 'Blog post not found.' });
    res.json({ success: true, data: post });
  } catch (err) {
    next(err);
  }
});

router.post('/blog', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const payload = { ...req.body, authorId: req.user.id, authorName: req.user.fullName };
    payload.slug = payload.slug ? toSlug(payload.slug) : toSlug(payload.title);
    if (payload.status === 'published' && !payload.publishedAt) payload.publishedAt = new Date();
    const post = await BlogPost.create(payload);
    res.status(201).json({ success: true, data: post });
  } catch (err) {
    next(err);
  }
});

router.put('/blog/:id', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const payload = { ...req.body };
    if (payload.status === 'published' && !payload.publishedAt) payload.publishedAt = new Date();
    const post = await BlogPost.findByIdAndUpdate(req.params.id, payload, { new: true });
    if (!post) return res.status(404).json({ success: false, message: 'Post not found.' });
    res.json({ success: true, data: post });
  } catch (err) {
    next(err);
  }
});

router.delete('/blog/:id', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    await BlogPost.findByIdAndUpdate(req.params.id, { deletedAt: new Date(), status: 'draft' });
    res.json({ success: true, message: 'Post deleted.' });
  } catch (err) {
    next(err);
  }
});

// Gallery
router.get('/gallery', optionalAuth, async (req, res, next) => {
  try {
    const isAdmin = req.user && ['super_admin', 'admin'].includes(req.user.roleName);
    const filter = (req.query.includeHidden === 'true' && isAdmin) ? {} : { isPublished: true };
    const items = await GalleryItem.find(filter).sort({ order: 1, createdAt: -1 }).lean();
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post('/gallery', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const item = await GalleryItem.create(req.body);
    res.status(201).json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
});

router.put('/gallery/:id', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const item = await GalleryItem.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!item) return res.status(404).json({ success: false, message: 'Gallery item not found.' });
    res.json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
});

router.delete('/gallery/:id', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    await GalleryItem.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Gallery item deleted.' });
  } catch (err) {
    next(err);
  }
});

// Reviews (Unapproved reviews NEVER returned to public)
router.get('/reviews', optionalAuth, async (req, res, next) => {
  try {
    const isAdmin = req.user && ['super_admin', 'admin'].includes(req.user.roleName);
    const filter = (req.query.all === 'true' && isAdmin) ? {} : { status: 'approved' };
    const items = await Review.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post('/reviews', async (req, res, next) => {
  try {
    const { customerName, customerCountry, tourName, rating, comment } = req.body;
    if (!customerName || !rating || !comment) {
      return res.status(400).json({ success: false, message: 'Name, rating, and comment are required.' });
    }
    const review = await Review.create({
      customerName,
      customerCountry: customerCountry || '',
      tourName: tourName || '',
      rating: Math.min(5, Math.max(1, Number(rating))),
      comment,
      status: 'pending',
      isVerifiedTestimonial: false,
    });
    res.status(201).json({ success: true, message: 'Thank you! Your review is pending admin approval.', data: review });
  } catch (err) {
    next(err);
  }
});

router.patch('/reviews/:id', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const { status, isVerifiedTestimonial } = req.body;
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { ...(status && { status }), ...(isVerifiedTestimonial !== undefined && { isVerifiedTestimonial }) },
      { new: true }
    );
    if (!review) return res.status(404).json({ success: false, message: 'Review not found.' });
    res.json({ success: true, data: review });
  } catch (err) {
    next(err);
  }
});

// FAQs
router.get('/faqs', optionalAuth, async (req, res, next) => {
  try {
    const isAdmin = req.user && ['super_admin', 'admin'].includes(req.user.roleName);
    const filter = (req.query.all === 'true' && isAdmin) ? {} : { isPublished: true };
    const items = await Faq.find(filter).sort({ order: 1, createdAt: 1 }).lean();
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post('/faqs', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const faq = await Faq.create(req.body);
    res.status(201).json({ success: true, data: faq });
  } catch (err) {
    next(err);
  }
});

router.put('/faqs/:id', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const faq = await Faq.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json({ success: true, data: faq });
  } catch (err) {
    next(err);
  }
});

router.delete('/faqs/:id', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    await Faq.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'FAQ deleted.' });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// MEDIA UPLOAD & MANAGEMENT (/api/media)
// ================================================================
const uploadDir = path.join(__dirname, '..', '..', 'uploads');
if (!process.env.VERCEL && !fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIMES.includes(file.mimetype)) {
      return cb(new Error('Only JPEG, PNG, WebP, and GIF images are allowed.'));
    }
    cb(null, true);
  },
});

router.get('/media', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const items = await Media.find({}).select('-imageData').sort({ createdAt: -1 }).lean();
    res.json({
      success: true,
      data: items,
      storageProvider: isCloudinaryConfigured() ? 'cloudinary' : 'mongodb',
    });
  } catch (err) {
    next(err);
  }
});

// Uploaded images are served from MongoDB so the database record is the source
// of truth for both the image and its media-library details.
router.get('/media/:id/image', async (req, res, next) => {
  try {
    // Do not use .lean() here: lean documents return the image as a BSON
    // Binary, which Express would JSON-serialize into a base64 string instead
    // of sending real image bytes. A hydrated document gives a Node Buffer.
    const item = await Media.findById(req.params.id).select('+imageData mimeType filename');
    if (!item) return res.status(404).json({ success: false, message: 'Image not found.' });
    if (item.imageData) {
      const raw = item.imageData;
      const buffer = Buffer.isBuffer(raw)
        ? raw
        : raw.value
        ? Buffer.from(raw.value(true))
        : Buffer.from(raw.buffer, raw.byteOffset || 0, raw.byteLength ?? raw.position ?? raw.buffer.byteLength);
      res.set('Content-Type', item.mimeType || 'image/jpeg');
      res.set('Cache-Control', 'public, max-age=31536000, immutable');
      res.set('Content-Length', String(buffer.length));
      return res.end(buffer);
    }

    // Continue serving older media uploads from disk while they are migrated.
    const legacyPath = path.join(uploadDir, path.basename(item.filename || ''));
    if (item.filename && fs.existsSync(legacyPath)) return res.sendFile(legacyPath);
    return res.status(404).json({ success: false, message: 'Image data is unavailable.' });
  } catch (err) {
    next(err);
  }
});

router.put('/media/:id', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const { altText, caption, folder } = req.body;
    const updates = {};
    if (altText !== undefined) updates.altText = altText;
    if (caption !== undefined) updates.caption = caption;
    if (folder !== undefined) updates.folder = folder;
    const item = await Media.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!item) return res.status(404).json({ success: false, message: 'Media not found.' });
    res.json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
});

router.post('/media/upload', authenticate, requireRole('super_admin', 'admin'), upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No image file uploaded.' });
    const fileBuf = req.file.buffer;
    const sha256Hash = crypto.createHash('sha256').update(fileBuf).digest('hex');
    const duplicate = await Media.findOne({ sha256Hash }).lean();

    const ext = path.extname(req.file.originalname).toLowerCase();
    const generatedFilename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
    const folder = req.body.folder || 'general';
    const useCloudinary = isCloudinaryConfigured();

    let cloudResult = null;
    if (useCloudinary) {
      cloudResult = await uploadToCloudinary(fileBuf, {
        folder,
        mimeType: req.file.mimetype,
        filename: generatedFilename,
      });
    }

    const item = new Media({
      filename: generatedFilename,
      originalName: req.file.originalname,
      url: cloudResult ? cloudResult.url : '',
      mimeType: req.file.mimetype,
      size: cloudResult?.bytes || req.file.size,
      ...(cloudResult ? {} : { imageData: fileBuf }),
      storageProvider: cloudResult ? 'cloudinary' : 'mongodb',
      cloudinaryPublicId: cloudResult?.publicId || '',
      folder,
      altText: req.body.altText || '',
      caption: req.body.caption || '',
      sha256Hash,
      uploadedBy: req.user.id,
    });
    if (!cloudResult) {
      item.url = `/api/media/${item._id}/image`;
    }
    await item.save();
    const responseItem = item.toObject();
    delete responseItem.imageData;
    res.status(201).json({ success: true, data: responseItem, duplicateFound: Boolean(duplicate), existingDuplicateUrl: duplicate?.url || null });
  } catch (err) {
    next(err);
  }
});

router.get('/media/unused', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const [allMedia, dests, pkgs, services, posts, sections, galleryItems, aboutPages, settingsList] = await Promise.all([
      Media.find({}).select('-imageData').lean(),
      Destination.find({ deletedAt: null }).select('featuredImage gallery').lean(),
      TourPackage.find({ deletedAt: null }).select('mainImage additionalImages').lean(),
      Service.find({ deletedAt: null }).select('image').lean(),
      BlogPost.find({ deletedAt: null }).select('featuredImage').lean(),
      HomepageSection.find({}).select('imageUrl').lean(),
      GalleryItem.find({}).select('url thumbnailUrl').lean(),
      AboutContent.find({}).select('images').lean(),
      CompanySettings.find({}).select('logoUrl branding').lean(),
    ]);
    const usedUrls = new Set();
    dests.forEach((d) => { if (d.featuredImage) usedUrls.add(d.featuredImage); (d.gallery || []).forEach((g) => usedUrls.add(g)); });
    pkgs.forEach((p) => { if (p.mainImage) usedUrls.add(p.mainImage); (p.additionalImages || []).forEach((g) => usedUrls.add(g)); });
    services.forEach((s) => { if (s.image) usedUrls.add(s.image); });
    posts.forEach((b) => { if (b.featuredImage) usedUrls.add(b.featuredImage); });
    sections.forEach((s) => { if (s.imageUrl) usedUrls.add(s.imageUrl); });
    galleryItems.forEach((g) => { if (g.url) usedUrls.add(g.url); if (g.thumbnailUrl) usedUrls.add(g.thumbnailUrl); });
    aboutPages.forEach((a) => (a.images || []).forEach((imageUrl) => usedUrls.add(imageUrl)));
    settingsList.forEach((st) => {
      if (st.logoUrl) usedUrls.add(st.logoUrl);
      if (st.branding?.faviconUrl) usedUrls.add(st.branding.faviconUrl);
      if (st.branding?.defaultBannerUrl) usedUrls.add(st.branding.defaultBannerUrl);
    });

    const unused = allMedia.filter((m) => !usedUrls.has(m.url));
    res.json({ success: true, data: unused });
  } catch (err) {
    next(err);
  }
});

router.delete('/media/:id', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const media = await Media.findById(req.params.id);
    if (!media) return res.status(404).json({ success: false, message: 'Media not found.' });

    const [usedInDest, usedInPkg, usedInService, usedInBlog, usedInHp, usedInGallery, usedInAbout, usedInSettings] = await Promise.all([
      Destination.countDocuments({ deletedAt: null, $or: [{ featuredImage: media.url }, { gallery: media.url }] }),
      TourPackage.countDocuments({ deletedAt: null, $or: [{ mainImage: media.url }, { additionalImages: media.url }] }),
      Service.countDocuments({ deletedAt: null, image: media.url }),
      BlogPost.countDocuments({ deletedAt: null, featuredImage: media.url }),
      HomepageSection.countDocuments({ imageUrl: media.url }),
      GalleryItem.countDocuments({ $or: [{ url: media.url }, { thumbnailUrl: media.url }] }),
      AboutContent.countDocuments({ images: media.url }),
      CompanySettings.countDocuments({
        $or: [
          { logoUrl: media.url },
          { 'branding.faviconUrl': media.url },
          { 'branding.defaultBannerUrl': media.url },
        ],
      }),
    ]);

    if (usedInDest + usedInPkg + usedInService + usedInBlog + usedInHp + usedInGallery + usedInAbout + usedInSettings > 0) {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete media: it is currently referenced by published or active content.',
      });
    }

    if (media.cloudinaryPublicId) {
      await deleteFromCloudinary(media.cloudinaryPublicId).catch(() => {});
    }
    await Media.findByIdAndDelete(req.params.id);
    const filePath = path.join(uploadDir, media.filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    res.json({ success: true, message: 'Media deleted.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
