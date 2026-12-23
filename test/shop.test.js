import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createShop } from '../server/index.js';
import { priceCart } from '../public/js/core.js';
import { settings } from '../public/js/defaults.js';

let server, base, token;
const call = async (method, path, body, auth) => {
  const r = await fetch(base + path, { method, body: body && JSON.stringify(body), headers: auth ? { authorization: 'Bearer ' + token } : {} });
  return { status: r.status, data: await r.json() };
};
const order = (over = {}) => ({ customer: { name: 'Test', email: 'T@example.com', address: '1 St', city: 'X', postcode: '1', country: 'Y' }, payment: 'card', shippingId: 'standard', lines: [{ id: 'facet-moka', color: 'Ink', qty: 1 }], ...over });
const stock = async id => (await call('GET', '/api/shop')).data.products.find(p => p.id === id).stock;

before(async () => { server = createShop({ dbFile: ':memory:', adminPassword: 'pw' }); await new Promise(r => server.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + server.address().port; });
after(() => server.close());

test('discount, free delivery and tax', () => {
  const lines = [{ price: 10000, qty: 1 }];
  assert.equal(priceCart({ lines, settings }).total, 10000 + 700 + 800);
  assert.equal(priceCart({ lines, settings, promo: { type: 'percent', value: 10 } }).total, 9000 + 700 + 720);
  assert.equal(priceCart({ lines, settings, promo: { type: 'shipping' } }).shipping, 0);
  assert.equal(priceCart({ lines, settings, promo: { type: 'amount', value: 99999 } }).total, 700);
  assert.equal(priceCart({ lines: [{ price: 12000, qty: 1 }], settings }).shipping, 0);
  assert.equal(priceCart({ lines: [{ price: 12000, qty: 1 }], settings, shippingId: 'express' }).shipping, 1800);
});
test('an order uses server prices and takes stock', async () => {
  const r = await call('POST', '/api/orders', order({ lines: [{ id: 'facet-moka', color: 'Ink', qty: 1, price: 1 }], promo: 'welcome10' }));
  assert.equal(r.status, 200); assert.equal(r.data.subtotal, 5400); assert.equal(r.data.discount, 540);
  assert.equal(await stock('facet-moka'), 3);
  assert.equal((await call('POST', '/api/orders/find', { id: r.data.id, email: 't@example.com' })).data.id, r.data.id);
  assert.equal((await call('POST', '/api/orders/find', { id: r.data.id, email: 'other@example.com' })).status, 404);
});
test('overselling is refused, also when split over colours', async () => {
  const before = await stock('facet-moka');
  const r = await call('POST', '/api/orders', order({ lines: [{ id: 'facet-moka', color: 'Ink', qty: 2 }, { id: 'facet-moka', color: 'Tomato', qty: 2 }] }));
  assert.equal(r.status, 400); assert.equal(await stock('facet-moka'), before);
  for (const qty of [0, -1, 1.5, 'x']) assert.equal((await call('POST', '/api/orders', order({ lines: [{ id: 'daily-mug', qty }] }))).status, 400);
});
test('admin is locked, then works', async () => {
  assert.equal((await call('GET', '/api/admin')).status, 401);
  assert.equal((await call('POST', '/api/admin/login', { password: 'no' })).status, 401);
  token = (await call('POST', '/api/admin/login', { password: 'pw' })).data.token;
  const p = { name: 'Test Thing', category: 'Kitchen', price: 500, stock: 2, art: 'mug', colors: [{ name: 'Red', hex: '#ff0000' }], active: true };
  assert.equal((await call('POST', '/api/admin/products', p, true)).status, 200);
  assert.equal((await call('POST', '/api/admin/products', p, true)).status, 409);
  assert.equal((await call('PUT', '/api/admin/products/test-thing', { ...p, price: 700, active: false }, true)).status, 200);
  assert.ok(!(await call('GET', '/api/shop')).data.products.some(x => x.id === 'test-thing'), 'hidden products stay out of the shop');
  assert.equal((await call('PUT', '/api/admin/products/test-thing', { ...p, colors: [{ name: 'x', hex: '"><script>' }] }, true)).status, 400);
  assert.equal((await call('DELETE', '/api/admin/products/test-thing', null, true)).status, 200);
});
test('cancelling returns stock once', async () => {
  const start = await stock('swell-vase'), { data: o } = await call('POST', '/api/orders', order({ lines: [{ id: 'swell-vase', qty: 3 }] }));
  for (let i = 0; i < 2; i++) await call('PUT', '/api/admin/orders/' + o.id, { status: 'cancelled' }, true);
  assert.equal(await stock('swell-vase'), start);
  await call('PUT', '/api/admin/orders/' + o.id, { status: 'new' }, true);
  assert.equal(await stock('swell-vase'), start - 3);
});
test('no leaks', async () => {
  assert.ok(!('promos' in (await call('GET', '/api/shop')).data.settings));
  for (const p of ['/../package.json', '/%2e%2e/package.json', '/..%2fserver/db.js']) assert.equal((await fetch(base + p)).status, 404);
});
