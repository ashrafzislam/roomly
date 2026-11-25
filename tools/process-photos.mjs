// Banner and category photos (Unsplash, free Unsplash License; see photos.json for the list).
//   output: client/public/images/<file>.webp (1600px wide, WebP q80) and CREDITS.md in the project root
// Photos are downloaded once into tools/.cache/photos (Unsplash's public download link).
// Run: cd tools && npm run photos
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CACHE = join(ROOT, 'tools/.cache/photos');
const OUT = join(ROOT, 'client/public/images');
const photos = JSON.parse(readFileSync(join(ROOT, 'tools/photos.json'), 'utf8'));
mkdirSync(CACHE, { recursive: true });
mkdirSync(OUT, { recursive: true });

for (const p of photos) {
  let raw = readdirSync(CACHE).find((f) => f.includes(p.id));
  if (!raw) {
    const res = await fetch(`https://unsplash.com/photos/${p.id}/download?force=true&w=1600`);
    if (!res.ok) { console.log(`${p.file}: download failed ${res.status}`); continue; }
    raw = `${p.file}__${p.id}.jpg`;
    writeFileSync(join(CACHE, raw), Buffer.from(await res.arrayBuffer()));
  }
  const out = join(OUT, `${p.file}.webp`);
  const info = await sharp(join(CACHE, raw)).rotate().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 80 }).toFile(out);
  const small = await sharp(join(CACHE, raw)).rotate().resize({ width: 800, withoutEnlargement: true }).webp({ quality: 78 }).toFile(join(OUT, `${p.file}-800.webp`));
  console.log(`${p.file}: ${info.width}x${info.height}, ${(info.size / 1024).toFixed(0)} KB (800px: ${(small.size / 1024).toFixed(0)} KB)`);
}

const rows = photos.map((p) =>
  `| \`client/public/images/${p.file}.webp\` | ${p.use} | [${p.title}](https://unsplash.com/photos/${p.id}) | ${p.photographer} |`);
writeFileSync(join(ROOT, 'CREDITS.md'), `# Credits

## Photos (banners and categories)
All photos are from [Unsplash](https://unsplash.com) and used under the [Unsplash License](https://unsplash.com/license)
(free for commercial use; attribution appreciated, not required). Resized to 1600px WebP by \`tools/process-photos.mjs\`.

| File | Used for | Photo | Photographer |
|---|---|---|---|
${rows.join('\n')}

## 3D models and product photos
Product 3D models come from the [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets)
(CC-BY 4.0 or CC0, depending on the model; see each model's folder for its author and licence).
They were compressed by \`tools/optimize-models.mjs\`, and every product photo in \`client/public/products\`
was rendered from that same model by \`tools/render-products.mjs\`, so photos always match the 3D view.

## Fonts
Barlow Condensed, Inter and Hind Siliguri from Google Fonts (SIL Open Font License).

## Code
meshoptimizer decoder (\`client/public/vendor/meshopt_decoder.js\`), MIT License, by Arseny Kapoulkine.
`);
// Same list for the website's /credits page
writeFileSync(join(ROOT, 'client/public/credits.json'), JSON.stringify(photos.map(({ file, use, id, photographer, title }) =>
  ({ file, use, photographer, title, url: `https://unsplash.com/photos/${id}` })), null, 2) + '\n');
console.log('CREDITS.md and client/public/credits.json written');
