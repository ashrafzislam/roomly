// Fills Product.size { w, d, h } (cm) for "Will it fit?" and Compare.
//   1. Parse the existing text, e.g. "85 × 77 × 107 cm (W × D × H)".
//   2. No usable text: measure the 3D model's bounding box (glTF units are metres) and report it.
//   0. Demo catalogue products: use the model's measured box from media-manifest.json. (Their old text had
//      height and depth swapped: the pipeline stores glTF [x, y, z] = [W, H, D]; --fix-demo rewrites that text.)
// Only products without a size are changed (use --all to redo text-based ones). Safe to run again.
//   cd server && node scripts/sizes.js [--all] [--fix-demo] [--dry]
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import mongoose from 'mongoose';
import { getBounds } from '@gltf-transform/core';
import { connectDB } from '../src/db.js';
import Product from '../src/models/Product.js';
import { readModel } from '../src/media/process.js';
import { parseDimensions, formatDimensions } from '../src/size.js';

const ALL = process.argv.includes('--all');
const DRY = process.argv.includes('--dry');
const FIX_DEMO = process.argv.includes('--fix-demo');
const MANIFEST = JSON.parse(readFileSync(new URL('../src/media-manifest.json', import.meta.url), 'utf8'));

async function sizeFromModel(url) {
  if (!url) return null;
  const full = url.startsWith('http') ? url : `${process.env.SITE_URL || 'https://roomly-bd.vercel.app'}${url}`;
  const res = await fetch(full);
  if (!res.ok) throw new Error(`download ${res.status}`);
  const doc = await readModel(Buffer.from(await res.arrayBuffer()));
  const scene = doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0];
  const { min, max } = getBounds(scene);
  const cm = (i) => Math.round((max[i] - min[i]) * 1000) / 10; // metres -> cm, 1 decimal
  const [w, h, d] = [cm(0), cm(1), cm(2)]; // glTF: Y is up, so X = width, Z = depth, Y = height
  return w > 0 && d > 0 && h > 0 ? { w, d, h } : null;
}

await connectDB();
const filter = ALL || FIX_DEMO ? {} : { $or: [{ 'size.w': { $exists: false } }, { 'size.w': null }] };
const products = await Product.find(filter).select('name slug dimensions size media.model modelUrl');
let fromText = 0;
let demoFixed = 0;
const computed = [];
const failed = [];
for (const p of products) {
  if (p.size?.source === 'seller') continue; // the seller typed it: never overwrite
  const dims = p.slug && MANIFEST[p.slug]?.dims;
  if (dims && (FIX_DEMO || !p.size?.w)) {
    const size = { w: dims[0], d: dims[2], h: dims[1] };
    demoFixed++;
    if (!DRY) await Product.updateOne({ _id: p._id }, { size: { ...size, source: 'model' }, dimensions: formatDimensions(size) });
    continue;
  }
  let size = parseDimensions(p.dimensions);
  let source = 'text';
  if (!size) {
    try {
      size = await sizeFromModel(p.media?.model || p.modelUrl);
      source = 'model';
    } catch (err) {
      failed.push(`${p.name}: ${err.message}`);
      continue;
    }
  }
  if (!size) { failed.push(`${p.name}: no dimensions and no 3D model`); continue; }
  if (source === 'model') computed.push(`${p.name}: ${formatDimensions(size)}`);
  else fromText++;
  if (!DRY) {
    await Product.updateOne({ _id: p._id }, {
      size: { ...size, source },
      ...(source === 'model' && !p.dimensions ? { dimensions: formatDimensions(size) } : {}),
    });
  }
}
console.log(`${DRY ? '[dry run] ' : ''}checked ${products.length} products: ${demoFixed} demo products from their measured model, ${fromText} from the text, ${computed.length} from the 3D model, ${failed.length} without a size`);
for (const line of computed) console.log('  computed from model:', line);
for (const line of failed) console.log('  no size:', line);
await mongoose.disconnect();
