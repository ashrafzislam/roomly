// The Khronos sample products we kept (sofas, chairs, lamps, watch, sneaker, sunglasses):
// re-compress, re-render with the same studio HDRI as the Poly Haven products, upload the .glb to Vercel Blob.
//   node khronos.mjs [--force]
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import dotenv from 'dotenv';
import { put } from '@vercel/blob';
import { startRenderer, renderModel } from './lib/render.mjs';
import { catalog } from '../server/src/catalog.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
dotenv.config({ path: join(ROOT, '.env.local'), quiet: true });
const KHRONOS = 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models';
const CACHE = join(ROOT, 'tools/.cache/originals');
const GLB = join(ROOT, 'tools/.cache/glb');
const PHOTOS = join(ROOT, 'client/public/products');
const MANIFEST = join(ROOT, 'server/src/media-manifest.json');
const CLI = join(ROOT, 'tools/node_modules/@gltf-transform/cli/bin/cli.js');
for (const d of [CACHE, GLB]) mkdirSync(d, { recursive: true });
const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};
const force = process.argv.includes('--force');

const renderer = await startRenderer(ROOT);
for (const p of catalog.filter((x) => x.khronos)) {
  try {
    if (manifest[p.slug]?.model && !force) { console.log(`${p.slug}: already done`); continue; }
    const src = join(CACHE, `${p.khronos}.glb`);
    if (!existsSync(src)) {
      const res = await fetch(`${KHRONOS}/${p.khronos}/glTF-Binary/${p.khronos}.glb`);
      if (!res.ok) throw new Error(`download ${res.status}`);
      writeFileSync(src, Buffer.from(await res.arrayBuffer()));
    }
    const glb = join(GLB, `${p.slug}.glb`);
    let size = 0;
    for (const tex of [1024, 768, 512]) {
      const r = spawnSync(process.execPath, [CLI, 'optimize', src, glb, '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', String(tex), '--instance', 'false'], { encoding: 'utf8' });
      if (r.status !== 0) throw new Error((r.stderr || r.stdout).trim().split('\n').pop());
      size = statSync(glb).size;
      if (size <= 3 * 1024 * 1024) break;
    }
    const { fills, dims } = await renderModel(renderer, renderer.fileUrl(glb), [
      { theta: -32, phi: 75, out: join(PHOTOS, p.slug) },
      { theta: 38, phi: 62, out: join(PHOTOS, `${p.slug}-2`) },
    ]);
    const blob = await put(`models/${p.slug}.glb`, readFileSync(glb), {
      access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'model/gltf-binary', cacheControlMaxAge: 31536000,
    });
    manifest[p.slug] = { model: blob.url, size, dims: dims.map((d) => Math.round(d * 100)), source: `khronos:${p.khronos}` };
    writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1));
    console.log(`${p.slug}: ${(size / 1048576).toFixed(2)} MB fill ${fills.join('/')}`);
  } catch (err) {
    console.log(`${p.slug}: FAILED ${err.message}`);
  }
}
await renderer.close();
