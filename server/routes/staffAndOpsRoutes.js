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
const { isCloudinaryConfigured, isCloudinaryUrl, uploadToCloudinary, uploadRemoteToCloudinary, deleteFromCloudinary } = require('../services/cloudinaryService');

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
      data: items.map((item) => ({
        ...item,
        storageProvider: item.storageProvider || (isCloudinaryUrl(item.url) ? 'cloudinary' : 'mongodb'),
      })),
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
    if (!isCloudinaryConfigured()) {
      return res.status(503).json({
        success: false,
        message: 'Image uploads are unavailable because Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
      });
    }

    const fileBuf = req.file.buffer;
    const sha256Hash = crypto.createHash('sha256').update(fileBuf).digest('hex');
    const duplicate = await Media.findOne({ sha256Hash }).lean();

    const ext = path.extname(req.file.originalname).toLowerCase();
    const generatedFilename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
    const folder = req.body.folder || 'general';
    let cloudResult;
    try {
      cloudResult = await uploadToCloudinary(fileBuf, {
        folder,
        mimeType: req.file.mimetype,
        filename: generatedFilename,
      });
    } catch (uploadError) {
      console.error('Cloudinary image upload failed:', uploadError.message);
      return res.status(502).json({
        success: false,
        message: 'Cloudinary could not upload this image. Check the Cloudinary credentials and try again.',
      });
    }

    const item = new Media({
      filename: generatedFilename,
      originalName: req.file.originalname,
      url: cloudResult.url,
      mimeType: req.file.mimetype,
      size: cloudResult.bytes || req.file.size,
      storageProvider: 'cloudinary',
      cloudinaryPublicId: cloudResult.publicId,
      folder,
      altText: req.body.altText || '',
      caption: req.body.caption || '',
      sha256Hash,
      uploadedBy: req.user.id,
    });
    await item.save();
    const responseItem = item.toObject();
    delete responseItem.imageData;
    res.status(201).json({
      success: true,
      data: responseItem,
      storageProvider: 'cloudinary',
      cloudinaryWarning: null,
      duplicateFound: Boolean(duplicate),
      existingDuplicateUrl: duplicate?.url || null,
    });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// Migrate legacy MongoDB / external images to Cloudinary
// ================================================================
function replaceMappedUrl(value, urlMap) {
  return typeof value === 'string' && urlMap.has(value) ? urlMap.get(value) : value;
}

function replaceMappedUrls(values, urlMap) {
  return Array.isArray(values) ? values.map((value) => replaceMappedUrl(value, urlMap)) : values;
}

async function collectReferencedImageUrls() {
  const [dests, pkgs, services, posts, sections, galleryItems, aboutPages, settingsList] = await Promise.all([
    Destination.find({ deletedAt: null }).select('featuredImage gallery').lean(),
    TourPackage.find({ deletedAt: null }).select('mainImage additionalImages').lean(),
    Service.find({ deletedAt: null }).select('image').lean(),
    BlogPost.find({ deletedAt: null }).select('featuredImage').lean(),
    HomepageSection.find({}).select('imageUrl items').lean(),
    GalleryItem.find({}).select('url thumbnailUrl mediaType').lean(),
    AboutContent.find({}).select('images teamMembers').lean(),
    CompanySettings.find({}).select('logoUrl defaultCardImageUrl branding').lean(),
  ]);

  const urls = new Set();
  const add = (value) => { if (typeof value === 'string' && value.trim()) urls.add(value.trim()); };
  dests.forEach((d) => { add(d.featuredImage); (d.gallery || []).forEach(add); });
  pkgs.forEach((p) => { add(p.mainImage); (p.additionalImages || []).forEach(add); });
  services.forEach((s) => add(s.image));
  posts.forEach((b) => add(b.featuredImage));
  sections.forEach((s) => { add(s.imageUrl); (s.items || []).forEach((item) => add(item.imageUrl)); });
  galleryItems.forEach((g) => { if (g.mediaType !== 'video') add(g.url); add(g.thumbnailUrl); });
  aboutPages.forEach((a) => { (a.images || []).forEach(add); (a.teamMembers || []).forEach((m) => add(m.photoUrl)); });
  settingsList.forEach((st) => { add(st.logoUrl); add(st.defaultCardImageUrl); add(st.branding?.faviconUrl); add(st.branding?.defaultBannerUrl); });
  return urls;
}

