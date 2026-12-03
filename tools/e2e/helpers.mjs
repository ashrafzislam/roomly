// Shared helpers for the end-to-end tests (real Chrome via playwright-core).
//   BASE=http://localhost:5173 node --test tools/e2e/      (default)
//   BASE=https://roomly-bd.vercel.app node --test tools/e2e/
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire(new URL('../package.json', import.meta.url));
const { chromium } = require('playwright-core');
const { CHROME } = await import('../chrome.mjs');

export const BASE = (process.env.BASE || 'http://localhost:5173').replace(/\/$/, '');
export const PASSWORD = process.env.DEMO_PASSWORD || '123456';
export const SHOTS = 'screenshots/e2e';
mkdirSync(SHOTS, { recursive: true });

export async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

export async function tokenFor(who) {
  const r = await api('/auth/login', { method: 'POST', body: { email: `${who}@demo.com`, password: PASSWORD } });
  if (!r.data.token) throw new Error(`login ${who}: ${r.data.message}`);
  return r.data.token;
}

// A browser page; mobile = 375px phone. Collects page errors so tests can assert there are none.
export async function openBrowser({ mobile = false, login } = {}) {
  const browser = await chromium.launch({ executablePath: CHROME });
  const ctx = await browser.newContext(mobile
    ? { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: 1440, height: 900 } });
  if (login) {
    const token = await tokenFor(login);
    await ctx.addInitScript((t) => { if (!sessionStorage.getItem('e2e')) { localStorage.setItem('token', t); sessionStorage.setItem('e2e', '1'); } }, token);
  }
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/favicon/.test(m.location()?.url || '') && page.errors.push(m.text()));
  page.go = (path) => page.goto(BASE + path, { waitUntil: 'networkidle' });
  return { browser, page };
}

// A product of the demo seller with enough stock, so tests can order it and give the stock back after
export async function stockedProduct(sellerToken, min = 2) {
  const mine = (await api('/products/mine', { token: sellerToken })).data;
  const p = mine.find((x) => x.stock >= min);
  if (!p) throw new Error('no demo product with stock');
  return p;
}
