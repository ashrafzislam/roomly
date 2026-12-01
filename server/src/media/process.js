// Server-side processing of seller uploads. Loaded only by the upload routes (it pulls in sharp and glTF-Transform).
//   makePhotoSizes(buffer)  phone photo -> 1200 px and 600 px WebP (EXIF rotation applied, metadata removed)
//   makeArModel(buffer)     any .glb -> AR-friendly .glb for Android Scene Viewer, like tools/ar-models.mjs:
//                           no meshopt/Draco/quantization, JPEG textures (PNG when see-through), max 1024 px
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, prune } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import draco3d from 'draco3dgltf';

sharp.cache(false);

// ---------- photos ----------
export async function makePhotoSizes(buf) {
  let meta;
  try {
    meta = await sharp(buf).metadata();
  } catch {
    throw Object.assign(new Error('This photo could not be opened. Please use a JPG, PNG or WebP photo.'), { status: 400 });
  }
  if (!['jpeg', 'png', 'webp'].includes(meta.format)) {
    throw Object.assign(new Error('Please use a JPG, PNG or WebP photo.'), { status: 400 });
  }
  const size = (px, quality) =>
    sharp(buf)
      .rotate() // phone photos store "turn me" in EXIF; bake it in
      .resize(px, px, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .webp({ quality, effort: 4 })
      .toBuffer();
  const [photo, thumb] = await Promise.all([size(1200, 82), size(600, 78)]);
  return { photo, thumb };
}

// ---------- 3D models ----------
let ioPromise;
function getIO() {
  ioPromise ??= (async () => {
    await MeshoptDecoder.ready;
    return new NodeIO()
      .registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'draco3d.decoder': await draco3d.createDecoderModule() });
  })();
  return ioPromise;
}

const MAX = 1024;
const DROP = ['EXT_meshopt_compression', 'EXT_texture_webp', 'KHR_mesh_quantization', 'EXT_texture_avif', 'KHR_texture_basisu', 'KHR_draco_mesh_compression'];

async function alphaMin(img) {
  const s = sharp(img);
  const { hasAlpha } = await s.metadata();
  if (!hasAlpha) return 255;
  const { channels } = await s.stats();
  return channels[channels.length - 1].min;
}

async function convertTextures(doc) {
  for (const tex of doc.getRoot().listTextures()) {
    const img = Buffer.from(tex.getImage());
    let meta;
    try {
      meta = await sharp(img).metadata();
    } catch {
      throw new Error(`texture "${tex.getName() || tex.getURI()}" uses a format that can't be converted (${tex.getMimeType()})`);
    }
    const see = (await alphaMin(img)) < 250;
    let s = sharp(img);
    if (Math.max(meta.width, meta.height) > MAX) s = s.resize(MAX, MAX, { fit: 'inside' });
    const out = see ? await s.png({ compressionLevel: 9 }).toBuffer() : await s.flatten({ background: '#ffffff' }).jpeg({ quality: 85, mozjpeg: true }).toBuffer();
    tex.setImage(new Uint8Array(out)).setMimeType(see ? 'image/png' : 'image/jpeg');
    const uri = tex.getURI();
    if (uri) tex.setURI(uri.replace(/\.\w+$/, see ? '.png' : '.jpg'));
  }
}

// Scene Viewer can't be relied on for KHR_texture_transform: bake it into the UVs (same as tools/ar-models.mjs).
const TEX_SLOTS = ['BaseColor', 'Normal', 'Occlusion', 'Emissive', 'MetallicRoughness'];
const DROP_ORDER = ['Normal', 'MetallicRoughness', 'Emissive', 'Occlusion'];
function bakeTextureTransforms(doc) {
  for (const mat of doc.getRoot().listMaterials()) {
    const read = () => TEX_SLOTS.filter((s) => mat[`get${s}Texture`]()).map((slot) => {
      const info = mat[`get${slot}TextureInfo`]();
      const t = info.getExtension('KHR_texture_transform');
      const uv = t?.getTexCoord() ?? info.getTexCoord();
      const m = t ? [...t.getOffset(), ...t.getScale(), t.getRotation()] : [0, 0, 1, 1, 0];
      return { slot, info, t, uv, m, key: uv + ':' + m.join(',') };
    });
    let list = read();
    if (!list.some((x) => x.t)) continue;
    const groups = () => [...new Set(list.map((x) => x.key))];
    for (const slot of DROP_ORDER) {
      if (groups().length <= 2) break;
      if (list.some((x) => x.slot === slot)) { mat[`set${slot}Texture`](null); list = read(); }
    }
    const keys = groups();
    if (keys.length > 2) throw new Error(`material "${mat.getName()}" has ${keys.length} texture tilings`);
    const prims = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).filter((p) => p.getMaterial() === mat);
    for (const prim of prims) {
      const outs = keys.map((k) => {
        const g = list.find((x) => x.key === k);
        const src = prim.getAttribute(`TEXCOORD_${g.uv}`) || prim.getAttribute(`TEXCOORD_${g.info.getTexCoord()}`) || prim.getAttribute('TEXCOORD_0');
        if (!src) return null;
        const [ox, oy, sx, sy, r] = g.m, c = Math.cos(r), s = Math.sin(r);
        const out = src.clone(), a = out.getArray();
        for (let i = 0; i < a.length; i += 2) {
          const u = a[i], v = a[i + 1];
          a[i] = c * sx * u + s * sy * v + ox;
          a[i + 1] = -s * sx * u + c * sy * v + oy;
        }
        return out.setArray(a);
      });
      for (let n = 0; n < 4; n++) if (prim.getAttribute(`TEXCOORD_${n}`)) prim.setAttribute(`TEXCOORD_${n}`, null);
      outs.forEach((out, n) => out && prim.setAttribute(`TEXCOORD_${n}`, out));
    }
    for (const x of list) { x.info.setTexCoord(keys.indexOf(x.key)); if (x.t) x.info.setExtension('KHR_texture_transform', null); }
  }
  for (const ext of doc.getRoot().listExtensionsUsed()) if (ext.extensionName === 'KHR_texture_transform') ext.dispose();
}

// Opens the .glb (throws a friendly 400 if it isn't a working glTF binary)
export async function readModel(buf) {
  if (buf.length < 20 || buf.toString('ascii', 0, 4) !== 'glTF') {
    throw Object.assign(new Error('This is not a .glb 3D model file.'), { status: 400 });
  }
  try {
    const io = await getIO();
    return await io.readBinary(new Uint8Array(buf));
  } catch (err) {
    throw Object.assign(new Error(`This .glb file could not be opened (${err.message.slice(0, 120)}).`), { status: 400 });
  }
}

// Returns the AR copy as a Buffer, or throws with the reason it couldn't be made
export async function makeArModel(doc) {
  await doc.transform(dequantize());
  for (const ext of doc.getRoot().listExtensionsUsed()) if (ext.extensionName === 'KHR_materials_variants') ext.dispose();
  await doc.transform(prune());
  await convertTextures(doc);
  bakeTextureTransforms(doc);
  for (const ext of doc.getRoot().listExtensionsUsed()) if (DROP.includes(ext.extensionName)) ext.dispose();
  await doc.transform(prune());
  const required = doc.getRoot().listExtensionsUsed().filter((e) => e.isRequired()).map((e) => e.extensionName);
  if (required.length) throw new Error('still requires ' + required.join(', '));
  if (doc.getRoot().listTextures().some((t) => !/^image\/(jpeg|png)$/.test(t.getMimeType()))) throw new Error('non JPEG/PNG texture');
  const io = await getIO();
  return Buffer.from(await io.writeBinary(doc));
}
