// ADMIN: overview, orders, products, storefront
import { S, esc, money, day, plural, tile, field, select, empty } from '../ui.js';
import { ARTS, STATUSES, PAYMENTS } from '../core.js';
import { categories } from '../defaults.js';

const cap = s => s[0].toUpperCase() + s.slice(1);
const frame = (tab, body) => `<section class="wrap admin"><nav class="chips scroll" aria-label="Admin">${[['admin', 'Overview'], ['admin-orders', 'Orders'], ['admin-products', 'Products'], ['admin-store', 'Storefront']].map(([h, n]) => `<a href="#${h}" ${h === tab ? 'aria-current="page"' : ''}>${n}</a>`).join('')}${S.api.mode === 'server' ? '<button data-act="logout">Sign out</button>' : ''}</nav>${body}</section>`;

export const login = () => `<section class="wrap narrow"><h1>Shop admin</h1><form class="panel" data-act="login"><div class="field"><label for="password">Password</label><input id="password" type="password" autocomplete="current-password" required></div><p class="err" id="login-error" role="alert"></p><button class="btn">Sign in</button></form></section>`;

export function overview() {
  const { orders, products } = S.admin, live = orders.filter(o => o.status !== 'cancelled');
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 14 }, (_, i) => { const from = new Date(start); from.setDate(from.getDate() - 13 + i); const to = new Date(from); to.setDate(to.getDate() + 1);
    const list = live.filter(o => o.createdAt >= from && o.createdAt < to); return { from, n: list.length, sum: list.reduce((s, o) => s + o.total, 0) }; });
  const sum = days.reduce((s, d) => s + d.sum, 0), n = days.reduce((s, d) => s + d.n, 0), max = Math.max(...days.map(d => d.sum), 1);
  const short = d => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const low = products.filter(p => p.active && p.stock < 6).sort((a, b) => a.stock - b.stock), todo = orders.filter(o => ['new', 'packed'].includes(o.status)).length;
  return frame('admin', `<h1>Overview</h1>
  ${orders.some(o => o.sample) ? `<p class="note bar">Sample orders are included so you can see how this page works. <button class="link" data-act="clear-samples" id="clear-samples">Remove sample orders</button></p>` : ''}
  <dl class="kpis"><div><dt>Sales, last 14 days</dt><dd>${money(Math.round(sum / 100) * 100)}</dd></div><div><dt>Average order</dt><dd>${n ? money(Math.round(sum / n / 100) * 100) : 'None yet'}</dd></div><div><dt>Orders to send</dt><dd><a href="#admin-orders">${todo}</a></dd></div><div><dt>Running low</dt><dd><a href="#admin-products">${low.length}</a></dd></div></dl>
  <h2>Sales by day</h2>
  <div class="chart"><div class="plot"><span class="grid-line"></span>${days.map((d, i) => `<button class="col" id="col-${i}" aria-label="${short(d.from)}: ${money(d.sum)}, ${plural(d.n, 'order')}"><i style="height:${d.sum / max * 100}%"></i><span class="tip">${short(d.from)}<b>${money(d.sum)}</b>${plural(d.n, 'order')}</span></button>`).join('')}<span class="max">${money(max)}</span></div>
  <div class="axis">${[0, 7, 13].map(i => `<span>${i === 13 ? 'Today' : short(days[i].from)}</span>`).join('')}</div></div>
  <details><summary>Show as a table</summary><table><thead><tr><th>Day</th><th>Orders</th><th>Sales</th></tr></thead><tbody>${days.map(d => `<tr><td>${short(d.from)}</td><td>${d.n}</td><td>${money(d.sum)}</td></tr>`).join('')}</tbody></table></details>
  <h2>Running low</h2>${low.length ? `<ul class="lines small">${low.map(p => `<li>${tile(p)}<div><a href="#admin-edit-${p.id}">${esc(p.name)}</a><small>${p.stock ? `${p.stock} left` : 'Sold out'}</small></div><a href="#admin-edit-${p.id}">Restock</a></li>`).join('')}</ul>` : '<p>Everything has at least 6 in stock.</p>'}`);
}

