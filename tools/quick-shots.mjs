// Quick visual check: screenshots of a few pages at 375px (mobile) and 1440px (desktop), plus broken-image checks.
//   BASE=http://localhost:4180 node quick-shots.mjs [outDir] [path ...]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { CHROME } from './chrome.mjs';

const BASE = process.env.BASE || 'http://localhost:4180';
const OUT = process.argv[2] || 'quick-shots';
const PATHS = process.argv.slice(3).length ? process.argv.slice(3) : ['/', '/shop'];
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, args: ['--ignore-gpu-blocklist'] });
for (const mobile of [true, false]) {
  const ctx = await browser.newContext(mobile
    ? { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => r.status() >= 400 && errors.push(r.status() + ' ' + r.url()));
  for (const path of PATHS) {
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    const name = `${mobile ? 'mobile' : 'desktop'}${path.replace(/[^a-z0-9]+/gi, '-').replace(/-$/, '') || '-home'}`;
    await page.screenshot({ path: join(OUT, `${name}.png`) });
    // scroll the whole page so lazy images load, then count broken images
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
    });
    await page.waitForTimeout(1500);
    const info = await page.evaluate(() => ({
      broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.currentSrc || i.src),
      placeholders: document.querySelectorAll('.img-placeholder').length,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    }));
    console.log(name, JSON.stringify(info));
  }
  if (errors.length) console.log('errors:', [...new Set(errors)].slice(0, 10).join(' | '));
  await ctx.close();
}
await browser.close();
