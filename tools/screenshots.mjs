// End-to-end check + screenshots with Playwright (uses your installed Chrome, no browser download).
//   BASE=http://localhost:4180 node screenshots.mjs          test + screenshots into /screenshots
//   BASE=https://... node screenshots.mjs --test-only         test only (no screenshots)
// It places one COD order as the demo customer and changes its status as the demo seller;
// run `npm run seed` afterwards to clean up.
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { CHROME } from './chrome.mjs';

const BASE = process.env.BASE || 'http://localhost:4180';
const TEST_ONLY = process.argv.includes('--test-only');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SHOTS = join(ROOT, 'screenshots');
mkdirSync(SHOTS, { recursive: true });

const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok, info }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };
const api = (path, body, token) =>
  fetch(BASE + '/api' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  }).then((r) => r.json());

const browser = await chromium.launch({ executablePath: CHROME, args: ['--ignore-gpu-blocklist'] });

async function newPage(mobile) {
  const ctx = await browser.newContext(mobile
    ? { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text()) && page.errors.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && !/favicon/.test(r.url()) && page.errors.push(r.status() + ' ' + r.url()));
  return page;
}

// Scroll through the page so every scroll-reveal section is shown, then return to the top
async function revealAll(page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 300) { window.scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 150)); }
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.waitForTimeout(900);
}
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const modelLoaded = (page) => page.waitForFunction(() => document.querySelector('.viewer model-viewer, .showcase-stage model-viewer')?.loaded, null, { timeout: 30000 }).then(() => true, () => false);

const products = await api('/products');
const armchair = products.find((p) => p.name === 'Royal Damask Armchair') || products[0];
const corset = products.find((p) => p.name === 'Leather Corset Top') || products[1];

