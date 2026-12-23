// SHARED STATE AND SMALL HTML HELPERS
import { art } from './art.js';
import { local } from './api.js';
import { priceCart, slug } from './core.js';

export const S = {
  api: null, products: [], settings: {}, admin: null,
  cart: local.get('cart', []),       // [{ id, color, qty }]
  saved: local.get('saved', []),     // [product id]
  promo: local.get('promo', null),
  myOrders: local.get('orders', {}), // { order id: email } for orders placed in this browser
  filter: { q: '', category: '', price: '', sort: 'featured', stock: false },
  // Form contents. Inputs in <form data-bind="checkout"> read and write S.forms.checkout.
  forms: {
    checkout: { customer: { country: 'United States' }, shippingId: '', payment: 'card' },
    review: {}, track: {}, code: {}, product: null, store: null,
  },
};

export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const money = cents => new Intl.NumberFormat(undefined, { style: 'currency', currency: S.settings.currency, minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
export const day = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const cats = (list = S.products) => [...new Set(list.map(p => p.category))];
export const catHref = c => '#shop-' + slug(c);

export const picture = (p, hex = p.colors?.[0]?.hex ?? p.hex, alt = '') =>
  p.image ? `<img src="${esc(p.image)}" alt="${esc(alt)}" loading="lazy">` : art(p.art, hex);
export const tile = (p, hex = p.colors?.[0]?.hex ?? p.hex) => `<span class="tile" style="--c:${esc(hex)}">${picture(p, hex, p.name)}</span>`;

const PATHS = {
  heart: 'M12 20S3.5 15 3.5 8.8A4.6 4.6 0 0 1 12 6.3a4.6 4.6 0 0 1 8.5 2.5C20.5 15 12 20 12 20z',
  bag: 'M5 8h14l1 12H4zM8.5 10V7a3.5 3.5 0 0 1 7 0v3',
  close: 'M6 6l12 12M18 6 6 18', star: 'M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.2L12 17.2 6.4 20.2 7.6 14 3 9.6l6.3-.8z',
};
export const icon = (n, full) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="${full ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${PATHS[n]}"/></svg>`;
export const stars = n => `<span class="stars" role="img" aria-label="${n} out of 5">${[1, 2, 3, 4, 5].map(i => icon('star', i <= Math.round(n))).join('')}</span>`;

export const card = p => `<li class="card">
  <a href="#product-${p.id}">${tile(p)}<strong>${esc(p.name)}</strong></a>
  <p>${price(p)}${p.stock ? '' : '<em>Sold out</em>'}</p>
  <span class="dots" role="img" aria-label="${plural(p.colors.length, 'colour')}">${p.colors.map(c => `<i style="background:${c.hex}"></i>`).join('')}</span>
  ${saveButton(p, 'card-' + p.id)}</li>`;
export const price = p => `<span class="price">${money(p.price)}</span>${p.compareAt ? ` <s><span class="sr">Was </span>${money(p.compareAt)}</s>` : ''}`;
export const saveButton = (p, id) => `<button class="round" id="save-${id}" data-act="save" data-id="${p.id}" aria-pressed="${S.saved.includes(p.id)}" aria-label="Save ${esc(p.name)}">${icon('heart', S.saved.includes(p.id))}</button>`;

/** Cart lines joined to live products. Lines whose product is gone are dropped. */
export const cartLines = () => S.cart.flatMap(l => {
  const p = S.products.find(p => p.id === l.id); if (!p) return [];
  const c = p.colors.find(c => c.name === l.color) ?? p.colors[0];
  return [{ ...p, qty: l.qty, color: c.name, hex: c.hex }];
});
export const totals = () => priceCart({ lines: cartLines(), promo: S.promo, shippingId: S.forms.checkout.shippingId, settings: S.settings });
export const saveCart = () => { local.set('cart', S.cart); local.set('saved', S.saved); local.set('promo', S.promo); local.set('orders', S.myOrders); };

export const totalsList = t => `<dl class="totals">
  <div><dt>Items</dt><dd>${money(t.subtotal)}</dd></div>
  ${t.discount ? `<div><dt>Discount ${esc(t.promo || S.promo?.code)}</dt><dd>−${money(t.discount)}</dd></div>` : ''}
  <div><dt>Delivery</dt><dd>${t.shipping ? money(t.shipping) : 'Free'}</dd></div>
  <div><dt>Tax</dt><dd>${money(t.tax)}</dd></div>
  <div class="sum"><dt>Total</dt><dd>${money(t.total)}</dd></div></dl>`;

/** Labelled input. `name` is a path into the bound form state, e.g. "customer.email". */
export const field = (label, name, attrs = '', hint = '') => {
  const id = 'f-' + name.replace(/\W/g, '-');
  return `<div class="field"><label for="${id}">${label}</label>${attrs.startsWith('<') ? attrs.replace('>', ` id="${id}" name="${name}">`).replace(/^<(\w+)([^>]*)>$/, '<$1$2></$1>') : `<input id="${id}" name="${name}" ${attrs}>`}${hint && `<small>${hint}</small>`}</div>`;
};
export const select = (label, name, options, id = 'f-' + name.replace(/\W/g, '-')) =>
  `<div class="field"><label for="${id}">${label}</label><select id="${id}" name="${name}">${options.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select></div>`;

/** Replace an element's content without losing keyboard focus. */
export function paint(el, html) {
  const id = document.activeElement?.id, inside = id && el.contains(document.activeElement);
  el.innerHTML = html;
  if (inside) document.getElementById(id)?.focus({ preventScroll: true });
}
let timer;
const toastEl = document.getElementById('toast'); // held here because redrawing the cart can detach it
export function toast(msg, bad) {
  const t = toastEl;
  const open = document.querySelector('dialog[open]'); (open ?? document.body).append(t); // a modal dialog covers the page
  t.textContent = msg; t.className = bad ? 'on bad' : 'on';
  clearTimeout(timer); timer = setTimeout(() => t.className = '', 4500);
}
export const empty = (title, body, href, label) => `<div class="empty"><h2>${title}</h2><p>${body}</p>${href ? `<a class="btn" href="${href}">${label}</a>` : ''}</div>`;
