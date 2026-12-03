// "Will it fit?" on the product page at 375px: fits / tight / too big, unit switch, remembered space.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, api, SHOTS } from './helpers.mjs';

let browser;
after(() => browser?.close());

test('will it fit: results, feet, and the space is remembered', async () => {
  const list = (await api('/products?category=Furniture&page=1&limit=5')).data.items;
  const p = list.find((x) => x.size?.w > 20) || list[0];
  const opened = await openBrowser({ mobile: true });
  browser = opened.browser;
  const { page } = opened;
  await page.go(`/product/${p._id}`);
  const panel = page.locator('.fit');
  await panel.scrollIntoViewIfNeeded();
  const inputs = panel.locator('input[type=number]');

  const big = Math.max(p.size.w, p.size.d) + 50;
  await inputs.nth(0).fill(String(big)); await inputs.nth(1).fill(String(big));
  assert.equal(await panel.locator('.fit-badge').textContent(), 'Fits');

  await inputs.nth(0).fill(String(Math.max(p.size.w, p.size.d) + 3)); await inputs.nth(1).fill(String(Math.max(p.size.w, p.size.d) + 3));
  assert.equal(await panel.locator('.fit-badge').textContent(), 'Tight fit');

  await inputs.nth(0).fill(String(Math.min(p.size.w, p.size.d) - 5));
  assert.equal(await panel.locator('.fit-badge').textContent(), 'Too big');
  assert.equal(await panel.locator('svg.fit-plan rect').count(), 2, 'top-down plan drawn');
  await panel.screenshot({ path: `${SHOTS}/fit-too-big-mobile.png` });

  await panel.getByRole('button', { name: 'feet' }).click();
  assert.match(await panel.locator('.fit-plan .fit-dim').first().textContent(), /ft$/);

  await page.reload({ waitUntil: 'networkidle' });
  assert.equal(await page.locator('.fit .fit-badge').textContent(), 'Too big', 'space remembered after reload');
  assert.deepEqual(page.errors, []);
});
