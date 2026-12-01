const crypto = require('crypto');

function parseCloudinaryUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const match = rawUrl.trim().match(/^cloudinary:\/\/([^:]+):([^@]+)@([^/]+)$/i);
  if (!match) return null;
  return {
    apiKey: decodeURIComponent(match[1]),
    apiSecret: decodeURIComponent(match[2]),
    cloudName: decodeURIComponent(match[3]),
  };
}

function getCloudinaryConfig() {
  const fromUrl = parseCloudinaryUrl(process.env.CLOUDINARY_URL);
  const cloudName = String(process.env.CLOUDINARY_CLOUD_NAME || fromUrl?.cloudName || '').trim();
  const apiKey = String(process.env.CLOUDINARY_API_KEY || fromUrl?.apiKey || '').trim();
  const apiSecret = String(process.env.CLOUDINARY_API_SECRET || fromUrl?.apiSecret || '').trim();
  if (!cloudName || !apiKey || !apiSecret) return null;
  return { cloudName, apiKey, apiSecret };
}

function isCloudinaryConfigured() {
  return Boolean(getCloudinaryConfig());
}

function signCloudinaryParams(params, apiSecret) {
  const toSign = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto.createHash('sha1').update(`${toSign}${apiSecret}`).digest('hex');
}

async function uploadToCloudinary(buffer, { folder = 'general', mimeType = 'image/jpeg', filename = 'upload.jpg' } = {}) {
  const cfg = getCloudinaryConfig();
  if (!cfg) {
    throw new Error('Cloudinary is not configured.');
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const cleanFolder = `silk-route-trails/${String(folder || 'general').replace(/[^a-zA-Z0-9/_-]/g, '') || 'general'}`;
  const signature = signCloudinaryParams({ folder: cleanFolder, timestamp }, cfg.apiSecret);

  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mimeType }), filename);
  form.append('api_key', cfg.apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', cleanFolder);
  form.append('signature', signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok || !payload.secure_url) {
    throw new Error(payload?.error?.message || `Cloudinary upload failed (${res.status})`);
  }

  return {
    url: payload.secure_url,
    publicId: payload.public_id,
    bytes: payload.bytes,
    format: payload.format,
  };
}

function isCloudinaryUrl(url) {
  return /^https?:\/\/res\.cloudinary\.com\//i.test(String(url || '').trim());
}

/**
 * Downloads a remote image and stores it in Cloudinary so every content image
 * is served from the same CDN. Used by the admin "migrate images" action.
 */
async function uploadRemoteToCloudinary(remoteUrl, { folder = 'migrated', filename = 'image.jpg' } = {}) {
  const cfg = getCloudinaryConfig();
  if (!cfg) throw new Error('Cloudinary is not configured.');

  const url = String(remoteUrl || '').trim();
  if (!/^https?:\/\//i.test(url)) throw new Error('Only http(s) image URLs can be migrated.');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  let res;
  try {
    res = await fetch(url, { signal: controller.signal, redirect: 'follow' });
  } finally {
    clearTimeout(timeout);
  }
  if (!res.ok) throw new Error(`Could not download image (${res.status}).`);

  const contentType = String(res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!contentType.startsWith('image/')) throw new Error('Remote URL is not an image.');
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(contentType)) {
    throw new Error(`Unsupported image type: ${contentType}`);
  }

  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length > 10 * 1024 * 1024) throw new Error('Remote image is larger than 10MB.');

  const ext = contentType.split('/')[1].replace('jpeg', 'jpg');
  const safeName = String(filename || 'image').replace(/\.[^.]+$/, '') || 'image';

  return uploadToCloudinary(buffer, {
    folder,
    mimeType: contentType,
    filename: `${safeName}.${ext}`,
  });
}

async function deleteFromCloudinary(publicId) {
  const cfg = getCloudinaryConfig();
  if (!cfg || !publicId) return false;

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinaryParams({ public_id: publicId, timestamp }, cfg.apiSecret);

  const body = new URLSearchParams({
    public_id: publicId,
    api_key: cfg.apiKey,
    timestamp: String(timestamp),
    signature,
  });

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/destroy`, {
    method: 'POST',
    body,
  });
  return res.ok;
}

module.exports = {
  isCloudinaryConfigured,
  isCloudinaryUrl,
  uploadToCloudinary,
  uploadRemoteToCloudinary,
  deleteFromCloudinary,
};
