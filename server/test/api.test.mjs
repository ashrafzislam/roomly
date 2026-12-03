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

describe('orders: checkout validation and status changes', () => {
  let item, orderId, stockBefore;
  const shipping = { name: 'Test Customer', phone: '01712345678', division: 'Dhaka', district: 'Gazipur', address: 'House 1, Road 2, Test area', note: 'automated test' };
  before(async () => {
    const mine = (await call('/products/mine', { token: seller })).data;
    item = mine.find((p) => p.stock >= 2);
    assert.ok(item, 'the demo seller has a product with stock');
    stockBefore = item.stock;
  });
  const place = (body) => call('/orders', { method: 'POST', token: customer, body: { items: [{ productId: item._id, quantity: 1 }], shipping, payment: { method: 'cod' }, ...body } });

  test('rejects bad phone numbers, unknown districts and bad TrxIDs', async () => {
    assert.equal((await place({ shipping: { ...shipping, phone: '01234567890' } })).status, 400); // 012 is not a mobile operator
    assert.equal((await place({ shipping: { ...shipping, phone: '0171234567' } })).status, 400); // 10 digits
    assert.equal((await place({ shipping: { ...shipping, district: 'Atlantis' } })).status, 400);
    assert.equal((await place({ shipping: { ...shipping, division: 'Sylhet', district: 'Gazipur' } })).status, 400);
    assert.equal((await place({ payment: { method: 'bkash', transactionId: '' } })).status, 400);
    assert.equal((await place({ payment: { method: 'bkash', transactionId: 'abc$%^' } })).status, 400);
    assert.equal((await place({ shipping: { ...shipping, address: 'x'.repeat(301) } })).status, 400);
    assert.equal((await call('/orders', { method: 'POST', body: {} })).status, 401);
  });

  test('places an order: server price, delivery from the district, history, saved address', async () => {
    const r = await place({ items: [{ productId: item._id, quantity: 1, price: 1 }], shipping: { ...shipping, area: 'inside_dhaka' } });
    assert.equal(r.status, 201, r.data.message);
    orderId = r.data._id;
    assert.equal(r.data.items[0].price, item.price, 'price comes from the database');
    assert.equal(r.data.shipping.area, 'outside_dhaka', 'Gazipur is outside Dhaka even if the browser says otherwise');
    assert.equal(r.data.total, item.price + r.data.deliveryCharge);
    assert.equal(r.data.history[0].status, 'pending');
    const me = (await call('/auth/me', { token: customer })).data;
    assert.equal(me.lastAddress.district, 'Gazipur');
  });

  test('only the customer or the seller can see the order', async () => {
    assert.equal((await call(`/orders/${orderId}`, { token: customer })).status, 200);
    assert.equal((await call(`/orders/${orderId}`, { token: seller })).status, 200);
    assert.equal((await call(`/orders/${orderId}`)).status, 401);
    assert.equal((await call('/orders/not-an-id', { token: customer })).status, 404);
  });

  test('customers cannot change status; invalid transitions are refused', async () => {
    assert.equal((await call(`/orders/${orderId}/status`, { method: 'PATCH', token: customer, body: { status: 'delivered' } })).status, 403);
    assert.equal((await call(`/orders/${orderId}/status`, { method: 'PATCH', token: seller, body: { status: 'delivered' } })).status, 400);
    assert.equal((await call(`/orders/${orderId}/status`, { method: 'PATCH', token: seller, body: { status: 'bogus' } })).status, 400);
  });

  test('seller confirms, ships, then cancels: stock comes back, cancelled is final', async () => {
    for (const status of ['confirmed', 'shipped']) {
      const r = await call(`/orders/${orderId}/status`, { method: 'PATCH', token: seller, body: { status } });
      assert.equal(r.status, 200, r.data.message);
      assert.equal(r.data.status, status);
    }
    const mid = (await call(`/products/${item._id}`)).data.stock;
    assert.equal(mid, stockBefore - 1);
    const c = await call(`/orders/${orderId}/status`, { method: 'PATCH', token: seller, body: { status: 'cancelled' } });
    assert.equal(c.status, 200);
    assert.deepEqual(c.data.history.map((h) => h.status), ['pending', 'confirmed', 'shipped', 'cancelled']);
    assert.equal((await call(`/products/${item._id}`)).data.stock, stockBefore);
    const again = await call(`/orders/${orderId}/status`, { method: 'PATCH', token: seller, body: { status: 'pending' } });
    assert.equal(again.status, 400);
    assert.equal((await call(`/products/${item._id}`)).data.stock, stockBefore, 'stock is not returned twice');
  });
});

