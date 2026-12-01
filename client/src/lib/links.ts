const LEGACY_LINKS: Record<string, string> = {
  "/index.html": "/",
  "/index.htm": "/",
  "/pages/index.html": "/",
  "/pages/index.htm": "/",
  "/pages/tours.html": "/tours",
  "/pages/destinations.html": "/destinations",
  "/pages/services.html": "/services",
  "/pages/blog.html": "/blog",
  "/pages/gallery.html": "/gallery",
  "/pages/about.html": "/about",
  "/pages/contact.html": "/contact",
  "/pages/plan-trip.html": "/plan-trip",
  "/pages/reviews.html": "/reviews",
  "/pages/login.html": "/login",
  "/pages/customer.html": "/customer",
  "/pages/staff.html": "/staff",
};

/**
 * Normalises legacy static-site links stored in CMS content to the routes used
 * by the current Next.js app. Unknown values are returned unchanged.
 */
export function siteLink(link?: string | null, fallback = "/"): string {
  const raw = String(link || "").trim();
  if (!raw) return fallback;

  if (LEGACY_LINKS[raw]) return LEGACY_LINKS[raw];

  const match = raw.match(/^(?:\/)?pages\/([a-z0-9-]+)\.html?$/i);
  if (match) {
    const slug = match[1].toLowerCase();
    return slug === "index" ? "/" : `/${slug}`;
  }

  if (/^index\.html?$/i.test(raw)) return "/";

  return raw;
}
