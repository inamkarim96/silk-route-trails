const mongoose = require('mongoose');

const HomepageSectionSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, trim: true },
  sectionType: {
    type: String,
    enum: ['hero', 'intro', 'featured_destinations', 'featured_tours', 'popular_trips', 'adventure', 'services', 'why_choose_us', 'testimonials', 'promo_banner', 'seasonal_offers', 'gallery_preview', 'newsletter', 'custom'],
    default: 'custom',
  },
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  content: { type: String, default: '' },
  buttonText: { type: String, default: '' },
  buttonLink: { type: String, default: '' },
  secondaryButtonText: { type: String, default: '' },
  secondaryButtonLink: { type: String, default: '' },
  imageUrl: { type: String, default: '' },
  imageCaption: { type: String, default: '' },
  videoUrl: { type: String, default: '' },
  items: [{
    title: String,
    description: String,
    icon: String,
    imageUrl: String,
    link: String,
    badge: String,
  }],
  order: { type: Number, default: 0, index: true },
  isEnabled: { type: Boolean, default: true },
  status: {
    type: String,
    enum: ['draft', 'pending_review', 'approved', 'published', 'rejected', 'archived', 'scheduled'],
    default: 'published',
  },
  scheduledPublishAt: { type: Date, default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  draftPreview: { type: mongoose.Schema.Types.Mixed, default: null },
}, { timestamps: true });

const AboutContentSchema = new mongoose.Schema({
  singletonKey: { type: String, default: 'about', unique: true },
  companyName: { type: String, required: true },
  introduction: { type: String, default: '' },
  history: { type: String, default: '' },
  mission: { type: String, default: '' },
  vision: { type: String, default: '' },
  coreValues: [{ title: String, description: String, icon: String }],
  achievements: [{ label: String, value: String }],
  teamMembers: [{
    name: String,
    role: String,
    bio: String,
    photoUrl: String,
    languages: String,
  }],
  registrationInfo: { type: String, default: '' },
  sustainabilityCommitments: { type: String, default: '' },
  images: [{ type: String }],
  imageCaptions: [{ type: String }],
  videos: [{ type: String }],
  status: { type: String, enum: ['draft', 'published'], default: 'published' },
}, { timestamps: true });

const CompanySettingsSchema = new mongoose.Schema({
  singletonKey: { type: String, default: 'settings', unique: true },
  companyName: { type: String, default: '' },
  tagline: { type: String, default: '' },
  logoUrl: { type: String, default: '' },
  headerNavLinks: [{ label: { type: String, trim: true }, href: { type: String, trim: true }, enabled: { type: Boolean, default: true } }],
  headerLoginLabel: { type: String, default: '' },
  headerMobileAuthLabel: { type: String, default: '' },
  headerProfileLabel: { type: String, default: '' },
  headerAccountLabel: { type: String, default: '' },
  headerLogoutLabel: { type: String, default: '' },
  headerMobileLogoutLabel: { type: String, default: '' },
  headerPortalLabel: { type: String, default: '' },
  defaultCardImageUrl: { type: String, default: '' },
  licenseAuthority: { type: String, default: '' },
  licenseNumber: { type: String, default: '' },
  phone: { type: String, default: '' },
  whatsapp: { type: String, default: '' },
  email: { type: String, default: '' },
  officeAddress: { type: String, default: '' },
  googleMapsEmbedUrl: { type: String, default: '' },
  workingHours: [{ day: String, hours: String, isClosed: { type: Boolean, default: false } }],
  socialLinks: {
    facebook: { type: String, default: '' },
    instagram: { type: String, default: '' },
    youtube: { type: String, default: '' },
    tripadvisor: { type: String, default: '' },
    linkedin: { type: String, default: '' },
  },
  footerDescription: { type: String, default: '' },
  footerCopyright: { type: String, default: '' },
  footerJourneyTitle: { type: String, default: '' },
  footerJourneyLinks: [{ label: { type: String, trim: true }, href: { type: String, trim: true } }],
  footerDestinationTitle: { type: String, default: '' },
  footerDestinationLinks: [{ label: { type: String, trim: true }, href: { type: String, trim: true } }],
  footerContactTitle: { type: String, default: '' },
  footerPolicyLinks: [{ label: { type: String, trim: true }, href: { type: String, trim: true } }],
  footerFollowLabel: { type: String, default: '' },
  footerLicenseLabel: { type: String, default: '' },
  newsletterTitle: { type: String, default: '' },
  newsletterDescription: { type: String, default: '' },
  newsletterPlaceholder: { type: String, default: '' },
  newsletterButtonLabel: { type: String, default: '' },
  newsletterSuccessTitle: { type: String, default: '' },
  newsletterSuccessMessage: { type: String, default: '' },
  safetyInfo: { type: String, default: '' },
  visaInfo: { type: String, default: '' },
  termsContent: { type: String, default: '' },
  privacyContent: { type: String, default: '' },
  cancellationContent: { type: String, default: '' },
  branding: {
    faviconUrl: { type: String, default: '' },
    primaryColor: { type: String, default: '#1a3a5c' },
    secondaryColor: { type: String, default: '#c9a84c' },
    defaultBannerUrl: { type: String, default: '' },
  },
  general: {
    defaultLanguage: { type: String, default: 'en' },
    defaultCurrency: { type: String, default: 'USD' },
    timezone: { type: String, default: 'Asia/Karachi' },
    dateFormat: { type: String, default: 'YYYY-MM-DD' },
  },
  features: {
    enableRegistration: { type: Boolean, default: true },
    enableReviews: { type: Boolean, default: true },
    enableCustomTripDrafts: { type: Boolean, default: true },
    maintenanceMode: { type: Boolean, default: false },
    announcementEnabled: { type: Boolean, default: false },
    announcementBanner: { type: String, default: '' },
  },
}, { timestamps: true });

const BlogCategorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  description: { type: String, default: '' },
}, { timestamps: true });

const BlogPostSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'BlogCategory' },
  categoryName: { type: String, default: 'Travel Guides' },
  tags: [{ type: String }],
  excerpt: { type: String, default: '' },
  content: { type: String, required: true },
  featuredImage: { type: String, default: '' },
  featuredImageCaption: { type: String, default: '' },
  authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  authorName: { type: String, default: '' },
  seoTitle: { type: String, default: '' },
  seoDescription: { type: String, default: '' },
  status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
  publishedAt: { type: Date },
  deletedAt: { type: Date, default: null },
}, { timestamps: true });

const GalleryItemSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  caption: { type: String, default: '' },
  category: { type: String, default: 'Destinations', index: true },
  mediaType: { type: String, enum: ['image', 'video'], default: 'image' },
  url: { type: String, required: true },
  thumbnailUrl: { type: String, default: '' },
  order: { type: Number, default: 0 },
  isPublished: { type: Boolean, default: true, index: true },
}, { timestamps: true });

const ReviewSchema = new mongoose.Schema({
  customerName: { type: String, required: true },
  customerCountry: { type: String, default: '' },
  customerPhoto: { type: String, default: '' },
  tourPackageId: { type: mongoose.Schema.Types.ObjectId, ref: 'TourPackage', default: null },
  tourName: { type: String, default: '' },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true },
  platform: { type: String, default: 'Website' },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  isVerifiedTestimonial: { type: Boolean, default: false },
}, { timestamps: true });

const FaqSchema = new mongoose.Schema({
  question: { type: String, required: true },
  answer: { type: String, required: true },
  category: { type: String, default: 'General' },
  order: { type: Number, default: 0 },
  isPublished: { type: Boolean, default: true },
}, { timestamps: true });

const MediaSchema = new mongoose.Schema({
  filename: { type: String, required: true },
  originalName: { type: String, required: true },
  url: { type: String, required: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  imageData: { type: Buffer, select: false },
  storageProvider: { type: String, enum: ['mongodb', 'cloudinary', 'local'], default: 'mongodb' },
  cloudinaryPublicId: { type: String, default: '' },
  folder: { type: String, default: 'general' },
  altText: { type: String, default: '' },
  caption: { type: String, default: '' },
  sha256Hash: { type: String, default: '', index: true },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

const ContentVersionSchema = new mongoose.Schema({
  entityType: {
    type: String,
    required: true,
    enum: ['HomepageSection', 'AboutContent', 'CompanySettings', 'Destination', 'TourPackage', 'Service', 'BlogPost'],
    index: true,
  },
  entityId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  versionNumber: { type: Number, required: true },
  snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
  changeType: { type: String, enum: ['update', 'publish', 'restore', 'archive'], default: 'update' },
  changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  changedByName: { type: String, default: 'System' },
  note: { type: String, default: '' },
}, { timestamps: true });

const ContentVersion = mongoose.model('ContentVersion', ContentVersionSchema);

const HomepageSection = mongoose.model('HomepageSection', HomepageSectionSchema);
const AboutContent = mongoose.model('AboutContent', AboutContentSchema);
const CompanySettings = mongoose.model('CompanySettings', CompanySettingsSchema);
const BlogCategory = mongoose.model('BlogCategory', BlogCategorySchema);
const BlogPost = mongoose.model('BlogPost', BlogPostSchema);
const GalleryItem = mongoose.model('GalleryItem', GalleryItemSchema);
const Review = mongoose.model('Review', ReviewSchema);
const Faq = mongoose.model('Faq', FaqSchema);
const Media = mongoose.model('Media', MediaSchema);

module.exports = {
  HomepageSection,
  AboutContent,
  CompanySettings,
  BlogCategory,
  BlogPost,
  GalleryItem,
  Review,
  Faq,
  Media,
  ContentVersion,
};
