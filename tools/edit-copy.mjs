// Hand edits on top of the Ollama drafts: node edit-copy.mjs <fixes.json>
//   fixes.json = { "<polyhaven id>": { "name"?: "...", "description"?: "...", "price"?: 1234 }, ... }
// If a name changes, the photo files and the media-manifest entry are renamed to the new slug
// (the model in Vercel Blob keeps its URL), so nothing has to be rendered again.
// Run it after polyhaven.mjs has finished for that batch (it rewrites the manifest while running).
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { slugify } from '../server/src/catalog.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const COPY = join(ROOT, 'server/src/catalog-copy.json');
const MANIFEST = join(ROOT, 'server/src/media-manifest.json');
const PHOTOS = join(ROOT, 'client/public/products');
const fixes = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const copy = JSON.parse(readFileSync(COPY, 'utf8'));
const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));

for (const [id, fix] of Object.entries(fixes)) {
  if (!copy[id]) { console.log(`${id}: no copy yet, skipped`); continue; }
  const oldSlug = slugify(copy[id].name);
  Object.assign(copy[id], fix);
  if (!/edited/.test(copy[id].by)) copy[id].by += ' (edited)';
  const newSlug = slugify(copy[id].name);
  if (newSlug !== oldSlug) {
    for (const s of ['', '-600', '-2', '-2-600']) {
      const from = join(PHOTOS, `${oldSlug}${s}.webp`);
      if (existsSync(from)) renameSync(from, join(PHOTOS, `${newSlug}${s}.webp`));
    }
    if (manifest[oldSlug]) { manifest[newSlug] = manifest[oldSlug]; delete manifest[oldSlug]; }
  }
  console.log(`${id}: ${copy[id].name}${newSlug !== oldSlug ? ` (${oldSlug} -> ${newSlug})` : ''}`);
}
writeFileSync(COPY, JSON.stringify(copy, null, 1));
writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1));
