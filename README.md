# QR menu with a cart for WordPress

**English** · [Русский](README.ru.md)

A restaurant menu and price lists (spa, services) on a WordPress site. The guest scans the QR code on the table, browses the menu on their phone, puts together an order and **shows the screen to the waiter**. The cart is not stored or sent anywhere: it lives in the guest's browser and **clears itself 15 minutes** after the last change. Dishes, prices and sections are edited in the WordPress admin like regular posts.

**[Live demo](https://nnkondratenko.github.io/wp-qr-menu/)** · [menu for table 7](https://nnkondratenko.github.io/wp-qr-menu/restaurant.html?table=7) · [download the plugin](https://github.com/NNKondratenko/wp-qr-menu/releases/latest)

| «Цены» ("Prices") tiles | Menu and cart | Waiter screen | Spa price list |
|---|---|---|---|
| ![](docs/screenshots/demo-1-hub.png) | ![](docs/screenshots/demo-2-menu.png) | ![](docs/screenshots/demo-3-waiter.png) | ![](docs/screenshots/demo-4-spa.png) |

## The brief

> Stage 1: in the «Цены» ("Prices") section, make a block of three tiles — restaurant (a page with the menu), spa (same as the restaurant), services (a page with text).
> Stage 2: in the restaurant section, build a cart just to show the waiter: it does not store or send data anywhere and resets after 15 minutes.

## Features

**For guests**
- The menu is split into sections. The row of section links sticks to the top of the screen and highlights the section currently in view. Each item has a photo or an icon, a portion size or duration (300 g / 400 ml / 60 min), and tags such as «вег» ("veg") and «острое» ("spicy").
- «+ В заказ» ("+ Add to order") and −/+ buttons right on the item card. A bar at the bottom shows «5 позиций · 2 330 ₽» ("5 items · 2,330 rubles") and a «Показать официанту» ("Show the waiter") button.
- The waiter screen: large type, quantities, line totals, the order total and the table number. The table number is filled in from the QR code (`?table=7`) or entered by hand.
- The cart clears itself N minutes after the last change. Each change restarts the countdown. The order screen shows how much time is left.
- Without JavaScript the menu is still a plain price list, which also suits search engines.

**For administrators**
- A «QR-меню» ("QR Menu") section in the admin. Menu items are regular posts with a title, description, photo, price, portion size, tags and sort order.
- Sections are hierarchical: the top level is a menu (Restaurant, Spa), with categories inside it (Salads, Soups…). Each category has a «Порядок» ("Sort order") field.
- **QR codes for tables**: pick the menu page and a range of tables, and the plugin prepares a printable sheet of «Стол 1…12» ("Table 1…12") cards.
- Settings: how many minutes until the cart is cleared, the currency, and a hint on the order screen.

**Adding it to pages: shortcodes**

```
[qr_menu section="restaurant" cart="yes"]        menu with a cart
[qr_menu section="spa"]                          price list without a cart
[qr_price_hub]
  [qr_tile title="Ресторан" url="/restaurant/" icon="🍽️" text="Меню и цены"]
  [qr_tile title="СПА" url="/spa/" icon="🧖" text="Массаж, баня, уход"]
  [qr_tile title="Услуги" url="/services/" icon="🛎️" text="Трансфер, прокат"]
[/qr_price_hub]
```

The styling adapts to the theme through CSS variables (`--qrm-accent`, `--qrm-sticky-top` for a fixed header, etc.). The plugin's styles have zero specificity, so any theme rule overrides them.

## In WordPress (captured in CI on a real WordPress install)

| Menu in the default theme | Item list | Editing an item | QR codes for tables |
|---|---|---|---|
| ![](docs/screenshots/wp-1-restaurant.png) | ![](docs/screenshots/wp-3-admin-items.png) | ![](docs/screenshots/wp-4-admin-edit.png) | ![](docs/screenshots/wp-5-admin-qr.png) |

## How it's built

```
qr-menu-cart/                     the plugin (installable ZIP in Releases)
  qr-menu-cart.php                bootstrap, default settings
  includes/class-qrm-items.php    menu item post type, menu section taxonomy, fields, ordering
  includes/class-qrm-shortcodes.php  [qr_menu], [qr_price_hub], [qr_tile]; JSON for the front end + <noscript>
  includes/class-qrm-admin.php    settings, QR code page
  assets/cart-core.js             cart logic without the DOM (tested in Node)
  assets/qr-menu.js / .css        front end, cart, waiter screen
  assets/vendor/qrcode.js         QR generator (MIT, Kazuhiko Arase)
demo/                             data and scaffolding for the static demo (GitHub Pages)
test/                             cart tests; test/wp is an integration test on WordPress in Docker
```

Security:
- admin fields are saved with a nonce, a capability check and sanitization;
- data goes into the markup through `esc_*` and `wp_json_encode(JSON_HEX_TAG…)`;
- scripts are loaded only on pages with the shortcode;
- the «раздел не найден» ("section not found") error is visible only to editors, not to visitors.

## Testing

```bash
npm test            # cart logic: totals, clearing 15 minutes after the LAST change, storage, table number
npm run demo        # demo site at http://localhost:8097
```

CI on every commit:
1. PHP syntax check on 7.4 and 8.3.
2. **A real WordPress in Docker:**
   - WordPress install, plugin activation, the sample menu from `demo/data.json`;
   - page rendering and checks: section order, the cart only where it is enabled, scripts only on the pages that need them, the `<noscript>` version;
   - **an XSS attempt through a menu item's name**, no PHP warnings with `WP_DEBUG`, settings kept within their limits;
   - screenshots of the theme and the admin.
3. Deployment of the live demo to GitHub Pages (from `main`).

## License

MIT
