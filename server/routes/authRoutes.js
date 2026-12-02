const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { User, Role, CustomerProfile, StaffProfile } = require('../models/AuthModels');
const { authenticate, getJwtSecret, ROLE_PERMISSIONS } = require('../middleware/auth');
const { recordAudit } = require('../middleware/security');
const { notifyAdmins, sendEmailIfConfigured } = require('../services/notificationService');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: { success: false, message: 'Too many authentication attempts. Please try again later.' },
});

function signToken(user) {
  return jwt.sign(
    { userId: user._id.toString(), roleName: user.roleName, email: user.email },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
  );
}

function setAuthCookie(res, token) {
  res.cookie('srt_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000,
  });
}

function validatePasswordStrength(password) {
  return typeof password === 'string' && password.length >= 8;
}

function getEnvAdmin() {
  return {
    email: String(process.env.ADMIN_EMAIL || '').toLowerCase().trim(),
    password: process.env.ADMIN_PASSWORD || '',
    passwordHash: process.env.ADMIN_PASSWORD_HASH || '',
    name: process.env.ADMIN_NAME || 'Administrator',
    configured: Boolean(
      String(process.env.ADMIN_EMAIL || '').trim() &&
      (process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD_HASH)
    ),
  };
}

function isEnvAdminEmail(email) {
  const admin = getEnvAdmin();
  return admin.configured && String(email || '').toLowerCase().trim() === admin.email;
}

async function matchesEnvAdmin(email, password) {
  const admin = getEnvAdmin();
  if (!admin.configured) return false;
  if (String(email || '').toLowerCase().trim() !== admin.email) return false;
  if (admin.passwordHash) {
    return bcrypt.compare(String(password || ''), admin.passwordHash);
  }
  const provided = Buffer.from(String(password || ''));
  const expected = Buffer.from(admin.password);
  return provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
}

async function ensureEnvAdminUser(password) {
  const admin = getEnvAdmin();
  const passwordHash = admin.passwordHash || await bcrypt.hash(String(password), 12);
  const adminRole = await Role.findOne({ name: 'super_admin' });
  return User.findOneAndUpdate(
    { email: admin.email },
    {
      $set: {
        email: admin.email,
        passwordHash,
        fullName: admin.name,
        roleName: 'super_admin',
        roleId: adminRole ? adminRole._id : null,
        isActive: true,
        deletedAt: null,
      },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
}

// POST /api/auth/register (Customer registration only)
router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const { fullName, email, password, phone, whatsapp, country } = req.body;
    if (!fullName || !email || !password) {
      return res.status(400).json({ success: false, message: 'Full name, email, and password are required.' });
    }
    if (!validatePasswordStrength(password)) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters long.' });
    }
    const normalizedEmail = String(email).toLowerCase().trim();
    if (normalizedEmail === getEnvAdmin().email) {
      return res.status(409).json({ success: false, message: 'This email is reserved for the administrator.' });
    }
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const customerRole = await Role.findOne({ name: 'customer' });
    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      email: normalizedEmail,
      passwordHash,
      fullName: String(fullName).trim(),
      roleName: 'customer',
      roleId: customerRole ? customerRole._id : null,
      isActive: true,
      lastLogin: new Date(),
    });

    await CustomerProfile.create({
      userId: user._id,
      fullName: user.fullName,
      phone: phone || '',
      whatsapp: whatsapp || phone || '',
      country: country || '',
    });

    await notifyAdmins({
      type: 'customer_registered',
      title: 'New Customer Registered',
      message: `${user.fullName} (${user.email}) created a customer account.`,
      link: '/admin.html#customers',
    });

    const token = signToken(user);
    setAuthCookie(res, token);

    res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        email: user.email,
        fullName: user.fullName,
        roleName: user.roleName,
        permissions: ROLE_PERMISSIONS.customer,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
