// Seller uploads (product photos and .glb models), sent straight from the browser to Vercel Blob.
//
// 1. POST /api/uploads          the browser's @vercel/blob upload() asks here for a short-lived upload token.
//                                Only logged-in sellers get one, only for uploads/<their id>/raw/<file>,
//                                and the token itself limits the file type and size.
// 2. The browser uploads the original file directly to Blob (Vercel functions can't receive bodies over 4.5 MB).
// 3. POST /api/uploads/photo    {url} -> 1200 px + 600 px WebP, original deleted     -> { photo, thumb }
//    POST /api/uploads/model    {url} -> checks the .glb, makes the AR copy           -> { modelUrl, arModelUrl, warning? }
// 4. The product form saves those URLs with the product (routes/products.js checks they belong to this seller).
//    DELETE /api/uploads {urls} removes files the seller uploaded but then removed before saving.
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { handleUpload } from '@vercel/blob/client';
import { put, rename, del } from '@vercel/blob';
import { requireAuth, requireSeller } from '../middleware/auth.js';
import { download, isOwnRaw, isOwnUpload, deleteUnused } from '../blob.js';

const router = Router();
router.use(requireAuth, requireSeller);

const MB = 1024 * 1024;
export const LIMITS = {
  photo: { types: ['image/jpeg', 'image/png', 'image/webp'], max: 5 * MB, ext: /\.(jpe?g|png|webp)$/i },
  model: { types: ['model/gltf-binary', 'application/octet-stream'], max: 20 * MB, ext: /\.glb$/i },
};
const kindOf = (pathname) => Object.keys(LIMITS).find((k) => LIMITS[k].ext.test(pathname));
const id = () => randomUUID().replace(/-/g, '').slice(0, 12);
const fail = (status, message) => Object.assign(new Error(message), { status });
const send = (res, err) => {
  if (err.status) return res.status(err.status).json({ message: err.message });
  console.error(err);
  res.status(500).json({ message: 'Upload processing failed, please try again' });
};

// A rejected original (too big, not a photo/model...) is deleted at once.
// The token's maximumSizeInBytes is not enforced by Blob for single-part uploads, so the size check here is the real one.
// Awaited: on Vercel, work left running after the response is sent may never finish.
const dropRaw = async (url, sellerId) => { if (isOwnRaw(url, sellerId)) await del(url).catch(() => {}); };

function needBlob(res) {
  if (process.env.BLOB_READ_WRITE_TOKEN) return false;
  res.status(500).json({ message: 'File uploads are not set up on the server (BLOB_READ_WRITE_TOKEN missing)' });
  return true;
}

// 1. Upload token
router.post('/', async (req, res) => {
  if (needBlob(res)) return;
  try {
    const result = await handleUpload({
      request: req,
      body: req.body,
      onBeforeGenerateToken: async (pathname) => {
        const prefix = `uploads/${req.user.id}/raw/`;
        const name = pathname.slice(prefix.length);
        if (!pathname.startsWith(prefix) || !/^[\w.-]{1,120}$/.test(name)) throw fail(400, 'Invalid upload path');
        const kind = kindOf(name);
        if (!kind) throw fail(400, 'Only JPG, PNG or WebP photos and .glb 3D models can be uploaded');
        return {
          allowedContentTypes: LIMITS[kind].types,
          maximumSizeInBytes: LIMITS[kind].max,
          addRandomSuffix: true,
          validUntil: Date.now() + 15 * 60 * 1000,
          // raw photos are deleted right after resizing; this also clears ones whose resize never ran
          ...(kind === 'photo' ? { ttlDays: 1 } : {}),
        };
      },
    });
    res.json(result);
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message || 'Upload not allowed' });
  }
});

// 3a. Photo: resize to WebP, delete the original
router.post('/photo', async (req, res) => {
  if (needBlob(res)) return;
  const { url } = req.body || {};
  try {
    if (!isOwnRaw(url, req.user.id) || !LIMITS.photo.ext.test(url)) throw fail(400, 'Unknown upload');
    const { makePhotoSizes } = await import('../media/process.js');
    const { photo, thumb } = await makePhotoSizes(await download(url, LIMITS.photo.max));
    const base = `uploads/${req.user.id}/p-${id()}`;
    const opts = { access: 'public', addRandomSuffix: false, contentType: 'image/webp', cacheControlMaxAge: 31536000 };
    const [big, small] = await Promise.all([put(`${base}-1200.webp`, photo, opts), put(`${base}-600.webp`, thumb, opts)]);
    await del(url).catch(() => {});
    res.json({ photo: big.url, thumb: small.url });
  } catch (err) {
    await dropRaw(url, req.user.id);
    send(res, err);
  }
});

// 3b. 3D model: check it opens, keep it as the 3D view model, add the AR copy
router.post('/model', async (req, res) => {
  if (needBlob(res)) return;
  const { url } = req.body || {};
  try {
    if (!isOwnRaw(url, req.user.id) || !LIMITS.model.ext.test(url)) throw fail(400, 'Unknown upload');
    const { readModel, makeArModel } = await import('../media/process.js');
    const buf = await download(url, LIMITS.model.max);
    const doc = await readModel(buf);
    const base = `uploads/${req.user.id}/m-${id()}`;
    const opts = { access: 'public', addRandomSuffix: false, contentType: 'model/gltf-binary', cacheControlMaxAge: 31536000 };
    const model = await rename(url, `${base}.glb`, opts);
    let arModelUrl = '', warning = '';
    try {
      const ar = await makeArModel(doc);
      arModelUrl = (await put(`${base}-ar.glb`, ar, opts)).url;
    } catch (err) {
      console.warn('AR copy failed:', err.message);
      warning = `The 3D view works, but the Android AR copy could not be made (${err.message}). AR will try the original model.`;
    }
    res.json({ modelUrl: model.url, arModelUrl, size: buf.length, warning });
  } catch (err) {
    await dropRaw(url, req.user.id);
    send(res, err);
  }
});

// 4. Remove the seller's own uploads that no product uses (e.g. a photo removed before saving)
router.delete('/', async (req, res) => {
  const urls = (Array.isArray(req.body?.urls) ? req.body.urls : []).slice(0, 20)
    .filter((u) => typeof u === 'string' && (isOwnUpload(u, req.user.id) || isOwnRaw(u, req.user.id)));
  const deleted = await deleteUnused(urls);
  res.json({ deleted: deleted.length });
});

export default router;
