// DATA LAYER. Every SQL statement lives here. To move to Postgres, reimplement this file.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import * as defaults from '../public/js/defaults.js';
import { ShopError, STATUSES, stockShift } from '../public/js/core.js';

export function openDb(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY, position INTEGER NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL,
      price INTEGER NOT NULL CHECK (price > 0), compareAt INTEGER NOT NULL DEFAULT 0,
      art TEXT NOT NULL, image TEXT NOT NULL DEFAULT '', colors TEXT NOT NULL, details TEXT NOT NULL,
      stock INTEGER NOT NULL CHECK (stock >= 0), featured INTEGER NOT NULL, active INTEGER NOT NULL, description TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, createdAt INTEGER NOT NULL, status TEXT NOT NULL, email TEXT NOT NULL, total INTEGER NOT NULL,
      sample INTEGER NOT NULL DEFAULT 0, body TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS orders_created ON orders (createdAt DESC);
    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY, productId TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      name TEXT NOT NULL, rating INTEGER NOT NULL, body TEXT NOT NULL, createdAt INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);`);

  const tx = fn => { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const product = r => ({ ...r, position: undefined, colors: JSON.parse(r.colors), details: JSON.parse(r.details), featured: !!r.featured, active: !!r.active });
  const order = r => ({ ...JSON.parse(r.body), status: r.status, sample: !!r.sample });
  const row = p => ({ id: p.id, name: p.name, category: p.category, price: p.price, compareAt: p.compareAt, art: p.art, image: p.image, colors: JSON.stringify(p.colors),
    details: JSON.stringify(p.details), stock: p.stock, featured: +p.featured, active: +p.active, description: p.description });

  const store = {
    products: () => db.prepare('SELECT * FROM products ORDER BY position').all().map(product),
    settings: () => JSON.parse(db.prepare("SELECT value FROM settings WHERE key = 'shop'").get().value),
    orders: () => db.prepare('SELECT * FROM orders ORDER BY createdAt DESC LIMIT 500').all().map(order),
    order(id) { const r = db.prepare('SELECT * FROM orders WHERE id = ?').get(id); return r && order(r); },
    reviews: id => db.prepare('SELECT name, rating, body, createdAt FROM reviews WHERE productId = ? ORDER BY createdAt DESC LIMIT 100').all(id),

    addReview(id, r) {
      if (!db.prepare('SELECT 1 FROM products WHERE id = ?').get(id)) throw new ShopError('That product no longer exists.', 404);
      db.prepare('INSERT INTO reviews (productId, name, rating, body, createdAt) VALUES (?, ?, ?, ?, ?)').run(id, r.name, r.rating, r.body, r.createdAt);
    },
    insertProduct(p) {
      if (db.prepare('SELECT 1 FROM products WHERE id = ?').get(p.id)) throw new ShopError('A product with that name already exists.', 409);
      db.prepare(`INSERT INTO products (id, position, name, category, price, compareAt, art, image, colors, details, stock, featured, active, description)
        VALUES (:id, (SELECT COALESCE(MAX(position), 0) + 1 FROM products), :name, :category, :price, :compareAt, :art, :image, :colors, :details, :stock, :featured, :active, :description)`).run(row(p));
    },
    updateProduct(p) {
      const { changes } = db.prepare(`UPDATE products SET name=:name, category=:category, price=:price, compareAt=:compareAt, art=:art, image=:image, colors=:colors,
        details=:details, stock=:stock, featured=:featured, active=:active, description=:description WHERE id=:id`).run(row(p));
      if (!changes) throw new ShopError('That product no longer exists.', 404);
    },
    deleteProduct: id => db.prepare('DELETE FROM products WHERE id = ?').run(id),
    saveSettings: s => db.prepare("INSERT INTO settings VALUES ('shop', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(JSON.stringify(s)),

    insertOrder: o => db.prepare('INSERT INTO orders (id, createdAt, status, email, total, sample, body) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(o.id, o.createdAt, o.status, o.customer.email, o.total, +o.sample, JSON.stringify(o)),
    /** Takes stock and saves the order together, or does neither. `make` runs inside the transaction. */
    placeOrder: make => tx(() => {
      const o = make({ products: store.products(), settings: store.settings() });
      for (const l of o.lines)
        if (!db.prepare('UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?').run(l.qty, l.id, l.qty).changes) throw new ShopError(`${l.name} has just sold out.`, 409);
      store.insertOrder(o);
      return o;
    }),
    setStatus: (id, status) => tx(() => {
      if (!STATUSES.includes(status)) throw new ShopError('Unknown order status.');
      const o = store.order(id);
      if (!o) throw new ShopError('That order no longer exists.', 404);
      const shift = o.sample ? 0 : stockShift(o.status, status);
      if (shift) for (const l of o.lines) {
        if (shift < 0 && (db.prepare('SELECT stock FROM products WHERE id = ?').get(l.id)?.stock ?? 0) < l.qty) throw new ShopError(`Not enough ${l.name} in stock to reopen this order.`, 409);
        db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').run(shift * l.qty, l.id);
      }
      db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
    }),
    clearSamples: () => db.prepare('DELETE FROM orders WHERE sample = 1').run(),
    reset: () => tx(() => {
      db.exec('DELETE FROM reviews; DELETE FROM orders; DELETE FROM products; DELETE FROM settings;');
      store.saveSettings(defaults.settings);
      defaults.products.forEach(store.insertProduct);
      defaults.sampleOrders().forEach(store.insertOrder);
    }),
    close: () => db.close(),
  };
  if (!db.prepare('SELECT 1 FROM settings').get()) store.reset();
  return store;
}
