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

/**
 * Resizes and compresses oversized images in the browser before uploading so
 * large photos stay well below serverless body limits and load fast on mobile.
 */
export async function prepareImageForUpload(
  file: File,
  options: { maxDimension?: number; maxBytes?: number; quality?: number } = {}
): Promise<File> {
  const { maxDimension = 1920, maxBytes = 900 * 1024, quality = 0.85 } = options;

  if (
    typeof window === "undefined" ||
    !file.type.startsWith("image/") ||
    file.type === "image/gif"
  ) {
    return file;
  }

  let objectUrl = "";
  try {
    objectUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read image"));
      el.src = objectUrl;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return file;

    const needsResize = width > maxDimension || height > maxDimension;
    const needsCompress = file.size > maxBytes;
    if (!needsResize && !needsCompress) return file;

    const scale = needsResize ? Math.min(maxDimension / width, maxDimension / height) : 1;
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Keep transparency for PNG/WebP, convert large PNGs to WebP for sharp compression
    const outputMime =
      file.type === "image/png" || file.type === "image/webp" ? "image/webp" : "image/jpeg";
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), outputMime, quality)
    );
    if (!blob) return file;

    if (!needsResize && blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    const ext = outputMime === "image/webp" ? "webp" : "jpg";
    return new File([blob], `${baseName}.${ext}`, {
      type: outputMime,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