async function applyCloudinaryUrlMap(urlMap) {
  if (!urlMap.size) return;

  const dests = await Destination.find({ deletedAt: null });
  for (const doc of dests) {
    const featuredImage = replaceMappedUrl(doc.featuredImage, urlMap);
    const gallery = replaceMappedUrls(doc.gallery, urlMap);
    if (featuredImage !== doc.featuredImage || JSON.stringify(gallery) !== JSON.stringify(doc.gallery)) {
      doc.featuredImage = featuredImage;
      doc.gallery = gallery;
      await doc.save();
    }
  }

  const pkgs = await TourPackage.find({ deletedAt: null });
  for (const doc of pkgs) {
    const mainImage = replaceMappedUrl(doc.mainImage, urlMap);
    const additionalImages = replaceMappedUrls(doc.additionalImages, urlMap);
    if (mainImage !== doc.mainImage || JSON.stringify(additionalImages) !== JSON.stringify(doc.additionalImages)) {
      doc.mainImage = mainImage;
      doc.additionalImages = additionalImages;
      await doc.save();
    }
  }

  const services = await Service.find({ deletedAt: null });
  for (const doc of services) {
    const image = replaceMappedUrl(doc.image, urlMap);
    if (image !== doc.image) { doc.image = image; await doc.save(); }
  }

  const posts = await BlogPost.find({ deletedAt: null });
  for (const doc of posts) {
    const featuredImage = replaceMappedUrl(doc.featuredImage, urlMap);
    if (featuredImage !== doc.featuredImage) { doc.featuredImage = featuredImage; await doc.save(); }
  }

  const sections = await HomepageSection.find({});
  for (const doc of sections) {
    const imageUrl = replaceMappedUrl(doc.imageUrl, urlMap);
    const items = (doc.items || []).map((item) => {
      const base = item.toObject ? item.toObject() : item;
      return { ...base, imageUrl: replaceMappedUrl(base.imageUrl, urlMap) };
    });
    if (imageUrl !== doc.imageUrl || items.some((item, i) => item.imageUrl !== doc.items?.[i]?.imageUrl)) {
      doc.imageUrl = imageUrl;
      doc.items = items;
      await doc.save();
    }
  }

  const galleryItems = await GalleryItem.find({});
  for (const doc of galleryItems) {
    const url = doc.mediaType === 'video' ? doc.url : replaceMappedUrl(doc.url, urlMap);
    const thumbnailUrl = replaceMappedUrl(doc.thumbnailUrl, urlMap);
    if (url !== doc.url || thumbnailUrl !== doc.thumbnailUrl) {
      doc.url = url;
      doc.thumbnailUrl = thumbnailUrl;
      await doc.save();
    }
  }

  const aboutPages = await AboutContent.find({});
  for (const doc of aboutPages) {
    const images = replaceMappedUrls(doc.images, urlMap);
    const teamMembers = (doc.teamMembers || []).map((member) => {
      const base = member.toObject ? member.toObject() : member;
      return { ...base, photoUrl: replaceMappedUrl(base.photoUrl, urlMap) };
    });
    if (JSON.stringify(images) !== JSON.stringify(doc.images) || teamMembers.some((m, i) => m.photoUrl !== doc.teamMembers?.[i]?.photoUrl)) {
      doc.images = images;
      doc.teamMembers = teamMembers;
      await doc.save();
    }
  }

  const settingsList = await CompanySettings.find({});
  for (const doc of settingsList) {
    const logoUrl = replaceMappedUrl(doc.logoUrl, urlMap);
    const defaultCardImageUrl = replaceMappedUrl(doc.defaultCardImageUrl, urlMap);
    const faviconUrl = replaceMappedUrl(doc.branding?.faviconUrl, urlMap);
    const defaultBannerUrl = replaceMappedUrl(doc.branding?.defaultBannerUrl, urlMap);
    if (logoUrl !== doc.logoUrl || defaultCardImageUrl !== doc.defaultCardImageUrl || faviconUrl !== doc.branding?.faviconUrl || defaultBannerUrl !== doc.branding?.defaultBannerUrl) {
      doc.logoUrl = logoUrl;
      doc.defaultCardImageUrl = defaultCardImageUrl;
      doc.branding = { ...(doc.branding?.toObject?.() ?? doc.branding ?? {}), faviconUrl, defaultBannerUrl };
      await doc.save();
    }
  }
}

