"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, getUser, getToken, clearAuth, formatDate } from "@/lib/api";
import { mediaUrl, prepareImageForUpload } from "@/lib/media";

const toLines = (v: any) => (Array.isArray(v) ? v.join("\n") : v || "");
const fromLines = (v: string) =>
  String(v || "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
const toCsv = (v: any) => (Array.isArray(v) ? v.join(", ") : v || "");
const fromCsv = (v: string) =>
  String(v || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

async function revalidateSite() {
  try {
    await fetch("/api/revalidate", { method: "POST" });
  } catch {
    // Non-fatal: the public site also refreshes on its normal revalidation window.
  }
}

function AdminLinkListEditor({
  label,
  links = [],
  onChange,
  showEnabled = false,
}: {
  label: string;
  links?: Array<{ label?: string; href?: string; enabled?: boolean }>;
  onChange: (links: Array<{ label?: string; href?: string; enabled?: boolean }>) => void;
  showEnabled?: boolean;
}) {
  const updateLink = (index: number, changes: Record<string, string | boolean>) => {
    onChange(links.map((link, i) => i === index ? { ...link, ...changes } : link));
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-gray-600">{label}</label>
      {links.map((link, index) => (
        <div key={index} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto_auto] gap-2 items-center">
          <input value={link.label || ""} onChange={(event) => updateLink(index, { label: event.target.value })} className="p-2.5 border border-gray-200 rounded-lg text-sm" placeholder="Link label" />
          <input value={link.href || ""} onChange={(event) => updateLink(index, { href: event.target.value })} className="p-2.5 border border-gray-200 rounded-lg text-sm" placeholder="Link URL or path, e.g. /tours" />
          {showEnabled && <label className="flex items-center gap-2 text-xs text-gray-600"><input type="checkbox" checked={link.enabled !== false} onChange={(event) => updateLink(index, { enabled: event.target.checked })} /> Show</label>}
          <button type="button" onClick={() => onChange(links.filter((_, i) => i !== index))} className="text-xs font-semibold text-rose-600 hover:underline">Remove</button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...links, { label: "", href: "", ...(showEnabled ? { enabled: true } : {}) }])} className="btn-blue !bg-gray-100 !text-gray-700 !text-xs !py-2 !px-3">Add link</button>
    </div>
  );
}

function AdminImageInput({
  label,
  value,
  onChange,
  folder,
  multiple = false,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  folder: string;
  multiple?: boolean;
  required?: boolean;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [noticeTone, setNoticeTone] = useState<"ok" | "warn">("ok");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

  const uploadFiles = async (files = selectedFiles) => {
    if (!files.length) return;
    setUploading(true);
    setError("");
    setNotice("");
    try {
      const urls: string[] = [];
      let storedInCloudinary = true;
      for (const rawFile of files) {
        const file = await prepareImageForUpload(rawFile, {
          maxDimension: folder === "branding" ? 600 : 1920,
        });
        const form = new FormData();
        form.append("file", file);
        form.append("folder", folder);
        const result = await apiFetch<{ data: { url: string }; storageProvider?: string }>("/media/upload", {
          method: "POST",
          body: form,
        });
        urls.push(result.data.url);
        if (result.storageProvider && result.storageProvider !== "cloudinary") storedInCloudinary = false;
      }
      if (multiple) {
        onChange([...value.split("\n").map((url) => url.trim()).filter(Boolean), ...urls].join("\n"));
      } else {
        onChange(urls[0]);
      }
      setSelectedFiles([]);
      setNoticeTone(storedInCloudinary ? "ok" : "warn");
      setNotice(
        storedInCloudinary
          ? "Uploaded to Cloudinary. Click Save to publish it on the site."
          : "Cloudinary is not configured, so the image was stored in MongoDB. Click Save to publish it."
      );
    } catch (err: any) {
      setError(err.message || "Image upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleFiles = (files: File[]) => {
    setSelectedFiles(files);
    setError("");
    setNotice("");
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-gray-600">{label}</label>
      {multiple ? (
        <textarea value={value || ""} onChange={(event) => onChange(event.target.value)} rows={4} required={required} className="w-full p-3 border border-gray-200 rounded-xl text-sm" placeholder="Image URLs appear here after upload (or paste existing URLs, one per line)" />
      ) : (
        <input value={value || ""} onChange={(event) => onChange(event.target.value)} required={required} className="w-full p-3 border border-gray-200 rounded-xl text-sm" placeholder="Image URL appears here after upload (or paste an existing URL)" />
      )}
      {value && !multiple && (
        <img src={mediaUrl(value)} alt={`${label} preview`} className="h-24 w-auto max-w-full rounded-lg border border-gray-100 object-contain bg-gray-50" />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple={multiple}
          disabled={uploading}
          onChange={(event) => {
            const files = Array.from(event.target.files || []);
            event.target.value = "";
            handleFiles(files);
          }}
          className="max-w-full text-xs"
        />
        <button
          type="button"
          onClick={() => void uploadFiles()}
          disabled={uploading || selectedFiles.length === 0}
          className="btn-primary !text-xs !py-2 !px-3 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {uploading ? "Uploading…" : "Upload to Cloudinary"}
        </button>
        <span className="text-xs text-gray-500">JPEG, PNG, WebP, or GIF — auto-optimized and uploaded to Cloudinary</span>
      </div>
      {notice && <p className={`text-xs font-medium ${noticeTone === "ok" ? "text-emerald-600" : "text-amber-700"}`}>{notice}</p>}
      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  );
}

const emptyDest = () => ({
  name: "",
  slug: "",
  region: "",
  shortDescription: "",
  detailedDescription: "",
  featuredImage: "",
  featuredImageCaption: "",
  galleryText: "",
  galleryCaptionsText: "",
  location: "",
  bestSeason: "",
  activitiesText: "",
  travelInfo: "",
  difficulty: "Moderate",
  altitude: "",
  permitsRequired: "None",
  isFeatured: false,
  status: "published",
});

const emptyPkg = () => ({
  title: "",
  slug: "",
  destinationId: "",
  duration: "7 Days",
  durationDays: 7,
  startingPrice: 1000,
  discountedPrice: "",
  currency: "USD",
  category: "Adventure",
  difficulty: "Moderate",
  shortDescription: "",
  fullDescription: "",
  mainImage: "",
  mainImageCaption: "",
  additionalImagesText: "",
  additionalImageCaptionsText: "",
  includedServicesText: "",
  excludedServicesText: "",
  isFeatured: false,
  isPopular: false,
  status: "published",
});

const emptySvc = () => ({
  name: "",
  slug: "",
  category: "Travel Service",
  description: "",
  image: "",
  imageCaption: "",
  price: "",
  currency: "USD",
  pricingType: "inquiry",
  availability: true,
  status: "published",
});

const emptyBlog = () => ({
  title: "",
  slug: "",
  categoryName: "Travel Guides",
  excerpt: "",
  content: "",
  featuredImage: "",
  featuredImageCaption: "",
  tagsText: "",
  status: "draft",
});

const emptyGallery = () => ({
  title: "",
  description: "",
  caption: "",
  category: "Destinations",
  mediaType: "image",
  url: "",
  thumbnailUrl: "",
  order: 0,
  isPublished: true,
});

const emptyFaq = () => ({
  question: "",
  answer: "",
  category: "General",
  order: 0,
  isPublished: true,
});

const emptyHomepage = () => ({
  key: "",
  sectionType: "custom",
  title: "",
  subtitle: "",
  content: "",
  buttonText: "",
  buttonLink: "",
  imageUrl: "",
  imageCaption: "",
  order: 0,
  isEnabled: true,
  status: "published",
});

export default function AdminDashboard() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [msg, setMsg] = useState("");

  // Overview data
  const [stats, setStats] = useState<any>({});
  const [statusBreakdown, setStatusBreakdown] = useState<any[]>([]);
  const [recentRequests, setRecentRequests] = useState<any[]>([]);
  const [recentInquiries, setRecentInquiries] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);

  // Trip requests
  const [requests, setRequests] = useState<any[]>([]);

  // Catalog
  const [destinations, setDestinations] = useState<any[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [destForm, setDestForm] = useState<any>(emptyDest());
  const [pkgForm, setPkgForm] = useState<any>(emptyPkg());
  const [svcForm, setSvcForm] = useState<any>(emptySvc());

  // CMS content
  const [blogPosts, setBlogPosts] = useState<any[]>([]);
  const [blogForm, setBlogForm] = useState<any>(emptyBlog());
  const [gallery, setGallery] = useState<any[]>([]);
  const [galleryForm, setGalleryForm] = useState<any>(emptyGallery());
  const [faqs, setFaqs] = useState<any[]>([]);
  const [faqForm, setFaqForm] = useState<any>(emptyFaq());
  const [homepageSections, setHomepageSections] = useState<any[]>([]);
  const [homepageForm, setHomepageForm] = useState<any>(emptyHomepage());
  const [about, setAbout] = useState<any>({ companyName: "", imagesText: "", imageCaptionsText: "" });
  const [aboutMsg, setAboutMsg] = useState("");

  // Operations & users
  const [inquiries, setInquiries] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [userForm, setUserForm] = useState<any>({ fullName: "", email: "", password: "" });
  const [media, setMedia] = useState<any[]>([]);
  const [mediaStorageProvider, setMediaStorageProvider] = useState<string>("mongodb");
  const [mediaMigrating, setMediaMigrating] = useState(false);
  const [mediaForm, setMediaForm] = useState<any>({ folder: "general", altText: "", caption: "" });
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [mediaUploadError, setMediaUploadError] = useState("");
  const [settings, setSettings] = useState<any>({});
  const [settingsMsg, setSettingsMsg] = useState("");
  const [logoUploading, setLogoUploading] = useState(false);

  useEffect(() => {
    const u = getUser();
    const token = getToken();
    if (!token || !u) {
      router.push("/login?redirect=/admin");
      return;
    }
    if (!["super_admin", "admin"].includes(u.roleName)) {
      router.push("/customer");
      return;
    }
    setCurrentUser(u);
    loadOverview();
  }, []);

  const flash = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(""), 3500);
  };

  const loadOverview = async () => {
    try {
      const res = await apiFetch("/admin/dashboard");
      setStats(res.stats || {});
      setStatusBreakdown(res.statusBreakdown || []);
      setRecentRequests(res.recentRequests || []);
      setRecentInquiries(res.recentInquiries || []);
      setNotifications(res.unreadNotifications || []);
    } catch (e: any) {
      if (e?.isAuthError) return;
      flash(e?.message || "Failed to load dashboard overview.");
    }
  };

  const loadRequests = async () => {
    const res = await apiFetch("/custom-trip-requests");
    setRequests(res.data || []);
  };

  const loadDestinations = async () => {
    const res = await apiFetch("/destinations?includeDrafts=true");
    setDestinations(res.data || []);
  };

  const loadPackages = async () => {
    const [pRes, dRes] = await Promise.all([
      apiFetch("/tour-packages?includeDrafts=true"),
      apiFetch("/destinations?includeDrafts=true"),
    ]);
    setPackages(pRes.data || []);
    setDestinations(dRes.data || []);
  };

  const loadServices = async () => {
    const res = await apiFetch("/services?includeDrafts=true");
    setServices(res.data || []);
  };

  const loadBlog = async () => {
    const res = await apiFetch("/blog?includeDrafts=true");
    setBlogPosts(res.data || []);
  };

  const loadGallery = async () => {
    const res = await apiFetch("/gallery?includeHidden=true");
    setGallery(res.data || []);
  };

  const loadFaqs = async () => {
    const res = await apiFetch("/faqs?all=true");
    setFaqs(res.data || []);
  };

  const loadHomepage = async () => {
    const res = await apiFetch("/admin/homepage");
    setHomepageSections(res.data || []);
  };

  const loadAbout = async () => {
    const res = await apiFetch("/admin/about");
    const data = res.data || {};
    setAbout({ ...data, imagesText: toLines(data.images), imageCaptionsText: toLines(data.imageCaptions) });
  };

  const loadInquiries = async () => {
    const res = await apiFetch("/contact");
    setInquiries(res.data || []);
  };

  const loadUsers = async () => {
    const res = await apiFetch("/users");
    setUsers(res.data || []);
  };

  const loadReviews = async () => {
    const res = await apiFetch("/reviews?all=true");
    setReviews(res.data || []);
  };

  const loadMedia = async () => {
    const res = await apiFetch("/media");
    setMedia(res.data || []);
    if (res.storageProvider) setMediaStorageProvider(res.storageProvider);
  };

  const loadSettings = async () => {
    const res = await apiFetch("/admin/settings");
    const saved = res.data || {};
    setSettings({
      ...saved,
      headerNavLinks: Array.isArray(saved.headerNavLinks) ? saved.headerNavLinks : [],
      footerJourneyLinks: Array.isArray(saved.footerJourneyLinks) ? saved.footerJourneyLinks : [],
      footerDestinationLinks: Array.isArray(saved.footerDestinationLinks) ? saved.footerDestinationLinks : [],
      footerPolicyLinks: Array.isArray(saved.footerPolicyLinks) ? saved.footerPolicyLinks : [],
    });
  };

  const switchTab = async (tab: string) => {
    setActiveTab(tab);
    try {
      if (tab === "overview") await loadOverview();
      else if (tab === "requests") await loadRequests();
      else if (tab === "destinations") await loadDestinations();
      else if (tab === "packages") await loadPackages();
      else if (tab === "services") await loadServices();
      else if (tab === "blog") await loadBlog();
      else if (tab === "gallery") await loadGallery();
      else if (tab === "faqs") await loadFaqs();
      else if (tab === "homepage") await loadHomepage();
      else if (tab === "about") await loadAbout();
      else if (tab === "inquiries") await loadInquiries();
      else if (tab === "users") await loadUsers();
      else if (tab === "reviews") await loadReviews();
      else if (tab === "media") await loadMedia();
      else if (tab === "settings") await loadSettings();
    } catch (e: any) {
      if (e?.isAuthError) return;
      flash(e?.message || "Failed to load tab data.");
    }
  };

  // ---------------- Destinations ----------------
  const editDestination = (d: any) =>
    setDestForm({
      ...d,
      galleryText: toLines(d.gallery),
      galleryCaptionsText: toLines(d.galleryCaptions),
      activitiesText: toCsv(d.activities),
    });

  const saveDestination = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: any = {
        ...destForm,
        gallery: fromLines(destForm.galleryText),
        galleryCaptions: fromLines(destForm.galleryCaptionsText),
        activities: fromCsv(destForm.activitiesText),
      };
      delete payload.galleryText;
      delete payload.galleryCaptionsText;
      delete payload.activitiesText;
      delete payload._id;
      delete payload.__v;
      delete payload.createdAt;
      delete payload.updatedAt;
      if (destForm._id) {
        await apiFetch(`/destinations/${destForm._id}`, { method: "PUT", body: JSON.stringify(payload) });
      } else {
        await apiFetch("/destinations", { method: "POST", body: JSON.stringify(payload) });
      }
      await revalidateSite();
      setDestForm(emptyDest());
      await loadDestinations();
      flash("Destination saved.");
    } catch (err: any) {
      alert(err.message || "Failed to save destination");
    }
  };

  const deleteDestination = async (id: string) => {
    if (!confirm("Delete destination?")) return;
    await apiFetch(`/destinations/${id}`, { method: "DELETE" });
    await revalidateSite();
    loadDestinations();
  };

  // ---------------- Tour packages ----------------
  const editPackage = (p: any) =>
    setPkgForm({
      ...p,
      destinationId: p.destinationId?._id || p.destinationId || "",
      additionalImagesText: toLines(p.additionalImages),
      additionalImageCaptionsText: toLines(p.additionalImageCaptions),
      includedServicesText: toCsv(p.includedServices),
      excludedServicesText: toCsv(p.excludedServices),
    });

  const savePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: any = {
        ...pkgForm,
        additionalImages: fromLines(pkgForm.additionalImagesText),
        additionalImageCaptions: fromLines(pkgForm.additionalImageCaptionsText),
        includedServices: fromCsv(pkgForm.includedServicesText),
        excludedServices: fromCsv(pkgForm.excludedServicesText),
        startingPrice: Number(pkgForm.startingPrice) || 0,
        durationDays: Number(pkgForm.durationDays) || 1,
        discountedPrice: pkgForm.discountedPrice === "" ? undefined : Number(pkgForm.discountedPrice),
      };
      delete payload.additionalImagesText;
      delete payload.additionalImageCaptionsText;
      delete payload.includedServicesText;
      delete payload.excludedServicesText;
      delete payload._id;
      delete payload.__v;
      delete payload.createdAt;
      delete payload.updatedAt;
      if (pkgForm._id) {
        await apiFetch(`/tour-packages/${pkgForm._id}`, { method: "PUT", body: JSON.stringify(payload) });
      } else {
        await apiFetch("/tour-packages", { method: "POST", body: JSON.stringify(payload) });
      }
      await revalidateSite();
      setPkgForm(emptyPkg());
      await loadPackages();
      flash("Tour package saved.");
    } catch (err: any) {
      alert(err.message || "Failed to save tour package");
    }
  };

  const deletePackage = async (id: string) => {
    if (!confirm("Delete tour package?")) return;
    await apiFetch(`/tour-packages/${id}`, { method: "DELETE" });
    await revalidateSite();
    loadPackages();
  };

  // ---------------- Services ----------------
  const saveService = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: any = {
        ...svcForm,
        price: svcForm.price === "" ? undefined : Number(svcForm.price),
      };
      delete payload._id;
      delete payload.__v;
      delete payload.createdAt;
      delete payload.updatedAt;
      if (svcForm._id) {
        await apiFetch(`/services/${svcForm._id}`, { method: "PUT", body: JSON.stringify(payload) });
      } else {
        await apiFetch("/services", { method: "POST", body: JSON.stringify(payload) });
      }
      await revalidateSite();
      setSvcForm(emptySvc());
      await loadServices();
      flash("Service saved.");
    } catch (err: any) {
      alert(err.message || "Failed to save service");
    }
  };

  const deleteService = async (id: string) => {
    if (!confirm("Delete service?")) return;
    await apiFetch(`/services/${id}`, { method: "DELETE" });
    await revalidateSite();
    loadServices();
  };

  // ---------------- Blog ----------------
  const editBlog = (b: any) => setBlogForm({ ...b, tagsText: toCsv(b.tags) });

  const saveBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: any = { ...blogForm, tags: fromCsv(blogForm.tagsText) };
      delete payload.tagsText;
      if (blogForm._id) {
        await apiFetch(`/blog/${blogForm._id}`, { method: "PUT", body: JSON.stringify(payload) });
      } else {
        await apiFetch("/blog", { method: "POST", body: JSON.stringify(payload) });
      }
      await revalidateSite();
      setBlogForm(emptyBlog());
      await loadBlog();
      flash("Blog post saved.");
    } catch (err: any) {
      alert(err.message || "Failed to save blog post");
    }
  };

  const deleteBlog = async (id: string) => {
    if (!confirm("Delete blog post?")) return;
    await apiFetch(`/blog/${id}`, { method: "DELETE" });
    await revalidateSite();
    loadBlog();
  };

  // ---------------- Gallery ----------------
  const saveGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (galleryForm._id) {
        await apiFetch(`/gallery/${galleryForm._id}`, { method: "PUT", body: JSON.stringify(galleryForm) });
      } else {
        await apiFetch("/gallery", { method: "POST", body: JSON.stringify(galleryForm) });
      }
      await revalidateSite();
      setGalleryForm(emptyGallery());
      await loadGallery();
      flash("Gallery item saved.");
    } catch (err: any) {
      alert(err.message || "Failed to save gallery item");
    }
  };

  const deleteGallery = async (id: string) => {
    if (!confirm("Delete gallery item?")) return;
    await apiFetch(`/gallery/${id}`, { method: "DELETE" });
    await revalidateSite();
    loadGallery();
  };

  // ---------------- FAQs ----------------
  const saveFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (faqForm._id) {
        await apiFetch(`/faqs/${faqForm._id}`, { method: "PUT", body: JSON.stringify(faqForm) });
      } else {
        await apiFetch("/faqs", { method: "POST", body: JSON.stringify(faqForm) });
      }
      await revalidateSite();
      setFaqForm(emptyFaq());
      await loadFaqs();
      flash("FAQ saved.");
    } catch (err: any) {
      alert(err.message || "Failed to save FAQ");
    }
  };

  const deleteFaq = async (id: string) => {
    if (!confirm("Delete FAQ?")) return;
    await apiFetch(`/faqs/${id}`, { method: "DELETE" });
    await revalidateSite();
    loadFaqs();
  };

  // ---------------- Homepage ----------------
  const saveHomepage = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (homepageForm._id) {
        await apiFetch(`/admin/homepage/${homepageForm._id}`, { method: "PUT", body: JSON.stringify(homepageForm) });
      } else {
        await apiFetch("/admin/homepage", { method: "POST", body: JSON.stringify(homepageForm) });
      }
      await revalidateSite();
      setHomepageForm(emptyHomepage());
      await loadHomepage();
      flash("Homepage section saved.");
    } catch (err: any) {
      alert(err.message || "Failed to save homepage section");
    }
  };

  const deleteHomepage = async (id: string) => {
    if (!confirm("Delete homepage section?")) return;
    await apiFetch(`/admin/homepage/${id}`, { method: "DELETE" });
    await revalidateSite();
    loadHomepage();
  };

  // ---------------- About ----------------
  const saveAbout = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: any = {
        ...about,
        images: fromLines(about.imagesText),
        imageCaptions: fromLines(about.imageCaptionsText),
      };
      delete payload.imagesText;
      delete payload.imageCaptionsText;
      delete payload._id;
      await apiFetch("/admin/about", { method: "PUT", body: JSON.stringify(payload) });
      await revalidateSite();
      setAboutMsg("✓ About content saved!");
      setTimeout(() => setAboutMsg(""), 3000);
    } catch (err: any) {
      alert(err.message || "Failed to save about content");
    }
  };

  // ---------------- Users ----------------
  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/users", { method: "POST", body: JSON.stringify({ ...userForm, roleName: "customer" }) });
      setUserForm({ fullName: "", email: "", password: "" });
      await loadUsers();
      flash("Customer account created.");
    } catch (err: any) {
      alert(err.message || "Failed to create customer");
    }
  };

  const toggleUser = async (u: any) => {
    await apiFetch(`/users/${u._id}`, { method: "PUT", body: JSON.stringify({ isActive: !u.isActive }) });
    loadUsers();
  };

  // ---------------- Media ----------------
  const uploadMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaFile || mediaUploading) return;
    setMediaUploading(true);
    setMediaUploadError("");
    try {
      const optimized = await prepareImageForUpload(mediaFile, {
        maxDimension: mediaForm.folder === "branding" ? 600 : 1920,
      });
      const fd = new FormData();
      fd.append("file", optimized);
      fd.append("folder", mediaForm.folder || "general");
      fd.append("altText", mediaForm.altText || "");
      fd.append("caption", mediaForm.caption || "");
      const result = await apiFetch<{ data?: any; storageProvider?: string; cloudinaryWarning?: string }>("/media/upload", { method: "POST", body: fd });
      setMediaFile(null);
      setMediaForm({ folder: "general", altText: "", caption: "" });
      await loadMedia();
      flash(result.cloudinaryWarning ? result.cloudinaryWarning : "Image uploaded to Cloudinary.");
    } catch (err: any) {
      setMediaUploadError(err.message || "Upload failed. Please try again.");
    } finally {
      setMediaUploading(false);
    }
  };

  const migrateMediaToCloudinary = async () => {
    if (!confirm("Move all legacy and external content images to Cloudinary? This can take a moment.")) return;
    setMediaMigrating(true);
    try {
      const res = await apiFetch<{ message?: string; data?: { migratedMedia?: number; migratedExternal?: number; failed?: number; remainingExternal?: number } }>("/media/migrate-to-cloudinary", { method: "POST" });
      await loadMedia();
      await revalidateSite();
      const d = res.data || {};
      flash(
        `${res.message || "Migration complete."}${d.failed ? ` ${d.failed} failed.` : ""}${d.remainingExternal ? ` ${d.remainingExternal} external image(s) remain — run again.` : ""}`
      );
    } catch (err: any) {
      alert(err.message || "Migration failed.");
    }
    setMediaMigrating(false);
  };

  const saveMediaMeta = async (m: any) => {
    await apiFetch(`/media/${m._id}`, {
      method: "PUT",
      body: JSON.stringify({ altText: m.altText || "", caption: m.caption || "" }),
    });
    flash("Media details saved.");
  };

  const deleteMedia = async (id: string) => {
    if (!confirm("Delete this media file?")) return;
    try {
      await apiFetch(`/media/${id}`, { method: "DELETE" });
      loadMedia();
    } catch (err: any) {
      alert(err.message || "Delete failed");
    }
  };

  // ---------------- Reviews / requests ----------------
  const moderateReview = async (id: string, status: string) => {
    await apiFetch(`/reviews/${id}`, { method: "PATCH", body: JSON.stringify({ status, isVerifiedTestimonial: status === "approved" }) });
    await revalidateSite();
    loadReviews();
  };

  const updateRequestStatus = async (id: string, status: string) => {
    await apiFetch(`/custom-trip-requests/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
    loadRequests();
  };

  const uploadLogo = async (file: File) => {
    setLogoUploading(true);
    try {
      const optimized = await prepareImageForUpload(file, { maxDimension: 600, maxBytes: 350 * 1024 });
      const fd = new FormData();
      fd.append("file", optimized);
      fd.append("folder", "branding");
      fd.append("altText", `${settings.companyName || "Company"} logo`);
      const res = await apiFetch<{ data: { url: string }; storageProvider?: string; cloudinaryWarning?: string }>("/media/upload", { method: "POST", body: fd });
      setSettings((prev: any) => ({ ...prev, logoUrl: res.data.url }));
      flash(res.cloudinaryWarning ? res.cloudinaryWarning : "Logo uploaded to Cloudinary. Click Save All Settings to publish it.");
    } catch (err: any) {
      alert(err.message || "Logo upload failed.");
    }
    setLogoUploading(false);
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ data: any }>("/admin/settings", { method: "PUT", body: JSON.stringify(settings) });
      if (res?.data) setSettings(res.data);
      await revalidateSite();
      setSettingsMsg("✓ Settings saved live!");
      setTimeout(() => setSettingsMsg(""), 3000);
    } catch (err: any) {
      alert(err.message || "Failed to save settings");
    }
  };

  const navItems = [
    { id: "overview", label: "📊 Overview" },
    { id: "requests", label: "🗺️ Trip Requests" },
    { id: "destinations", label: "📍 Destinations" },
    { id: "packages", label: "🎒 Tour Packages" },
    { id: "services", label: "🚐 Travel Services" },
    { id: "blog", label: "📝 Blog Posts" },
    { id: "gallery", label: "🖼️ Gallery" },
    { id: "faqs", label: "❓ FAQs" },
    { id: "homepage", label: "🏠 Homepage Sections" },
    { id: "about", label: "ℹ️ About Page" },
    { id: "inquiries", label: "✉️ Inquiries" },
    { id: "users", label: "👥 Customers" },
    { id: "reviews", label: "⭐ Reviews" },
    { id: "media", label: "🗂️ Media Library" },
    { id: "settings", label: "⚙️ Company Settings" },
  ];

  const input = "p-3 border border-gray-200 rounded-xl text-sm w-full";
  const label = "text-xs font-semibold text-gray-700 block mb-1";

  return (
    <div className="min-h-screen bg-[#f4f6fa] flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-[#1a3a5c] text-white p-5 flex flex-col justify-between shrink-0">
        <div>
          <div className="pb-4 mb-4 border-b border-white/10">
            <span className="font-serif font-bold text-lg block">{settings.companyName || "Admin"}</span>
            <span className="text-xs text-[#c9a84c] uppercase font-semibold">Admin CMS</span>
          </div>
          <nav className="space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => switchTab(item.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  activeTab === item.id ? "bg-white/15 text-[#c9a84c]" : "text-white/80 hover:bg-white/5"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="pt-6 border-t border-white/10 space-y-2">
          <button onClick={() => router.push("/profile")} className="w-full text-left px-3.5 py-2 text-xs text-white/70 hover:text-white">
            👤 My Profile
          </button>
          <button onClick={() => router.push("/")} className="w-full text-left px-3.5 py-2 text-xs text-white/70 hover:text-white">
            🌐 View Public Site
          </button>
          <button
            onClick={() => {
              clearAuth();
              router.push("/login");
            }}
            className="w-full text-left px-3.5 py-2 text-xs text-rose-400 hover:text-rose-300"
          >
            🚪 Logout
          </button>
        </div>
      </aside>

      {/* Main Panel */}
      <main className="flex-1 p-6 md:p-10 overflow-y-auto">
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-8 flex justify-between items-center">
          <h2 className="font-serif text-xl font-bold text-[#1a3a5c] capitalize">{activeTab.replace("-", " ")} Management</h2>
          <span className="text-xs text-gray-500">
            Signed in as <strong>{currentUser?.fullName}</strong> ({currentUser?.email})
          </span>
        </div>

        {msg && <div className="mb-6 text-sm font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-3">{msg}</div>}

        {/* 1. OVERVIEW */}
        {activeTab === "overview" && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {[
                ["Total Customers", stats.totalCustomers || 0],
                ["Registered Users", stats.totalRegisteredUsers || 0],
                ["Destinations", stats.totalDestinations || 0],
                ["Tour Packages", stats.totalPublishedPackages || 0],
                ["Active Services", stats.totalActiveServices || 0],
                ["Trip Requests", stats.totalTripRequests || 0],
                ["Pending Requests", stats.pendingTripRequests || 0],
                ["Confirmed Bookings", stats.confirmedBookings || 0],
              ].map(([lbl, val], i) => (
                <div key={i} className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
                  <div className="text-3xl font-bold font-serif text-[#1a3a5c]">{String(val)}</div>
                  <div className="text-xs font-semibold text-gray-400 uppercase mt-1">{lbl}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">Trip Requests by Status</h3>
                <div className="space-y-3">
                  {statusBreakdown.map((s) => (
                    <div key={s._id} className="flex justify-between items-center text-sm border-b border-gray-50 pb-2">
                      <span className="text-gray-700 font-medium">{s._id}</span>
                      <span className="bg-blue-50 text-[#1a3a5c] px-3 py-0.5 rounded-full text-xs font-bold">{s.count}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">Recent Notifications</h3>
                <div className="space-y-2.5">
                  {notifications.slice(0, 5).map((n) => (
                    <div key={n._id} className="p-3 bg-[#faf8f4] rounded-xl text-xs border border-gray-100">
                      <div className="font-bold text-[#1a3a5c]">{n.title}</div>
                      <div className="text-gray-600 mt-0.5">{n.message}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. TRIP REQUESTS */}
        {activeTab === "requests" && (
          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
            <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">Custom Trip Requests</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-xs text-gray-400 uppercase">
                    <th className="py-3 px-4">Ref #</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Destinations</th>
                    <th className="py-3 px-4">Dates</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((r) => (
                    <tr key={r._id} className="border-b border-gray-50 hover:bg-gray-50/50">
                      <td className="py-3 px-4 font-bold text-[#1a3a5c]">{r.referenceNumber}</td>
                      <td className="py-3 px-4">
                        {r.contactSnapshot?.fullName}
                        <br />
                        <span className="text-xs text-gray-400">{r.contactSnapshot?.email}</span>
                      </td>
                      <td className="py-3 px-4">{(r.destinationNames || []).join(", ")}</td>
                      <td className="py-3 px-4">
                        {formatDate(r.startDate)} ({r.days}d)
                      </td>
                      <td className="py-3 px-4">
                        <select value={r.status} onChange={(e) => updateRequestStatus(r._id, e.target.value)} className="bg-blue-50 text-blue-700 text-xs px-2.5 py-1 rounded-full font-semibold border border-blue-100">
                          {["Draft", "Pending", "Under Review", "Quotation Prepared", "Awaiting Customer Approval", "Confirmed", "Assigned", "In Progress", "Completed", "Rejected", "Cancelled"].map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. DESTINATIONS */}
        {activeTab === "destinations" && (
          <div className="space-y-8">
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">{destForm._id ? "Edit Destination" : "Add Destination"}</h3>
              <form onSubmit={saveDestination} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={label}>Name *</label>
                  <input value={destForm.name} onChange={(e) => setDestForm({ ...destForm, name: e.target.value })} required className={input} />
                </div>
                <div>
                  <label className={label}>Slug (optional)</label>
                  <input value={destForm.slug || ""} onChange={(e) => setDestForm({ ...destForm, slug: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Region</label>
                  <input value={destForm.region || ""} onChange={(e) => setDestForm({ ...destForm, region: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Location</label>
                  <input value={destForm.location || ""} onChange={(e) => setDestForm({ ...destForm, location: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Best Season</label>
                  <input value={destForm.bestSeason || ""} onChange={(e) => setDestForm({ ...destForm, bestSeason: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Altitude</label>
                  <input value={destForm.altitude || ""} onChange={(e) => setDestForm({ ...destForm, altitude: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Difficulty</label>
                  <select value={destForm.difficulty || ""} onChange={(e) => setDestForm({ ...destForm, difficulty: e.target.value })} className={input}>
                    {["Easy", "Moderate", "Strenuous", "All Levels", ""].map((d) => (
                      <option key={d} value={d}>
                        {d || "Not specified"}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={label}>Permits Required</label>
                  <input value={destForm.permitsRequired || ""} onChange={(e) => setDestForm({ ...destForm, permitsRequired: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Status</label>
                  <select value={destForm.status} onChange={(e) => setDestForm({ ...destForm, status: e.target.value })} className={input}>
                    {["draft", "pending_review", "approved", "published", "rejected", "archived", "scheduled"].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <label className="flex items-center gap-2 text-sm text-gray-700">
                    <input type="checkbox" checked={Boolean(destForm.isFeatured)} onChange={(e) => setDestForm({ ...destForm, isFeatured: e.target.checked })} />
                    Featured destination
                  </label>
                </div>
                <AdminImageInput label="Featured Image" value={destForm.featuredImage || ""} onChange={(value) => setDestForm({ ...destForm, featuredImage: value })} folder="destinations" />
                <div>
                  <label className={label}>Featured Image Caption</label>
                  <input value={destForm.featuredImageCaption || ""} onChange={(e) => setDestForm({ ...destForm, featuredImageCaption: e.target.value })} className={input} />
                </div>
                <AdminImageInput label="Gallery Images" value={destForm.galleryText || ""} onChange={(value) => setDestForm({ ...destForm, galleryText: value })} folder="destinations" multiple />
                <div>
                  <label className={label}>Gallery Captions (one per line, matching order)</label>
                  <textarea value={destForm.galleryCaptionsText || ""} onChange={(e) => setDestForm({ ...destForm, galleryCaptionsText: e.target.value })} rows={4} className={input} />
                </div>
                <div>
                  <label className={label}>Activities (comma separated)</label>
                  <input value={destForm.activitiesText || ""} onChange={(e) => setDestForm({ ...destForm, activitiesText: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Short Description *</label>
                  <textarea value={destForm.shortDescription} onChange={(e) => setDestForm({ ...destForm, shortDescription: e.target.value })} required rows={3} className={input} />
                </div>
                <div className="sm:col-span-2">
                  <label className={label}>Detailed Description</label>
                  <textarea value={destForm.detailedDescription || ""} onChange={(e) => setDestForm({ ...destForm, detailedDescription: e.target.value })} rows={4} className={input} />
                </div>
                <div className="sm:col-span-2">
                  <label className={label}>Travel Info</label>
                  <textarea value={destForm.travelInfo || ""} onChange={(e) => setDestForm({ ...destForm, travelInfo: e.target.value })} rows={3} className={input} />
                </div>
                <div className="sm:col-span-2 flex gap-3">
                  <button type="submit" className="btn-primary !text-sm">Save Destination</button>
                  <button type="button" onClick={() => setDestForm(emptyDest())} className="btn-blue !bg-gray-100 !text-gray-700 !text-sm">Clear</button>
                </div>
              </form>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">All Destinations ({destinations.length})</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {destinations.map((d) => (
                  <div key={d._id} className="p-4 rounded-xl border border-gray-100 flex justify-between items-start gap-3">
                    <div className="min-w-0">
                      <div className="font-bold text-[#1a3a5c] truncate">{d.name}</div>
                      <div className="text-xs text-gray-500">
                        {d.region} · {d.status}
                      </div>
                      {!d.featuredImage && !(d.gallery || []).length && (
                        <div className="mt-1 inline-flex text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700">
                          No image yet — upload one to show a photo on the site
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button onClick={() => editDestination(d)} className="text-xs text-blue-600 font-semibold hover:underline">Edit</button>
                      <button onClick={() => deleteDestination(d._id)} className="text-xs text-rose-600 font-semibold hover:underline">Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 4. TOUR PACKAGES */}
        {activeTab === "packages" && (
          <div className="space-y-8">
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">{pkgForm._id ? "Edit Tour Package" : "Add Tour Package"}</h3>
              <form onSubmit={savePackage} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className={label}>Title *</label>
                  <input value={pkgForm.title} onChange={(e) => setPkgForm({ ...pkgForm, title: e.target.value })} required className={input} />
                </div>
                <div>
                  <label className={label}>Destination</label>
                  <select value={pkgForm.destinationId || ""} onChange={(e) => setPkgForm({ ...pkgForm, destinationId: e.target.value })} className={input}>
                    <option value="">Select Destination...</option>
                    {destinations.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={label}>Duration *</label>
                  <input value={pkgForm.duration} onChange={(e) => setPkgForm({ ...pkgForm, duration: e.target.value })} required className={input} />
                </div>
                <div>
                  <label className={label}>Duration (days)</label>
                  <input type="number" value={pkgForm.durationDays} onChange={(e) => setPkgForm({ ...pkgForm, durationDays: Number(e.target.value) })} className={input} />
                </div>
                <div>
                  <label className={label}>Starting Price *</label>
                  <input type="number" value={pkgForm.startingPrice} onChange={(e) => setPkgForm({ ...pkgForm, startingPrice: Number(e.target.value) })} required className={input} />
                </div>
                <div>
                  <label className={label}>Discounted Price</label>
                  <input type="number" value={pkgForm.discountedPrice ?? ""} onChange={(e) => setPkgForm({ ...pkgForm, discountedPrice: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Currency</label>
                  <input value={pkgForm.currency} onChange={(e) => setPkgForm({ ...pkgForm, currency: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Category</label>
                  <input value={pkgForm.category || ""} onChange={(e) => setPkgForm({ ...pkgForm, category: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Difficulty</label>
                  <input value={pkgForm.difficulty || ""} onChange={(e) => setPkgForm({ ...pkgForm, difficulty: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Status</label>
                  <select value={pkgForm.status} onChange={(e) => setPkgForm({ ...pkgForm, status: e.target.value })} className={input}>
                    {["draft", "pending_review", "approved", "published", "rejected", "archived", "scheduled"].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end gap-4">
                  <label className="flex items-center gap-2 text-sm text-gray-700">
                    <input type="checkbox" checked={Boolean(pkgForm.isFeatured)} onChange={(e) => setPkgForm({ ...pkgForm, isFeatured: e.target.checked })} />
                    Featured
                  </label>
                  <label className="flex items-center gap-2 text-sm text-gray-700">
                    <input type="checkbox" checked={Boolean(pkgForm.isPopular)} onChange={(e) => setPkgForm({ ...pkgForm, isPopular: e.target.checked })} />
                    Popular
                  </label>
                </div>
                <AdminImageInput label="Main Image" value={pkgForm.mainImage || ""} onChange={(value) => setPkgForm({ ...pkgForm, mainImage: value })} folder="tour-packages" />
                <div>
                  <label className={label}>Main Image Caption</label>
                  <input value={pkgForm.mainImageCaption || ""} onChange={(e) => setPkgForm({ ...pkgForm, mainImageCaption: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Slug (optional)</label>
                  <input value={pkgForm.slug || ""} onChange={(e) => setPkgForm({ ...pkgForm, slug: e.target.value })} className={input} />
                </div>
                <AdminImageInput label="Additional Images" value={pkgForm.additionalImagesText || ""} onChange={(value) => setPkgForm({ ...pkgForm, additionalImagesText: value })} folder="tour-packages" multiple />
                <div>
                  <label className={label}>Additional Image Captions (one per line)</label>
                  <textarea value={pkgForm.additionalImageCaptionsText || ""} onChange={(e) => setPkgForm({ ...pkgForm, additionalImageCaptionsText: e.target.value })} rows={4} className={input} />
                </div>
                <div>
                  <label className={label}>Included Services (comma separated)</label>
                  <textarea value={pkgForm.includedServicesText || ""} onChange={(e) => setPkgForm({ ...pkgForm, includedServicesText: e.target.value })} rows={3} className={input} />
                </div>
                <div className="sm:col-span-2">
                  <label className={label}>Excluded Services (comma separated)</label>
                  <textarea value={pkgForm.excludedServicesText || ""} onChange={(e) => setPkgForm({ ...pkgForm, excludedServicesText: e.target.value })} rows={3} className={input} />
                </div>
                <div className="sm:col-span-3">
                  <label className={label}>Short Description *</label>
                  <textarea value={pkgForm.shortDescription} onChange={(e) => setPkgForm({ ...pkgForm, shortDescription: e.target.value })} required rows={2} className={input} />
                </div>
                <div className="sm:col-span-3">
                  <label className={label}>Full Description</label>
                  <textarea value={pkgForm.fullDescription || ""} onChange={(e) => setPkgForm({ ...pkgForm, fullDescription: e.target.value })} rows={4} className={input} />
                </div>
                <div className="sm:col-span-3 flex gap-3">
                  <button type="submit" className="btn-primary !text-sm">Save Tour Package</button>
                  <button type="button" onClick={() => setPkgForm(emptyPkg())} className="btn-blue !bg-gray-100 !text-gray-700 !text-sm">Clear</button>
                </div>
              </form>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">All Tour Packages ({packages.length})</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {packages.map((p) => (
                  <div key={p._id} className="p-4 rounded-xl border border-gray-100 flex justify-between items-start gap-3">
                    <div className="min-w-0">
                      <div className="font-bold text-[#1a3a5c] truncate">{p.title}</div>
                      <div className="text-xs text-gray-500">
                        {p.duration} · {p.currency} {p.startingPrice} · {p.status}
                      </div>
                      {!p.mainImage && !(p.additionalImages || []).length && (
                        <div className="mt-1 inline-flex text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700">
                          No image yet — the card uses its destination photo
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button onClick={() => editPackage(p)} className="text-xs text-blue-600 font-semibold hover:underline">Edit</button>
                      <button onClick={() => deletePackage(p._id)} className="text-xs text-rose-600 font-semibold hover:underline">Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 5. SERVICES */}
        {activeTab === "services" && (
          <div className="space-y-8">
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">{svcForm._id ? "Edit Travel Service" : "Add Travel Service"}</h3>
              <form onSubmit={saveService} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={label}>Service Name *</label>
                  <input value={svcForm.name} onChange={(e) => setSvcForm({ ...svcForm, name: e.target.value })} required className={input} />
                </div>
                <div>
                  <label className={label}>Category</label>
                  <input value={svcForm.category} onChange={(e) => setSvcForm({ ...svcForm, category: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Pricing Type</label>
                  <select value={svcForm.pricingType} onChange={(e) => setSvcForm({ ...svcForm, pricingType: e.target.value })} className={input}>
                    <option value="inquiry">Inquiry-based</option>
                    <option value="fixed">Fixed Price</option>
                  </select>
                </div>
                <div>
                  <label className={label}>Price</label>
                  <input type="number" value={svcForm.price ?? ""} onChange={(e) => setSvcForm({ ...svcForm, price: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Currency</label>
                  <input value={svcForm.currency} onChange={(e) => setSvcForm({ ...svcForm, currency: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Status</label>
                  <select value={svcForm.status} onChange={(e) => setSvcForm({ ...svcForm, status: e.target.value })} className={input}>
                    {["draft", "pending_review", "approved", "published", "rejected", "archived"].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <AdminImageInput label="Service Image" value={svcForm.image || ""} onChange={(value) => setSvcForm({ ...svcForm, image: value })} folder="services" />
                <div className="sm:col-span-2">
                  <label className={label}>Image Caption</label>
                  <input value={svcForm.imageCaption || ""} onChange={(e) => setSvcForm({ ...svcForm, imageCaption: e.target.value })} className={input} />
                </div>
                <div className="sm:col-span-3">
                  <label className={label}>Service Description *</label>
                  <textarea value={svcForm.description} onChange={(e) => setSvcForm({ ...svcForm, description: e.target.value })} required rows={3} className={input} />
                </div>
                <div className="sm:col-span-3 flex items-center gap-4">
                  <label className="flex items-center gap-2 text-sm text-gray-700">
                    <input type="checkbox" checked={Boolean(svcForm.availability)} onChange={(e) => setSvcForm({ ...svcForm, availability: e.target.checked })} />
                    Available
                  </label>
                  <button type="submit" className="btn-primary !text-sm">Save Service</button>
                  <button type="button" onClick={() => setSvcForm(emptySvc())} className="btn-blue !bg-gray-100 !text-gray-700 !text-sm">Clear</button>
                </div>
              </form>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">Services List ({services.length})</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {services.map((s) => (
                  <div key={s._id} className="p-4 rounded-xl border border-gray-100 flex justify-between items-start gap-3">
                    <div className="min-w-0">
                      <div className="font-bold text-[#1a3a5c] truncate">{s.name}</div>
                      <div className="text-xs text-gray-500">
                        {s.category} · {s.pricingType}
                      </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button onClick={() => setSvcForm(s)} className="text-xs text-blue-600 font-semibold hover:underline">Edit</button>
                      <button onClick={() => deleteService(s._id)} className="text-xs text-rose-600 font-semibold hover:underline">Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 6. BLOG */}
        {activeTab === "blog" && (
          <div className="space-y-8">
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">{blogForm._id ? "Edit Blog Post" : "Add Blog Post"}</h3>
              <form onSubmit={saveBlog} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={label}>Title *</label>
                  <input value={blogForm.title} onChange={(e) => setBlogForm({ ...blogForm, title: e.target.value })} required className={input} />
                </div>
                <div>
                  <label className={label}>Slug (optional)</label>
                  <input value={blogForm.slug || ""} onChange={(e) => setBlogForm({ ...blogForm, slug: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Category</label>
                  <input value={blogForm.categoryName || ""} onChange={(e) => setBlogForm({ ...blogForm, categoryName: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Status</label>
                  <select value={blogForm.status} onChange={(e) => setBlogForm({ ...blogForm, status: e.target.value })} className={input}>
                    <option value="draft">draft</option>
                    <option value="published">published</option>
                  </select>
                </div>
                <AdminImageInput label="Featured Image" value={blogForm.featuredImage || ""} onChange={(value) => setBlogForm({ ...blogForm, featuredImage: value })} folder="blog" />
                <div>
                  <label className={label}>Featured Image Caption</label>
                  <input value={blogForm.featuredImageCaption || ""} onChange={(e) => setBlogForm({ ...blogForm, featuredImageCaption: e.target.value })} className={input} />
                </div>
                <div className="sm:col-span-2">
                  <label className={label}>Tags (comma separated)</label>
                  <input value={blogForm.tagsText || ""} onChange={(e) => setBlogForm({ ...blogForm, tagsText: e.target.value })} className={input} />
                </div>
                <div className="sm:col-span-2">
                  <label className={label}>Excerpt</label>
                  <textarea value={blogForm.excerpt || ""} onChange={(e) => setBlogForm({ ...blogForm, excerpt: e.target.value })} rows={2} className={input} />
                </div>
                <div className="sm:col-span-2">
                  <label className={label}>Content *</label>
                  <textarea value={blogForm.content} onChange={(e) => setBlogForm({ ...blogForm, content: e.target.value })} required rows={8} className={input} />
                </div>
                <div className="sm:col-span-2 flex gap-3">
                  <button type="submit" className="btn-primary !text-sm">Save Blog Post</button>
                  <button type="button" onClick={() => setBlogForm(emptyBlog())} className="btn-blue !bg-gray-100 !text-gray-700 !text-sm">Clear</button>
                </div>
              </form>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">Blog Posts ({blogPosts.length})</h3>
              <div className="space-y-3">
                {blogPosts.map((b) => (
                  <div key={b._id} className="p-3 rounded-xl border border-gray-100 flex justify-between items-center gap-3 text-sm">
                    <div className="min-w-0">
                      <span className="font-bold text-[#1a3a5c]">{b.title}</span>
                      <span className="text-xs text-gray-500 ml-2">{b.status}</span>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button onClick={() => editBlog(b)} className="text-xs text-blue-600 font-semibold hover:underline">Edit</button>
                      <button onClick={() => deleteBlog(b._id)} className="text-xs text-rose-600 font-semibold hover:underline">Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 7. GALLERY */}
        {activeTab === "gallery" && (
          <div className="space-y-8">
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">{galleryForm._id ? "Edit Gallery Item" : "Add Gallery Item"}</h3>
              <form onSubmit={saveGallery} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={label}>Title *</label>
                  <input value={galleryForm.title} onChange={(e) => setGalleryForm({ ...galleryForm, title: e.target.value })} required className={input} />
                </div>
                <div>
                  <label className={label}>Category</label>
                  <input value={galleryForm.category || ""} onChange={(e) => setGalleryForm({ ...galleryForm, category: e.target.value })} className={input} />
                </div>
                <div className="sm:col-span-2">
                  <AdminImageInput label="Gallery Image or Video URL" value={galleryForm.url || ""} onChange={(value) => setGalleryForm({ ...galleryForm, url: value })} folder="gallery" required={galleryForm.mediaType === "image"} />
                </div>
                <div>
                  <label className={label}>Media Type</label>
                  <select value={galleryForm.mediaType} onChange={(e) => setGalleryForm({ ...galleryForm, mediaType: e.target.value })} className={input}>
                    <option value="image">Image</option>
                    <option value="video">Video</option>
                  </select>
                </div>
                <AdminImageInput label="Thumbnail Image (optional)" value={galleryForm.thumbnailUrl || ""} onChange={(value) => setGalleryForm({ ...galleryForm, thumbnailUrl: value })} folder="gallery" />
                <div className="sm:col-span-2">
                  <label className={label}>Picture Caption</label>
                  <input value={galleryForm.caption || ""} onChange={(e) => setGalleryForm({ ...galleryForm, caption: e.target.value })} className={input} />
                </div>
                <div className="sm:col-span-2">
                  <label className={label}>Description</label>
                  <textarea value={galleryForm.description || ""} onChange={(e) => setGalleryForm({ ...galleryForm, description: e.target.value })} rows={2} className={input} />
                </div>
                <div>
                  <label className={label}>Order</label>
                  <input type="number" value={galleryForm.order} onChange={(e) => setGalleryForm({ ...galleryForm, order: Number(e.target.value) })} className={input} />
                </div>
                <div className="flex items-end gap-4">
                  <label className="flex items-center gap-2 text-sm text-gray-700">
                    <input type="checkbox" checked={Boolean(galleryForm.isPublished)} onChange={(e) => setGalleryForm({ ...galleryForm, isPublished: e.target.checked })} />
                    Published
                  </label>
                  <button type="submit" className="btn-primary !text-sm">Save Item</button>
                  <button type="button" onClick={() => setGalleryForm(emptyGallery())} className="btn-blue !bg-gray-100 !text-gray-700 !text-sm">Clear</button>
                </div>
              </form>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">Gallery Items ({gallery.length})</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {gallery.map((g) => (
                  <div key={g._id} className="border border-gray-100 rounded-xl overflow-hidden p-2">
                    {g.mediaType === "video" ? (
                      <div className="w-full h-32 rounded-lg bg-slate-900 text-white flex items-center justify-center text-3xl">▶</div>
                    ) : (
                      <img src={mediaUrl(g.url)} alt={g.caption || g.title} className="w-full h-32 object-cover rounded-lg" />
                    )}
                    <div className="text-xs font-semibold text-[#1a3a5c] truncate mt-2">{g.title}</div>
                    {g.caption && <div className="text-[11px] text-gray-500 truncate">{g.caption}</div>}
                    <div className="flex gap-2 mt-2">
                      <button onClick={() => setGalleryForm({ ...g })} className="text-xs text-blue-600 font-semibold hover:underline">Edit</button>
                      <button onClick={() => deleteGallery(g._id)} className="text-xs text-rose-600 font-semibold hover:underline">Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 8. FAQS */}
        {activeTab === "faqs" && (
          <div className="space-y-8">
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">{faqForm._id ? "Edit FAQ" : "Add FAQ"}</h3>
              <form onSubmit={saveFaq} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className={label}>Question *</label>
                  <input value={faqForm.question} onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })} required className={input} />
                </div>
                <div>
                  <label className={label}>Category</label>
                  <input value={faqForm.category || ""} onChange={(e) => setFaqForm({ ...faqForm, category: e.target.value })} className={input} />
                </div>
                <div className="sm:col-span-3">
                  <label className={label}>Answer *</label>
                  <textarea value={faqForm.answer} onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })} required rows={3} className={input} />
                </div>
                <div>
                  <label className={label}>Order</label>
                  <input type="number" value={faqForm.order} onChange={(e) => setFaqForm({ ...faqForm, order: Number(e.target.value) })} className={input} />
                </div>
                <div className="sm:col-span-2 flex items-end gap-4">
                  <label className="flex items-center gap-2 text-sm text-gray-700">
                    <input type="checkbox" checked={Boolean(faqForm.isPublished)} onChange={(e) => setFaqForm({ ...faqForm, isPublished: e.target.checked })} />
                    Published
                  </label>
                  <button type="submit" className="btn-primary !text-sm">Save FAQ</button>
                  <button type="button" onClick={() => setFaqForm(emptyFaq())} className="btn-blue !bg-gray-100 !text-gray-700 !text-sm">Clear</button>
                </div>
              </form>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">FAQs ({faqs.length})</h3>
              <div className="space-y-3">
                {faqs.map((f) => (
                  <div key={f._id} className="p-3 rounded-xl border border-gray-100 flex justify-between items-center gap-3 text-sm">
                    <div className="min-w-0">
                      <span className="font-bold text-[#1a3a5c]">{f.question}</span>
                      <span className="text-xs text-gray-500 ml-2">{f.isPublished ? "published" : "hidden"}</span>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button onClick={() => setFaqForm({ ...f })} className="text-xs text-blue-600 font-semibold hover:underline">Edit</button>
                      <button onClick={() => deleteFaq(f._id)} className="text-xs text-rose-600 font-semibold hover:underline">Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 9. HOMEPAGE */}
        {activeTab === "homepage" && (
          <div className="space-y-8">
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">{homepageForm._id ? "Edit Homepage Section" : "Add Homepage Section"}</h3>
              <form onSubmit={saveHomepage} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={label}>Key *</label>
                  <input value={homepageForm.key} onChange={(e) => setHomepageForm({ ...homepageForm, key: e.target.value })} required className={input} />
                </div>
                <div>
                  <label className={label}>Section Type</label>
                  <select value={homepageForm.sectionType} onChange={(e) => setHomepageForm({ ...homepageForm, sectionType: e.target.value })} className={input}>
                    {["hero", "intro", "featured_destinations", "featured_tours", "popular_trips", "adventure", "services", "why_choose_us", "testimonials", "promo_banner", "seasonal_offers", "gallery_preview", "newsletter", "custom"].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={label}>Title *</label>
                  <input value={homepageForm.title} onChange={(e) => setHomepageForm({ ...homepageForm, title: e.target.value })} required className={input} />
                </div>
                <div>
                  <label className={label}>Subtitle</label>
                  <input value={homepageForm.subtitle || ""} onChange={(e) => setHomepageForm({ ...homepageForm, subtitle: e.target.value })} className={input} />
                </div>
                <div className="sm:col-span-2">
                  <label className={label}>Content</label>
                  <textarea value={homepageForm.content || ""} onChange={(e) => setHomepageForm({ ...homepageForm, content: e.target.value })} rows={3} className={input} />
                </div>
                <AdminImageInput label="Homepage Image" value={homepageForm.imageUrl || ""} onChange={(value) => setHomepageForm({ ...homepageForm, imageUrl: value })} folder="homepage" />
                <div>
                  <label className={label}>Image Caption</label>
                  <input value={homepageForm.imageCaption || ""} onChange={(e) => setHomepageForm({ ...homepageForm, imageCaption: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Button Text</label>
                  <input value={homepageForm.buttonText || ""} onChange={(e) => setHomepageForm({ ...homepageForm, buttonText: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Button Link</label>
                  <input value={homepageForm.buttonLink || ""} onChange={(e) => setHomepageForm({ ...homepageForm, buttonLink: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>Order</label>
                  <input type="number" value={homepageForm.order} onChange={(e) => setHomepageForm({ ...homepageForm, order: Number(e.target.value) })} className={input} />
                </div>
                <div className="flex items-end gap-4">
                  <label className="flex items-center gap-2 text-sm text-gray-700">
                    <input type="checkbox" checked={Boolean(homepageForm.isEnabled)} onChange={(e) => setHomepageForm({ ...homepageForm, isEnabled: e.target.checked })} />
                    Enabled
                  </label>
                  <button type="submit" className="btn-primary !text-sm">Save Section</button>
                  <button type="button" onClick={() => setHomepageForm(emptyHomepage())} className="btn-blue !bg-gray-100 !text-gray-700 !text-sm">Clear</button>
                </div>
              </form>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">Homepage Sections ({homepageSections.length})</h3>
              <div className="space-y-3">
                {homepageSections.map((s) => (
                  <div key={s._id} className="p-3 rounded-xl border border-gray-100 flex justify-between items-center gap-3 text-sm">
                    <div className="min-w-0">
                      <span className="font-bold text-[#1a3a5c]">{s.title}</span>
                      <span className="text-xs text-gray-500 ml-2">
                        {s.key} · {s.sectionType}
                      </span>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button onClick={() => setHomepageForm({ ...s })} className="text-xs text-blue-600 font-semibold hover:underline">Edit</button>
                      <button onClick={() => deleteHomepage(s._id)} className="text-xs text-rose-600 font-semibold hover:underline">Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 10. ABOUT */}
        {activeTab === "about" && (
          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm max-w-4xl">
            <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">About Page Content</h3>
            <form onSubmit={saveAbout} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={label}>Company Name *</label>
                <input value={about.companyName || ""} onChange={(e) => setAbout({ ...about, companyName: e.target.value })} required className={input} />
              </div>
              <div>
                <label className={label}>Registration Info</label>
                <input value={about.registrationInfo || ""} onChange={(e) => setAbout({ ...about, registrationInfo: e.target.value })} className={input} />
              </div>
              <div className="sm:col-span-2">
                <label className={label}>Introduction</label>
                <textarea value={about.introduction || ""} onChange={(e) => setAbout({ ...about, introduction: e.target.value })} rows={3} className={input} />
              </div>
              <div className="sm:col-span-2">
                <label className={label}>History</label>
                <textarea value={about.history || ""} onChange={(e) => setAbout({ ...about, history: e.target.value })} rows={3} className={input} />
              </div>
              <div>
                <label className={label}>Mission</label>
                <textarea value={about.mission || ""} onChange={(e) => setAbout({ ...about, mission: e.target.value })} rows={3} className={input} />
              </div>
              <div>
                <label className={label}>Vision</label>
                <textarea value={about.vision || ""} onChange={(e) => setAbout({ ...about, vision: e.target.value })} rows={3} className={input} />
              </div>
              <div className="sm:col-span-2">
                <label className={label}>Sustainability Commitments</label>
                <textarea value={about.sustainabilityCommitments || ""} onChange={(e) => setAbout({ ...about, sustainabilityCommitments: e.target.value })} rows={3} className={input} />
              </div>
              <AdminImageInput label="About Page Images" value={about.imagesText || ""} onChange={(value) => setAbout({ ...about, imagesText: value })} folder="about" multiple />
              <div>
                <label className={label}>Image Captions (one per line)</label>
                <textarea value={about.imageCaptionsText || ""} onChange={(e) => setAbout({ ...about, imageCaptionsText: e.target.value })} rows={4} className={input} />
              </div>
              <div className="sm:col-span-2 pt-2">
                <button type="submit" className="btn-primary !text-sm">Save About Content</button>
                {aboutMsg && <span className="ml-3 text-xs text-emerald-600 font-bold">{aboutMsg}</span>}
              </div>
            </form>
          </div>
        )}

        {/* 11. INQUIRIES */}
        {activeTab === "inquiries" && (
          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
            <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">Contact Inquiries ({inquiries.length})</h3>
            <div className="space-y-4">
              {inquiries.map((inq) => (
                <div key={inq._id} className="p-4 rounded-xl border border-gray-100 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-[#1a3a5c]">
                      {inq.name} ({inq.email})
                    </span>
                    <span className="text-xs bg-gray-100 px-2 py-0.5 rounded-full">{inq.status}</span>
                  </div>
                  <div className="text-xs font-semibold text-gray-500">Subject: {inq.subject}</div>
                  <div className="text-sm text-gray-700">{inq.message}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 12. USERS */}
        {activeTab === "users" && (
          <div className="space-y-8">
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-1">Add Customer</h3>
              <p className="text-xs text-gray-500 mb-4">Administrator access is configured only through ADMIN_EMAIL in the environment.</p>
              <form onSubmit={createUser} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input value={userForm.fullName} onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })} placeholder="Full Name *" required className={input} />
                <input value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} type="email" placeholder="Email *" required className={input} />
                <input value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} type="password" placeholder="Password *" required minLength={8} className={input} />
                <div className="sm:col-span-3">
                  <button type="submit" className="btn-primary !text-sm">Create Customer Account</button>
                </div>
              </form>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">Customers ({users.length})</h3>
              <div className="space-y-3">
                {users.map((u) => (
                  <div key={u._id} className="p-3 rounded-xl border border-gray-100 flex justify-between items-center text-sm">
                    <div>
                      <span className="font-bold text-[#1a3a5c]">{u.fullName}</span> ({u.email})
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="bg-blue-50 text-blue-800 text-xs px-2.5 py-0.5 rounded-full font-bold uppercase">{u.roleName}</span>
                      <button onClick={() => toggleUser(u)} className="text-xs font-semibold text-blue-600 hover:underline">
                        {u.isActive ? "Deactivate" : "Activate"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 13. REVIEWS */}
        {activeTab === "reviews" && (
          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
            <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">Customer Reviews Moderation</h3>
            <div className="space-y-4">
              {reviews.map((r) => (
                <div key={r._id} className="p-4 rounded-xl border border-gray-100 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-[#1a3a5c]">
                      {r.customerName} ({r.customerCountry || "Global"})
                    </span>
                    <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold uppercase ${r.status === "approved" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{r.status}</span>
                  </div>
                  <div className="text-[#c9a84c]">{"★".repeat(r.rating || 5)}</div>
                  <p className="text-sm text-gray-700 italic">&ldquo;{r.comment}&rdquo;</p>
                  <div className="flex gap-2 pt-2">
                    <button onClick={() => moderateReview(r._id, "approved")} className="btn-primary !text-xs !py-1 !px-3">Approve</button>
                    <button onClick={() => moderateReview(r._id, "rejected")} className="btn-blue !bg-rose-50 !text-rose-700 !text-xs !py-1 !px-3 hover:!bg-rose-100">Reject</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 14. MEDIA */}
        {activeTab === "media" && (
          <div className="space-y-8">
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h3 className="font-serif font-bold text-lg text-[#1a3a5c]">Upload Image</h3>
                <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${mediaStorageProvider === "cloudinary" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
                  Storage: {mediaStorageProvider === "cloudinary" ? "Cloudinary CDN" : "MongoDB Atlas"}
                </span>
              </div>
              <form onSubmit={uploadMedia} className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={mediaUploading} onChange={(e) => { setMediaFile(e.target.files?.[0] || null); setMediaUploadError(""); }} className="sm:col-span-2 text-sm" />
                <input value={mediaForm.folder} onChange={(e) => setMediaForm({ ...mediaForm, folder: e.target.value })} placeholder="Folder" className={input} />
                <input value={mediaForm.altText} onChange={(e) => setMediaForm({ ...mediaForm, altText: e.target.value })} placeholder="Alt text" className={input} />
                <input value={mediaForm.caption} onChange={(e) => setMediaForm({ ...mediaForm, caption: e.target.value })} placeholder="Picture caption" className="sm:col-span-3 p-3 border border-gray-200 rounded-xl text-sm w-full" />
                <div>
                  <button type="submit" disabled={!mediaFile || mediaUploading} className="btn-primary !text-sm w-full disabled:opacity-50 disabled:cursor-not-allowed">
                    {mediaUploading ? "Uploading…" : "Upload to Cloudinary"}
                  </button>
                </div>
              </form>
              {mediaUploadError && <p role="alert" className="mt-3 text-sm text-rose-600">{mediaUploadError}</p>}
              <div className="mt-4 pt-4 border-t border-gray-100 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={migrateMediaToCloudinary}
                  disabled={mediaMigrating || mediaStorageProvider !== "cloudinary"}
                  className="btn-blue !text-xs !py-2 !px-3 disabled:opacity-50"
                >
                  {mediaMigrating ? "Migrating…" : "Migrate existing images to Cloudinary"}
                </button>
                <span className="text-xs text-gray-500">
                  Moves the logo and destination, tour, service, blog, gallery, and homepage images from MongoDB or external hosting to Cloudinary.
                </span>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">Media Library ({media.length})</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {media.map((m) => (
                  <div key={m._id} className="border border-gray-100 rounded-xl overflow-hidden p-2 space-y-2">
                    <img src={mediaUrl(m.url)} alt={m.altText || "Upload"} className="w-full h-32 object-cover rounded-lg" />
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs text-gray-500 truncate">{m.originalName || m.filename}</div>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${m.storageProvider === "cloudinary" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
                        {m.storageProvider === "cloudinary" ? "Cloudinary" : "MongoDB"}
                      </span>
                    </div>
                    <input
                      value={m.altText || ""}
                      onChange={(e) => setMedia(media.map((x) => (x._id === m._id ? { ...x, altText: e.target.value } : x)))}
                      placeholder="Alt text"
                      className="w-full p-2 border border-gray-200 rounded-lg text-xs"
                    />
                    <input
                      value={m.caption || ""}
                      onChange={(e) => setMedia(media.map((x) => (x._id === m._id ? { ...x, caption: e.target.value } : x)))}
                      placeholder="Picture caption"
                      className="w-full p-2 border border-gray-200 rounded-lg text-xs"
                    />
                    <div className="flex gap-2">
                      <button onClick={() => saveMediaMeta(m)} className="text-xs text-blue-600 font-semibold hover:underline">Save</button>
                      <button onClick={() => deleteMedia(m._id)} className="text-xs text-rose-600 font-semibold hover:underline">Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 15. SETTINGS */}
        {activeTab === "settings" && (
          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm max-w-3xl">
            <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mb-4">Company & Platform Settings</h3>
            <form onSubmit={saveSettings} className="space-y-4">
              <div>
                <label className={label}>Company Logo</label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 border border-gray-200 rounded-xl bg-[#faf8f4]">
                  <div className="w-24 h-24 rounded-xl border border-gray-200 bg-white flex items-center justify-center overflow-hidden shrink-0">
                    {settings.logoUrl ? (
                      <img src={mediaUrl(settings.logoUrl)} alt="Company logo preview" className="w-full h-full object-contain p-2" />
                    ) : (
                      <span className="text-3xl">🏔</span>
                    )}
                  </div>
                  <div className="flex-1 space-y-2 min-w-0">
                    <input
                      value={settings.logoUrl || ""}
                      onChange={(e) => setSettings({ ...settings, logoUrl: e.target.value })}
                      placeholder="Logo image URL (uploaded to Cloudinary)"
                      className={input}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <label className={`btn-blue !text-xs !py-2 !px-3 cursor-pointer ${logoUploading ? "opacity-60 pointer-events-none" : ""}`}>
                        {logoUploading ? "Uploading…" : "Upload Logo"}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) uploadLogo(file);
                            e.target.value = "";
                          }}
                        />
                      </label>
                      {settings.logoUrl && (
                        <button type="button" onClick={() => setSettings({ ...settings, logoUrl: "" })} className="text-xs font-semibold text-rose-600 hover:underline">
                          Remove logo
                        </button>
                      )}
                      <span className="text-[11px] text-gray-500">PNG, JPG or WebP. Transparent background recommended.</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="p-4 border border-gray-200 rounded-xl bg-[#faf8f4]">
                <AdminImageInput
                  label="Default card image"
                  value={settings.defaultCardImageUrl || ""}
                  onChange={(value) => setSettings({ ...settings, defaultCardImageUrl: value })}
                  folder="homepage"
                />
                <p className="text-[11px] text-gray-500 mt-2">
                  Used on homepage tour and destination cards when that item has no photo of its own. Upload one landscape photo here to make every card show a picture.
                </p>
              </div>
              <div>
                <label className={label}>Company Name</label>
                <input value={settings.companyName || ""} onChange={(e) => setSettings({ ...settings, companyName: e.target.value })} className={input} />
              </div>
              <div>
                <label className={label}>Tagline</label>
                <input value={settings.tagline || ""} onChange={(e) => setSettings({ ...settings, tagline: e.target.value })} className={input} />
              </div>
              <div className="p-4 border border-gray-200 rounded-xl bg-[#faf8f4] space-y-3">
                <div>
                  <h4 className="font-serif font-bold text-base text-[#1a3a5c]">Header navigation</h4>
                  <p className="text-[11px] text-gray-500 mt-0.5">Change the menu labels and page paths. Turn off Show to hide a link.</p>
                </div>
                <AdminLinkListEditor
                  label="Navigation links"
                  links={settings.headerNavLinks || []}
                  showEnabled
                  onChange={(headerNavLinks) => setSettings({ ...settings, headerNavLinks })}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-gray-200">
                  <div>
                    <label className={label}>Sign-in button label</label>
                    <input value={settings.headerLoginLabel || ""} onChange={(e) => setSettings({ ...settings, headerLoginLabel: e.target.value })} className={input} placeholder="Sign In" />
                  </div>
                  <div>
                    <label className={label}>Mobile sign-in label</label>
                    <input value={settings.headerMobileAuthLabel || ""} onChange={(e) => setSettings({ ...settings, headerMobileAuthLabel: e.target.value })} className={input} placeholder="Sign In / Register" />
                  </div>
                  <div>
                    <label className={label}>Profile link label</label>
                    <input value={settings.headerProfileLabel || ""} onChange={(e) => setSettings({ ...settings, headerProfileLabel: e.target.value })} className={input} placeholder="Profile" />
                  </div>
                  <div>
                    <label className={label}>Account nav label</label>
                    <input value={settings.headerAccountLabel || ""} onChange={(e) => setSettings({ ...settings, headerAccountLabel: e.target.value })} className={input} placeholder="Account" />
                  </div>
                  <div>
                    <label className={label}>Portal button label</label>
                    <input value={settings.headerPortalLabel || ""} onChange={(e) => setSettings({ ...settings, headerPortalLabel: e.target.value })} className={input} placeholder="Portal" />
                  </div>
                  <div>
                    <label className={label}>Desktop sign-out label</label>
                    <input value={settings.headerLogoutLabel || ""} onChange={(e) => setSettings({ ...settings, headerLogoutLabel: e.target.value })} className={input} placeholder="Sign Out" />
                  </div>
                  <div>
                    <label className={label}>Mobile sign-out label</label>
                    <input value={settings.headerMobileLogoutLabel || ""} onChange={(e) => setSettings({ ...settings, headerMobileLogoutLabel: e.target.value })} className={input} placeholder="Sign Out" />
                  </div>
                </div>
                <p className="text-[11px] text-gray-500">Leave any header label blank to hide that control on the public site.</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={label}>Phone</label>
                  <input value={settings.phone || ""} onChange={(e) => setSettings({ ...settings, phone: e.target.value })} className={input} />
                </div>
                <div>
                  <label className={label}>WhatsApp Number (digits)</label>
                  <input value={settings.whatsapp || ""} onChange={(e) => setSettings({ ...settings, whatsapp: e.target.value })} className={input} />
                </div>
              </div>
              <div>
                <label className={label}>Official Email</label>
                <input value={settings.email || ""} onChange={(e) => setSettings({ ...settings, email: e.target.value })} className={input} />
              </div>
              <div>
                <label className={label}>Office Address</label>
                <input value={settings.officeAddress || ""} onChange={(e) => setSettings({ ...settings, officeAddress: e.target.value })} className={input} />
                <p className="mt-1 text-[11px] text-gray-500">
                  The Contact page map and Open in Maps link automatically update from this address.
                </p>
              </div>
              <div>
                <label className={label}>Google Maps Embed URL (optional override)</label>
                <input
                  value={settings.googleMapsEmbedUrl || ""}
                  onChange={(e) => setSettings({ ...settings, googleMapsEmbedUrl: e.target.value })}
                  className={input}
                  placeholder="Leave blank to auto-generate from Office Address"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={label}>License Authority</label>
                  <input
                    value={settings.licenseAuthority || ""}
                    onChange={(e) => setSettings({ ...settings, licenseAuthority: e.target.value })}
                    className={input}
                    placeholder="e.g. Government of Pakistan"
                  />
                </div>
                <div>
                  <label className={label}>License Number</label>
                  <input
                    value={settings.licenseNumber || ""}
                    onChange={(e) => setSettings({ ...settings, licenseNumber: e.target.value })}
                    className={input}
                    placeholder="e.g. DTS-1482"
                  />
                </div>
              </div>
              <p className="-mt-1 text-[11px] text-gray-500">
                Shown in the site footer and the homepage license badge.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={label}>Instagram URL</label>
                  <input type="url" value={settings.socialLinks?.instagram || ""} onChange={(e) => setSettings({ ...settings, socialLinks: { ...settings.socialLinks, instagram: e.target.value } })} className={input} placeholder="Instagram profile link" />
                </div>
                <div>
                  <label className={label}>Facebook URL</label>
                  <input type="url" value={settings.socialLinks?.facebook || ""} onChange={(e) => setSettings({ ...settings, socialLinks: { ...settings.socialLinks, facebook: e.target.value } })} className={input} placeholder="Facebook page link" />
                </div>
                <div>
                  <label className={label}>YouTube URL</label>
                  <input type="url" value={settings.socialLinks?.youtube || ""} onChange={(e) => setSettings({ ...settings, socialLinks: { ...settings.socialLinks, youtube: e.target.value } })} className={input} placeholder="YouTube channel link" />
                </div>
                <div>
                  <label className={label}>TripAdvisor URL</label>
                  <input type="url" value={settings.socialLinks?.tripadvisor || ""} onChange={(e) => setSettings({ ...settings, socialLinks: { ...settings.socialLinks, tripadvisor: e.target.value } })} className={input} placeholder="TripAdvisor page link" />
                </div>
                <div>
                  <label className={label}>LinkedIn URL</label>
                  <input type="url" value={settings.socialLinks?.linkedin || ""} onChange={(e) => setSettings({ ...settings, socialLinks: { ...settings.socialLinks, linkedin: e.target.value } })} className={input} placeholder="LinkedIn page link" />
                </div>
              </div>
              <div>
                <label className={label}>Footer Description</label>
                <textarea value={settings.footerDescription || ""} onChange={(e) => setSettings({ ...settings, footerDescription: e.target.value })} rows={3} className={input} />
              </div>
              <div className="p-4 border border-gray-200 rounded-xl bg-[#faf8f4] space-y-4">
                <div>
                  <h4 className="font-serif font-bold text-base text-[#1a3a5c]">Footer layout and links</h4>
                  <p className="text-[11px] text-gray-500 mt-0.5">Edit section headings and the links shown at the bottom of every page. The latest tours and destinations appear automatically, followed by any custom links you add.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div><label className={label}>Journeys heading</label><input value={settings.footerJourneyTitle || ""} onChange={(e) => setSettings({ ...settings, footerJourneyTitle: e.target.value })} className={input} /></div>
                  <div><label className={label}>Destinations heading</label><input value={settings.footerDestinationTitle || ""} onChange={(e) => setSettings({ ...settings, footerDestinationTitle: e.target.value })} className={input} /></div>
                  <div><label className={label}>Contact heading</label><input value={settings.footerContactTitle || ""} onChange={(e) => setSettings({ ...settings, footerContactTitle: e.target.value })} className={input} /></div>
                </div>
                <AdminLinkListEditor label="Custom journey links" links={settings.footerJourneyLinks || []} onChange={(footerJourneyLinks) => setSettings({ ...settings, footerJourneyLinks })} />
                <AdminLinkListEditor label="Custom destination links" links={settings.footerDestinationLinks || []} onChange={(footerDestinationLinks) => setSettings({ ...settings, footerDestinationLinks })} />
                <AdminLinkListEditor label="Policy links" links={settings.footerPolicyLinks || []} onChange={(footerPolicyLinks) => setSettings({ ...settings, footerPolicyLinks })} />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div><label className={label}>Social icons label</label><input value={settings.footerFollowLabel || ""} onChange={(e) => setSettings({ ...settings, footerFollowLabel: e.target.value })} className={input} placeholder="Follow:" /></div>
                  <div><label className={label}>License label</label><input value={settings.footerLicenseLabel || ""} onChange={(e) => setSettings({ ...settings, footerLicenseLabel: e.target.value })} className={input} placeholder="License #" /></div>
                </div>
                <div><label className={label}>Copyright line</label><input value={settings.footerCopyright || ""} onChange={(e) => setSettings({ ...settings, footerCopyright: e.target.value })} className={input} placeholder="Shown exactly as entered. Leave blank to hide." /></div>
              </div>
              <div>
                <label className={label}>Footer Newsletter Title</label>
                <input value={settings.newsletterTitle || ""} onChange={(e) => setSettings({ ...settings, newsletterTitle: e.target.value })} className={input} placeholder="Leave blank to hide the newsletter banner" />
              </div>
              <div>
                <label className={label}>Footer Newsletter Description</label>
                <textarea value={settings.newsletterDescription || ""} onChange={(e) => setSettings({ ...settings, newsletterDescription: e.target.value })} rows={2} className={input} placeholder="Shown under the newsletter title" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><label className={label}>Newsletter email placeholder</label><input value={settings.newsletterPlaceholder || ""} onChange={(e) => setSettings({ ...settings, newsletterPlaceholder: e.target.value })} className={input} /></div>
                <div><label className={label}>Newsletter button label</label><input value={settings.newsletterButtonLabel || ""} onChange={(e) => setSettings({ ...settings, newsletterButtonLabel: e.target.value })} className={input} /></div>
                <div><label className={label}>Newsletter success title</label><input value={settings.newsletterSuccessTitle || ""} onChange={(e) => setSettings({ ...settings, newsletterSuccessTitle: e.target.value })} className={input} /></div>
                <div><label className={label}>Newsletter success message</label><input value={settings.newsletterSuccessMessage || ""} onChange={(e) => setSettings({ ...settings, newsletterSuccessMessage: e.target.value })} className={input} /></div>
              </div>
              <div className="pt-2">
                <h4 className="font-serif font-bold text-base text-[#1a3a5c]">Legal & Policy Pages</h4>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  These texts power the public Terms, Privacy, Cancellation, Safety, and Visa pages.
                </p>
              </div>
              <div>
                <label className={label}>Terms of Service</label>
                <textarea value={settings.termsContent || ""} onChange={(e) => setSettings({ ...settings, termsContent: e.target.value })} rows={4} className={input} placeholder="Write your booking terms here..." />
              </div>
              <div>
                <label className={label}>Privacy Policy</label>
                <textarea value={settings.privacyContent || ""} onChange={(e) => setSettings({ ...settings, privacyContent: e.target.value })} rows={4} className={input} placeholder="Write your privacy policy here..." />
              </div>
              <div>
                <label className={label}>Cancellation Policy</label>
                <textarea value={settings.cancellationContent || ""} onChange={(e) => setSettings({ ...settings, cancellationContent: e.target.value })} rows={4} className={input} placeholder="Write your cancellation policy here..." />
              </div>
              <div>
                <label className={label}>Safety Information</label>
                <textarea value={settings.safetyInfo || ""} onChange={(e) => setSettings({ ...settings, safetyInfo: e.target.value })} rows={4} className={input} placeholder="Write your safety information here..." />
              </div>
              <div>
                <label className={label}>Visa Information</label>
                <textarea value={settings.visaInfo || ""} onChange={(e) => setSettings({ ...settings, visaInfo: e.target.value })} rows={4} className={input} placeholder="Write your visa information here..." />
              </div>
              <div className="pt-2">
                <button type="submit" className="btn-primary !text-sm">Save All Settings</button>
                {settingsMsg && <span className="ml-3 text-xs text-emerald-600 font-bold">{settingsMsg}</span>}
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
