// 3D model credits: writes client/public/model-credits.json (for the /credits page) and the
// "3D models and product photos" section of CREDITS.md, from the catalogue + media manifest.
//   node credits-models.mjs
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { catalog } from '../server/src/catalog.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const manifest = JSON.parse(readFileSync(join(ROOT, 'server/src/media-manifest.json'), 'utf8'));
const info = existsSync(join(ROOT, 'tools/.cache/polyhaven/models.json'))
  ? JSON.parse(readFileSync(join(ROOT, 'tools/.cache/polyhaven/models.json'), 'utf8'))
  : {};

const rows = catalog.filter((p) => manifest[p.slug]).map((p) => p.ph
  ? { product: p.name, source: 'Poly Haven', model: info[p.ph]?.name || p.ph, url: `https://polyhaven.com/a/${p.ph}`, authors: Object.keys(info[p.ph]?.authors || {}).join(', '), license: 'CC0' }
  : { product: p.name, source: 'Khronos glTF Sample Assets', model: p.khronos, url: `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/${p.khronos}`, authors: '', license: 'CC-BY 4.0 / CC0 (see the model folder)' });

writeFileSync(join(ROOT, 'client/public/model-credits.json'), JSON.stringify(rows));

const ph = rows.filter((r) => r.source === 'Poly Haven');
const kh = rows.filter((r) => r.source !== 'Poly Haven');
const section = `## 3D models and product photos
**${ph.length} products use 3D models from [Poly Haven](https://polyhaven.com)**, licensed [CC0](https://polyhaven.com/license)
(public domain: free for any use, including commercial; credit is not required but appreciated, so here it is).
The models were downloaded through the [Poly Haven API](https://polyhaven.com/our-api) with a unique User-Agent and are
self-hosted (Vercel Blob), never hotlinked. The studio light in every product photo and in the 3D viewer is the
[Studio Small 09](https://polyhaven.com/a/studio_small_09) HDRI by Poly Haven (CC0).

**${kh.length} products use models from the [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets)**
(CC-BY 4.0 or CC0 depending on the model; see each model's folder for its author and licence).

Models were compressed by \`tools/polyhaven.mjs\` / \`tools/khronos.mjs\` (gltf-transform: WebP textures ≤1024 px + meshopt),
and every product photo in \`client/public/products\` was rendered from that same model, so photos match the 3D view.

| Product | Model | Author(s) | Licence |
|---|---|---|---|
${rows.map((r) => `| ${r.product} | [${r.model}](${r.url}) | ${r.authors || '—'} | ${r.license} |`).join('\n')}
`;

const file = join(ROOT, 'CREDITS.md');
let md = readFileSync(file, 'utf8');
const start = md.indexOf('## 3D models and product photos');
const end = md.indexOf('\n## ', start + 5);
md = md.slice(0, start) + section + (end > 0 ? md.slice(end) : '');
writeFileSync(file, md);
console.log(`Credits: ${ph.length} Poly Haven + ${kh.length} Khronos models`);
