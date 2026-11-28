const mongoose = require('mongoose');

const RoleSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    enum: ['super_admin', 'admin', 'customer'],
  },
  label: { type: String, required: true },
  description: { type: String, default: '' },
  permissions: [{ type: String }],
}, { timestamps: true });

const UserSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  passwordHash: { type: String, required: true, select: false },
  fullName: { type: String, required: true, trim: true },
  roleName: {
    type: String,
    required: true,
    enum: ['super_admin', 'admin', 'customer'],
    default: 'customer',
    index: true,
  },
  roleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Role' },
  isActive: { type: Boolean, default: true },
  twoFactorEnabled: { type: Boolean, default: false },
  lastLogin: { type: Date },
  resetTokenHash: { type: String, select: false },
  resetTokenExpires: { type: Date, select: false },
  refreshTokens: [{ type: String, select: false }],
  deletedAt: { type: Date, default: null },
}, { timestamps: true });

const CustomerProfileSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  fullName: { type: String, required: true, trim: true },
  phone: { type: String, default: '' },
  whatsapp: { type: String, default: '' },
  country: { type: String, default: '' },
  address: { type: String, default: '' },
  preferences: { type: String, default: '' },
}, { timestamps: true });

const StaffProfileSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  fullName: { type: String, required: true, trim: true },
  phone: { type: String, default: '' },
  whatsapp: { type: String, default: '' },
  title: { type: String, default: 'Tour Coordinator' },
  department: { type: String, default: 'Operations' },
  specialization: { type: String, default: '' },
  languages: [{ type: String }],
  bio: { type: String, default: '' },
  photoUrl: { type: String, default: '' },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

const Role = mongoose.model('Role', RoleSchema);
const User = mongoose.model('User', UserSchema);
const CustomerProfile = mongoose.model('CustomerProfile', CustomerProfileSchema);
const StaffProfile = mongoose.model('StaffProfile', StaffProfileSchema);

module.exports = { Role, User, CustomerProfile, StaffProfile };