// ---------------- desktop: full flow ----------------
{
  const page = await newPage(false);
  await page.goto(BASE + '/');
  await page.waitForSelector('.category-card img', { timeout: 20000 });
  check('home: categories', (await page.locator('.category-card').count()) >= 8);
  check('home: hero 3D canvas', await page.locator('.hero-canvas canvas').count() === 1);
  await revealAll(page);
  check('home: featured model loads', await modelLoaded(page));
  if (!TEST_ONLY) {
    await page.screenshot({ path: join(SHOTS, 'desktop-home-top.png') });
    await page.screenshot({ path: join(SHOTS, 'desktop-home.png'), fullPage: true });
  }

  // language pill + full-screen menu
  await page.click('.lang-pill button:has-text("বাংলা")');
  check('nav: language pill', (await page.getAttribute('html', 'lang')) === 'bn');
  await page.click('.lang-pill button:has-text("EN")');
  await page.click('.menu-btn');
  await page.waitForTimeout(800);
  check('nav: full-screen menu opens', await page.locator('.menu-overlay').evaluate((el) => getComputedStyle(el).visibility === 'visible'));
  await page.click('.menu-links a:has-text("Shop")');
  await page.waitForURL('**/shop');
  await page.waitForSelector('.product-card:not(.skeleton)');
  const cards = () => page.locator('.grid .product-card:not(.skeleton)').count();
  const settle = () => page.waitForTimeout(1400); // debounce + API
  check('shop: first page of 24', (await cards()) === Math.min(24, products.length), `${await cards()} of ${products.length}`);
  if (products.length > 24) {
    await page.click('.load-more button');
    await page.waitForFunction(() => document.querySelectorAll('.grid .product-card').length > 24);
    check('shop: load more', (await cards()) === Math.min(48, products.length), `${await cards()} shown`);
  }
  const chipText = await page.locator('.chips .chip').nth(1).innerText();
  const [catName, catCount] = [chipText.replace(/\s*\d+$/, '').trim(), Number(chipText.match(/(\d+)$/)?.[1])];
  await page.locator('.chips .chip').nth(1).click();
  await settle();
  check('shop: category filter + count', (await page.locator('.page-head p').innerText()).startsWith(`${catCount} product`), `${catName} ${catCount}`);
  await page.locator('.chips .chip').first().click();
  await page.selectOption('.sort-select', 'price-asc');
  await settle();
  const prices = await page.locator('.grid .price').allInnerTexts();
  const nums = prices.map((t) => Number(t.replace(/[^\d]/g, '')));
  check('shop: sort low→high', nums.length > 0 && nums.every((n, i) => i === 0 || n >= nums[i - 1]));
  await page.fill('.price-input[aria-label="Minimum price"]', '5000');
  await page.fill('.price-input[aria-label="Maximum price"]', '20000');
  await settle();
  const inRange = (await page.locator('.grid .price').allInnerTexts()).map((t) => Number(t.replace(/[^\d]/g, '')));
  check('shop: price range', inRange.length > 0 && inRange.every((n) => n >= 5000 && n <= 20000), `${inRange.length} products`);
  await page.click('.link-btn');
  await page.fill('.search-input', armchair.name.split(' ').slice(-2).join(' '));
  await settle();
  // wait for the search results (debounce + a slower live API), not a fixed time
  const found = await page.waitForFunction((name) => {
    const cards = [...document.querySelectorAll('.grid .product-card:not(.skeleton)')];
    return cards.length > 0 && cards.length < 24 && cards.some((c) => c.textContent.includes(name));
  }, armchair.name, { timeout: 15000 }).then(() => true, () => false);
  check('shop: search', found);
  await page.click('.link-btn');
  await page.selectOption('.sort-select', 'newest');
  await settle();
  if (!TEST_ONLY) { await page.waitForTimeout(800); await page.screenshot({ path: join(SHOTS, 'desktop-shop.png') }); }

  // product page: 3D, then add to cart
  await page.goto(BASE + `/product/${armchair._id}`);
  check('product: 3D model loads', await modelLoaded(page));
  check('product: related items', (await page.locator('.related .product-card').count()) > 0);
  check('product: gallery (3D + 2 photos)', (await page.locator('.gallery-thumb').count()) >= 3);
  await page.locator('.gallery-thumb').nth(2).click();
  check('product: second-angle photo shows', await page.waitForFunction(() => {
    const i = document.querySelector('.viewer img');
    return i && i.complete && i.naturalWidth > 0 && /-2/.test(i.currentSrc);
  }, null, { timeout: 15000 }).then(() => true, () => false));
  await page.locator('.gallery-thumb.is-3d').click();
  check('product: back to 3D', await modelLoaded(page));
  if (!TEST_ONLY) await page.screenshot({ path: join(SHOTS, 'desktop-product.png') });
  await page.click('.details button:has-text("Add to cart")');
  check('product: toast after add', await page.locator('.toast').first().isVisible());
  check('nav: cart badge', (await page.locator('.badge').innerText()) === '1');

  // chat (rule-based or Gemini, both answer from the database)
  await page.click('.chat-fab');
  await page.fill('.chat-input input', 'What is the delivery charge?');
  await page.click('.chat-input button');
  const reply = await page.waitForSelector('.msg.assistant:not(.typing) >> nth=1', { timeout: 30000 }).then((el) => el.innerText(), () => '');
  check('chat: assistant replies', reply.length > 0, reply.slice(0, 60).replace(/\n/g, ' '));
  await page.click('.chat-fab');

  // login through the UI, then checkout (COD)
  await page.goto(BASE + '/login');
  await page.fill('input[type=email]', 'customer@demo.com');
  await page.fill('input[type=password]', '123456');
  await page.click('form button');
  await page.waitForURL('**/shop');
  check('login: customer', true);
  await page.goto(BASE + '/checkout');
  await page.fill('textarea', 'House 12, Road 5, Dhanmondi, Dhaka');
  if (!TEST_ONLY) await page.screenshot({ path: join(SHOTS, 'desktop-checkout.png') });
  await page.click('.summary button');
  await page.waitForSelector('text=Order placed', { timeout: 20000 }).catch(() => {});
  const placed = await page.locator('text=Order placed').count();
  check('checkout: COD order placed', placed > 0);
  await page.goto(BASE + '/orders');
  await page.waitForSelector('.order', { timeout: 15000 }).catch(() => {});
  check('orders: order listed', (await page.locator('.order').count()) > 0);
  check('desktop: no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
  await page.context().close();
}

// ---------------- seller: dashboard + status change ----------------
{
  const page = await newPage(false);
  await page.goto(BASE + '/login');
  await page.fill('input[type=email]', 'seller@demo.com');
  await page.fill('input[type=password]', '123456');
  await page.click('form button');
  await page.waitForURL('**/seller');
  await page.waitForSelector('.stats .stat');
  check('seller: dashboard loads', (await page.locator('tbody tr').count()) > 0);
  const select = page.locator('tbody tr').first().locator('select').last();
  await select.selectOption('confirmed');
  // the server answers, then the list reloads; check the saved value through the API too
  await page.waitForTimeout(3000);
  const sellerToken = (await api('/auth/login', { email: 'seller@demo.com', password: '123456' })).token;
  const saved = await api('/orders/seller', null, sellerToken);
  check('seller: status changed', (await select.inputValue()) === 'confirmed' && saved[0]?.status === 'confirmed', saved[0]?.status);
  if (!TEST_ONLY) await page.screenshot({ path: join(SHOTS, 'desktop-seller-dashboard.png') });
  check('seller: no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
  await page.context().close();
}

// ---------------- mobile 375px ----------------
{
  const page = await newPage(true);
  await page.goto(BASE + '/');
  await page.waitForSelector('.category-card img', { timeout: 20000 });
  await revealAll(page);
  check('mobile home: no sideways scroll', (await overflow(page)) <= 0);
  if (!TEST_ONLY) {
    await page.screenshot({ path: join(SHOTS, 'mobile-home-top.png') });
    await page.screenshot({ path: join(SHOTS, 'mobile-home.png'), fullPage: true });
  }
  await page.goto(BASE + '/shop');
  await page.waitForSelector('.product-card:not(.skeleton)');
  check('mobile shop: no sideways scroll', (await overflow(page)) <= 0);
  if (!TEST_ONLY) await page.screenshot({ path: join(SHOTS, 'mobile-shop.png') });
  await page.goto(BASE + `/product/${corset._id}`);
  check('mobile product: 3D model loads', await modelLoaded(page));
  check('mobile product: no sideways scroll', (await overflow(page)) <= 0);
  const bar = await page.locator('.buy-bar').boundingBox();
  const bar2 = await page.locator('.buy-bar').boundingBox();
  check('mobile product: buy bar pinned to bottom', bar2 && Math.abs(bar2.y + bar2.height - 812) <= 1, JSON.stringify(bar2));
  if (!TEST_ONLY) await page.screenshot({ path: join(SHOTS, 'mobile-product.png') });
  await page.click('.buy-bar .btn');
  // log in by API and open checkout
  const { token } = await api('/auth/login', { email: 'customer@demo.com', password: '123456' });
  await page.evaluate((t) => localStorage.setItem('token', t), token);
  await page.goto(BASE + '/checkout');
  await page.waitForSelector('.summary');
  check('mobile checkout: no sideways scroll', (await overflow(page)) <= 0);
  if (!TEST_ONLY) await page.screenshot({ path: join(SHOTS, 'mobile-checkout.png') });
  await page.click('.menu-btn');
  await page.waitForTimeout(800);
  if (!TEST_ONLY) await page.screenshot({ path: join(SHOTS, 'mobile-menu.png') });
  await page.click('.menu-btn');
  const seller = await api('/auth/login', { email: 'seller@demo.com', password: '123456' });
  await page.evaluate((t) => localStorage.setItem('token', t), seller.token);
  await page.goto(BASE + '/seller');
  await page.waitForSelector('.stats .stat');
  check('mobile dashboard: no sideways scroll', (await overflow(page)) <= 0);
  if (!TEST_ONLY) await page.screenshot({ path: join(SHOTS, 'mobile-seller-dashboard.png') });
  check('mobile: no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
  await page.context().close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