// Admin credentials are checked from the environment first. All other
// successful logins are customer accounts and are sent to the customer portal.
router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }
    const normalizedEmail = String(email).toLowerCase().trim();

    // 1. Environment admin credentials take priority.
    if (await matchesEnvAdmin(normalizedEmail, password)) {
      const adminUser = await ensureEnvAdminUser(password);
      adminUser.lastLogin = new Date();
      await adminUser.save();

      const token = signToken(adminUser);
      setAuthCookie(res, token);
      await recordAudit({ user: { id: adminUser._id, email: adminUser.email }, ip: req.ip }, 'LOGIN', 'User', adminUser._id);

      return res.json({
        success: true,
        token,
        user: {
          id: adminUser._id,
          email: adminUser.email,
          fullName: adminUser.fullName,
          roleName: adminUser.roleName,
          permissions: ROLE_PERMISSIONS[adminUser.roleName] || [],
        },
      });
    }

    // 2. Everyone else is a customer. Manager/staff accounts are no longer supported.
    const user = await User.findOne({ email: normalizedEmail, roleName: 'customer', deletedAt: null }).select('+passwordHash');
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    user.lastLogin = new Date();
    await user.save();

    const token = signToken(user);
    setAuthCookie(res, token);

    await recordAudit({ user: { id: user._id, email: user.email }, ip: req.ip }, 'LOGIN', 'User', user._id);

    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        email: user.email,
        fullName: user.fullName,
        roleName: user.roleName,
        permissions: ROLE_PERMISSIONS[user.roleName] || [],
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  res.clearCookie('srt_token');
  res.json({ success: true, message: 'Logged out successfully.' });
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res, next) => {
  try {
    let profile = null;
    let profileType = 'staff';
    if (req.user.roleName === 'customer') {
      profileType = 'customer';
      profile = await CustomerProfile.findOne({ userId: req.user.id }).lean();
    } else {
      profile = await StaffProfile.findOne({ userId: req.user.id }).lean();
      if (!profile) {
        // Present sensible defaults without writing a record until the user saves.
        profile = {
          userId: req.user.id,
          fullName: req.user.fullName,
          phone: '',
          whatsapp: '',
          title: req.user.roleName === 'super_admin' ? 'Administrator' : 'Tour Coordinator',
          department: 'Operations',
          specialization: '',
          languages: [],
          bio: '',
          photoUrl: '',
          isActive: true,
        };
      }
    }
    res.json({
      success: true,
      user: { ...req.user, passwordManagedByEnv: isEnvAdminEmail(req.user.email) },
      profile,
      profileType,
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/auth/profile
router.put('/profile', authenticate, async (req, res, next) => {
  try {
    const {
      fullName, phone, whatsapp,
      country, address, preferences,
      title, department, specialization, languages, bio, photoUrl,
    } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (fullName) user.fullName = String(fullName).trim();
    await user.save();

    let profile = null;
    if (user.roleName === 'customer') {
      profile = await CustomerProfile.findOneAndUpdate(
        { userId: user._id },
        {
          fullName: user.fullName,
          ...(phone !== undefined && { phone }),
          ...(whatsapp !== undefined && { whatsapp }),
          ...(country !== undefined && { country }),
          ...(address !== undefined && { address }),
          ...(preferences !== undefined && { preferences }),
        },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
    } else {
      const languageList = Array.isArray(languages)
        ? languages
        : String(languages || '')
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean);
      profile = await StaffProfile.findOneAndUpdate(
        { userId: user._id },
        {
          fullName: user.fullName,
          ...(phone !== undefined && { phone }),
          ...(whatsapp !== undefined && { whatsapp }),
          ...(title !== undefined && { title }),
          ...(department !== undefined && { department }),
          ...(specialization !== undefined && { specialization }),
          ...(languages !== undefined && { languages: languageList }),
          ...(bio !== undefined && { bio }),
          ...(photoUrl !== undefined && { photoUrl }),
        },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
    }

    res.json({
      success: true,
      user: {
        id: user._id,
        email: user.email,
        fullName: user.fullName,
        roleName: user.roleName,
        permissions: req.user.permissions || ROLE_PERMISSIONS[user.roleName] || [],
        passwordManagedByEnv: isEnvAdminEmail(user.email),
      },
      profile,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/change-password
router.post('/change-password', authenticate, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Current and new passwords are required.' });
    }
    if (!validatePasswordStrength(newPassword)) {
      return res.status(400).json({ success: false, message: 'New password must be at least 8 characters long.' });
    }
    if (isEnvAdminEmail(req.user.email)) {
      return res.status(400).json({
        success: false,
        message: 'This administrator password is managed by the deployment environment (ADMIN_PASSWORD). Update that environment variable to change it.',
      });
    }
    const user = await User.findById(req.user.id).select('+passwordHash');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    const valid = await bcrypt.compare(String(currentPassword), user.passwordHash);
    if (!valid) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();
    await recordAudit({ user: { id: user._id, email: user.email }, ip: req.ip }, 'CHANGE_PASSWORD', 'User', user._id);
    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', authLimiter, async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, message: 'Email is required.' });
    const user = await User.findOne({ email: String(email).toLowerCase().trim(), deletedAt: null });
    if (user) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      user.resetTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      user.resetTokenExpires = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();
      await sendEmailIfConfigured({
        to: user.email,
        subject: 'Password Reset — Silk Route Trails Pakistan',
        text: `Use this reset token within 1 hour: ${rawToken}`,
      });
    }
    res.json({ success: true, message: 'If an account exists for that email, reset instructions have been sent.' });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', authLimiter, async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !validatePasswordStrength(newPassword)) {
      return res.status(400).json({ success: false, message: 'Valid reset token and password (8+ chars) required.' });
    }
    const tokenHash = crypto.createHash('sha256').update(String(token)).digest('hex');
    const user = await User.findOne({
      resetTokenHash: tokenHash,
      resetTokenExpires: { $gt: new Date() },
      deletedAt: null,
    });
    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired reset token.' });
    }
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.resetTokenHash = undefined;
    user.resetTokenExpires = undefined;
    await user.save();
    res.json({ success: true, message: 'Password reset successfully. You may now log in.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