export const orders = () => frame('admin-orders', `<h1>Orders</h1>${S.admin.orders.length ? `<table class="stack"><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th></tr></thead><tbody>${S.admin.orders.map(o => `<tr>
  <td><b>${esc(o.id)}</b><small>${day(o.createdAt)}${o.sample ? ', sample' : ''}</small></td>
  <td><details><summary>${esc(o.customer.name)}</summary><small>${[o.customer.email, o.customer.address, `${o.customer.city} ${o.customer.postcode}`, o.customer.country].map(esc).join('<br>')}<br>${esc(o.shippingMethod)}, ${PAYMENTS[o.payment]}</small></details></td>
  <td>${o.lines.map(l => `${l.qty} × ${esc(l.name)} <small>${esc(l.color)}</small>`).join('')}</td><td>${money(o.total)}</td>
  <td><select id="status-${esc(o.id)}" data-act="status" data-id="${esc(o.id)}" aria-label="Status of ${esc(o.id)}">${STATUSES.map(s => `<option value="${s}" ${s === o.status ? 'selected' : ''}>${cap(s)}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table>` : empty('No orders yet', 'Place one yourself to see how it arrives here.', '#shop', 'Go to the shop')}`);

export const productList = () => frame('admin-products', `<div class="head"><h1>Products</h1><a class="btn" href="#admin-add">Add product</a></div>
  <ul class="lines small manage">${S.admin.products.map(p => `<li>${tile(p)}<div><a href="#admin-edit-${p.id}">${esc(p.name)}</a><small>${esc(p.category)}${p.active ? '' : ', hidden'}${p.featured ? ', on the home page' : ''}</small></div><span class="${p.stock < 6 ? 'err' : ''}">${p.stock} in stock</span><span>${money(p.price)}</span></li>`).join('')}</ul>`);

export const blank = () => ({ isNew: true, name: '', category: categories[0], price: 0, compareAt: 0, art: 'vase', image: '', colors: [{ name: 'Tomato', hex: '#e8412b' }], stock: 10, featured: false, active: true, description: '', details: [] });

export function editor() {
  const p = S.forms.product, all = [...new Set([...categories, ...S.admin.products.map(p => p.category)])];
  return frame('admin-products', `<p><a href="#admin-products">Back to products</a></p><h1>${p.isNew ? 'New product' : esc(p.name)}</h1>
  <form class="edit" data-bind="product" data-act="save-product"><div>
    ${field('Name', 'name', 'maxlength="100" required')}${field('Description', 'description', '<textarea rows="3" maxlength="2000">')}
    <div class="pair">${field('Price', 'price', 'data-money inputmode="decimal" required')}${field('Old price', 'compareAt', 'data-money inputmode="decimal"', 'Shown crossed out. Leave at 0 for no sale.')}</div>
    <div class="pair">${field('Category', 'category', 'list="cats" required', 'Pick one or type a new one.')}${field('In stock', 'stock', 'data-int inputmode="numeric" required')}</div><datalist id="cats">${all.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
    ${field('Details, one per line', 'details', '<textarea data-lines rows="4">')}
    <fieldset><legend>Colours</legend>${p.colors.map((c, i) => `<div class="row"><input type="color" name="colors.${i}.hex" id="hex-${i}" aria-label="Colour ${i + 1}"><input name="colors.${i}.name" id="cname-${i}" aria-label="Name of colour ${i + 1}" maxlength="30" required><button type="button" class="link" data-act="drop-row" data-list="colors" data-i="${i}" ${p.colors.length < 2 ? 'disabled' : ''}>Remove</button></div>`).join('')}<button type="button" class="btn plain" data-act="add-row" data-list="colors" id="add-colour">Add colour</button></fieldset>
    <label class="check"><input type="checkbox" name="active" id="f-active"> Show in the shop</label><label class="check"><input type="checkbox" name="featured" id="f-featured"> Show on the home page</label>
  </div><div><div id="preview">${tile(p)}</div>
    ${select('Drawing', 'art', ARTS.map(a => [a, cap(a)]))}
    <div class="field"><label for="photo">Or use a photo</label><input type="file" id="photo" data-act="photo" accept="image/*"></div>
    ${p.image ? '<button type="button" class="btn plain" data-act="drop-photo">Remove photo</button>' : ''}
  </div><p class="err" id="edit-error" role="alert"></p><div class="actions"><button class="btn">Save product</button>${p.isNew ? '' : `<button type="button" class="btn plain" data-act="delete-product" data-confirm="Delete for good?" id="delete">Delete product</button>`}</div></form>`);
}

export function storefront() {
  const s = S.forms.store;
  return frame('admin-store', `<h1>Storefront</h1><form class="edit" data-bind="store" data-act="save-store"><div>
    ${field('Shop name', 'name', 'maxlength="40" required')}${field('Headline', 'headline', 'maxlength="90"')}${field('Intro', 'intro', '<textarea rows="3" maxlength="240">')}${field('Message at the top', 'announcement', 'maxlength="140"', 'Leave empty to hide the bar.')}
    <div class="pair">${field('Main colour', 'heroColor', 'type="color"')}${field('Button colour', 'accentColor', 'type="color"')}</div>
    <div class="pair">${field('Currency code', 'currency', 'maxlength="3" required', 'For example USD, EUR or GBP.')}${field('Tax, percent', 'taxRate', 'inputmode="decimal" required')}</div></div>
  <div><fieldset><legend>Delivery options</legend>${s.shipping.map((m, i) => `<div class="row three"><input name="shipping.${i}.name" id="sn-${i}" aria-label="Delivery name" placeholder="Name" required><input name="shipping.${i}.eta" id="se-${i}" aria-label="Delivery time" placeholder="Time"><input name="shipping.${i}.price" id="sp-${i}" data-money inputmode="decimal" aria-label="Delivery price"><button type="button" class="link" data-act="drop-row" data-list="shipping" data-i="${i}" ${s.shipping.length < 2 ? 'disabled' : ''}>Remove</button></div>`).join('')}<button type="button" class="btn plain" data-act="add-row" data-list="shipping" id="add-ship">Add option</button></fieldset>
    ${field('Free delivery over', 'freeShippingOver', 'data-money inputmode="decimal"', 'Applies to the first option. 0 turns it off.')}
    <fieldset><legend>Discount codes</legend>${s.promos.map((p, i) => `<div class="row three"><input name="promos.${i}.code" id="pc-${i}" aria-label="Code" placeholder="CODE" required><select name="promos.${i}.type" id="pt-${i}" data-act="promo-type" aria-label="Discount type"><option value="percent">Percent off</option><option value="amount">Amount off</option><option value="shipping">Free delivery</option></select><input name="promos.${i}.value" id="pv-${i}" ${p.type === 'amount' ? 'data-money' : 'data-int'} inputmode="decimal" aria-label="Discount value" ${p.type === 'shipping' ? 'disabled' : ''}><button type="button" class="link" data-act="drop-row" data-list="promos" data-i="${i}">Remove</button></div>`).join('')}<button type="button" class="btn plain" data-act="add-row" data-list="promos" id="add-promo">Add code</button></fieldset></div>
  <p class="err" id="edit-error" role="alert"></p><div class="actions"><button class="btn">Save storefront</button><button type="button" class="btn plain" data-act="reset" data-confirm="Erase everything and reset?" id="reset">Reset shop to starting content</button></div></form>`);
}