router.post('/media/migrate-to-cloudinary', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    if (!isCloudinaryConfigured()) {
      return res.status(400).json({
        success: false,
        message: 'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
      });
    }

    const urlMap = new Map();
    let migratedMedia = 0;
    let failed = 0;
    const errors = [];

    const legacyMedia = await Media.find({ storageProvider: { $ne: 'cloudinary' } }).select('+imageData');
    for (const item of legacyMedia) {
      try {
        let buffer = null;
        if (item.imageData) {
          const raw = item.imageData;
          buffer = Buffer.isBuffer(raw)
            ? raw
            : raw.value
            ? Buffer.from(raw.value(true))
            : Buffer.from(raw.buffer, raw.byteOffset || 0, raw.byteLength ?? raw.position ?? raw.buffer.byteLength);
        } else if (item.filename) {
          const legacyPath = path.join(uploadDir, path.basename(item.filename));
          if (fs.existsSync(legacyPath)) buffer = fs.readFileSync(legacyPath);
        }
        if (!buffer) throw new Error('Image bytes are unavailable.');

        const uploaded = await uploadToCloudinary(buffer, {
          folder: item.folder || 'migrated',
          mimeType: item.mimeType || 'image/jpeg',
          filename: item.filename || 'image.jpg',
        });

        const legacyUrls = [
          item.url,
          `/api/media/${item._id}/image`,
          `/api/media/${item._id}/image?v=2`,
          item.filename ? `/uploads/${item.filename}` : '',
        ].filter(Boolean);
        legacyUrls.forEach((legacyUrl) => urlMap.set(legacyUrl, uploaded.url));

        await Media.updateOne(
          { _id: item._id },
          {
            $set: {
              url: uploaded.url,
              size: uploaded.bytes || item.size,
              storageProvider: 'cloudinary',
              cloudinaryPublicId: uploaded.publicId,
            },
            $unset: { imageData: 1 },
          }
        );
        migratedMedia += 1;
      } catch (err) {
        failed += 1;
        errors.push({ media: item.originalName || item.filename, message: err.message });
      }
    }

    // Import external URLs that are still referenced by content.
    const referenced = await collectReferencedImageUrls();
    const external = Array.from(referenced).filter(
      (url) => /^https?:\/\//i.test(url) && !isCloudinaryUrl(url) && !urlMap.has(url)
    );
    const MAX_EXTERNAL = 25;
    let migratedExternal = 0;
    for (const remoteUrl of external.slice(0, MAX_EXTERNAL)) {
      try {
        const uploaded = await uploadRemoteToCloudinary(remoteUrl, { folder: 'migrated' });
        urlMap.set(remoteUrl, uploaded.url);
        migratedExternal += 1;
      } catch (err) {
        failed += 1;
        errors.push({ media: remoteUrl, message: err.message });
      }
    }

    await applyCloudinaryUrlMap(urlMap);

    res.json({
      success: true,
      message: `Migrated ${migratedMedia} uploaded file(s) and ${migratedExternal} external image(s) to Cloudinary.`,
      data: {
        migratedMedia,
        migratedExternal,
        failed,
        remainingExternal: Math.max(0, external.length - MAX_EXTERNAL),
        errors: errors.slice(0, 10),
      },
    });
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
