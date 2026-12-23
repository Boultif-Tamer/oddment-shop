// HTTP SERVER: JSON API under /api, static files from /public. Node built-ins only.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { ShopError, buildOrder, cleanProduct, cleanReview, cleanSettings, findPromo, publicSettings } from '../public/js/core.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const PUBLIC = join(root, 'public');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon' };
const MAX_BODY = 3e6, SESSION_MS = 8 * 36e5;

export function createShop({ dbFile = join(root, 'data', 'shop.db'), adminPassword = 'admin' } = {}) {
  const db = openDb(dbFile);
  const sessions = new Map();          // token -> expiry. In memory: a restart signs admins out.
  let fails = { n: 0, until: 0 };      // simple brake on password guessing
  const sha = s => createHash('sha256').update(String(s)).digest();

  const adminData = () => ({ products: db.products(), settings: db.settings(), orders: db.orders() });

  // 'METHOD /path/:param' -> handler({ params, body }). An `admin` route needs a signed-in admin.
  const routes = [];
  const on = (spec, fn, admin = false) => {
    const [method, path] = spec.split(' ');
    routes.push({ method, admin, fn, re: new RegExp('^' + path.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$') });
  };
  on('GET /api/shop', () => ({ products: db.products().filter(p => p.active), settings: publicSettings(db.settings()) }));
  on('GET /api/products/:id/reviews', ({ params }) => db.reviews(params.id));
  on('POST /api/products/:id/reviews', ({ params, body }) => { db.addReview(params.id, cleanReview(body)); return db.reviews(params.id); });
  on('POST /api/promo', ({ body }) => findPromo(body.code, db.settings()));
  on('POST /api/orders', ({ body }) => db.placeOrder(ctx => buildOrder(body, ctx)));
  on('POST /api/orders/find', ({ body }) => {
    const o = db.order(String(body.id ?? '').trim().toUpperCase());
    // Same answer for a wrong number and a wrong email, so neither can be probed.
    if (!o || o.customer.email !== String(body.email ?? '').trim().toLowerCase()) throw new ShopError('No order matches that number and email.', 404);
    return o;
  });
  on('POST /api/admin/login', ({ body }) => {
    if (Date.now() < fails.until) throw new ShopError('Too many tries. Wait a minute, then try again.', 429);
    if (!timingSafeEqual(sha(body.password), sha(adminPassword))) {
      if (++fails.n >= 5) fails = { n: 0, until: Date.now() + 60e3 };
      throw new ShopError('That password is not right.', 401);
    }
    fails = { n: 0, until: 0 };
    const token = randomBytes(32).toString('hex');
    sessions.set(token, Date.now() + SESSION_MS);
    return { token };
  });
  on('GET /api/admin', adminData, true);
  on('POST /api/admin/products', ({ body }) => { db.insertProduct(cleanProduct(body, true)); return adminData(); }, true);
  on('PUT /api/admin/products/:id', ({ params, body }) => { db.updateProduct(cleanProduct({ ...body, id: params.id })); return adminData(); }, true);
  on('DELETE /api/admin/products/:id', ({ params }) => { db.deleteProduct(params.id); return adminData(); }, true);
  on('PUT /api/admin/orders/:id', ({ params, body }) => { db.setStatus(params.id, body.status); return adminData(); }, true);
  on('PUT /api/admin/settings', ({ body }) => { db.saveSettings(cleanSettings(body)); return adminData(); }, true);
  on('DELETE /api/admin/samples', () => { db.clearSamples(); return adminData(); }, true);
  on('POST /api/admin/reset', () => { db.reset(); return adminData(); }, true);

  async function readBody(req) {
    const chunks = []; let size = 0;
    for await (const c of req) { if ((size += c.length) > MAX_BODY) throw new ShopError('That is too large to upload.', 413); chunks.push(c); }
    if (!size) return {};
    let body; try { body = JSON.parse(Buffer.concat(chunks)); } catch { throw new ShopError('The request was not valid JSON.'); }
    if (!body || typeof body !== 'object') throw new ShopError('The request was not valid.');
    return body;
  }

  async function handle(req, res) {
    const send = (status, data, type = 'application/json') => {
      res.writeHead(status, { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN', 'referrer-policy': 'same-origin' });
      res.end(type === 'application/json' ? JSON.stringify(data) : data);
    };
    try {
      let path; try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { throw new ShopError('Bad address.'); }
      if (path.startsWith('/api/')) {
        for (const r of routes) {
          const m = r.method === req.method && r.re.exec(path);
          if (!m) continue;
          if (r.admin) {
            const token = (req.headers.authorization ?? '').replace('Bearer ', '');
            if (!(sessions.get(token) > Date.now())) { sessions.delete(token); throw new ShopError('Sign in to continue.', 401); }
          }
          return send(200, await r.fn({ params: m.groups ?? {}, body: await readBody(req) }));
        }
        throw new ShopError('Not found.', 404);
      }
      const file = normalize(join(PUBLIC, path === '/' ? 'index.html' : path));
      if (!file.startsWith(PUBLIC + sep)) throw new ShopError('Not found.', 404);
      const data = await readFile(file).catch(() => { throw new ShopError('Not found.', 404); });
      send(200, data, TYPES[extname(file)] ?? 'application/octet-stream');
    } catch (e) {
      if (!(e instanceof ShopError)) console.error(e);
      if (!res.headersSent) send(e.status ?? 500, { error: e instanceof ShopError ? e.message : 'Something went wrong on the server.' });
    }
  }
  const server = createServer(handle);
  server.on('close', () => db.close());
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { PORT = 3000, HOST = '127.0.0.1', ADMIN_PASSWORD, DB_FILE } = process.env;
  if (!ADMIN_PASSWORD && !['127.0.0.1', 'localhost'].includes(HOST)) {
    console.error('Set ADMIN_PASSWORD before opening the shop to other machines.');
    process.exit(1);
  }
  createShop({ dbFile: DB_FILE, adminPassword: ADMIN_PASSWORD ?? 'admin' }).listen(PORT, HOST, () => {
    console.log(`Shop:   http://${HOST}:${PORT}\nAdmin:  http://${HOST}:${PORT}/#admin  (password: ${ADMIN_PASSWORD ? 'from ADMIN_PASSWORD' : 'admin'})`);
  });
}
