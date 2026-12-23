// APP: start-up, routing (#shop, #product-<id>, ...), and every click, input and submit.
import { connect, local } from './api.js';
import { S, esc, paint, toast, cartLines, saveCart, cats, catHref, icon, tile, totals, money } from './ui.js';
import * as shop from './views/shop.js';
import * as buy from './views/checkout.js';
import * as admin from './views/admin.js';

const $ = id => document.getElementById(id), main = $('main'), drawer = $('cart');

/* ---------- routing ---------- */
const adminPage = view => async () => {
  if (!S.api.signedIn()) return admin.login();
  try { S.admin = await S.api.admin(); } catch (e) { if (e.status === 401) return admin.login(); throw e; }
  return view();
};
const edit = id => adminPage(() => {
  const p = S.admin.products.find(p => p.id === id);
  if (!p) return admin.productList();
  if (S.forms.product?.id !== id) S.forms.product = structuredClone(p);
  return admin.editor();
})();
const routes = [
  [/^$|^home$/, shop.home], [/^shop$/, () => shop.shop()], [/^shop-(.+)$/, shop.shop], [/^product-(.+)$/, shop.product], [/^saved$/, shop.saved],
  [/^checkout$/, buy.checkout], [/^order-(.+)$/, buy.order], [/^track$/, buy.track],
  [/^admin$/, adminPage(admin.overview)], [/^admin-orders$/, adminPage(admin.orders)], [/^admin-products$/, adminPage(admin.productList)],
  [/^admin-add$/, adminPage(() => { if (!S.forms.product?.isNew) S.forms.product = admin.blank(); return admin.editor(); })], [/^admin-edit-(.+)$/, edit],
  [/^admin-store$/, adminPage(() => { S.forms.store ??= structuredClone(S.admin.settings); return admin.storefront(); })],
];
let turn = 0, shown;
async function render() {
  const mine = ++turn, hash = decodeURIComponent(location.hash.slice(1)), hit = routes.find(([re]) => re.test(hash)) ?? routes[0];
  let html;
  try { html = await hit[1](...(hit[0].exec(hash) ?? []).slice(1)); }
  catch (e) { console.error(e); html = `<section class="wrap"><div class="empty"><h2>This page did not load</h2><p>${esc(e.message)}</p><button class="btn" data-act="retry">Try again</button></div></section>`; }
  if (mine !== turn) return; // a newer page was asked for meanwhile
  paint(main, html); fill(main);
  if (shown !== hash) { if (shown !== undefined) { scrollTo(0, 0); main.focus({ preventScroll: true }); } shown = hash; }
  chrome();
}
const go = h => { if (location.hash === '#' + h) render(); else location.hash = h; };

/* ---------- header, footer, colours ---------- */
const inkOn = hex => { const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b > .2 ? '#1d1530' : '#ffffff'; };
function theme(s) {
  const st = document.documentElement.style;
  st.setProperty('--brand', s.heroColor); st.setProperty('--on-brand', inkOn(s.heroColor));
  st.setProperty('--accent', s.accentColor); st.setProperty('--on-accent', inkOn(s.accentColor));
}
function chrome() {
  const s = S.settings, n = S.cart.reduce((a, l) => a + l.qty, 0), here = location.hash;
  document.title = s.name; theme(s);
  $('announce').textContent = s.announcement; $('announce').hidden = !s.announcement;
  paint($('top'), `<a class="logo" href="#home">${esc(s.name)}</a>
    <nav class="scroll" aria-label="Main"><a href="#shop" ${here === '#shop' ? 'aria-current="page"' : ''}>Shop all</a>${cats().map(c => `<a href="${catHref(c)}" ${here === catHref(c) ? 'aria-current="page"' : ''}>${esc(c)}</a>`).join('')}</nav>
    <a class="round" href="#saved" aria-label="Saved products">${icon('heart')}</a><button class="btn cart" id="open-cart" data-act="open-cart">${icon('bag')}Cart<span class="n">${n}</span></button>`);
  paint($('foot'), `<div class="wrap"><a class="logo" href="#home">${esc(s.name)}</a><nav aria-label="Footer"><a href="#shop">Shop all</a><a href="#track">Find an order</a><a href="#saved">Saved</a><a href="#admin">Shop admin</a></nav>
    <p>Prototype shop with sample products. ${S.api.mode === 'preview' ? 'Preview: changes are kept in this browser only.' : 'Connected to the shop server.'}</p></div>`);
}
const refreshCart = () => { saveCart(); paint(drawer, buy.cart()); fill(drawer); if ($('summary')) { paint($('summary'), buy.summary()); fill($('summary')); } chrome(); };
async function reload() { const d = await S.api.shop(); S.products = d.products; S.settings = d.settings; S.cart = S.cart.filter(l => S.products.some(p => p.id === l.id)); }

