// STOREFRONT PAGES: home, listing, product, saved
import { S, esc, money, cats, catHref, picture, tile, card, price, saveButton, stars, day, plural, empty, field, select } from '../ui.js';
import { slug } from '../core.js';

// Relative size of each drawing on the home page shelf.
const SIZE = { lamp: 1.5, mushroom: 1.05, kettle: .95, mug: .6, chair: 1.4, radio: .95, vase: .95, planter: 1.05, clock: .8, candle: .7, bowl: .8, moka: .75, stool: .95 };

export function home() {
  const s = S.settings, featured = S.products.filter(p => p.featured), shelf = (featured.length ? featured : S.products).slice(0, 8);
  const std = s.shipping[0];
  return `<section class="hero">
    <div class="wrap"><h1>${esc(s.headline)}</h1><div><p>${esc(s.intro)}</p><a class="btn" href="#shop">Shop everything</a></div></div>
    <ul class="shelf" aria-label="Featured products">${shelf.map(p => `<li><a href="#product-${p.id}" style="--s:${p.image ? .9 : SIZE[p.art] ?? .9}">
      <span>${picture(p)}</span><b>${esc(p.name)}<i>${money(p.price)}</i></b></a></li>`).join('')}</ul>
  </section>
  <section class="wrap"><h2>Shop by room</h2><ul class="rooms">${cats().map(c => {
    const list = S.products.filter(p => p.category === c), p = list[1] ?? list[0];
    return `<li><a href="${catHref(c)}" style="--c:${p.colors[0].hex}">${picture(p)}<strong>${esc(c)}</strong><small>${plural(list.length, 'product')}</small></a></li>`;
  }).join('')}</ul></section>
  <section class="wrap"><div class="head"><h2>Popular right now</h2><a href="#shop">See all ${S.products.length}</a></div><ul class="grid">${shelf.slice(0, 8).map(card).join('')}</ul></section>
  <section class="promise"><div class="wrap">
    <div><h3>${s.freeShippingOver ? `Free delivery over ${money(s.freeShippingOver)}` : `Delivery from ${money(std.price)}`}</h3><p>${esc(std.name)} delivery takes ${esc(std.eta)}.</p></div>
    <div><h3>No account needed</h3><p>Check out as a guest and follow your order with its number and your email.</p></div>
    <div><h3>Stock you can trust</h3><p>Every page shows what is really available, down to the last few.</p></div>
  </div></section>`;
}

const RANGES = { '': ['Any price', 0, Infinity], low: ['Under 50', 0, 5000], mid: ['50 to 100', 5000, 10000], high: ['Over 100', 10000, Infinity] };
const SORTS = { featured: ['Popular first', (a, b) => b.featured - a.featured], cheap: ['Price, low to high', (a, b) => a.price - b.price], dear: ['Price, high to low', (a, b) => b.price - a.price], name: ['Name, A to Z', (a, b) => a.name.localeCompare(b.name)] };

export function results() {
  const f = S.filter, words = f.q.toLowerCase().split(/\s+/).filter(Boolean), [, min, max] = RANGES[f.price];
  const list = S.products.filter(p => {
    const hay = [p.name, p.category, p.description, ...p.details, ...p.colors.map(c => c.name)].join(' ').toLowerCase();
    return (!f.category || slug(p.category) === f.category) && words.every(w => hay.includes(w)) && p.price >= min && p.price < max && (!f.stock || p.stock);
  }).sort(SORTS[f.sort][1]);
  return `<p class="count" role="status">${plural(list.length, 'product')}</p>` + (list.length ? `<ul class="grid">${list.map(card).join('')}</ul>`
    : `<div class="empty"><h2>Nothing matches</h2><p>Try fewer words or a wider price range.</p><button class="btn" data-act="clear-filters">Clear filters</button></div>`);
}
export function shop(category = '') {
  S.filter.category = category;
  const title = cats().find(c => slug(c) === category) ?? 'Everything';
  const opts = o => Object.entries(o).map(([k, v]) => [k, v[0]]);
  return `<section class="wrap"><h1>${esc(title)}</h1>
  <nav class="chips scroll" aria-label="Categories"><a href="#shop" ${category ? '' : 'aria-current="page"'}>Everything</a>${cats().map(c => `<a href="${catHref(c)}" ${slug(c) === category ? 'aria-current="page"' : ''}>${esc(c)}</a>`).join('')}</nav>
  <form class="filters" data-bind="filter" data-act="noop" role="search">${field('Search', 'q', 'type="search" placeholder="Try lamp, cobalt or oak"')}${select('Price', 'price', opts(RANGES))}${select('Sort by', 'sort', opts(SORTS))}
    <label class="check"><input type="checkbox" id="f-stock" name="stock"> In stock only</label></form>
  <div id="results">${results()}</div></section>`;
}

