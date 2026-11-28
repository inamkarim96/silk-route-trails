const { ContentVersion } = require('../models/CmsModels');
const { Destination, TourPackage, Service } = require('../models/CatalogModels');
const { HomepageSection, BlogPost } = require('../models/CmsModels');
const { notifyAdmins } = require('./notificationService');

async function saveVersionSnapshot(entityType, doc, req, changeType = 'update', note = '') {
  if (!doc || !doc._id) return null;
  const last = await ContentVersion.findOne({ entityType, entityId: doc._id }).sort({ versionNumber: -1 }).lean();
  const nextVersion = last ? last.versionNumber + 1 : 1;
  const snapshot = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete snapshot.__v;

  return ContentVersion.create({
    entityType,
    entityId: doc._id,
    versionNumber: nextVersion,
    snapshot,
    changeType,
    changedBy: req?.user?.id || null,
    changedByName: req?.user?.fullName || 'System',
    note,
  });
}

function canManageCatalog(req) {
  return Boolean(req.user && ['super_admin', 'admin'].includes(req.user.roleName));
}

function validateStaffPublishAttempt() {
  return { allowed: true };
}

async function processScheduledPublishing() {
  const now = new Date();
  const models = [
    { name: 'Destination', model: Destination },
    { name: 'TourPackage', model: TourPackage },
    { name: 'Service', model: Service },
    { name: 'HomepageSection', model: HomepageSection },
    { name: 'BlogPost', model: BlogPost },
  ];
  let publishedCount = 0;
  for (const { model } of models) {
    const res = await model.updateMany(
      { status: 'scheduled', scheduledPublishAt: { $lte: now }, deletedAt: null },
      { $set: { status: 'published', publishedAt: now } }
    );
    publishedCount += res.modifiedCount || 0;
  }
  if (publishedCount > 0) {
    await notifyAdmins({
      type: 'scheduled_publish',
      title: 'Scheduled Content Published',
      message: `${publishedCount} scheduled item(s) were automatically published.`,
    });
  }
  return { publishedCount, checkedAt: now };
}

module.exports = {
  saveVersionSnapshot,
  canManageCatalog,
  validateStaffPublishAttempt,
  processScheduledPublishing,
};
