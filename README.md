# Oddment shop

An e-commerce prototype: storefront, cart, checkout, order lookup and admin. Plain JavaScript, Node and SQLite, with nothing to install and no build step.

## Run it

Needs Node 22.13 or newer.

    npm start        # http://localhost:3000, admin at /#admin (password: admin)
    npm run dev      # the same, restarting when server code changes
    npm test

Edit anything in `public/`, then refresh the browser.

## Where to change things

| To change | Go to |
|---|---|
| Name, headline, colours, delivery, tax, discount codes | Admin > Storefront |
| Products, photos, stock, categories | Admin > Products |
| Starting content (used on first run and on reset) | `public/js/defaults.js` |
| Fonts, dark mode, corner roundness | `public/css/theme.css` |
| Layout and components | `public/css/app.css` |
| Page content | `public/js/views/` (`shop.js`, `checkout.js`, `admin.js`) |
| Product drawings | `public/js/art.js` |
| Prices, discounts, tax, validation | `public/js/core.js` (used by browser and server) |
| API routes | `server/index.js` |
| Database | `server/db.js` (data is in `data/shop.db`; delete it to start over) |

**Add a page:** write a function that returns HTML in `views/`, then add a line to `routes` in `public/js/app.js`.
**Add a button:** give it `data-act="my-action"`, then add `'my-action'(el) {}` to `acts` in the same file.

## Two modes

With the server running, data is in SQLite. If `public/` is hosted as static files, the shop runs in preview mode: the same rules, but data stays in each visitor's browser and the admin has no password.

## Settings

`PORT`, `HOST`, `DB_FILE`, `ADMIN_PASSWORD`. The server refuses to listen beyond this computer until `ADMIN_PASSWORD` is set.

## Before selling for real

- Connect a payment provider (for example Stripe Checkout). Now orders are saved as if paid.
- Send order emails.
- Replace the flat tax rate and delivery prices with real ones.
- Serve over HTTPS, back up the database, and rate-limit orders, reviews and order lookup.
- Moderate reviews. They are posted at once.
