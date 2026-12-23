// CART DRAWER, CHECKOUT, ORDER PAGE, ORDER LOOKUP
import { S, esc, money, tile, icon, cartLines, totals, totalsList, field, day, empty } from '../ui.js';
import { PAYMENTS } from '../core.js';

export function cart() {
  const lines = cartLines(), t = totals(), over = S.settings.freeShippingOver, left = over - (t.subtotal - t.discount);
  return `<header><h2>Your cart</h2><button class="round" data-act="close-cart" id="cart-close" aria-label="Close cart">${icon('close')}</button></header>
  ${!lines.length ? empty('Your cart is empty', 'Things you add will wait for you here.', '#shop', 'Shop everything') : `
  ${over && S.promo?.type !== 'shipping' ? `<div class="free"><p>${left > 0 ? `Spend ${money(left)} more for free delivery` : 'You have free standard delivery'}</p><div><i style="width:${Math.min(100, 100 - left / over * 100)}%"></i></div></div>` : ''}
  <ul class="lines">${lines.map((l, i) => `<li><a href="#product-${l.id}">${tile(l, l.hex)}</a><div><a href="#product-${l.id}">${esc(l.name)}</a><small>${esc(l.color)}</small>
    <div class="step"><button data-act="line" data-i="${i}" data-by="-1" id="less-${i}" aria-label="One fewer ${esc(l.name)}">−</button><output>${l.qty}</output><button data-act="line" data-i="${i}" data-by="1" id="more-${i}" aria-label="One more ${esc(l.name)}" ${l.qty >= l.stock ? 'disabled' : ''}>+</button></div>
    ${l.qty > l.stock ? `<small class="err">${l.stock ? `Only ${l.stock} left` : 'Sold out'}</small>` : ''}</div>
    <div class="end"><span>${money(l.price * l.qty)}</span><button class="link" data-act="remove" data-i="${i}">Remove</button></div></li>`).join('')}</ul>
  <footer>${promoForm()}${totalsList(t)}<a class="btn wide" href="#checkout">Check out</a></footer>`}`;
}
const promoForm = () => S.promo ? `<p class="applied">Code <b>${esc(S.promo.code)}</b> applied <button class="link" data-act="drop-code">Remove</button></p>`
  : `<form class="inline" data-bind="code" data-act="code">${field('Discount code', 'value', 'autocomplete="off" autocapitalize="characters" required')}<button class="btn plain">Apply</button></form>`;

export const summary = () => `<h2>Your order</h2><ul class="lines small">${cartLines().map(l => `<li>${tile(l, l.hex)}<div>${esc(l.name)}<small>${esc(l.color)}, quantity ${l.qty}</small></div><span>${money(l.price * l.qty)}</span></li>`).join('')}</ul>${promoForm()}${totalsList(totals())}`;

export function checkout() {
  if (!cartLines().length) return `<section class="wrap">${empty('Your cart is empty', 'Add something before you check out.', '#shop', 'Shop everything')}</section>`;
  const f = S.forms.checkout, s = S.settings;
  if (!s.shipping.some(m => m.id === f.shippingId)) f.shippingId = s.shipping[0].id;
  const free = totals();
  return `<section class="wrap"><h1>Checkout</h1><div class="checkout">
  <form data-bind="checkout" data-act="place" id="checkout">
    <h2>Contact</h2>${field('Email', 'customer.email', 'type="email" autocomplete="email" required', 'We use this to find your order again.')}
    <h2>Delivery address</h2>${field('Full name', 'customer.name', 'autocomplete="name" required')}${field('Address', 'customer.address', 'autocomplete="street-address" required')}
    <div class="pair">${field('City', 'customer.city', 'autocomplete="address-level2" required')}${field('Postcode', 'customer.postcode', 'autocomplete="postal-code" required')}</div>${field('Country', 'customer.country', 'autocomplete="country-name" required')}
    <h2>Delivery speed</h2>${s.shipping.map((m, i) => `<label class="option"><input type="radio" name="shippingId" id="ship-${i}" value="${m.id}"><span>${esc(m.name)}<small>${esc(m.eta)}</small></span><b>${i === 0 && (S.promo?.type === 'shipping' || s.freeShippingOver && free.subtotal - free.discount >= s.freeShippingOver) ? 'Free' : money(m.price)}</b></label>`).join('')}
    <h2>Payment</h2>${Object.entries(PAYMENTS).map(([k, n]) => `<label class="option"><input type="radio" name="payment" id="pay-${k}" value="${k}"><span>${n}<small>${k === 'card' ? 'Pretends the payment went through. No card details are asked for.' : 'Pay in cash when the parcel arrives.'}</small></span></label>`).join('')}
    <p class="err" id="checkout-error" role="alert"></p>
    <button class="btn wide" id="place">Place order</button><p class="note">This is a prototype. No money is taken and nothing is sent.</p>
  </form><aside class="panel" id="summary">${summary()}</aside></div></section>`;
}

const STEPS = { new: 'Received', packed: 'Packed', shipped: 'Shipped', delivered: 'Delivered' };
export async function order(id) {
  if (!S.myOrders[id]) { S.forms.track.id = id; return track(); }
  let o; try { o = await S.api.findOrder(id, S.myOrders[id]); } catch (e) { if (e.status !== 404) throw e; return track(); }
  const at = Object.keys(STEPS).indexOf(o.status), c = o.customer;
  return `<section class="wrap"><h1>${o.status === 'cancelled' ? 'This order was cancelled' : o.status === 'new' ? `Thank you, ${esc(c.name.split(' ')[0])}` : `Your order is ${o.status}`}</h1>
  <p class="big">Order <b>${esc(o.id)}</b>, placed ${day(o.createdAt)}. Keep the number to look it up later.</p>
  ${at < 0 ? '' : `<ol class="steps">${Object.values(STEPS).map((n, i) => `<li class="${i <= at ? 'done' : ''}" ${i === at ? 'aria-current="step"' : ''}>${n}</li>`).join('')}</ol>`}
  <div class="two"><div><ul class="lines small">${o.lines.map(l => `<li>${tile(l, l.hex)}<div>${esc(l.name)}<small>${esc(l.color)}, quantity ${l.qty}</small></div><span>${money(l.price * l.qty)}</span></li>`).join('')}</ul></div>
  <div class="panel">${totalsList(o)}<h3>Going to</h3><p>${[c.name, c.address, `${c.city} ${c.postcode}`, c.country].map(esc).join('<br>')}</p><p>${esc(o.shippingMethod)} delivery. ${PAYMENTS[o.payment]}.</p></div></div></section>`;
}
export const track = () => `<section class="wrap narrow"><h1>Find an order</h1><p>Enter the order number from your confirmation page and the email you used.</p>
  <form class="panel" data-bind="track" data-act="track">${field('Order number', 'id', 'placeholder="OD-" autocomplete="off" required')}${field('Email', 'email', 'type="email" autocomplete="email" required')}<p class="err" id="track-error" role="alert"></p><button class="btn">Find order</button></form></section>`;
