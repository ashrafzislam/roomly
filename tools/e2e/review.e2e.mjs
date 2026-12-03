// Reviews: a customer writes a review with the star picker, edits it, then deletes it.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, api, tokenFor, SHOTS } from './helpers.mjs';

let browser, productId, customer;
after(async () => {
  const r = productId && (await api(`/products/${productId}/reviews`, { token: customer })).data;
  if (r?.mine) await api(`/reviews/${r.mine._id}`, { method: 'DELETE', token: customer });
  await browser?.close();
});

test('customer writes, edits and deletes a review', async () => {
  customer = await tokenFor('customer');
  productId = (await api('/products?page=1&limit=3&sort=price-desc')).data.items[1]._id;
  const before = (await api(`/products/${productId}`)).data.ratingCount || 0;
  const opened = await openBrowser({ login: 'customer' });
  browser = opened.browser;
  const { page } = opened;
  await page.go(`/product/${productId}`);
  const form = page.locator('.review-form');
  await form.scrollIntoViewIfNeeded();

  await form.getByRole('button', { name: 'Post review' }).click();
  assert.match(await form.locator('[role=alert]').textContent(), /star rating/);

  await form.locator('label', { hasText: '4 stars' }).click();
  await form.getByLabel(/Title/).fill('E2E: solid and well made');
  await form.getByLabel(/Your review/).fill('Automated end-to-end test review.');
  await form.getByRole('button', { name: 'Post review' }).click();
  const mine = page.locator('.your-review');
  await mine.getByText('E2E: solid and well made').waitFor();
  await page.locator('.rating-line', { hasText: `${before + 1} review` }).waitFor();
  await page.screenshot({ path: `${SHOTS}/review-desktop.png` });

  await mine.getByRole('button', { name: 'Edit' }).click();
  await page.locator('.review-form label', { hasText: '5 stars' }).click();
  await page.locator('.review-form').getByRole('button', { name: 'Update review' }).click();
  await page.locator('.your-review [aria-label="5.0 out of 5 stars"]').waitFor();

  await page.locator('.your-review').getByRole('button', { name: 'Delete' }).click();
  await page.locator('.review-form').waitFor();
  assert.equal((await api(`/products/${productId}`)).data.ratingCount || 0, before);
  assert.deepEqual(page.errors, []);
});
