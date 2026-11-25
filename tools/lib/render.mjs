// Studio product photos rendered with <model-viewer> in your installed Chrome (playwright-core).
// Look: #F2F1F4 background, Poly Haven "Studio Small 09" HDRI (the same one the product page 3D viewer uses),
// soft contact shadow, natural product-photo angle; the product fills ~80% of the frame.
// Framing is measured on a transparent pass (no background, no shadow), so white products frame correctly too.
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, isAbsolute } from 'node:path';
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { CHROME } from '../chrome.mjs';

export const SIZE = 1200;
export const HDRI = '/hdri/studio_small_09_1k.hdr';
export const EXPOSURE = 1.0;
const TARGET_FILL = 0.8;

const PAGE = `<!doctype html><html><head><style>
  html,body{margin:0;background:transparent}
  model-viewer{width:${SIZE}px;height:${SIZE}px;background:transparent;--poster-color:transparent;--progress-bar-height:0}
  body.studio, body.studio model-viewer{background:#F2F1F4}
</style>
<script>self.ModelViewerElement = { meshoptDecoderLocation: '/vendor/meshopt_decoder.js' };</script>
<script type="module" src="/mv.js"></script></head><body>
<model-viewer id="mv" environment-image="${HDRI}" exposure="${EXPOSURE}" tone-mapping="neutral" shadow-intensity="0"
  shadow-softness="1" interaction-prompt="none" interpolation-decay="1"
 ></model-viewer></body></html>`;

const TYPES = { '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.html': 'text/html', '.hdr': 'application/octet-stream' };

export async function startRenderer(root) {
  const mvJs = join(root, 'client/node_modules/@google/model-viewer/dist/model-viewer.min.js');
  const server = createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (url === '/') return res.end(PAGE);
    let file = url === '/mv.js' ? mvJs : url.startsWith('/@file/') ? url.slice(7) : join(root, 'client/public', url);
    if (!isAbsolute(file) || !existsSync(file)) { res.statusCode = 404; return res.end(); }
    res.setHeader('Content-Type', TYPES[extname(file)] || 'application/octet-stream');
    res.end(readFileSync(file));
  });
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--ignore-gpu-blocklist', '--enable-webgl'] });
  const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log('  page error:', e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => customElements.get('model-viewer'));
  return {
    page,
    fileUrl: (absPath) => '/@file/' + absPath.replace(/\\/g, '/'),
    async close() { await browser.close(); server.close(); },
  };
}

// Bounding box of the product on the transparent pass
async function measure(png) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let minX = info.width, minY = info.height, maxX = -1, maxY = -1;
  for (let y = 0; y < info.height; y += 2) {
    for (let x = 0; x < info.width; x += 2) {
      if (data[(y * info.width + x) * 4 + 3] > 24) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    }
  }
  if (maxX < 0) return { fill: 0 };
  return { fill: Math.max(maxX - minX, maxY - minY) / info.width, box: [minX, minY, maxX, maxY] };
}

async function setCamera(page, theta, phi, r, target) {
  await page.evaluate(async ({ theta, phi, r, target }) => {
    const mv = document.getElementById('mv');
    mv.cameraOrbit = `${theta}deg ${phi}deg ${r}m`;
    if (target) mv.cameraTarget = target;
    mv.jumpCameraToGoal();
    await new Promise((res) => setTimeout(res, 250));
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
  }, { theta, phi, r, target });
}

// Loads a model, then renders one photo per angle: [{ theta, phi, out }] -> writes out.webp + out-600.webp
export async function renderModel(r, src, shots) {
  const { page } = r;
  const base = await page.evaluate(async (src) => {
    const mv = document.getElementById('mv');
    document.body.classList.remove('studio');
    mv.shadowIntensity = 0;
    const loaded = new Promise((ok, fail) => {
      mv.addEventListener('load', ok, { once: true });
      mv.addEventListener('error', (e) => fail(new Error(e.detail?.sourceError?.message || 'load error')), { once: true });
    });
    mv.cameraTarget = 'auto';
    mv.fieldOfView = '30deg';
    mv.src = src;
    await loaded;
    mv.jumpCameraToGoal();
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    const c = mv.getBoundingBoxCenter();
    const d = mv.getDimensions();
    return { radius: mv.getCameraOrbit().radius, center: `${c.x}m ${c.y}m ${c.z}m`, dims: [d.x, d.y, d.z] };
  }, src);

  const results = [];
  for (const shot of shots) {
    // 1) transparent pass: find the camera distance that fills ~80% without touching the edges
    let rad = base.radius, m;
    for (let i = 0; i < 6; i++) {
      await setCamera(page, shot.theta, shot.phi, rad, base.center);
      m = await measure(await page.screenshot({ omitBackground: true }));
      if (!m.fill) break;
      const [x0, y0, x1, y1] = m.box;
      const touching = x0 <= 4 || y0 <= 4 || x1 >= SIZE - 6 || y1 >= SIZE - 6;
      if (Math.abs(m.fill - TARGET_FILL) < 0.03 && !touching) break;
      rad *= touching ? 1.2 : m.fill / TARGET_FILL;
    }
    // 2) studio pass: background + soft contact shadow
    await page.evaluate(() => {
      document.body.classList.add('studio');
      document.getElementById('mv').shadowIntensity = 1;
    });
    await setCamera(page, shot.theta, shot.phi, rad, base.center);
    await page.waitForTimeout(150);
    const png = await page.screenshot();
    await page.evaluate(() => {
      document.body.classList.remove('studio');
      document.getElementById('mv').shadowIntensity = 0;
    });
    await sharp(png).webp({ quality: 86 }).toFile(`${shot.out}.webp`);
    await sharp(png).resize(600, 600).webp({ quality: 82 }).toFile(`${shot.out}-600.webp`);
    results.push(+m.fill.toFixed(2));
  }
  return { fills: results, dims: base.dims };
}
