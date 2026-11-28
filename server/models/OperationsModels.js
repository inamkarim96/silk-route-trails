const mongoose = require('mongoose');

const REQUEST_STATUSES = [
  'Draft',
  'Pending',
  'Under Review',
  'Quotation Prepared',
  'Awaiting Customer Approval',
  'Confirmed',
  'Assigned',
  'In Progress',
  'Completed',
  'Rejected',
  'Cancelled',
];

const CustomTripRequestSchema = new mongoose.Schema({
  referenceNumber: { type: String, required: true, unique: true, index: true },
  idempotencyKey: { type: String, unique: true, sparse: true, index: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  contactSnapshot: {
    fullName: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, default: '' },
    whatsapp: { type: String, default: '' },
    country: { type: String, default: '' },
  },
  destinationIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Destination' }],
  destinationNames: [{ type: String }],
  startingLocation: { type: String, required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  days: { type: Number, required: true, min: 1 },
  travelers: { type: Number, required: true, min: 1 },
  adults: { type: Number, required: true, min: 1 },
  children: { type: Number, default: 0, min: 0 },
  travelCategory: { type: String, default: 'Family' },
  preferredAccommodation: { type: String, default: '3-Star Hotel' },
  transportationPreference: { type: String, default: 'Private 4x4 / Van' },
  activities: [{ type: String }],
  serviceIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Service' }],
  estimatedBudget: { type: String, default: '' },
  specialRequirements: { type: String, default: '' },
  additionalInstructions: { type: String, default: '' },
  availabilitySummary: { type: String, default: '' },
  status: {
    type: String,
    enum: REQUEST_STATUSES,
    default: 'Pending',
    index: true,
  },
  statusHistory: [{
    status: { type: String, enum: REQUEST_STATUSES },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    changedByName: { type: String },
    note: { type: String, default: '' },
    changedAt: { type: Date, default: Date.now },
  }],
  internalNotes: [{
    note: String,
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    authorName: String,
    createdAt: { type: Date, default: Date.now },
  }],
  assignedStaffId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
}, { timestamps: true });

const TripQuotationSchema = new mongoose.Schema({
  requestId: { type: mongoose.Schema.Types.ObjectId, ref: 'CustomTripRequest', required: true, index: true },
  referenceNumber: { type: String, required: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  preparedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  selectedDestinations: [{ type: String }],
  startDate: { type: Date },
  endDate: { type: Date },
  travelers: { type: Number },
  items: [{
    label: { type: String, required: true },
    description: { type: String, default: '' },
    amount: { type: Number, required: true, min: 0 },
  }],
  accommodationCost: { type: Number, default: 0, min: 0 },
  transportationCost: { type: Number, default: 0, min: 0 },
  activityCost: { type: Number, default: 0, min: 0 },
  guideCharges: { type: Number, default: 0, min: 0 },
  otherExpenses: { type: Number, default: 0, min: 0 },
  discount: { type: Number, default: 0, min: 0 },
  finalPrice: { type: Number, required: true, min: 0 },
  currency: { type: String, enum: ['USD', 'PKR', 'EUR', 'GBP'], default: 'USD' },
  validUntil: { type: Date, required: true },
  conditions: { type: String, default: '' },
  status: { type: String, enum: ['draft', 'sent', 'accepted', 'rejected'], default: 'sent', index: true },
  customerResponseAt: { type: Date },
  customerNote: { type: String, default: '' },
}, { timestamps: true });

const BookingSchema = new mongoose.Schema({
  bookingNumber: { type: String, required: true, unique: true, index: true },
  bookingType: { type: String, enum: ['package', 'custom_trip'], default: 'custom_trip' },
  requestId: { type: mongoose.Schema.Types.ObjectId, ref: 'CustomTripRequest', default: null },
  quotationId: { type: mongoose.Schema.Types.ObjectId, ref: 'TripQuotation', default: null },
  packageId: { type: mongoose.Schema.Types.ObjectId, ref: 'TourPackage', default: null },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  travelersCount: { type: Number, required: true, min: 1 },
  startDate: { type: Date },
  totalAmount: { type: Number, required: true, min: 0 },
  depositAmount: { type: Number, default: 0, min: 0 },
  balanceAmount: { type: Number, default: 0, min: 0 },
  currency: { type: String, default: 'USD' },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'in_progress', 'completed', 'cancelled'],
    default: 'confirmed',
    index: true,
  },
  notes: { type: String, default: '' },
}, { timestamps: true });

const StaffAssignmentSchema = new mongoose.Schema({
  requestId: { type: mongoose.Schema.Types.ObjectId, ref: 'CustomTripRequest', required: true, index: true },
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
  staffId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['assigned', 'in_progress', 'completed'], default: 'assigned', index: true },
  instructions: { type: String, default: '' },
  checklist: [{
    task: String,
    done: { type: Boolean, default: false },
    completedAt: Date,
  }],
  progressNotes: [{
    note: String,
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    authorName: String,
    createdAt: { type: Date, default: Date.now },
  }],
  history: [{
    action: String,
    byName: String,
    at: { type: Date, default: Date.now },
  }],
}, { timestamps: true });

const ContactInquirySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  phone: { type: String, default: '' },
  subject: { type: String, default: 'General Inquiry' },
  message: { type: String, required: true },
  status: { type: String, enum: ['unread', 'read', 'responded', 'archived'], default: 'unread', index: true },
  adminReply: { type: String, default: '' },
  respondedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  respondedAt: { type: Date },
}, { timestamps: true });

const NotificationSchema = new mongoose.Schema({
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  recipientRole: { type: String, default: null, index: true },
  type: { type: String, required: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  link: { type: String, default: '' },
  isRead: { type: Boolean, default: false, index: true },
  readAt: { type: Date },
}, { timestamps: true });

const NotificationPreferenceSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  emailEnabled: { type: Boolean, default: true },
  inAppEnabled: { type: Boolean, default: true },
  whatsappEnabled: { type: Boolean, default: false },
}, { timestamps: true });

const AuditLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  userEmail: { type: String, default: '' },
  action: { type: String, required: true },
  entityType: { type: String, required: true },
  entityId: { type: String, default: '' },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  ipAddress: { type: String, default: '' },
}, { timestamps: true });

const CustomTripRequest = mongoose.model('CustomTripRequest', CustomTripRequestSchema);
const TripQuotation = mongoose.model('TripQuotation', TripQuotationSchema);
const Booking = mongoose.model('Booking', BookingSchema);
const StaffAssignment = mongoose.model('StaffAssignment', StaffAssignmentSchema);
const ContactInquiry = mongoose.model('ContactInquiry', ContactInquirySchema);
const Notification = mongoose.model('Notification', NotificationSchema);
const NotificationPreference = mongoose.model('NotificationPreference', NotificationPreferenceSchema);
const AuditLog = mongoose.model('AuditLog', AuditLogSchema);

module.exports = {
  REQUEST_STATUSES,
  CustomTripRequest,
  TripQuotation,
  Booking,
  StaffAssignment,
  ContactInquiry,
  Notification,
  NotificationPreference,
  AuditLog,
};