/* ---------- forms bound to state ---------- */
const bound = form => form.dataset.bind === 'filter' ? S.filter : S.forms[form.dataset.bind];
const get = (o, path) => path.split('.').reduce((o, k) => o?.[k], o);
const put = (o, path, v) => { const ks = path.split('.'), last = ks.pop(); ks.reduce((o, k) => o[k] ??= {}, o)[last] = v; };
function fill(root) {
  for (const form of root.querySelectorAll('form[data-bind]')) for (const el of form.elements) {
    if (!el.name || el.type === 'file') continue;
    const v = get(bound(form), el.name), d = el.dataset;
    if (el.type === 'radio') el.checked = el.value === v; else if (el.type === 'checkbox') el.checked = !!v;
    else el.value = 'money' in d ? ((v || 0) / 100).toFixed(2) : 'lines' in d ? (v ?? []).join('\n') : v ?? '';
  }
}
function read(el) {
  if (el.type === 'checkbox') return el.checked;
  if ('money' in el.dataset) return Math.round(Number(el.value.replace(',', '.')) * 100);
  if ('int' in el.dataset) return el.value.trim() === '' ? NaN : Number(el.value);
  return 'lines' in el.dataset ? el.value.split('\n') : el.value;
}
addEventListener('input', e => {
  const el = e.target, form = el.form?.dataset.bind;
  if (!form || !el.name || el.type === 'file') return;
  put(bound(el.form), el.name, read(el));
  if (form === 'filter') { paint($('results'), shop.results()); }
  if (form === 'checkout' && el.name === 'shippingId') { paint($('summary'), buy.summary()); fill($('summary')); }
  if (form === 'product' && /art|hex/.test(el.name)) $('preview').innerHTML = tile(S.forms.product);
  if (form === 'store' && el.type === 'color') theme(S.forms.store);
  window.claude?.hot?.snapshot(snap);
});
const snap = () => ({ forms: S.forms, filter: S.filter }); // keeps typed text when a hosted preview updates itself

/* ---------- actions: data-act="name" in the HTML runs acts.name ---------- */
const fail = (id, e) => { const el = $(id); if (el) { el.textContent = e.message; el.scrollIntoView({ block: 'center' }); } else toast(e.message, true); };
const adminDone = async (data, msg, to) => { S.admin = data; await reload(); saveCart(); toast(msg); to ? go(to) : render(); };
const list = el => S.forms[el.closest('form').dataset.bind][el.dataset.list];
const rows = { colors: n => ({ name: `Colour ${n + 1}`, hex: '#2f56d9' }), shipping: () => ({ id: '', name: '', eta: '', price: 0 }), promos: () => ({ code: '', type: 'percent', value: 10 }) };

