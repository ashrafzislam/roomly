// Screenshots at 375px (mobile) and 1440px (desktop), with console errors, failed requests and horizontal overflow.
//   BASE=http://localhost:5173 node tools/v2-shots.mjs <outDir> <path>[@cssSelector] ...
//   LOGIN=customer|seller logs in as the demo account first. CART / COMPARE = JSON for localStorage. ONLY=mobile|desktop limits the widths. FULL=1 = full page.
// "<path>@<selector>" scrolls that element into view before the screenshot, e.g. "/product/123@#reviews".
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(join(here, 'package.json'))('playwright-core');
const { CHROME } = await import('./chrome.mjs');

const BASE = (process.env.BASE || 'http://localhost:5173').replace(/\/$/, '');
const [OUT = 'screenshots/tmp', ...PATHS] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });

async function token() {
  if (!process.env.LOGIN) return null;
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `${process.env.LOGIN}@demo.com`, password: process.env.DEMO_PASSWORD || '123456' }),
  });
  return (await r.json()).token;
}

const tok = await token();
const browser = await chromium.launch({ executablePath: CHROME, args: ['--ignore-gpu-blocklist'] });
const widths = [['mobile', true], ['desktop', false]].filter(([n]) => !process.env.ONLY || process.env.ONLY === n);
let problems = 0;
for (const [label, mobile] of widths) {
  const ctx = await browser.newContext(mobile
    ? { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: 1440, height: 900 } });
  if (tok) await ctx.addInitScript((t) => localStorage.setItem('token', t), tok);
  // CART='<json>' pre-fills the cart (and compare list with COMPARE='<json>') so those pages aren't empty
  if (process.env.CART) await ctx.addInitScript((c) => localStorage.setItem('cart', c), process.env.CART);
  if (process.env.COMPARE) await ctx.addInitScript((c) => localStorage.setItem('compare', c), process.env.COMPARE);
  const page = await ctx.newPage();
  for (const spec of PATHS.length ? PATHS : ['/']) {
    const [path, selector] = spec.split('@');
    const errors = [];
    const onErr = (e) => errors.push(e.message);
    const onConsole = (m) => m.type() === 'error' && errors.push(`${m.text()} [${m.location()?.url || ''}]`);
    const onResp = (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`);
    page.on('pageerror', onErr); page.on('console', onConsole); page.on('response', onResp);
    await page.goto(BASE + path, { waitUntil: 'networkidle' }).catch((e) => errors.push(e.message));
    await page.waitForTimeout(1500);
    if (selector) {
      await page.locator(selector).first().scrollIntoViewIfNeeded().catch(() => errors.push(`no element ${selector}`));
      await page.waitForTimeout(700);
    }
    const name = `${label}${(path + (selector ? `-${selector}` : '')).replace(/[^a-z0-9]+/gi, '-').replace(/-$/, '') || '-home'}`;
    await page.screenshot({ path: join(OUT, `${name}.png`), fullPage: process.env.FULL === '1' });
    // compare with the real screen width: on phones, too-wide content silently widens the page (innerWidth grows)
    const screenW = page.viewportSize().width;
    const overflow = await page.evaluate((w) => Math.max(document.documentElement.scrollWidth, window.innerWidth) - w, screenW);
    if (overflow > 0) errors.push(`horizontal overflow ${overflow}px`);
    // body hides sideways overflow, so also look for content sticking out past the screen edge
    // (ignoring things inside deliberate scroll areas and hidden/fixed parts)
    const sticking = await page.evaluate((W) => {
      const clipped = (el) => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const cs = getComputedStyle(p);
          if (/(auto|scroll|hidden|clip)/.test(cs.overflowX) || cs.position === 'fixed' || cs.visibility === 'hidden') return true;
        }
        return false;
      };
      return [...document.querySelectorAll('main *')]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width && r.right > W + 1 && !clipped(el); })
        .slice(0, 3).map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} → ${Math.round(el.getBoundingClientRect().right - W)}px`);
    }, screenW);
    if (sticking.length) errors.push(`sticks out: ${sticking.join(', ')}`);
    page.off('pageerror', onErr); page.off('console', onConsole); page.off('response', onResp);
    if (errors.length) problems++;
    console.log(`${name}: ${errors.length ? [...new Set(errors)].slice(0, 6).join(' | ') : 'ok'}`);
  }
  await ctx.close();
}
await browser.close();
process.exitCode = problems ? 1 : 0;
