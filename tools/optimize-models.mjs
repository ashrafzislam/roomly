// Compress every demo product model for the web.
//   source : Khronos glTF Sample Assets (downloaded once into tools/.cache)
//   output : client/public/models/<slug>.glb  (WebP textures ≤1024px, meshopt geometry, target < 3 MB)
// If a model is still over 3 MB, it is retried with smaller textures (768px, then 512px).
// Run: cd tools && npm run models
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { sample, remoteModel, slugify } from '../server/src/sampleProducts.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CACHE = join(ROOT, 'tools/.cache/originals');
const OUT = join(ROOT, 'client/public/models');
const CLI = join(ROOT, 'tools/node_modules/@gltf-transform/cli/bin/cli.js');
const TARGET = 3 * 1024 * 1024;
mkdirSync(CACHE, { recursive: true });
mkdirSync(OUT, { recursive: true });
const mb = (n) => (n / 1048576).toFixed(2) + ' MB';

const only = process.argv.slice(2); // optional: slugs to (re)process
const results = [];
for (const p of sample) {
  const slug = slugify(p.name);
  if (only.length && !only.includes(slug)) continue;
  const src = join(CACHE, `${p.key}.glb`);
  if (!existsSync(src)) {
    const res = await fetch(remoteModel(p.key));
    if (!res.ok) { results.push({ slug, error: `download ${res.status}` }); continue; }
    writeFileSync(src, Buffer.from(await res.arrayBuffer()));
  }
  const out = join(OUT, `${slug}.glb`);
  let size = 0;
  let used = 0;
  for (const tex of [1024, 768, 512]) {
    const r = spawnSync(process.execPath, [CLI, 'optimize', src, out,
      '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', String(tex)], { encoding: 'utf8' });
    if (r.status !== 0) { results.push({ slug, error: (r.stderr || r.stdout).split('\n').slice(-3).join(' ') }); size = -1; break; }
    size = statSync(out).size;
    used = tex;
    if (size <= TARGET) break;
  }
  if (size > 0) {
    results.push({ slug, before: mb(statSync(src).size), after: mb(size), textures: used, ok: size <= TARGET });
    console.log(`${slug}: ${mb(statSync(src).size)} -> ${mb(size)} (textures ${used}px)${size > TARGET ? '  ⚠ over 3 MB' : ''}`);
  } else console.log(`${slug}: FAILED`);
}
writeFileSync(join(ROOT, 'tools/.cache/models-report.json'), JSON.stringify(results, null, 2));
