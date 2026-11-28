const { AuditLog } = require('../models/OperationsModels');

/**
 * Recursively strips MongoDB operators ($...) and dotted keys from user input
 * to prevent NoSQL injection.
 */
function sanitizeObject(obj) {
  if (Array.isArray(obj)) {
    return obj.map(sanitizeObject);
  }
  if (obj && typeof obj === 'object' && !(obj instanceof Date)) {
    const clean = {};
    for (const [key, value] of Object.entries(obj)) {
      if (key.startsWith('$') || key.includes('.')) continue;
      clean[key] = sanitizeObject(value);
    }
    return clean;
  }
  return obj;
}

function sanitizeInput(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeObject(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeObject(req.params);
  }
  next();
}

function toSlug(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function isValidObjectId(id) {
  return /^[0-9a-fA-F]{24}$/.test(String(id || ''));
}

async function recordAudit(req, action, entityType, entityId = '', details = {}) {
  try {
    await AuditLog.create({
      userId: req.user ? req.user.id : null,
      userEmail: req.user ? req.user.email : 'system',
      action,
      entityType,
      entityId: String(entityId || ''),
      details,
      ipAddress: req.ip || req.connection?.remoteAddress || '',
    });
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
}

function errorHandler(err, req, res, next) {
  console.error('API Error:', err);
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({ success: false, message: `Duplicate value for ${field}.` });
  }
  if (err.name === 'ValidationError') {
    const msg = Object.values(err.errors).map((e) => e.message).join(', ');
    return res.status(400).json({ success: false, message: msg });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'Invalid resource ID format.' });
  }
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ success: false, message: 'Uploaded file exceeds size limit (5MB max).' });
  }
  const status = err.statusCode || 500;
  res.status(status).json({
    success: false,
    message: status >= 500 ? 'Internal server error.' : err.message,
  });
}

module.exports = {
  sanitizeInput,
  toSlug,
  isValidObjectId,
  recordAudit,
  errorHandler,
};
