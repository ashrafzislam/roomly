// Compare at 375px: pick 3 from the shop, a 4th is refused politely, tray → /compare table with highlights.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, SHOTS } from './helpers.mjs';

let browser;
after(() => browser?.close());

test('compare up to 3 products on a phone', async () => {
  const opened = await openBrowser({ mobile: true });
  browser = opened.browser;
  const { page } = opened;
  await page.go('/shop');
  const buttons = page.locator('.product-card .compare-btn');
  for (let i = 0; i < 3; i++) await buttons.nth(i).click();
  await page.locator('.compare-tray.open').waitFor();
  assert.equal(await page.locator('.tray-item:not(.empty)').count(), 3);

  await buttons.nth(3).click();
  await page.getByText('You can compare up to 3 products').waitFor();
  assert.equal(await buttons.nth(3).getAttribute('aria-pressed'), 'false');
  await page.screenshot({ path: `${SHOTS}/compare-tray-mobile.png` });

  await page.locator('.compare-tray').getByRole('link', { name: 'Compare (3)' }).click();
  await page.waitForURL('**/compare');
  await page.locator('.compare-table').waitFor();
  assert.equal(await page.locator('.compare-table thead th').count(), 4);
  assert.equal(await page.locator('.best-tag:has-text("Lowest price")').count() >= 1, true);
  for (const row of ['Price', 'Rating', 'Size (W × D × H)', 'Category', 'Stock', '3D & AR']) {
    assert.equal(await page.locator(`th[scope=row]:has-text("${row}")`).count(), 1, row);
  }
  // sideways scroll keeps the row names visible
  await page.locator('.compare-scroll').evaluate((el) => { el.scrollLeft = 200; });
  const box = await page.locator('th[scope=row]').first().boundingBox();
  assert.ok(box.x < 40, 'row header stays at the left edge');
  await page.screenshot({ path: `${SHOTS}/compare-page-mobile.png`, fullPage: true });

  await page.locator('.cmp-remove').first().click();
  await page.waitForFunction(() => document.querySelectorAll('.compare-table thead th').length === 3);
  assert.deepEqual(page.errors, []);
});
