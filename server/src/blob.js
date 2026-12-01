// Vercel Blob helpers for seller uploads.
// Every file a seller uploads lives under uploads/<sellerId>/ in the Blob store:
//   uploads/<sellerId>/raw/...      originals sent straight from the browser (deleted after processing)
//   uploads/<sellerId>/p-*.webp     product photos (1200 px and 600 px)
//   uploads/<sellerId>/m-*.glb      3D models and their AR copies
// Only files under uploads/ are ever deleted by the website. The demo catalogue's files (models/, photos/) are never touched.
import { del, list } from '@vercel/blob';
import Product from './models/Product.js';

// The Blob store id is part of the read-write token (vercel_blob_rw_<storeId>_<secret>) and of every public URL
// (https://<storeId>.public.blob.vercel-storage.com/...), so URLs from other stores are rejected.
// If the token has another format, any public Blob host is accepted (paths are still checked per seller).
const BLOB_SUFFIX = '.public.blob.vercel-storage.com';
function hostOk(hostname) {
  const id = (process.env.BLOB_READ_WRITE_TOKEN || '').match(/^vercel_blob_rw_([a-z0-9]+)_/i)?.[1];
  return id ? hostname === `${id.toLowerCase()}${BLOB_SUFFIX}` : hostname.endsWith(BLOB_SUFFIX);
}

// Pathname inside our Blob store ("uploads/…"), or null when the URL is somewhere else
export function blobPath(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !hostOk(u.hostname)) return null;
    return decodeURIComponent(u.pathname.slice(1));
  } catch {
    return null;
  }
}

export const isUpload = (url) => (blobPath(url) || '').startsWith('uploads/');
// A processed file this seller uploaded (not a raw original)
export const isOwnUpload = (url, sellerId) => {
  const p = blobPath(url) || '';
  return p.startsWith(`uploads/${sellerId}/`) && !p.startsWith(`uploads/${sellerId}/raw/`);
};
export const isOwnRaw = (url, sellerId) => (blobPath(url) || '').startsWith(`uploads/${sellerId}/raw/`);

// Every file URL a product points to
export function productFiles(p) {
  const m = p.media || {};
  return [p.image, p.modelUrl, p.arModelUrl, p.iosModelUrl, m.photo, m.thumb, m.model, ...(m.gallery || []).flatMap((g) => [g.photo, g.thumb])].filter(Boolean);
}

// Deletes uploaded files that no product uses any more. Never throws: a failed delete only leaves a file behind.
export async function deleteUnused(urls) {
  const list = [...new Set(urls)].filter(isUpload);
  if (!list.length) return [];
  try {
    const fields = ['image', 'modelUrl', 'arModelUrl', 'iosModelUrl', 'media.photo', 'media.thumb', 'media.model', 'media.gallery.photo', 'media.gallery.thumb'];
    const used = await Product.find({ $or: fields.map((f) => ({ [f]: { $in: list } })) }).lean();
    const keep = new Set(used.flatMap(productFiles));
    const gone = list.filter((u) => !keep.has(u));
    if (gone.length) await del(gone);
    return gone;
  } catch (err) {
    console.error('Blob delete failed:', err.message);
    return [];
  }
}

// Safety net for uploads that were never saved with a product (tab closed, form abandoned, cleanup request lost):
// deletes this seller's uploaded files that are older than a day and that no product uses.
// Newer files are left alone, so a product form that is still open keeps its uploads.
const DAY = 24 * 60 * 60 * 1000;
export async function sweepOrphans(sellerId) {
  try {
    const { blobs } = await list({ prefix: `uploads/${sellerId}/`, limit: 1000 });
    const old = blobs.filter((b) => Date.now() - new Date(b.uploadedAt).getTime() > DAY).map((b) => b.url);
    for (let i = 0; i < old.length; i += 200) await deleteUnused(old.slice(i, i + 200));
  } catch (err) {
    console.error('Upload sweep failed:', err.message);
  }
}

// Downloads a file from our Blob store, refusing anything bigger than maxBytes
export async function download(url, maxBytes) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw Object.assign(new Error('The uploaded file could not be read, please upload it again'), { status: 400 });
  const size = Number(res.headers.get('content-length') || 0);
  if (size > maxBytes) throw Object.assign(new Error('File is too big'), { status: 413 });
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > maxBytes) throw Object.assign(new Error('File is too big'), { status: 413 });
  return buf;
}
