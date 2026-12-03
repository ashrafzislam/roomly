// Checkout at 375px: cart → delivery (inline validation, district → delivery charge) → payment → confirmation →
// "Track your order". The test order is cancelled by the seller afterwards, which returns the stock.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, tokenFor, api, stockedProduct, SHOTS } from './helpers.mjs';

let browser, orderId, seller;
after(async () => {
  if (orderId) await api(`/orders/${orderId}/status`, { method: 'PATCH', token: seller, body: { status: 'cancelled' } });
  await browser?.close();
});

test('customer checks out with cash on delivery on a phone', async () => {
  seller = await tokenFor('seller');
  const product = await stockedProduct(seller);
  const opened = await openBrowser({ mobile: true, login: 'customer' });
  browser = opened.browser;
  const { page } = opened;

  await page.go(`/product/${product._id}`);
  await page.locator('.buy-bar .btn').click(); // mobile "Add to cart"
  await page.go('/cart');
  assert.match(await page.locator('.checkout-steps li.current').textContent(), /Cart/);
  await page.getByRole('button', { name: 'Continue to delivery' }).click();
  await page.waitForURL('**/checkout');

  // inline validation: a wrong phone number is explained, and nothing is sent
  await page.fill('#name', 'E2E Test');
  await page.fill('#phone', '0123');
  await page.locator('.checkout-bar .btn').click();
  assert.match(await page.locator('#phone-err').textContent(), /11-digit/);

  await page.fill('#phone', '01812345678');
  await page.selectOption('#division', 'Dhaka');
  await page.selectOption('#district', 'Dhaka');
  assert.match(await page.locator('.delivery-note').textContent(), /inside Dhaka/);
  await page.fill('#address', 'House 7, Road 3, Dhanmondi');
  await page.screenshot({ path: `${SHOTS}/checkout-delivery-mobile.png` });
  await page.locator('.checkout-bar .btn').click();
  await page.getByRole('heading', { name: 'Payment' }).waitFor();

  // bKash needs a TrxID; switch back to COD to place the order
  await page.locator('label.pay.bkash').click();
  await page.locator('.checkout-bar .btn').click();
  assert.match(await page.locator('#transactionId-err').textContent(), /transaction ID/i);
  await page.locator('label.pay.cod').click();
  await page.screenshot({ path: `${SHOTS}/checkout-payment-mobile.png` });
  await page.locator('.checkout-bar .btn').click();

  await page.waitForURL(/\/order\/[a-f0-9]{24}$/);
  orderId = page.url().split('/').pop();
  await page.getByText('Thank you! Your order is placed.').waitFor();
  assert.match(await page.locator('.confirm-number').textContent(), new RegExp(orderId.slice(-6).toUpperCase()));
  await page.screenshot({ path: `${SHOTS}/checkout-confirmation-mobile.png`, fullPage: true });

  await page.getByRole('link', { name: 'Track your order' }).click();
  await page.waitForURL('**/orders#*');
  await page.locator(`#order-${orderId} .timeline`).waitFor();
  assert.equal(await page.locator('.navbar-cart-count, a[href="/cart"] .badge').count(), 0, 'cart is empty after ordering');
  assert.deepEqual(page.errors, []);
});
