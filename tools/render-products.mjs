// Render a studio product photo for every compressed model, so product photos always match the 3D model.
//   input  : client/public/models/<slug>.glb
//   output : client/public/products/<slug>.webp (1200x1200) and <slug>-600.webp
// Look: plain #F2F1F4 background, soft studio light + soft shadow, 3/4 angle, product fills ~80% of the frame.
// Uses <model-viewer> in your installed Chrome via playwright-core (no browser download).
// Run: cd tools && npm run renders   (or: node render-products.mjs <slug> <slug> ...)
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { sample, slugify } from '../server/src/sampleProducts.js';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
const OUT = join(ROOT, 'client/public/products');
const SIZE = 1200;
const BG = [242, 241, 244]; // #F2F1F4
const TARGET_FILL = 0.8;
mkdirSync(OUT, { recursive: true });

export const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);

// Per-product camera angle tweaks (theta = turn around, phi = height). Default is a 3/4 view.
const ANGLE = { default: [-35, 72] };

const PAGE = `<!doctype html><html><head><style>
  html,body{margin:0;background:#F2F1F4}
  model-viewer{width:${SIZE}px;height:${SIZE}px;background:#F2F1F4;--poster-color:transparent;--progress-bar-height:0}
</style>
<script>self.ModelViewerElement = { meshoptDecoderLocation: '/vendor/meshopt_decoder.js' };</script>
<script type="module" src="/mv.js"></script></head><body>
<model-viewer id="mv" environment-image="neutral" exposure="1.05" shadow-intensity="1.1" shadow-softness="1"
  interaction-prompt="none" interpolation-decay="1"></model-viewer></body></html>`;

const TYPES = { '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.html': 'text/html' };
function serve() {
  const mv = join(ROOT, 'client/node_modules/@google/model-viewer/dist/model-viewer.min.js');
  const server = createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    let file;
    if (url === '/') return res.end(PAGE);
    if (url === '/mv.js') file = mv;
    else file = join(ROOT, 'client/public', url);
    if (!existsSync(file)) { res.statusCode = 404; return res.end(); }
    res.setHeader('Content-Type', TYPES[extname(file)] || 'application/octet-stream');
    res.end(readFileSync(file));
  });
  return new Promise((r) => server.listen(0, () => r(server)));
}

// Fraction of the frame the product covers (ignores the soft shadow), plus its bounding box
async function measure(png) {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let minX = info.width, minY = info.height, maxX = -1, maxY = -1;
  for (let y = 0; y < info.height; y += 2) {
    for (let x = 0; x < info.width; x += 2) {
      const i = (y * info.width + x) * 3;
      const d = Math.abs(data[i] - BG[0]) + Math.abs(data[i + 1] - BG[1]) + Math.abs(data[i + 2] - BG[2]);
      if (d > 60) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    }
  }
  if (maxX < 0) return { fill: 0 };
  return { fill: Math.max(maxX - minX, maxY - minY) / info.width, box: [minX, minY, maxX, maxY] };
}

const only = process.argv.slice(2);
const server = await serve();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: CHROME, args: ['--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(base);
await page.waitForFunction(() => customElements.get('model-viewer'));

const report = [];
for (const p of sample) {
  const slug = slugify(p.name);
  if (only.length && !only.includes(slug)) continue;
  const [theta, phi] = ANGLE[slug] || ANGLE.default;
  try {
    // load the model and frame it from a 3/4 angle
    const radius = await page.evaluate(async ({ src, theta, phi }) => {
      const mv = document.getElementById('mv');
      const loaded = new Promise((ok, fail) => {
        mv.addEventListener('load', ok, { once: true });
        mv.addEventListener('error', (e) => fail(new Error(e.detail?.sourceError?.message || 'load error')), { once: true });
      });
      mv.cameraOrbit = `${theta}deg ${phi}deg auto`;
      mv.fieldOfView = 'auto';
      mv.src = src;
      await loaded;
      mv.jumpCameraToGoal();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return mv.getCameraOrbit().radius;
    }, { src: `/models/${slug}.glb`, theta, phi });

    // adjust the camera distance until the product fills ~80% of the frame
    let r = radius, png, m;
    for (let i = 0; i < 6; i++) {
      await page.evaluate(async ({ theta, phi, r }) => {
        const mv = document.getElementById('mv');
        mv.cameraOrbit = `${theta}deg ${phi}deg ${r}m`;
        mv.jumpCameraToGoal();
        await new Promise((res) => setTimeout(res, 350));
        await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      }, { theta, phi, r });
      png = await page.screenshot({ clip: { x: 0, y: 0, width: SIZE, height: SIZE } });
      m = await measure(png);
      if (!m.fill) break;
      const [x0, y0, x1, y1] = m.box;
      const touching = x0 <= 4 || y0 <= 4 || x1 >= SIZE - 6 || y1 >= SIZE - 6;
      if (Math.abs(m.fill - TARGET_FILL) < 0.04 && !touching) break;
      r = r * (touching ? 1.15 : m.fill / TARGET_FILL);
    }
    await sharp(png).webp({ quality: 86 }).toFile(join(OUT, `${slug}.webp`));
    await sharp(png).resize(600, 600).webp({ quality: 82 }).toFile(join(OUT, `${slug}-600.webp`));
    report.push({ slug, fill: +m.fill.toFixed(2) });
    console.log(`${slug}: fill ${(m.fill * 100).toFixed(0)}%`);
  } catch (err) {
    report.push({ slug, error: err.message });
    console.log(`${slug}: FAILED ${err.message}`);
  }
}
if (errors.length) console.log('page errors:', [...new Set(errors)].join(' | '));
writeFileSync(join(ROOT, 'tools/.cache/renders-report.json'), JSON.stringify(report, null, 2));
await browser.close();
server.close();
