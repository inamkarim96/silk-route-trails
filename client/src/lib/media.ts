// Media stored in MongoDB is served from `/api/media/:id/image` with a long
// immutable cache header. Older builds returned the bytes as a base64 string,
// so browsers may have cached a broken image for that exact URL. Appending a
// version forces a fresh request while leaving external image URLs untouched.
const MEDIA_VERSION = "2";

export function mediaUrl(url?: string | null): string {
  if (!url) return "";
  if (!url.startsWith("/api/media/")) return url;
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}v=${MEDIA_VERSION}`;
}