export async function product(id) {
  const p = S.products.find(p => p.id === id);
  if (!p) return `<section class="wrap">${empty('This product is gone', 'It may have been removed or renamed.', '#shop', 'Shop everything')}</section>`;
  if (S.view?.id !== id) { S.view = { id, color: p.colors[0].name, qty: 1 }; S.forms.review = {}; }
  const v = S.view, c = p.colors.find(c => c.name === v.color) ?? p.colors[0];
  const reviews = await S.api.reviews(id), avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
  const more = S.products.filter(x => x.id !== id).sort((a, b) => (b.category === p.category) - (a.category === p.category)).slice(0, 4);
  return `<section class="wrap product">
    <div id="shot">${tile(p, c.hex)}</div>
    <div class="info">
      <nav aria-label="Breadcrumb"><a href="#shop">Shop</a> / <a href="${catHref(p.category)}">${esc(p.category)}</a></nav>
      <h1>${esc(p.name)}</h1>
      <p class="big">${price(p)}</p>
      ${reviews.length ? `<p>${stars(avg)} ${avg.toFixed(1)} from ${plural(reviews.length, 'review')}</p>` : ''}
      <p>${esc(p.description)}</p>
      <fieldset><legend>Colour: <span id="colour-name">${esc(c.name)}</span></legend><div class="swatches">${p.colors.map((x, i) =>
        `<label title="${esc(x.name)}"><input type="radio" name="colour" id="colour-${i}" data-act="colour" value="${esc(x.name)}" ${x === c ? 'checked' : ''}><i style="background:${x.hex}"></i><span class="sr">${esc(x.name)}</span></label>`).join('')}</div></fieldset>
      <p class="stock ${p.stock ? p.stock < 6 ? 'few' : 'yes' : 'no'}">${p.stock ? p.stock < 6 ? `Only ${p.stock} left` : 'In stock' : 'Sold out for now'}</p>
      <div class="buy">
        <div class="step"><button data-act="qty" data-by="-1" id="q-less" aria-label="One fewer">−</button><output id="qty">${v.qty}</output><button data-act="qty" data-by="1" id="q-more" aria-label="One more">+</button></div>
        <button class="btn" data-act="add" id="add" ${p.stock ? '' : 'disabled'}>${p.stock ? 'Add to cart' : 'Sold out'}</button>${saveButton(p, 'page')}
      </div>
      <ul class="facts">${p.details.map(d => `<li>${esc(d)}</li>`).join('')}</ul>
    </div></section>
  <section class="wrap two"><div><h2>Reviews</h2>${reviews.length ? reviews.map(r => `<article class="review">${stars(r.rating)}<p>${esc(r.body)}</p><small>${esc(r.name)}, ${day(r.createdAt)}</small></article>`).join('') : '<p>No reviews yet. If you own this, tell others what it is like to live with.</p>'}</div>
    <form class="panel" data-bind="review" data-act="review"><h3>Write a review</h3>
      ${select('Rating', 'rating', [['', 'Choose a rating'], ['5', '5, love it'], ['4', '4, good'], ['3', '3, fine'], ['2', '2, not great'], ['1', '1, poor']])}
      ${field('Your name', 'name', 'maxlength="60" autocomplete="name" required')}${field('Your review', 'body', '<textarea rows="4" maxlength="1000" required>')}<button class="btn">Post review</button></form></section>
  <section class="wrap"><h2>Goes well with</h2><ul class="grid">${more.map(card).join('')}</ul></section>`;
}

export function saved() {
  const list = S.products.filter(p => S.saved.includes(p.id));
  return `<section class="wrap"><h1>Saved</h1>${list.length ? `<ul class="grid">${list.map(card).join('')}</ul>` : empty('Nothing saved yet', 'Tap the heart on any product to keep it here.', '#shop', 'Shop everything')}</section>`;
}
