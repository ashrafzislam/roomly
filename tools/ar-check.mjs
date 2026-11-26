// Checks "View in your room" for a few products, on the local or live site:
//   1. the AR .glb and the .usdz are online, public, with the right type, CORS and contents
//      (.glb: valid glTF, nothing required, no meshopt/WebP, JPEG/PNG textures <= 1024 px)
//   2. Android Chrome (emulated): tapping the button switches the viewer to the AR .glb and opens the
//      Scene Viewer intent with that file (the intent is caught, since a computer can't open Scene Viewer)
//   3. Firefox on Android and a desktop browser: the "doesn't support AR" message appears instead
//
//   node ar-check.mjs https://showroom3d-xi.vercel.app slug1 slug2 slug3
import { chromium } from 'playwright-core';
import validator from 'gltf-validator';
import { CHROME } from './chrome.mjs';

const [base = 'http://localhost:5173', ...slugs] = process.argv.slice(2);
const PIXEL = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const FIREFOX = 'Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0';
let pass = 0, fail = 0;
const ok = (cond, label) => { cond ? pass++ : fail++; console.log(`  ${cond ? 'PASS' : 'FAIL'} ${label}`); return cond; };

const all = [];
for (let page = 1; ; page++) {
  const r = await (await fetch(`${base}/api/products?page=${page}&limit=60`)).json();
  all.push(...r.items);
  if (page >= r.pages) break;
}
const products = slugs.map((s) => all.find((p) => p.slug === s) || { slug: s });

const browser = await chromium.launch({ executablePath: CHROME, args: ['--ignore-gpu-blocklist', '--enable-webgl'] });
async function phonePage(userAgent, mobile = true) {
  const ctx = await browser.newContext(mobile
    ? { userAgent, viewport: { width: 375, height: 760 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
    : { viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  // catch the Scene Viewer intent instead of leaving the page
  await page.addInitScript(() => {
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.href.startsWith('intent:')) { window.__intent = this.href; return; }
      return click.call(this);
    };
  });
  return page;
}
async function tapAr(page, id) {
  await page.goto(`${base}/product/${id}`);
  await page.waitForFunction(() => document.querySelector('model-viewer')?.loaded, null, { timeout: 60000 });
  await page.tap('.ar-btn').catch(() => page.click('.ar-btn'));
}

for (const p of products) {
  console.log(`\n${p.slug}${p.name ? ` (${p.name})` : ''}`);
  if (!ok(p._id && p.arModelUrl && p.iosModelUrl, 'product has arModelUrl and iosModelUrl')) continue;

  const glb = await fetch(p.arModelUrl, { headers: { origin: 'https://arvr.google.com' } });
  const bytes = new Uint8Array(await glb.arrayBuffer());
  ok(glb.ok && glb.headers.get('content-type') === 'model/gltf-binary', `AR .glb online, model/gltf-binary (${(bytes.length / 1048576).toFixed(2)} MB)`);
  ok(glb.headers.get('access-control-allow-origin') === '*', 'AR .glb allows any origin (CORS)');
  const { issues, info } = await validator.validateBytes(bytes);
  ok(issues.numErrors === 0, `valid glTF (${issues.numWarnings} warning(s))`);
  ok(!info.extensionsRequired?.length && !(info.extensionsUsed || []).some((e) => /meshopt|webp|quantization|draco|basisu/i.test(e)), `no meshopt/WebP/quantization (uses: ${(info.extensionsUsed || []).join(', ') || 'none'})`);
  const imgs = info.resources.filter((r) => r.image);
  ok(imgs.every((r) => /^image\/(jpeg|png)$/.test(r.mimeType) && Math.max(r.image.width, r.image.height) <= 1024), `${imgs.length} textures, all JPEG/PNG <= 1024 px`);

  const usdz = await fetch(p.iosModelUrl);
  const ub = Buffer.from(await usdz.arrayBuffer());
  ok(usdz.ok && usdz.headers.get('content-type') === 'model/vnd.usdz+zip', `USDZ online, model/vnd.usdz+zip (${(ub.length / 1048576).toFixed(2)} MB)`);
  ok(ub.readUInt32LE(0) === 0x04034b50 && ub.subarray(30, 30 + ub.readUInt16LE(26)).toString().endsWith('.usda'), 'USDZ starts with its .usda scene');

  const page = await phonePage(PIXEL);
  await tapAr(page, p._id);
  const intent = await page.waitForFunction(() => window.__intent, null, { timeout: 30000 }).then((h) => h.jsonValue()).catch(() => '');
  const src = await page.evaluate(() => document.querySelector('model-viewer').src);
  ok(src === p.arModelUrl, 'Android: viewer switched to the AR .glb before AR');
  ok(await page.evaluate(() => document.querySelector('model-viewer').getAttribute('ios-src')) === p.iosModelUrl, 'iPhone: ios-src is the product USDZ');
  const file = intent && new URL(intent.replace(/^intent:/, 'https:').split('#')[0]).searchParams.get('file');
  ok(file === p.arModelUrl, 'Android: Scene Viewer intent opens the AR .glb');
  ok(/mode=ar_preferred/.test(intent) && /package=com\.google\.android\.googlequicksearchbox/.test(intent) && /resizable=false/.test(intent) && /S\.browser_fallback_url=/.test(intent), 'Android: intent has ar_preferred, the Google app (Scene Viewer), real size and a fallback URL');
  if (intent) console.log(`    ${intent}`);
  await page.context().close();
}

// Not supported: Firefox on Android, and a desktop browser
const id = products.find((p) => p._id)?._id;
for (const [label, ua, mobile, text] of [['Firefox Android', FIREFOX, true, 'update Google Play Services for AR'], ['Desktop', undefined, false, 'Open this page on your phone']]) {
  console.log(`\n${label}`);
  const page = await phonePage(ua, mobile);
  await tapAr(page, id);
  const msg = await page.waitForSelector('.ar-msg', { timeout: 5000 }).then((e) => e.textContent()).catch(() => '');
  ok(msg.includes(text), `shows the message: "${msg.replace('×', '').trim()}"`);
  if (mobile) {
    const box = await page.$eval('.ar-msg', (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right }; }).catch(() => null);
    ok(box && box.l >= 0 && box.r <= 375, 'message fits a 375 px screen');
    await page.screenshot({ path: new URL('./.cache/ar-message-375.png', import.meta.url).pathname.replace(/^\/(\w:)/, '$1') });
  }
  await page.context().close();
}

await browser.close();
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
