// API CLIENT. Two versions of the same methods:
//   server mode  - talks to server/index.js
//   preview mode - no server found, so data is kept in this browser (localStorage)
import * as defaults from './defaults.js';
import { ShopError, STATUSES, buildOrder, cleanProduct, cleanReview, cleanSettings, findPromo, publicSettings, stockShift } from './core.js';

export const local = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('shop:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('shop:' + k, JSON.stringify(v)); return true; } catch { return false; } },
};

function serverApi() {
  let token = ''; try { token = sessionStorage.getItem('shop:token') ?? ''; } catch {}
  const keep = t => { token = t; try { sessionStorage.setItem('shop:token', t); } catch {} };
  const call = async (method, path, body) => {
    let res;
    try {
      res = await fetch('api/' + path, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) });
    } catch { throw new ShopError('Could not reach the shop. Check that the server is running, then try again.', 0); }
    const data = await res.json().catch(() => ({ error: 'The server sent an unexpected reply.' }));
    if (res.status === 401) keep('');
    if (!res.ok) throw new ShopError(data.error, res.status);
    return data;
  };
  const e = encodeURIComponent;
  return {
    mode: 'server', signedIn: () => !!token,
    shop: () => call('GET', 'shop'),
    reviews: id => call('GET', `products/${e(id)}/reviews`),
    addReview: (id, r) => call('POST', `products/${e(id)}/reviews`, r),
    promo: code => call('POST', 'promo', { code }),
    placeOrder: o => call('POST', 'orders', o),
    findOrder: (id, email) => call('POST', 'orders/find', { id, email }),
    login: async password => keep((await call('POST', 'admin/login', { password })).token),
    logout: () => keep(''),
    admin: () => call('GET', 'admin'),
    saveProduct: (p, isNew) => isNew ? call('POST', 'admin/products', p) : call('PUT', `admin/products/${e(p.id)}`, p),
    deleteProduct: id => call('DELETE', `admin/products/${e(id)}`),
    setStatus: (id, status) => call('PUT', `admin/orders/${e(id)}`, { status }),
    saveSettings: s => call('PUT', 'admin/settings', s),
    clearSamples: () => call('DELETE', 'admin/samples'),
    reset: () => call('POST', 'admin/reset'),
  };
}

function previewApi() {
  const fresh = () => structuredClone({ products: defaults.products, settings: defaults.settings, orders: defaults.sampleOrders(), reviews: {} });
  let db = local.get('db') ?? fresh();
  const copy = structuredClone;
  // Work on a copy, then swap it in: a failed change leaves nothing half-done.
  const change = fn => {
    const next = copy(db), out = fn(next);
    if (!local.set('db', next) && JSON.stringify(next).length > 4e6) throw new ShopError('This browser is out of space for the preview. Remove a photo and try again.');
    db = next; return copy(out ?? adminData());
  };
  const adminData = () => ({ products: db.products, settings: db.settings, orders: [...db.orders].sort((a, b) => b.createdAt - a.createdAt) });
  const edit = fn => { change(d => { fn(d); return {}; }); return copy(adminData()); };
  return {
    mode: 'preview', signedIn: () => true, login: async () => {}, logout: () => {},
    shop: async () => copy({ products: db.products.filter(p => p.active), settings: publicSettings(db.settings) }),
    reviews: async id => copy(db.reviews[id] ?? []),
    addReview: async (id, r) => change(d => d.reviews[id] = [cleanReview(r), ...(d.reviews[id] ?? [])]),
    promo: async code => copy(findPromo(code, db.settings)),
    placeOrder: async input => change(d => {
      const o = buildOrder(input, d);
      for (const l of o.lines) d.products.find(p => p.id === l.id).stock -= l.qty;
      d.orders.push(o); return o;
    }),
    findOrder: async (id, email) => {
      const o = db.orders.find(o => o.id === String(id).trim().toUpperCase() && o.customer.email === String(email).trim().toLowerCase());
      if (!o) throw new ShopError('No order matches that number and email.', 404);
      return copy(o);
    },
    admin: async () => copy(adminData()),
    saveProduct: async (input, isNew) => edit(d => {
      const p = cleanProduct(input, isNew), i = d.products.findIndex(x => x.id === p.id);
      if (isNew) { if (i >= 0) throw new ShopError('A product with that name already exists.'); d.products.push(p); }
      else { if (i < 0) throw new ShopError('That product no longer exists.'); d.products[i] = p; }
    }),
    deleteProduct: async id => edit(d => { d.products = d.products.filter(p => p.id !== id); delete d.reviews[id]; }),
    setStatus: async (id, status) => edit(d => {
      const o = d.orders.find(o => o.id === id);
      if (!o || !STATUSES.includes(status)) throw new ShopError('That order no longer exists.');
      const shift = o.sample ? 0 : stockShift(o.status, status);
      if (shift) for (const l of o.lines) {
        const p = d.products.find(p => p.id === l.id);
        if (shift < 0 && (p?.stock ?? 0) < l.qty) throw new ShopError(`Not enough ${l.name} in stock to reopen this order.`);
        if (p) p.stock += shift * l.qty;
      }
      o.status = status;
    }),
    saveSettings: async s => edit(d => { d.settings = cleanSettings(s); }),
    clearSamples: async () => edit(d => { d.orders = d.orders.filter(o => !o.sample); }),
    reset: async () => edit(d => Object.assign(d, fresh())),
  };
}

export async function connect() {
  const found = await fetch('api/shop').then(r => r.ok && r.headers.get('content-type')?.includes('json')).catch(() => false);
  return found ? serverApi() : previewApi();
}
