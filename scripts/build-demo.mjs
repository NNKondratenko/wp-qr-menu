// Builds the static demo site into site/: the price hub, the restaurant menu (with the cart),
// the spa price list and a services page, using the plugin's own assets. Deployed to GitHub Pages by CI.
//   node scripts/build-demo.mjs
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const data = JSON.parse(readFileSync('demo/data.json', 'utf8'));
const OUT = 'site';
rmSync(OUT, { recursive: true, force: true });
mkdirSync(`${OUT}/assets`, { recursive: true });
for (const f of ['cart-core.js', 'qr-menu.js', 'qr-menu.css']) cpSync(`qr-menu-cart/assets/${f}`, `${OUT}/assets/${f}`);
cpSync('demo/demo.css', `${OUT}/demo.css`);

// Same escaping as the plugin's wp_json_encode(JSON_HEX_TAG …): no «</script>» can break out.
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

const page = (file, title, body) =>
  writeFileSync(
    `${OUT}/${file}`,
    `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title} — ${data.brand}</title>
<link rel="stylesheet" href="demo.css">
<link rel="stylesheet" href="assets/qr-menu.css">
</head>
<body>
<header class="site"><a class="logo" href="index.html">🌲 ${data.brand}</a><nav><a href="restaurant.html">Ресторан</a><a href="spa.html">СПА</a><a href="services.html">Услуги</a></nav></header>
<main>
${body}
</main>
<footer class="site">Демо плагина «QR-меню с корзиной» для WordPress · <a href="https://github.com/NNKondratenko/wp-qr-menu">исходники</a></footer>
<script src="assets/cart-core.js"></script>
<script src="assets/qr-menu.js"></script>
</body>
</html>
`,
  );

const menu = (m) => `<div class="qrm" data-key="${m.key}"><script type="application/json" class="qrm-data">${json(m)}</script></div>`;

page(
  'index.html',
  'Цены',
  `<h1>Цены</h1>
<p class="lead">Выберите раздел. В ресторане можно собрать заказ в телефоне и показать официанту.</p>
<div class="qrm-hub">
  <a class="qrm-tile" href="restaurant.html"><span class="qrm-tile-icon">🍽️</span><span class="qrm-tile-title">Ресторан</span><span class="qrm-tile-text">Меню с ценами и корзиной</span></a>
  <a class="qrm-tile" href="spa.html"><span class="qrm-tile-icon">🧖</span><span class="qrm-tile-title">СПА</span><span class="qrm-tile-text">Массаж, баня, уход</span></a>
  <a class="qrm-tile" href="services.html"><span class="qrm-tile-icon">🛎️</span><span class="qrm-tile-title">Услуги</span><span class="qrm-tile-text">Трансфер, беседки, прокат</span></a>
</div>
<p class="hint">QR на столе ведёт сразу в меню с номером стола: <a href="restaurant.html?table=7">restaurant.html?table=7</a></p>`,
);
page('restaurant.html', 'Ресторан', menu(data.restaurant));
page('spa.html', 'СПА', menu(data.spa));
page(
  'services.html',
  'Услуги',
  `<h1>Услуги</h1>
<div class="text">
<p>Всё, что сделает отдых спокойнее. Стоимость уточняйте у администратора.</p>
<ul>
<li><b>Трансфер</b> от вокзала и аэропорта — по предварительной записи.</li>
<li><b>Беседки с мангалом</b> — уголь, решётка и посуда включены.</li>
<li><b>Прокат</b> велосипедов, сапбордов и лыж — по сезону.</li>
<li><b>Детская комната</b> с воспитателем — по выходным с 10:00 до 18:00.</li>
</ul>
</div>`,
);
console.log(`site/: ${['index', 'restaurant', 'spa', 'services'].map((p) => p + '.html').join(', ')}`);
