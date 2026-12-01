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
  uploadToCloudinary,
  deleteFromCloudinary,
};
