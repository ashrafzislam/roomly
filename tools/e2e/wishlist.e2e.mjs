// Wishlist: a guest saves a product, logs in, the heart is merged into the account; remove it on /wishlist.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, PASSWORD, SHOTS } from './helpers.mjs';

let browser;
after(() => browser?.close());

test('guest wishlist is merged into the account after login', async () => {
  const opened = await openBrowser({ mobile: true });
  browser = opened.browser;
  const { page } = opened;
  await page.go('/shop');
  const heart = page.locator('.product-card .heart-btn').nth(2);
  const label = await heart.getAttribute('aria-label'); // "Save <name> to wishlist"
  const name = label.replace(/^Save /, '').replace(/ to wishlist$/, '');
  await heart.click();
  assert.equal(await heart.getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('a[href="/wishlist"] .badge').textContent(), '1');

  await page.go('/login');
  await page.fill('input[type=email]', 'customer@demo.com');
  await page.fill('input[type=password]', PASSWORD);
  await page.click('button.btn.full');
  await page.waitForURL('**/shop');
  await page.go('/wishlist');
  const card = page.locator('.wish-card', { hasText: name });
  await card.waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('wishlist')), null, 'local copy cleared after merge');
  await page.screenshot({ path: `${SHOTS}/wishlist-mobile.png` });

  await card.getByRole('button', { name: `Remove ${name} from wishlist` }).click();
  await card.waitFor({ state: 'detached' });
  assert.deepEqual(page.errors, []);
});
