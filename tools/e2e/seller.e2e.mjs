// Seller dashboard: find a new order, confirm it, then cancel it (in-page confirmation) → stock returns.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, tokenFor, api, stockedProduct, SHOTS } from './helpers.mjs';

let browser, orderId, seller;
after(async () => {
  // if the test stopped half-way, cancel the order so the stock comes back
  if (orderId) await api(`/orders/${orderId}/status`, { method: 'PATCH', token: seller, body: { status: 'cancelled' } });
  await browser?.close();
});

test('seller confirms then cancels an order from the dashboard', async () => {
  seller = await tokenFor('seller');
  const customer = await tokenFor('customer');
  const product = await stockedProduct(seller);
  const placed = await api('/orders', { method: 'POST', token: customer, body: {
    items: [{ productId: product._id, quantity: 1 }],
    shipping: { name: 'E2E Seller Test', phone: '01912345678', division: 'Khulna', district: 'Khulna', address: 'House 1, Road 1, Sonadanga' },
    payment: { method: 'cod' },
  } });
  assert.equal(placed.status, 201, placed.data.message);
  orderId = placed.data._id;
  const short = orderId.slice(-6).toUpperCase();

  const opened = await openBrowser({ login: 'seller' });
  browser = opened.browser;
  const { page } = opened;
  await page.go('/seller');
  await page.locator('.kpi').first().waitFor();
  await page.screenshot({ path: `${SHOTS}/seller-dashboard-desktop.png` });

  await page.getByPlaceholder('Order #, name, phone or product').fill(short);
  const row = page.locator('tbody tr', { hasText: `#${short}` }).first();
  await row.waitFor();
  assert.match(await row.locator('.status-pill').textContent(), /Pending/);
  // only valid next steps are offered
  assert.equal(await row.getByRole('button', { name: 'Mark delivered' }).count(), 0);
  await row.getByRole('button', { name: 'Confirm' }).click();
  await page.waitForFunction((s) => [...document.querySelectorAll('tbody tr')].some((r) => r.textContent.includes(`#${s}`) && r.textContent.includes('Confirmed')), short);

  await row.getByRole('button', { name: 'Details' }).click();
  await page.getByRole('button', { name: 'Cancel order…' }).click();
  await page.screenshot({ path: `${SHOTS}/seller-cancel-confirm-desktop.png` });
  await page.getByRole('button', { name: 'Yes, cancel' }).click();
  await page.waitForFunction((s) => [...document.querySelectorAll('tbody tr')].some((r) => r.textContent.includes(`#${s}`) && r.textContent.includes('Cancelled')), short);

  const after = (await api(`/products/${product._id}`)).data;
  assert.equal(after.stock, product.stock, 'stock returned after cancelling');
  const o = (await api(`/orders/${orderId}`, { token: seller })).data;
  assert.deepEqual(o.history.map((h) => h.status), ['pending', 'confirmed', 'cancelled']);
  orderId = null;
  assert.deepEqual(page.errors, []);
});
