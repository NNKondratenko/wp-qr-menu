# wp-qr-menu: working notes

Portfolio case 4 (wave 1 of the fl.ru / Kwork backlog, Kwork «Разработчик на вордпресс»):
- a price hub with three tiles (restaurant · spa · services);
- a restaurant menu with a cart that is only shown to the waiter (never stored or sent, cleared after 15 min);
- the spa price list.

It is a WordPress plugin plus a static demo on GitHub Pages: https://nnkondratenko.github.io/wp-qr-menu/

## Commands
- `npm test`: cart logic (`qr-menu-cart/assets/cart-core.js`, UMD: browser global + CommonJS). Tests are `.cjs`. The package has no `"type": "module"`, so scripts are `.mjs`.
- `npm run demo`: builds `site/` from `demo/data.json` and the plugin assets, then serves it on :8097.
- `npm run screenshots`: demo-*.png. wp-*.png come only from CI (the `wp-shots` artifact).
- No PHP or Docker on this Windows box. PHP is linted in CI on 7.4 and 8.3. `test/wp/run.sh` runs a real WordPress in Docker:
  - it seeds from `demo/data.json` with `test/wp/seed.php`;
  - it asserts the rendered HTML, XSS escaping, no PHP notices with WP_DEBUG, and settings clamping.
- A tag `v*` attaches `qr-menu-cart.zip` to Releases. Pushes to main deploy Pages.

## Rules that matter
- The cart never leaves the browser: no AJAX, no REST, no cookies. That is the client's requirement.
- Data goes to the front end as `<script type="application/json">` built with `wp_json_encode(JSON_HEX_TAG|…)`. A `<noscript>` price list is there for no-JS visitors and SEO.
- CSS defaults sit under `:where(.qrm, .qrm-hub)`, so any theme rule overrides them. The theme sets `--qrm-sticky-top` for a fixed header.
- `[qr_menu]` prints no heading unless `title=""` is given: the theme already shows the page title.
- Section order comes from term meta `qrm_order` («Порядок»), item order from `menu_order`.
