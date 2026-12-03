export interface Destination {
  _id: string;
  name: string;
  slug: string;
  shortDescription: string;
  detailedDescription?: string;
  featuredImage?: string;
  featuredImageCaption?: string;
  gallery?: string[];
  galleryCaptions?: string[];
  /** Derived by the API from featuredImage, gallery, or the default card image. */
  coverImage?: string;
  region: string;
  bestSeason?: string;
  activities?: string[];
  difficulty?: string;
  altitude?: string;
  isFeatured?: boolean;
  status: string;
  seoTitle?: string;
  seoDescription?: string;
}

export interface TourPackage {
  _id: string;
  title: string;
  slug: string;
  destinationId?: string;
  destinationName?: string;
  shortDescription: string;
  fullDescription?: string;
  duration: string;
  durationDays: number;
  startingPrice: number;
  discountedPrice?: number;
  currency: string;
  category: string;
  difficulty: string;
  mainImage?: string;
  mainImageCaption?: string;
  /** Derived by the API from the destination or gallery when no main image is set. */
  coverImage?: string;
  destinationImage?: string;
  additionalImages?: string[];
  additionalImageCaptions?: string[];
  includedServices?: string[];
  excludedServices?: string[];
  itineraryDays?: Array<{
    dayNumber: number;
    title: string;
    description: string;
    meals?: string;
    accommodation?: string;
  }>;
  departureDates?: Array<{
    startDate: string;
    endDate?: string;
    totalSpots: number;
    bookedSpots: number;
    priceOverride?: number;
    status: string;
  }>;
  maxParticipants?: number;
  isFeatured?: boolean;
  isPopular?: boolean;
  status: string;
}

export interface Service {
  _id: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  image?: string;
  imageCaption?: string;
  price?: number;
  currency: string;
  pricingType: "fixed" | "inquiry";
  availability: boolean;
  status: string;
}

export interface Review {
  _id: string;
  customerName: string;
  customerCountry?: string;
  customerPhoto?: string;
  tourName?: string;
  rating: number;
  comment: string;
  platform: string;
  status: string;
  isVerifiedTestimonial: boolean;
  createdAt: string;
}

export interface BlogPost {
  _id: string;
  title: string;
  slug: string;
  excerpt?: string;
  content: string;
  featuredImage?: string;
  featuredImageCaption?: string;
  categoryName?: string;
  authorName?: string;
  status: string;
  publishedAt?: string;
  createdAt: string;
}

export interface CompanySettings {
  companyName: string;
  tagline: string;
  logoUrl?: string;
  headerNavLinks?: Array<{ label: string; href: string; enabled?: boolean }>;
  headerLoginLabel?: string;
  headerMobileAuthLabel?: string;
  headerProfileLabel?: string;
  headerAccountLabel?: string;
  headerLogoutLabel?: string;
  headerMobileLogoutLabel?: string;
  headerPortalLabel?: string;
  /** Admin-uploaded photo used when a tour/destination has no image of its own. */
  defaultCardImageUrl?: string;
  licenseAuthority?: string;
  licenseNumber?: string;
  phone: string;
  whatsapp: string;
  email: string;
  officeAddress: string;
  googleMapsEmbedUrl?: string;
  socialLinks?: {
    facebook?: string;
    instagram?: string;
    youtube?: string;
    tripadvisor?: string;
    linkedin?: string;
  };
  footerDescription?: string;
  footerCopyright?: string;
  footerJourneyTitle?: string;
  footerJourneyLinks?: Array<{ label: string; href: string }>;
  footerDestinationTitle?: string;
  footerDestinationLinks?: Array<{ label: string; href: string }>;
  footerContactTitle?: string;
  footerPolicyLinks?: Array<{ label: string; href: string }>;
  footerFollowLabel?: string;
  footerLicenseLabel?: string;
  newsletterTitle?: string;
  newsletterDescription?: string;
  newsletterPlaceholder?: string;
  newsletterButtonLabel?: string;
  newsletterSuccessTitle?: string;
  newsletterSuccessMessage?: string;
  safetyInfo?: string;
  visaInfo?: string;
  termsContent?: string;
  privacyContent?: string;
  cancellationContent?: string;
  branding?: {
    faviconUrl?: string;
    primaryColor?: string;
    secondaryColor?: string;
  };
  features?: {
    enableRegistration?: boolean;
    enableReviews?: boolean;
    maintenanceMode?: boolean;
    announcementEnabled?: boolean;
    announcementBanner?: string;
  };
}

export interface SearchResults {
  results: Array<{
    indexUid: string;
    hits: any[];
    estimatedTotalHits: number;
  }>;
  fallback?: boolean;
}