test('client and server use the same district list', async () => {
  const { readFile } = await import('node:fs/promises');
  const a = await readFile(new URL('../src/bd-locations.js', import.meta.url), 'utf8');
  const b = await readFile(new URL('../../client/src/bd-locations.js', import.meta.url), 'utf8');
  const body = (s) => s.slice(s.indexOf('export const DIVISIONS'));
  assert.equal(body(a), body(b));
});

describe('product size', () => {
  test('every product has a structured size in cm', async () => {
    const r = await call('/products?page=1&limit=60');
    for (const p of r.data.items) assert.ok(p.size?.w > 0 && p.size?.d > 0 && p.size?.h > 0, `${p.name} has a size`);
  });
  test('seller size input is validated (nothing is saved when it is wrong)', async () => {
    const mine = (await call('/products/mine', { token: seller })).data[0];
    for (const size of [{ w: -1, d: 2, h: 3 }, { w: 1, d: '', h: 3 }, { w: 1, d: 2, h: 99999 }, 'big']) {
      const r = await call(`/products/${mine._id}`, { method: 'PUT', token: seller, body: { size } });
      assert.equal(r.status, 400, JSON.stringify(size));
    }
    assert.deepEqual((await call(`/products/${mine._id}`)).data.size, mine.size);
  });
});

describe('product filters and sorting (server side)', () => {
  const list = async (q) => (await call(`/products?page=1&limit=60&${q}`)).data;
  test('price range, in stock, 3D only, category', async () => {
    const r = await list('minPrice=1000&maxPrice=5000&inStock=1&has3d=1&category=Lighting');
    assert.ok(r.items.length > 0);
    for (const p of r.items) {
      assert.ok(p.price >= 1000 && p.price <= 5000);
      assert.ok(p.stock > 0);
      assert.ok(p.media?.model || p.modelUrl);
      assert.equal(p.category, 'Lighting');
    }
  });
  test('price sorts are ordered and the count matches', async () => {
    const asc = await list('sort=price-asc');
    const prices = asc.items.map((p) => p.price);
    assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
    const desc = await list('sort=price-desc');
    assert.ok(desc.items[0].price >= desc.items.at(-1).price);
    assert.equal(asc.total, desc.total);
  });
  test('relevance puts name matches first', async () => {
    const r = await list('search=lamp&sort=relevance');
    assert.ok(r.items.length > 0);
    assert.match(r.items[0].name, /lamp/i);
  });
  test('colour filter, colour facets and bad input are safe', async () => {
    const facets = (await list('')).colors;
    assert.ok(Array.isArray(facets));
    if (facets.length) {
      const c = facets[0].name;
      const r = await list(`color=${encodeURIComponent(c)}`);
      for (const p of r.items) assert.ok(p.colors.some((x) => x.toLowerCase() === c.toLowerCase()));
    }
    for (const q of ['minPrice=abc', 'sort=$where', 'color=.*', 'category[$ne]=x', 'page=-5&limit=9999', 'minRating=99']) {
      assert.equal((await call(`/products?page=1&${q}`)).status, 200, q);
    }
    assert.equal((await list('color=.*')).total, 0, 'regex characters are matched literally');
  });
});

describe('seller dashboard data', () => {
  test('stats: KPIs, 30 days, top products, recent reviews; sellers only', async () => {
    assert.equal((await call('/orders/stats', { token: customer })).status, 403);
    const r = await call('/orders/stats', { token: seller });
    assert.equal(r.status, 200);
    for (const k of ['revenue', 'sales', 'orders', 'pending', 'products', 'lowStock']) assert.equal(typeof r.data[k], 'number', k);
    assert.equal(r.data.days.length, 30);
    assert.ok(Array.isArray(r.data.topProducts) && Array.isArray(r.data.recentReviews));
  });
  test('seller order list only contains the seller\'s own lines', async () => {
    const mine = new Set((await call('/products/mine', { token: seller })).data.map((p) => p._id));
    const orders = (await call('/orders/seller', { token: seller })).data;
    for (const o of orders) for (const i of o.items) assert.ok(mine.has(i.product));
  });
});
