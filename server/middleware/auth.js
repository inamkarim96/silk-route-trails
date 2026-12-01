const jwt = require('jsonwebtoken');
const { User, Role } = require('../models/AuthModels');

const ROLE_PERMISSIONS = {
  super_admin: ['*'],
  admin: [
    'manage_content', 'manage_destinations', 'manage_packages', 'manage_services',
    'manage_settings', 'manage_customers', 'manage_requests', 'prepare_quotations',
    'manage_inquiries', 'manage_media', 'view_dashboard',
  ],
  customer: [
    'manage_own_account', 'create_trip_request', 'view_own_requests', 'respond_quotation',
  ],
};

function getJwtSecret() {
  return process.env.JWT_SECRET || 'srt_super_secret_jwt_key_change_in_production_2026';
}

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) return authHeader.slice(7).trim();
  if (req.cookies && req.cookies.srt_token) return req.cookies.srt_token;
  return null;
}

async function authenticate(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findOne({ _id: decoded.userId, deletedAt: null }).lean();
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Account is inactive or not found.' });
    }
    let permissions = ROLE_PERMISSIONS[user.roleName] || [];
    if (user.roleId) {
      const role = await Role.findById(user.roleId).lean();
      if (role && Array.isArray(role.permissions) && role.permissions.length) {
        permissions = role.permissions;
      }
    }
    req.user = {
      id: user._id.toString(),
      email: user.email,
      fullName: user.fullName,
      roleName: user.roleName,
      permissions,
    };
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired session token.' });
  }
}

async function optionalAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findOne({ _id: decoded.userId, deletedAt: null }).lean();
    if (user && user.isActive) {
      req.user = {
        id: user._id.toString(),
        email: user.email,
        fullName: user.fullName,
        roleName: user.roleName,
        permissions: ROLE_PERMISSIONS[user.roleName] || [],
      };
    }
  } catch (_) {
    // Ignore invalid optional token
  }
  next();
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.roleName)) {
      return res.status(403).json({ success: false, message: 'Forbidden: insufficient role privileges.' });
    }
    next();
  };
}

function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    const perms = req.user.permissions || [];
    if (perms.includes('*') || perms.includes(permission)) {
      return next();
    }
    return res.status(403).json({ success: false, message: `Forbidden: missing permission '${permission}'.` });
  };
}

module.exports = {
  ROLE_PERMISSIONS,
  getJwtSecret,
  authenticate,
  optionalAuth,
  requireRole,
  requirePermission,
};
