// Seller uploads: the file goes straight from the browser to Vercel Blob (with an upload token from /api/uploads),
// then the server turns it into the files the shop uses (WebP photo sizes, AR copy of a .glb).
// @vercel/blob/client is loaded only when a seller actually uploads something.
import { api } from './api.js';

const MB = 1024 * 1024;
export const MAX_PHOTOS = 5;
export const PHOTO_MAX = 5 * MB;
export const MODEL_MAX = 20 * MB;
const PHOTO_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const PHOTO_EXT = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export const fileSize = (n) => (n >= MB ? `${(n / MB).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const extOf = (name) => (name.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();

// Returns an error message, or '' when the file is fine
export function checkPhoto(file) {
  const type = PHOTO_TYPES[file.type] ? file.type : PHOTO_EXT[extOf(file.name)];
  if (!type) return `${file.name}: please choose a JPG, PNG or WebP photo`;
  if (file.size > PHOTO_MAX) return `${file.name} is ${fileSize(file.size)}. Photos can be up to 5 MB.`;
  return '';
}
export function checkModel(file) {
  if (extOf(file.name) !== 'glb') return `${file.name}: please choose a .glb 3D model`;
  if (file.size > MODEL_MAX) return `${file.name} is ${fileSize(file.size)}. 3D models can be up to 20 MB.`;
  return '';
}

function safeName(file, ext) {
  const base = file.name.replace(/\.[^.]+$/, '').normalize('NFKD').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return `${base || 'file'}.${ext}`;
}

// Upload to Blob; onProgress(0-100)
async function toBlob(file, { userId, ext, contentType, onProgress }) {
  const { upload } = await import('@vercel/blob/client');
  const token = localStorage.getItem('token');
  try {
    return await upload(`uploads/${userId}/raw/${safeName(file, ext)}`, file, {
      access: 'public',
      handleUploadUrl: '/api/uploads',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      contentType,
      multipart: file.size > 8 * MB, // bigger files go up in parallel parts, with retries
      onUploadProgress: ({ percentage }) => onProgress?.(percentage),
    });
  } catch (err) {
    throw new Error(/token/i.test(err.message) ? 'Upload was refused. Please log in again and retry.' : `Upload failed: ${err.message}`);
  }
}

// -> { photo, thumb } (1200 px and 600 px WebP)
export async function uploadPhoto(file, { userId, onProgress, onStage }) {
  const contentType = PHOTO_TYPES[file.type] ? file.type : PHOTO_EXT[extOf(file.name)];
  const blob = await toBlob(file, { userId, ext: PHOTO_TYPES[contentType], contentType, onProgress });
  onStage?.('processing', blob.url);
  return api('/uploads/photo', { method: 'POST', body: { url: blob.url } });
}

// -> { modelUrl, arModelUrl, warning }
export async function uploadModel(file, { userId, onProgress, onStage }) {
  const blob = await toBlob(file, { userId, ext: 'glb', contentType: 'model/gltf-binary', onProgress });
  onStage?.('processing', blob.url);
  return api('/uploads/model', { method: 'POST', body: { url: blob.url } });
}

// Deletes uploads that ended up unused (the server keeps any file a saved product still uses).
// keepalive lets it finish even when the seller is leaving the page.
export function discardUploads(urls) {
  const list = [...new Set(urls)].filter(Boolean);
  if (!list.length) return;
  const token = localStorage.getItem('token');
  fetch('/api/uploads', {
    method: 'DELETE',
    keepalive: true,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ urls: list.slice(0, 20) }),
  }).catch(() => {});
}
