// USDZ files for iPhone AR Quick Look (model-viewer's ios-src).
// Without ios-src, model-viewer converts the model to USDZ on the iPhone each time "View in your room" is tapped.
// This runs that same conversion (model-viewer's own prepareUSDZ(), three.js USDZExporter) once, in headless Chrome,
// from the AR-friendly .glb (tools/ar-models.mjs), then uploads the result to Vercel Blob models/usdz/<slug>.usdz.
//
//   node usdz-models.mjs               # products with an AR model but no USDZ yet
//   node usdz-models.mjs --force       # redo all
//   node usdz-models.mjs slug1 slug2   # only these
import { createServer } from 'node:http';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { put } from '@vercel/blob';
import dotenv from 'dotenv';
import { CHROME } from './chrome.mjs';
import sharp from 'sharp';
import { alphaMin } from './lib/alpha.mjs';
import zlib from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: join(ROOT, '.env.local'), quiet: true });
const AR = join(ROOT, 'tools/.cache/ar');
const OUT = join(ROOT, 'tools/.cache/usdz');
const MANIFEST = join(ROOT, 'server/src/media-manifest.json');
const MV = join(ROOT, 'client/node_modules/@google/model-viewer/dist/model-viewer.min.js');

// three.js stores every texture as PNG, which makes USDZ files 5-12 MB. USDZ also allows JPEG, so opaque textures
// are re-encoded as JPEG and the zip is rebuilt the way USDZ needs it: stored (not compressed), the .usda first,
// and every file's data starting at a multiple of 64 bytes.
function readZip(buf) {
  const files = [];
  let p = 0;
  while (buf.readUInt32LE(p) === 0x04034b50) {
    const size = buf.readUInt32LE(p + 18), n = buf.readUInt16LE(p + 26), x = buf.readUInt16LE(p + 28);
    if (buf.readUInt16LE(p + 8) !== 0) throw new Error('compressed zip entry');
    const name = buf.subarray(p + 30, p + 30 + n).toString();
    files.push({ name, data: buf.subarray(p + 30 + n + x, p + 30 + n + x + size) });
    p += 30 + n + x + size;
  }
  return files;
}
function writeZip(files) {
  const parts = [], central = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name);
    const pad = (64 - ((offset + 30 + name.length + 4) % 64)) % 64; // 4-byte extra field header + padding
    const extra = Buffer.alloc(4 + pad);
    extra.writeUInt16LE(0x1986, 0); extra.writeUInt16LE(pad, 2); // private "padding" extra field id
    const crc = zlib.crc32(f.data);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(crc, 14);
    h.writeUInt32LE(f.data.length, 18); h.writeUInt32LE(f.data.length, 22); h.writeUInt16LE(name.length, 26); h.writeUInt16LE(extra.length, 28);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(f.data.length, 20); c.writeUInt32LE(f.data.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(offset, 42);
    central.push(c, name);
    parts.push(h, name, extra, f.data);
    offset += 30 + name.length + extra.length + f.data.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cd, end]);
}
async function shrinkUsdz(buf) {
  const files = readZip(buf);
  const scene = files[0];
  let usda = scene.data.toString('utf8');
  for (const f of files.slice(1)) {
    if (!f.name.endsWith('.png')) continue;
    if ((await alphaMin(f.data)) < 250) continue; // really see-through
    const jpg = f.name.replace(/\.png$/, '.jpg');
    if (!usda.includes(`@${f.name}@`)) continue;
    usda = usda.split(`@${f.name}@`).join(`@${jpg}@`);
    f.name = jpg;
    f.data = await sharp(f.data).flatten({ background: '#ffffff' }).jpeg({ quality: 85, mozjpeg: true }).toBuffer();
  }
  scene.data = Buffer.from(usda, 'utf8');
  return writeZip(files);
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const only = args.filter((a) => !a.startsWith('--'));
const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
const save = () => writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1));
mkdirSync(OUT, { recursive: true });

const PAGE = `<!doctype html><meta charset="utf-8"><script type="module" src="/mv.js"></script>
<model-viewer id="mv" ar ar-modes="quick-look" ar-scale="fixed" style="width:400px;height:400px"></model-viewer>`;
const server = createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end(PAGE);
  if (url === '/mv.js') return res.writeHead(200, { 'content-type': 'text/javascript' }).end(readFileSync(MV));
  const m = url.match(/^\/ar\/([\w-]+\.glb)$/);
  if (m && existsSync(join(AR, m[1]))) return res.writeHead(200, { 'content-type': 'model/gltf-binary' }).end(readFileSync(join(AR, m[1])));
  res.writeHead(404).end();
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));

const browser = await chromium.launch({ executablePath: CHROME, args: ['--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction(() => customElements.get('model-viewer'));

const slugs = Object.keys(manifest).filter((s) => manifest[s].arModel && (only.length ? only.includes(s) : force || !manifest[s].iosModel));
console.log(`USDZ files to make: ${slugs.length}`);
const failed = [];
for (const slug of slugs) {
  try {
    if (!existsSync(join(AR, `${slug}.glb`))) throw new Error('no local AR .glb (run ar-models.mjs first)');
    const b64 = await page.evaluate(async (src) => {
      const mv = document.getElementById('mv');
      await new Promise((resolve, reject) => {
        mv.addEventListener('load', resolve, { once: true });
        mv.addEventListener('error', (e) => reject(new Error('load error ' + (e.detail?.type || ''))), { once: true });
        mv.src = src;
      });
      const url = await mv.prepareUSDZ();
      const buf = new Uint8Array(await (await fetch(url)).arrayBuffer());
      URL.revokeObjectURL(url);
      let s = '';
      for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return btoa(s);
    }, `/ar/${slug}.glb`);
    const raw = Buffer.from(b64, 'base64');
    const bytes = await shrinkUsdz(raw);
    // a USDZ is an uncompressed zip whose first file is the .usda scene
    if (bytes.readUInt32LE(0) !== 0x04034b50 || !bytes.subarray(30, 30 + bytes.readUInt16LE(26)).toString().endsWith('.usda')) throw new Error('not a valid USDZ');
    writeFileSync(join(OUT, `${slug}.usdz`), bytes);
    const blob = await put(`models/usdz/${slug}.usdz`, bytes, {
      access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'model/vnd.usdz+zip', cacheControlMaxAge: 86400,
    });
    manifest[slug].iosModel = blob.url;
    manifest[slug].iosSize = bytes.length;
    save();
    console.log(`${slug}: ${(bytes.length / 1048576).toFixed(2)} MB (three.js export ${(raw.length / 1048576).toFixed(2)} MB)`);
  } catch (err) {
    failed.push(slug);
    console.log(`${slug}: FAILED ${err.message}`);
  }
}
await browser.close();
server.close();
const all = Object.values(manifest).filter((m) => m.iosSize);
console.log(`\nDone ${slugs.length - failed.length}/${slugs.length}${failed.length ? ' · failed: ' + failed.join(', ') : ''}`);
console.log(`USDZ files in manifest: ${all.length}, total ${(all.reduce((a, m) => a + m.iosSize, 0) / 1048576).toFixed(1)} MB, largest ${(Math.max(...all.map((m) => m.iosSize)) / 1048576).toFixed(2)} MB`);
