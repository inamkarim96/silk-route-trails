const express = require('express');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { Destination, TourPackage, Service } = require('../models/CatalogModels');
const { HomepageSection, AboutContent, CompanySettings, BlogPost, Media, ContentVersion } = require('../models/CmsModels');
const { User } = require('../models/AuthModels');
const { CustomTripRequest, Booking } = require('../models/OperationsModels');
const { authenticate, requireRole } = require('../middleware/auth');
const { recordAudit, toSlug } = require('../middleware/security');
const { saveVersionSnapshot, processScheduledPublishing } = require('../services/cmsWorkflowService');
const { notifyAdmins, notifyUser } = require('../services/notificationService');

const router = express.Router();

const ENTITY_MODELS = {
  Destination,
  TourPackage,
  Service,
  HomepageSection,
  AboutContent,
  CompanySettings,
  BlogPost,
};

// ================================================================
// 1. CONTENT VERSIONING & RECOVERY
// ================================================================
router.get('/admin/versions/:entityType/:entityId', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const { entityType, entityId } = req.params;
    const versions = await ContentVersion.find({ entityType, entityId })
      .sort({ versionNumber: -1 })
      .limit(30)
      .lean();
    res.json({ success: true, data: versions });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/versions/:versionId/restore', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const version = await ContentVersion.findById(req.params.versionId).lean();
    if (!version) return res.status(404).json({ success: false, message: 'Version not found.' });

    const Model = ENTITY_MODELS[version.entityType];
    if (!Model) return res.status(400).json({ success: false, message: 'Unsupported entity type.' });

    const currentDoc = await Model.findById(version.entityId);
    if (!currentDoc) return res.status(404).json({ success: false, message: 'Target document not found.' });

    // Save current state before restoring so nothing is silently overwritten
    await saveVersionSnapshot(version.entityType, currentDoc, req, 'update', `Pre-restore backup before restoring v${version.versionNumber}`);

    const restoreData = { ...version.snapshot };
    delete restoreData._id;
    delete restoreData.createdAt;
    delete restoreData.updatedAt;
    restoreData.updatedBy = req.user.id;

    const restored = await Model.findByIdAndUpdate(version.entityId, restoreData, { new: true, runValidators: true });
    await saveVersionSnapshot(version.entityType, restored, req, 'restore', `Restored from version #${version.versionNumber}`);
    await recordAudit(req, 'RESTORE_VERSION', version.entityType, version.entityId, { restoredVersion: version.versionNumber });

    res.json({ success: true, message: `Restored to version #${version.versionNumber}.`, data: restored });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// 2. CONTENT APPROVAL & LIFECYCLE WORKFLOW
// ================================================================
router.post('/admin/workflow/:entityType/:id', authenticate, async (req, res, next) => {
  try {
    const { entityType, id } = req.params;
    const { action, reason = '', scheduledPublishAt = null } = req.body;
    const Model = ENTITY_MODELS[entityType];
    if (!Model) return res.status(400).json({ success: false, message: 'Invalid content type.' });

    const isAdmin = ['super_admin', 'admin'].includes(req.user.roleName);
    if (action !== 'submit_review' && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Forbidden: only admins can approve, reject, publish, or archive content.' });
    }

    const doc = await Model.findById(id);
    if (!doc) return res.status(404).json({ success: false, message: 'Record not found.' });

    await saveVersionSnapshot(entityType, doc, req, 'update', `Workflow action: ${action}`);

    const now = new Date();
    switch (action) {
      case 'submit_review':
        doc.status = 'pending_review';
        await notifyAdmins({
          type: 'content_pending_review',
          title: `Content Awaiting Review (${entityType})`,
          message: `${req.user.fullName} submitted a ${entityType} record for review.`,
        });
        break;
      case 'approve':
        doc.status = 'approved';
        doc.reviewedBy = req.user.id;
        break;
      case 'reject':
        doc.status = 'rejected';
        doc.rejectionReason = reason;
        doc.reviewedBy = req.user.id;
        if (doc.createdBy) {
          await notifyUser({
            userId: doc.createdBy,
            type: 'content_rejected',
            title: `${entityType} Submission Rejected`,
            message: reason || 'Please review and revise your submission.',
          });
        }
        break;
      case 'publish':
        doc.status = 'published';
        doc.publishedBy = req.user.id;
        doc.publishedAt = now;
        doc.deletedAt = null;
        break;
      case 'unpublish':
        doc.status = 'draft';
        break;
      case 'archive':
        doc.status = 'archived';
        break;
      case 'restore':
        doc.status = 'draft';
        doc.deletedAt = null;
        break;
      case 'schedule':
        if (!scheduledPublishAt) return res.status(400).json({ success: false, message: 'scheduledPublishAt date required.' });
        doc.status = 'scheduled';
        doc.scheduledPublishAt = new Date(scheduledPublishAt);
        break;
      default:
        return res.status(400).json({ success: false, message: 'Invalid workflow action.' });
    }

    doc.updatedBy = req.user.id;
    await doc.save();
    await recordAudit(req, `WORKFLOW_${action.toUpperCase()}`, entityType, doc._id, { status: doc.status });

    res.json({ success: true, data: doc });
  } catch (err) {
    next(err);
  }
});

// ================================================================
// 3. CSV EXPORT & IMPORT
// ================================================================
function csvEscape(val) {
  const s = String(val === null || val === undefined ? '' : val);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function parseCsv(text) {
  const lines = String(text || '').trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const splitLine = (line) => {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') { inQuotes = !inQuotes; }
      else if (ch === ',' && !inQuotes) { out.push(cur.trim()); cur = ''; }
      else { cur += ch; }
    }
    out.push(cur.trim());
    return out;
  };
  const headers = splitLine(lines[0]);
  return lines.slice(1).map((l, idx) => {
    const vals = splitLine(l);
    const row = { _rowNumber: idx + 2 };
    headers.forEach((h, i) => { row[h] = vals[i] || ''; });
    return row;
  });
}

router.get('/admin/export/:type', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const { type } = req.params;
    let headers = [];
    let rows = [];

    if (type === 'destinations') {
      const docs = await Destination.find({ deletedAt: null }).lean();
      headers = ['name', 'slug', 'region', 'bestSeason', 'altitude', 'difficulty', 'status', 'shortDescription'];
      rows = docs.map((d) => headers.map((h) => d[h]));
    } else if (type === 'tour-packages') {
      const docs = await TourPackage.find({ deletedAt: null }).lean();
      headers = ['title', 'slug', 'destinationName', 'duration', 'durationDays', 'startingPrice', 'currency', 'difficulty', 'status', 'shortDescription'];
      rows = docs.map((d) => headers.map((h) => d[h]));
    } else if (type === 'custom-trip-requests') {
      const docs = await CustomTripRequest.find({}).lean();
      headers = ['referenceNumber', 'customerName', 'email', 'destinations', 'startDate', 'days', 'travelers', 'estimatedBudget', 'status'];
      rows = docs.map((d) => [
        d.referenceNumber,
        d.contactSnapshot?.fullName,
        d.contactSnapshot?.email,
        (d.destinationNames || []).join('; '),
        d.startDate ? new Date(d.startDate).toISOString().slice(0, 10) : '',
        d.days,
        d.travelers,
        d.estimatedBudget,
        d.status,
      ]);
    } else if (type === 'bookings') {
      const docs = await Booking.find({}).populate('customerId', 'fullName email').lean();
      headers = ['bookingNumber', 'customerName', 'email', 'travelersCount', 'totalAmount', 'depositAmount', 'currency', 'status'];
      rows = docs.map((b) => [b.bookingNumber, b.customerId?.fullName, b.customerId?.email, b.travelersCount, b.totalAmount, b.depositAmount, b.currency, b.status]);
    } else if (type === 'customers') {
      if (!['super_admin', 'admin'].includes(req.user.roleName)) {
        return res.status(403).json({ success: false, message: 'Forbidden.' });
      }
      const docs = await User.find({ roleName: 'customer', deletedAt: null }).lean();
      headers = ['fullName', 'email', 'isActive', 'createdAt'];
      rows = docs.map((u) => [u.fullName, u.email, u.isActive, u.createdAt ? new Date(u.createdAt).toISOString() : '']);
    } else {
      return res.status(400).json({ success: false, message: 'Unsupported export type.' });
    }

    const csv = [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
    await recordAudit(req, 'EXPORT_CSV', type, '', { count: rows.length });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${type}-export.csv"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

router.post('/admin/import/:type/preview', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const { type } = req.params;
    const { csvText } = req.body;
    const parsed = parseCsv(csvText);
    if (!parsed.length) return res.status(400).json({ success: false, message: 'CSV has no data rows.' });

    const validRows = [];
    const errors = [];

    if (type === 'destinations') {
      const existingSlugs = new Set((await Destination.find({}).select('slug').lean()).map((d) => d.slug));
      for (const row of parsed) {
        const slug = row.slug ? toSlug(row.slug) : toSlug(row.name);
        if (!row.name || !row.shortDescription) {
          errors.push({ row: row._rowNumber, message: 'Missing required name or shortDescription.' });
        } else if (existingSlugs.has(slug)) {
          errors.push({ row: row._rowNumber, message: `Duplicate slug: ${slug}` });
        } else {
          existingSlugs.add(slug);
          validRows.push({ ...row, slug, status: 'draft' });
        }
      }
    } else if (type === 'tour-packages') {
      const existingSlugs = new Set((await TourPackage.find({}).select('slug').lean()).map((p) => p.slug));
      for (const row of parsed) {
        const slug = row.slug ? toSlug(row.slug) : toSlug(row.title);
        const price = Number(row.startingPrice);
        if (!row.title || !row.shortDescription || !row.duration || isNaN(price) || price < 0) {
          errors.push({ row: row._rowNumber, message: 'Missing required title, duration, shortDescription, or valid startingPrice.' });
        } else if (existingSlugs.has(slug)) {
          errors.push({ row: row._rowNumber, message: `Duplicate slug: ${slug}` });
        } else {
          existingSlugs.add(slug);
          validRows.push({ ...row, slug, startingPrice: price, durationDays: Number(row.durationDays) || 1, status: 'draft' });
        }
      }
    } else {
      return res.status(400).json({ success: false, message: 'Unsupported import type.' });
    }

    res.json({ success: true, validCount: validRows.length, errorCount: errors.length, validRows, errors });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/import/:type/confirm', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const { type } = req.params;
    const { rows = [] } = req.body;
    if (!Array.isArray(rows) || !rows.length) {
      return res.status(400).json({ success: false, message: 'No validated rows provided.' });
    }
    const insertedIds = [];
    const Model = type === 'destinations' ? Destination : type === 'tour-packages' ? TourPackage : null;
    if (!Model) return res.status(400).json({ success: false, message: 'Unsupported import type.' });

    try {
      for (const r of rows) {
        const doc = await Model.create({
          ...r,
          status: 'draft', // Imported records never bypass approval
          createdBy: req.user.id,
          updatedBy: req.user.id,
        });
        insertedIds.push(doc._id);
      }
      await recordAudit(req, 'IMPORT_CSV', type, '', { importedCount: insertedIds.length });
      res.status(201).json({ success: true, importedCount: insertedIds.length });
    } catch (err) {
      // Safe rollback of partial batch
      if (insertedIds.length) await Model.deleteMany({ _id: { $in: insertedIds } });
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

// ================================================================
// 4. MAINTENANCE & BACKUP DASHBOARD
// ================================================================
router.get('/admin/maintenance', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const dbState = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
    const [
      mediaStats,
      draftDestCount,
      draftPkgCount,
      pendingReviewDest,
      pendingReviewPkg,
      allPackages,
      allDestIds,
    ] = await Promise.all([
      Media.aggregate([{ $group: { _id: null, count: { $sum: 1 }, totalBytes: { $sum: '$size' } } }]),
      Destination.countDocuments({ status: 'draft', deletedAt: null }),
      TourPackage.countDocuments({ status: 'draft', deletedAt: null }),
      Destination.countDocuments({ status: 'pending_review', deletedAt: null }),
      TourPackage.countDocuments({ status: 'pending_review', deletedAt: null }),
      TourPackage.find({ deletedAt: null }).select('title destinationId').lean(),
      Destination.find({ deletedAt: null }).select('_id').lean(),
    ]);

    const destIdSet = new Set(allDestIds.map((d) => d._id.toString()));
    const brokenRefs = allPackages.filter((p) => p.destinationId && !destIdSet.has(p.destinationId.toString()));

    const backupDir = path.join(__dirname, '..', '..', 'backups');
    const backups = fs.existsSync(backupDir)
      ? fs.readdirSync(backupDir).filter((f) => f.endsWith('.json')).sort().reverse()
      : [];

    res.json({
      success: true,
      data: {
        databaseStatus: dbState,
        apiHealth: 'healthy',
        uptimeSeconds: Math.round(process.uptime()),
        mediaCount: mediaStats[0]?.count || 0,
        mediaBytes: mediaStats[0]?.totalBytes || 0,
        unpublishedDrafts: draftDestCount + draftPkgCount,
        pendingReviews: pendingReviewDest + pendingReviewPkg,
        brokenReferencesCount: brokenRefs.length,
        brokenReferences: brokenRefs,
        backups,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/maintenance/run-scheduled', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const result = await processScheduledPublishing();
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/maintenance/backup', authenticate, requireRole('super_admin', 'admin'), async (req, res, next) => {
  try {
    const backupDir = path.join(__dirname, '..', '..', 'backups');
    if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });

    const [destinations, packages, services, settings, about, sections] = await Promise.all([
      Destination.find({}).lean(),
      TourPackage.find({}).lean(),
      Service.find({}).lean(),
      CompanySettings.find({}).lean(),
      AboutContent.find({}).lean(),
      HomepageSection.find({}).lean(),
    ]);

    const filename = `backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    fs.writeFileSync(
      path.join(backupDir, filename),
      JSON.stringify({ createdAt: new Date(), destinations, packages, services, settings, about, sections }, null, 2)
    );
    await recordAudit(req, 'CREATE_BACKUP', 'System', filename);
    res.status(201).json({ success: true, filename });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
