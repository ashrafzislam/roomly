// API tests. Run against the local server or the live site:
//   node --test server/test/                                   (http://localhost:5000)
//   API_BASE=https://roomly-bd.vercel.app node --test server/test/
// Uses the demo accounts (customer@demo.com / seller@demo.com, password 123456) and cleans up what it creates.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';

const BASE = (process.env.API_BASE || 'http://localhost:5000').replace(/\/$/, '') + '/api';
const PASS = process.env.DEMO_PASSWORD || '123456';

async function call(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}
const login = async (email) => {
  const r = await call('/auth/login', { method: 'POST', body: { email, password: PASS } });
  assert.equal(r.status, 200, `login ${email}: ${r.data.message}`);
  return r.data.token;
};

let customer, seller, product;

before(async () => {
  customer = await login('customer@demo.com');
  seller = await login('seller@demo.com');
  const list = await call('/products?page=1&limit=5&sort=newest');
  product = list.data.items[0];
  assert.ok(product, 'there is at least one product');
});

describe('reviews', () => {
  let reviewId;
  after(async () => {
    // remove the test review if a test failed half-way
    const r = await call(`/products/${product._id}/reviews`, { token: customer });
    if (r.data.mine) await call(`/reviews/${r.data.mine._id}`, { method: 'DELETE', token: customer });
  });

  test('guests can read reviews with a summary', async () => {
    const r = await call(`/products/${product._id}/reviews?sort=highest&limit=3`);
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(r.data.items));
    assert.deepEqual(Object.keys(r.data.summary.distribution).sort(), ['1', '2', '3', '4', '5']);
    assert.equal(r.data.mine, null);
  });

  test('bad product id gives 404, not a crash', async () => {
    assert.equal((await call('/products/not-an-id/reviews')).status, 404);
  });

  test('guests and sellers cannot post reviews', async () => {
    assert.equal((await call(`/products/${product._id}/reviews`, { method: 'POST', body: { rating: 5 } })).status, 401);
    assert.equal((await call(`/products/${product._id}/reviews`, { method: 'POST', body: { rating: 5 }, token: seller })).status, 403);
  });

  test('validation: rating 1-5 whole number, title ≤ 80, body ≤ 1000', async () => {
    const post = (body) => call(`/products/${product._id}/reviews`, { method: 'POST', body, token: customer });
    assert.equal((await post({ rating: 0 })).status, 400);
    assert.equal((await post({ rating: 6 })).status, 400);
    assert.equal((await post({ rating: 3.5 })).status, 400);
    assert.equal((await post({ rating: 4, title: 'x'.repeat(81) })).status, 400);
    assert.equal((await post({ rating: 4, body: 'x'.repeat(1001) })).status, 400);
    assert.equal((await post({ rating: 4, title: { $gt: '' } })).status, 400);
  });

  test('a customer creates, then edits, their single review; product rating follows', async () => {
    const before = (await call(`/products/${product._id}`)).data;
    const created = await call(`/products/${product._id}/reviews`, { method: 'POST', body: { rating: 5, title: 'Test review', body: 'Automated test' }, token: customer });
    assert.equal(created.status, 201, created.data.message);
    reviewId = created.data._id;
    assert.equal(created.data.user.name.includes('@'), false, 'no e-mail leaks');

    const edited = await call(`/products/${product._id}/reviews`, { method: 'POST', body: { rating: 2, title: 'Edited' }, token: customer });
    assert.equal(edited.status, 200);
    assert.equal(edited.data._id, reviewId, 'same review, not a second one');

    const after = (await call(`/products/${product._id}`)).data;
    assert.equal(after.ratingCount, (before.ratingCount || 0) + 1);
    const mine = (await call(`/products/${product._id}/reviews`, { token: customer })).data.mine;
    assert.equal(mine.rating, 2);
  });

  test('only the author (or an admin) can delete a review', async () => {
    assert.equal((await call(`/reviews/${reviewId}`, { method: 'DELETE', token: seller })).status, 403);
    assert.equal((await call(`/reviews/${reviewId}`, { method: 'DELETE' })).status, 401);
    const del = await call(`/reviews/${reviewId}`, { method: 'DELETE', token: customer });
    assert.equal(del.status, 200);
    assert.equal((await call(`/reviews/${reviewId}`, { method: 'DELETE', token: customer })).status, 404);
  });

  test('products can be sorted by rating and filtered to 4 stars and up', async () => {
    const r = await call('/products?page=1&limit=10&sort=rating&minRating=4');
    assert.equal(r.status, 200);
    for (const p of r.data.items) assert.ok(p.ratingAvg >= 4);
    const avgs = r.data.items.map((p) => p.ratingAvg);
    assert.deepEqual(avgs, [...avgs].sort((a, b) => b - a));
  });
});

describe('wishlist', () => {
  let start;
  before(async () => { start = (await call('/wishlist', { token: customer })).data.ids; });
  after(async () => {
    // put the demo customer's wishlist back the way it was
    const now = (await call('/wishlist', { token: customer })).data.ids;
    for (const id of now) if (!start.includes(id)) await call(`/wishlist/${id}`, { method: 'DELETE', token: customer });
    if (start.length) await call('/wishlist', { method: 'POST', body: { productIds: start }, token: customer });
  });

  test('needs a login', async () => {
    assert.equal((await call('/wishlist')).status, 401);
    assert.equal((await call('/wishlist', { method: 'POST', body: { productId: product._id } })).status, 401);
  });

  test('add, list, no duplicates, remove', async () => {
    if (start.includes(product._id)) await call(`/wishlist/${product._id}`, { method: 'DELETE', token: customer });
    const add = await call('/wishlist', { method: 'POST', body: { productId: product._id }, token: customer });
    assert.equal(add.status, 201);
    assert.ok(add.data.ids.includes(product._id));
    const again = await call('/wishlist', { method: 'POST', body: { productId: product._id }, token: customer });
    assert.equal(again.data.ids.filter((x) => x === product._id).length, 1);
    const list = await call('/wishlist', { token: customer });
    assert.ok(list.data.items.some((p) => p._id === product._id));
    const del = await call(`/wishlist/${product._id}`, { method: 'DELETE', token: customer });
    assert.equal(del.data.ids.includes(product._id), false);
  });

  test('guest merge after login accepts many ids, ignores junk', async () => {
    const r = await call('/wishlist', { method: 'POST', body: { productIds: [product._id, 'junk', { $ne: 1 }] }, token: customer });
    assert.equal(r.status, 201);
    assert.ok(r.data.ids.includes(product._id));
  });

  test('unknown or invalid products are rejected', async () => {
    assert.equal((await call('/wishlist', { method: 'POST', body: { productId: 'abc' }, token: customer })).status, 400);
    assert.equal((await call('/wishlist', { method: 'POST', body: { productId: '0123456789abcdef01234567' }, token: customer })).status, 404);
    assert.equal((await call('/wishlist/abc', { method: 'DELETE', token: customer })).status, 404);
  });

  test('products can be fetched by ids (wishlist / compare)', async () => {
    const r = await call(`/products?ids=${product._id},bad&page=1&limit=10`);
    assert.equal(r.status, 200);
    assert.deepEqual(r.data.items.map((p) => p._id), [product._id]);
  });
});
