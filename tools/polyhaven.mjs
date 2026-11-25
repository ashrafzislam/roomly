// Poly Haven (CC0) product pipeline, in batches.
//   node polyhaven.mjs <start> <count> [--force]     e.g. node polyhaven.mjs 0 30
//   node polyhaven.mjs --ids Sofa_01 chess_set
// For each pick in polyhaven-picks.json:
//   1. download the 1k glTF (+ .bin + textures) into tools/.cache/polyhaven/src/<id>   (API with a unique User-Agent)
//   2. compress to .glb with gltf-transform: WebP textures ≤1024px + meshopt, retried at 768/512px if over 3 MB
//   3. render a main photo and a second-angle photo (1200px + 600px WebP) into client/public/products
//   4. upload the .glb to Vercel Blob (self-hosted, never hotlinked) -> server/src/media-manifest.json
// Poly Haven API terms: free (incl. commercial), unique User-Agent, don't overload it (requests are sequential).
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import dotenv from 'dotenv';
import { put } from '@vercel/blob';
import { startRenderer, renderModel } from './lib/render.mjs';
import { fixGlass } from './lib/fix-glass.mjs';
import { catalog } from '../server/src/catalog.js'; // final names (after catalog-copy.mjs)

const ROOT = fileURLToPath(new URL('..', import.meta.url));
dotenv.config({ path: join(ROOT, '.env.local'), quiet: true });
const UA = 'Showroom3D-AssetPipeline/1.0';
const API = 'https://api.polyhaven.com';
const SRC = join(ROOT, 'tools/.cache/polyhaven/src');
const GLB = join(ROOT, 'tools/.cache/glb');
const PHOTOS = join(ROOT, 'client/public/products');
const MANIFEST = join(ROOT, 'server/src/media-manifest.json');
const CLI = join(ROOT, 'tools/node_modules/@gltf-transform/cli/bin/cli.js');
const MAX = 3 * 1024 * 1024;
for (const d of [SRC, GLB, PHOTOS]) mkdirSync(d, { recursive: true });

const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};
const saveManifest = () => writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1));
const mb = (n) => (n / 1048576).toFixed(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, as = 'json') {
  for (let i = 0; i < 3; i++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.ok) return as === 'json' ? res.json() : Buffer.from(await res.arrayBuffer());
    if (res.status === 429) await sleep(Number(res.headers.get('retry-after') || 10) * 1000);
    else if (i === 2) throw new Error(`${res.status} ${url}`);
  }
  throw new Error(`failed ${url}`);
}

async function download(id) {
  const dir = join(SRC, id);
  const files = await get(`${API}/files/${id}`);
  const g = files.gltf?.['1k']?.gltf || files.gltf?.['2k']?.gltf;
  if (!g) throw new Error('no glTF download');
  const main = join(dir, g.url.split('/').pop());
  const todo = [[main, g.url], ...Object.entries(g.include || {}).map(([p, f]) => [join(dir, p), f.url])];
  for (const [path, url] of todo) {
    if (existsSync(path)) continue;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, await get(url, 'buf'));
  }
  return main;
}

function compress(src, out) {
  for (const tex of [1024, 768, 512]) {
    const r = spawnSync(process.execPath, [CLI, 'optimize', src, out, '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', String(tex), '--instance', 'false'], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error('gltf-transform: ' + (r.stderr || r.stdout).trim().split('\n').slice(-2).join(' '));
    const size = statSync(out).size;
    if (size <= MAX) return { size, tex };
  }
  throw new Error(`still over 3 MB (${mb(statSync(out).size)} MB)`);
}

// ---- which products ----
const args = process.argv.slice(2);
const force = args.includes('--force');
let items = catalog.filter((p) => p.ph);
if (args[0] === '--ids') items = items.filter((p) => args.includes(p.ph));
else if (args.length >= 2) items = items.slice(Number(args[0]), Number(args[0]) + Number(args[1]));

const renderer = await startRenderer(ROOT);
const log = [];
for (const p of items) {
  const t0 = Date.now();
  try {
    if (manifest[p.slug]?.model && !force) { console.log(`${p.slug}: already done`); continue; }
    const gltf = await download(p.ph);
    const glb = join(GLB, `${p.slug}.glb`);
    const { size: packed, tex } = compress(gltf, glb);
    const glass = await fixGlass(glb); // opaque "glass" from JPG textures -> clear glass
    if (glass.length) console.log(`  clear glass: ${glass.join(', ')}`);
    const size = glass.length ? statSync(glb).size : packed;
    const { fills, dims } = await renderModel(renderer, renderer.fileUrl(glb), [
      // turn: models that face backwards get turned around (degrees, set in catalog.js)
      { theta: -32 + (p.turn || 0), phi: 75, out: join(PHOTOS, p.slug) },
      { theta: 38 + (p.turn || 0), phi: 62, out: join(PHOTOS, `${p.slug}-2`) },
    ]);
    const blob = await put(`models/${p.slug}.glb`, readFileSync(glb), {
      access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'model/gltf-binary', cacheControlMaxAge: 31536000,
    });
    manifest[p.slug] = { model: blob.url, size, dims: dims.map((d) => Math.round(d * 100)), source: p.ph };
    saveManifest();
    log.push({ slug: p.slug, mb: mb(size), tex, fills });
    console.log(`${p.slug}: ${mb(size)} MB (tex ${tex}) fill ${fills.join('/')} · ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  } catch (err) {
    log.push({ slug: p.slug, error: err.message });
    console.log(`${p.slug}: FAILED ${err.message}`);
  }
}
await renderer.close();
const failed = log.filter((l) => l.error);
console.log(`\nDone ${log.length - failed.length}/${log.length}${failed.length ? ' · failed: ' + failed.map((f) => f.slug).join(', ') : ''}`);
