// BUSINESS RULES. Pure functions shared by the browser and the server, so a price shown
// in the cart is worked out by the same code that charges the order.

export const STATUSES = ['new', 'packed', 'shipped', 'delivered', 'cancelled'];
export const ARTS = ['lamp', 'mushroom', 'pendant', 'candle', 'kettle', 'mug', 'bowl', 'moka', 'chair', 'stool', 'blanket', 'radio', 'vase', 'planter', 'clock', 'mirror'];
export const PAYMENTS = { card: 'Test card', cod: 'Pay on delivery' };

export class ShopError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
const need = (ok, msg) => { if (!ok) throw new ShopError(msg); };
const text = (v, max) => String(v ?? '').trim().slice(0, max);
const int = (v, label, max = 1e8) => {
  const n = Number(v);
  need(Number.isInteger(n) && n >= 0 && n <= max, `${label} must be a whole number, 0 or more.`);
  return n;
};
const hex = (v, label) => { need(/^#[0-9a-f]{6}$/i.test(v ?? ''), `${label} must be a colour like #e8412b.`); return v.toLowerCase(); };
export const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);

/** Totals for a cart. `lines` need {price, qty}. Order of work: discount, then shipping, then tax. */
export function priceCart({ lines, promo, shippingId, settings }) {
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  let discount = 0;
  if (promo?.type === 'percent') discount = Math.round(subtotal * promo.value / 100);
  if (promo?.type === 'amount') discount = promo.value;
  discount = Math.min(discount, subtotal);
  const method = settings.shipping.find(m => m.id === shippingId) ?? settings.shipping[0];
  const goods = subtotal - discount;
  // Free shipping covers the first (cheapest) method only.
  const free = method === settings.shipping[0] &&
    (promo?.type === 'shipping' || (settings.freeShippingOver > 0 && goods >= settings.freeShippingOver));
  const shipping = !lines.length || free ? 0 : method.price;
  const tax = Math.round(goods * settings.taxRate / 100);
  return { subtotal, discount, shipping, tax, total: goods + shipping + tax, method };
}

export function findPromo(code, settings) {
  const p = settings.promos.find(p => p.code === text(code, 30).toUpperCase());
  need(p, 'That code is not valid. Check the spelling and try again.');
  return p;
}

/** Turns an untrusted checkout request into an order, using our own prices and stock. */
export function buildOrder(input, { products, settings }) {
  const c = input?.customer ?? {};
  const customer = { name: text(c.name, 100), email: text(c.email, 200).toLowerCase(), address: text(c.address, 200), city: text(c.city, 100), postcode: text(c.postcode, 20), country: text(c.country, 60) };
  for (const [k, label] of Object.entries({ name: 'your name', address: 'your address', city: 'your city', postcode: 'your postcode', country: 'your country' }))
    need(customer[k], `Enter ${label}.`);
  need(/^\S+@\S+\.\S+$/.test(customer.email), 'Enter an email address like name@example.com.');
  need(Object.hasOwn(PAYMENTS, input.payment), 'Choose how to pay.');
  need(settings.shipping.some(m => m.id === input.shippingId), 'Choose a delivery option.');
  need(Array.isArray(input.lines) && input.lines.length > 0 && input.lines.length <= 100, 'Your cart is empty.');

  const wanted = {};
  const lines = input.lines.map(l => {
    const p = products.find(p => p.id === l?.id && p.active);
    need(p, 'Something in your cart is no longer sold. Remove it to continue.');
    const qty = int(l.qty, 'Quantity', 99);
    need(qty > 0, 'Quantity must be at least 1.');
    wanted[p.id] = (wanted[p.id] ?? 0) + qty;
    need(wanted[p.id] <= p.stock, p.stock ? `Only ${p.stock} of ${p.name} left. Lower the quantity to continue.` : `${p.name} has sold out. Remove it to continue.`);
    const color = p.colors.find(x => x.name === l.color) ?? p.colors[0];
    // Copied, not linked: later product edits must not change past orders.
    return { id: p.id, name: p.name, price: p.price, qty, color: color.name, hex: color.hex, art: p.art, image: p.image };
  });
  const promo = input.promo ? findPromo(input.promo, settings) : null;
  const { method, ...totals } = priceCart({ lines, promo, shippingId: input.shippingId, settings });
  const id = 'OD-' + Array.from(crypto.getRandomValues(new Uint8Array(8)), b => '23456789ABCDEFGHJKMNPQRSTVWXYZ34'[b % 32]).join('');
  return { id, sample: false, createdAt: Date.now(), status: 'new', customer, payment: input.payment, shippingMethod: method.name, promo: promo?.code ?? '', lines, ...totals };
}

/** Stock change when an order moves between statuses: +1 return items, -1 take them, 0 nothing. */
export const stockShift = (from, to) => (to === 'cancelled') - (from === 'cancelled');

export function cleanProduct(p, isNew) {
  const name = text(p.name, 100), id = isNew ? slug(name) : text(p.id, 50);
  need(name && id, 'Give the product a name.');
  need(text(p.category, 40), 'Give the product a category.');
  const image = String(p.image ?? '').trim();
  need(!image || /^https?:\/\/[^\s"'<>]+$/.test(image) || /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(image), 'The photo must be an uploaded image or a web address.');
  need(image.length < 2e6, 'That photo is too large. Use one under 1.5 MB.');
  need(Array.isArray(p.colors) && p.colors.length > 0 && p.colors.length <= 12, 'Add at least one colour.');
  const colors = p.colors.map(c => ({ name: text(c.name, 30) || 'Colour', hex: hex(c.hex, 'Each colour') }));
  need(new Set(colors.map(c => c.name)).size === colors.length, 'Give each colour a different name.');
  const price = int(p.price, 'Price'); need(price > 0, 'Set a price above zero.');
  const compareAt = int(p.compareAt || 0, 'Old price');
  need(!compareAt || compareAt > price, 'The old price must be higher than the price.');
  return { id, name, category: text(p.category, 40), price, compareAt, image, colors, art: ARTS.includes(p.art) ? p.art : ARTS[0],
    stock: int(p.stock, 'Stock', 1e6), featured: !!p.featured, active: !!p.active, description: text(p.description, 2000),
    details: (Array.isArray(p.details) ? p.details : []).map(d => text(d, 120)).filter(Boolean).slice(0, 20) };
}

export function cleanSettings(s) {
  const taxRate = Number(s.taxRate);
  need(taxRate >= 0 && taxRate <= 100, 'Tax must be between 0 and 100.');
  let currency = text(s.currency, 3).toUpperCase();
  need(/^[A-Z]{3}$/.test(currency), 'Currency must be a three-letter code like USD or EUR.');
  need(text(s.name, 40), 'Give the shop a name.');
  need(Array.isArray(s.shipping) && s.shipping.length, 'Keep at least one delivery option.');
  const shipping = s.shipping.map(m => ({ id: slug(m.id || m.name), name: text(m.name, 40), eta: text(m.eta, 60), price: int(m.price, 'Delivery price') }));
  need(shipping.every(m => m.id && m.name), 'Name every delivery option.');
  need(new Set(shipping.map(m => m.id)).size === shipping.length, 'Give each delivery option a different name.');
  const promos = (s.promos ?? []).map(p => {
    const code = text(p.code, 30).toUpperCase(); need(/^[A-Z0-9-]+$/.test(code), 'Discount codes use letters, numbers and dashes only.');
    need(['percent', 'amount', 'shipping'].includes(p.type), 'Choose a discount type.');
    return { code, type: p.type, value: p.type === 'shipping' ? 0 : int(p.value, 'Discount', p.type === 'percent' ? 100 : 1e8) };
  });
  need(new Set(promos.map(p => p.code)).size === promos.length, 'Each discount code must be different.');
  return { name: text(s.name, 40), headline: text(s.headline, 90), intro: text(s.intro, 240), announcement: text(s.announcement, 140), currency, taxRate,
    freeShippingOver: int(s.freeShippingOver, 'Free delivery amount'), heroColor: hex(s.heroColor, 'Main colour'), accentColor: hex(s.accentColor, 'Button colour'), shipping, promos };
}

export function cleanReview(r) {
  const rating = Number(r?.rating);
  need([1, 2, 3, 4, 5].includes(rating), 'Choose a rating from 1 to 5.');
  const name = text(r.name, 60), body = text(r.body, 1000);
  need(name, 'Enter your name.'); need(body, 'Write a few words about the product.');
  return { rating, name, body, createdAt: Date.now() };
}

/** What shoppers may see: discount codes stay private. */
export const publicSettings = ({ promos, ...rest }) => rest;
