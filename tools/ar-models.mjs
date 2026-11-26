// AR-friendly copies of every product model, for Android Scene Viewer (and WebXR).
// Scene Viewer downloads the .glb itself and does not support meshopt, quantized meshes or WebP textures.
// For each product in server/src/media-manifest.json:
//   compressed .glb (local cache, or the published Blob file) -> no meshopt, no quantization,
//   JPEG textures (PNG when the texture is really see-through), max 1024 px -> validate -> Vercel Blob models/ar/<slug>.glb
// The compressed model stays in use for the normal 3D view; this only adds manifest[slug].arModel.
//
//   node ar-models.mjs                 # all products that have no AR model yet
//   node ar-models.mjs --force         # redo all
//   node ar-models.mjs slug1 slug2     # only these
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, prune } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import { put } from '@vercel/blob';
import sharp from 'sharp';
import { alphaMin } from './lib/alpha.mjs';
import dotenv from 'dotenv';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import validator from 'gltf-validator';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: join(ROOT, '.env.local'), quiet: true });
const GLB = join(ROOT, 'tools/.cache/glb');
const OUT = join(ROOT, 'tools/.cache/ar');
const MANIFEST = join(ROOT, 'server/src/media-manifest.json');
const MAX = 1024;
// Extensions Scene Viewer can't read (or that only describe compression), removed from the AR copy
const DROP = ['EXT_meshopt_compression', 'EXT_texture_webp', 'KHR_mesh_quantization', 'EXT_texture_avif', 'KHR_texture_basisu', 'KHR_draco_mesh_compression'];

const args = process.argv.slice(2);
const force = args.includes('--force');
const only = args.filter((a) => !a.startsWith('--'));
const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
const save = () => writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1));
mkdirSync(OUT, { recursive: true });

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

async function source(slug, url) {
  const local = join(GLB, `${slug}.glb`);
  if (existsSync(local)) return new Uint8Array(readFileSync(local));
  const r = await fetch(url);
  if (!r.ok) throw new Error(`download ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
}

async function convertTextures(doc) {
  for (const tex of doc.getRoot().listTextures()) {
    const img = Buffer.from(tex.getImage());
    const meta = await sharp(img).metadata();
    const see = (await alphaMin(img)) < 250;
    let s = sharp(img);
    if (Math.max(meta.width, meta.height) > MAX) s = s.resize(MAX, MAX, { fit: 'inside' });
    const out = see ? await s.png({ compressionLevel: 9 }).toBuffer() : await s.flatten({ background: '#ffffff' }).jpeg({ quality: 85, mozjpeg: true }).toBuffer();
    tex.setImage(new Uint8Array(out)).setMimeType(see ? 'image/png' : 'image/jpeg');
    const uri = tex.getURI();
    if (uri) tex.setURI(uri.replace(/\.\w+$/, see ? '.png' : '.jpg'));
  }
}

// KHR_texture_transform (texture tiling/offset) is not something to rely on in Scene Viewer: bake it into the UVs.
// Textures of a material are grouped by (UV set, transform). Each group gets its own baked UV set; Scene Viewer
// supports 2 UV sets, so with more groups the least visible maps are left out of the AR copy (fabric normal detail first).
const TEX_SLOTS = ['BaseColor', 'Normal', 'Occlusion', 'Emissive', 'MetallicRoughness'];
const DROP_ORDER = ['Normal', 'MetallicRoughness', 'Emissive', 'Occlusion'];
function bakeTextureTransforms(doc, dropped) {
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
      if (list.some((x) => x.slot === slot)) { mat[`set${slot}Texture`](null); dropped.push(`${mat.getName()}: ${slot}`); list = read(); }
    }
    const keys = groups();
    if (keys.length > 2) throw new Error(`material "${mat.getName()}": ${keys.length} texture tilings`);
    const prims = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).filter((p) => p.getMaterial() === mat);
    for (const prim of prims) {
      // compute every output UV set from the original ones first, then write them
      const outs = keys.map((k) => {
        const g = list.find((x) => x.key === k);
        // a transform may point at a UV set the mesh doesn't have; three.js then uses the texture's own set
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

async function validate(bytes) {
  const { issues, info } = await validator.validateBytes(bytes);
  return { issues, info };
}

const slugs = Object.keys(manifest).filter((s) => manifest[s].model && (only.length ? only.includes(s) : force || !manifest[s].arModel));
console.log(`AR models to make: ${slugs.length}`);
const failed = [];
for (const slug of slugs) {
  try {
    const doc = await io.readBinary(await source(slug, manifest[slug].model));
    await doc.transform(dequantize());
    // colour variants: AR shows the default look only, and variant-only materials can't have their UVs baked
    for (const ext of doc.getRoot().listExtensionsUsed()) if (ext.extensionName === 'KHR_materials_variants') ext.dispose();
    await doc.transform(prune());
    await convertTextures(doc);
    const dropped = [];
    bakeTextureTransforms(doc, dropped);
    for (const ext of doc.getRoot().listExtensionsUsed()) if (DROP.includes(ext.extensionName)) ext.dispose();
    await doc.transform(prune());
    const left = doc.getRoot().listExtensionsUsed().map((e) => e.extensionName);
    const bytes = await io.writeBinary(doc);
    const file = join(OUT, `${slug}.glb`);
    writeFileSync(file, bytes);
    const { issues, info } = await validate(bytes);
    if (info.extensionsRequired?.length) throw new Error('still requires ' + info.extensionsRequired.join(', '));
    const bad = info.resources.filter((r) => r.image && !/^image\/(jpeg|png)$/.test(r.mimeType));
    if (bad.length) throw new Error('non JPEG/PNG texture');
    if (issues.numErrors) throw new Error(`validator: ${issues.numErrors} error(s): ${issues.messages.filter((m) => m.severity === 0).slice(0, 2).map((m) => m.code).join(', ')}`);
    const blob = await put(`models/ar/${slug}.glb`, Buffer.from(bytes), {
      access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'model/gltf-binary', cacheControlMaxAge: 86400,
    });
    manifest[slug].arModel = blob.url;
    manifest[slug].arSize = bytes.length;
    save();
    console.log(`${slug}: ${(bytes.length / 1048576).toFixed(2)} MB${left.length ? ' · ext: ' + left.join(',') : ''}${issues.numWarnings ? ` · ${issues.numWarnings} warning(s)` : ''}${dropped.length ? ' · left out: ' + dropped.join(', ') : ''}`);
  } catch (err) {
    failed.push(slug);
    console.log(`${slug}: FAILED ${err.message}`);
  }
}
const all = Object.values(manifest).filter((m) => m.arSize);
console.log(`\nDone ${slugs.length - failed.length}/${slugs.length}${failed.length ? ' · failed: ' + failed.join(', ') : ''}`);
console.log(`AR models in manifest: ${all.length}, total ${(all.reduce((a, m) => a + m.arSize, 0) / 1048576).toFixed(1)} MB, largest ${(Math.max(...all.map((m) => m.arSize)) / 1048576).toFixed(2)} MB`);
