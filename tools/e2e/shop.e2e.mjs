// Shop filters on a phone: bottom sheet, filters in the URL, chips, clear all.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, SHOTS } from './helpers.mjs';

let browser;
after(() => browser?.close());

test('shop filters: bottom sheet on mobile, synced to the URL', async () => {
  const opened = await openBrowser({ mobile: true });
  browser = opened.browser;
  const { page } = opened;
  await page.go('/shop');
  const before = Number(await page.locator('.shop-status b').textContent());

  await page.getByRole('button', { name: /Filters/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Filters' });
  await sheet.waitFor();
  await sheet.getByRole('button', { name: /^Lighting/ }).click();
  await sheet.getByLabel('In stock only').click();
  await page.waitForFunction(() => /stock=1/.test(location.search));
  await sheet.getByLabel('3D / AR view only').click();
  await page.waitForFunction(() => /ar=1/.test(location.search) && /stock=1/.test(location.search) && /category=Lighting/.test(location.search));
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/shop-filter-sheet-mobile.png` });
  await sheet.getByRole('button', { name: /^Show \d+/ }).click();
  await page.waitForTimeout(400);

  const after = Number(await page.locator('.shop-status b').textContent());
  assert.ok(after > 0 && after < before, `${after} < ${before}`);
  assert.equal(await page.locator('.active-chip').count(), 3);
  for (const cat of await page.locator('.product-card .eyebrow').allTextContents()) assert.match(cat, /lighting/i);

  await page.selectOption('.sort-box select', 'price-asc');
  await page.waitForFunction(() => /sort=price-asc/.test(location.search));
  await page.reload({ waitUntil: 'networkidle' });
  assert.equal(await page.locator('.active-chip').count(), 3, 'filters survive a reload (URL)');

  await page.getByRole('button', { name: 'Clear all' }).first().click();
  await page.waitForFunction(() => !/category=/.test(location.search));
  assert.equal(await page.locator('.active-chip').count(), 0);
  assert.deepEqual(page.errors, []);
});