const acts = {
  noop() {}, retry: start,
  'open-cart'() { refreshCart(); if (!drawer.open) drawer.showModal(); },
  'close-cart'() { drawer.close(); },
  'clear-filters'() { Object.assign(S.filter, { q: '', price: '', stock: false }); go('shop'); },
  save(el) {
    const id = el.dataset.id, on = S.saved.includes(id);
    S.saved = on ? S.saved.filter(x => x !== id) : [...S.saved, id]; saveCart();
    if (location.hash === '#saved') return render();
    el.setAttribute('aria-pressed', !on); el.innerHTML = icon('heart', !on);
  },
  colour(el) { const p = S.products.find(p => p.id === S.view.id), c = p.colors.find(c => c.name === el.value); S.view.color = c.name; $('shot').innerHTML = tile(p, c.hex); $('colour-name').textContent = c.name; },
  qty(el) { const p = S.products.find(p => p.id === S.view.id); S.view.qty = Math.max(1, Math.min(p.stock, 99, S.view.qty + Number(el.dataset.by))); $('qty').textContent = S.view.qty; },
  add() {
    const { id, color, qty } = S.view, p = S.products.find(p => p.id === id), have = S.cart.filter(l => l.id === id).reduce((a, l) => a + l.qty, 0);
    const n = Math.min(qty, p.stock - have);
    if (n < 1) return toast(`You already have all ${p.stock} in your cart.`, true);
    const line = S.cart.find(l => l.id === id && l.color === color);
    if (line) line.qty += n; else S.cart.push({ id, color, qty: n });
    acts['open-cart']();
    if (n < qty) toast(`Added ${n}, which is all we have left.`);
  },
  line(el) { const l = S.cart[el.dataset.i]; l.qty += Number(el.dataset.by); if (l.qty < 1) S.cart.splice(el.dataset.i, 1); refreshCart(); },
  remove(el) { S.cart.splice(el.dataset.i, 1); refreshCart(); $('cart-close').focus(); },
  async code() { S.promo = await S.api.promo(S.forms.code.value); S.forms.code = {}; refreshCart(); },
  'drop-code'() { S.promo = null; refreshCart(); },
  async place(form) {
    $('checkout-error').textContent = '';
    try {
      const o = await S.api.placeOrder({ ...S.forms.checkout, promo: S.promo?.code, lines: S.cart });
      S.myOrders[o.id] = o.customer.email; S.cart = []; S.promo = null; saveCart(); await reload(); go('order-' + o.id);
    } catch (e) { await reload().catch(() => {}); refreshCart(); fail('checkout-error', e); }
  },
  async track() { const f = S.forms.track; try { const o = await S.api.findOrder(f.id, f.email); S.myOrders[o.id] = o.customer.email; S.forms.track = {}; saveCart(); go('order-' + o.id); } catch (e) { fail('track-error', e); } },
  async review() { await S.api.addReview(S.view.id, S.forms.review); S.forms.review = {}; toast('Your review is posted.'); render(); },

  async login() { try { await S.api.login($('password').value); render(); } catch (e) { fail('login-error', e); } },
  logout() { S.api.logout(); S.admin = S.forms.product = S.forms.store = null; go('home'); },
  async status(el) { try { await adminDone(await S.api.setStatus(el.dataset.id, el.value), 'Order updated.'); } catch (e) { toast(e.message, true); render(); } },
  async 'clear-samples'() { await adminDone(await S.api.clearSamples(), 'Sample orders removed.'); },
  async 'save-product'() { try { const p = S.forms.product, d = await S.api.saveProduct(p, !!p.isNew); S.forms.product = null; await adminDone(d, 'Product saved.', 'admin-products'); } catch (e) { fail('edit-error', e); } },
  async 'delete-product'() { const d = await S.api.deleteProduct(S.forms.product.id); S.forms.product = null; await adminDone(d, 'Product deleted.', 'admin-products'); },
  async 'save-store'() { try { const d = await S.api.saveSettings(S.forms.store); S.forms.store = null; S.promo = null; await adminDone(d, 'Storefront saved.'); } catch (e) { fail('edit-error', e); } },
  async reset() { const d = await S.api.reset(); S.forms.store = S.forms.product = null; await adminDone(d, 'Shop reset.', 'admin'); },
  'add-row'(el) { const l = list(el); l.push(rows[el.dataset.list](l.length)); render(); },
  'drop-row'(el) { list(el).splice(el.dataset.i, 1); render(); },
  'promo-type'() { render(); },
  async photo(el) {
    const file = el.files[0]; if (!file) return;
    try { const bmp = await createImageBitmap(file), k = Math.min(1, 900 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
      c.width = bmp.width * k; c.height = bmp.height * k; c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const webp = c.toDataURL('image/webp', .82); S.forms.product.image = webp; render();
    } catch { toast('That file could not be read as a photo. Use a JPEG, PNG or WebP.', true); }
  },
  'drop-photo'() { S.forms.product.image = ''; render(); },
};
const run = async el => { try { await acts[el.dataset.act]?.(el); } catch (e) { console.error(e); toast(e.message, true); } };

addEventListener('click', e => {
  if (e.target === drawer) return drawer.close(); // click outside the panel
  if (drawer.open && e.target.closest('#cart a')) drawer.close();
  const el = e.target.closest('button[data-act]'); if (!el) return;
  if (el.dataset.confirm && !el.armed) { const was = el.textContent; el.armed = true; el.textContent = el.dataset.confirm; setTimeout(() => { el.armed = false; el.textContent = was; }, 4000); return; }
  run(el);
});
addEventListener('change', e => { if (e.target.dataset?.act) run(e.target); });
addEventListener('submit', async e => {
  e.preventDefault(); const form = e.target, b = form.querySelector('button:not([type=button])');
  if (b?.disabled) return; if (b) b.disabled = true; // no double orders
  await run(form); if (b) b.disabled = false;
});
addEventListener('hashchange', render);

/* ---------- start ---------- */
async function start(kept) {
  if (kept?.forms) { Object.assign(S.forms, kept.forms); Object.assign(S.filter, kept.filter); }
  try { S.api ??= await connect(); await reload(); } catch (e) { main.innerHTML = `<section class="wrap"><div class="empty"><h2>The shop did not load</h2><p>${esc(e.message)}</p><button class="btn" data-act="retry">Try again</button></div></section>`; return; }
  render();
}
const hot = window.claude?.hot;
hot?.ready ? hot.ready(start) : start(hot?.data);
