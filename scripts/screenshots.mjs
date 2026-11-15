// Screenshots over CDP (headless Chrome).
//   node scripts/screenshots.js demo   — the static demo site (npm run build first), docs/screenshots/demo-*.png
//   node scripts/screenshots.js wp     — a running WordPress at WP_URL (CI), docs/screenshots/wp-*.png
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const mode = process.argv[2] ?? 'demo';
const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = process.env.SHOTS_DIR ?? 'docs/screenshots';
const CDP = 9336;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

let server = null;
let base = process.env.WP_URL ?? 'http://localhost:8080';
if (mode === 'demo') {
  server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: '8098' }, stdio: 'ignore' });
  base = 'http://127.0.0.1:8098';
}
const profile = mkdtempSync(join(tmpdir(), 'qrm-chrome-'));
const chrome = spawn(CHROME, ['--headless=new', '--hide-scrollbars', '--no-first-run', '--no-sandbox', `--remote-debugging-port=${CDP}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });

let list = [];
for (let i = 0; i < 80 && !list.length; i++) {
  try {
    list = await (await fetch(`http://127.0.0.1:${CDP}/json`)).json();
  } catch {
    await sleep(250);
  }
}
const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const waits = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(String(e.data));
  if (m.id && waits.has(m.id)) {
    waits.get(m.id)(m);
    waits.delete(m.id);
  }
});
const send = (method, params = {}) =>
  new Promise((r) => {
    const i = ++id;
    waits.set(i, r);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const ev = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300));
  return r.result?.result?.value;
};
const go = async (path, wait = 1500) => {
  await send('Page.navigate', { url: base + path });
  await sleep(wait);
};
const phone = () => send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
const desktop = (h = 900) => send('Emulation.setDeviceMetricsOverride', { width: 1440, height: h, deviceScaleFactor: 2, mobile: false });
const shot = async (name) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(OUT, `${name}.png`), Buffer.from(r.result.data, 'base64'));
  console.log(`  ${OUT}/${name}.png`);
};
const fillCart = `(async () => {
  localStorage.clear();
  const add = (id) => document.querySelector('[data-add="' + id + '"]').click();
  const ids = [...document.querySelectorAll('[data-add]')].map((b) => b.getAttribute('data-add'));
  [ids[0], ids[8], ids[8], ids[15], ids[19]].forEach(add);
  return true;
})()`;

try {
  await send('Page.enable');
  if (mode === 'demo') {
    await phone();
    await go('/index.html');
    await shot('demo-1-hub');
    await go('/restaurant.html?table=7');
    await ev(fillCart);
    await ev(`window.scrollTo(0, document.querySelector('.qrm-item.is-in').getBoundingClientRect().top + scrollY - 140); true`);
    await sleep(600);
    await shot('demo-2-menu');
    await ev(`document.querySelector('.qrm-show').click(); true`);
    await sleep(500);
    await shot('demo-3-waiter');
    await ev(`document.querySelector('.qrm-close').click(); true`);
    await go('/spa.html');
    await shot('demo-4-spa');
    await desktop(1000);
    await go('/restaurant.html?table=7');
    await ev(`window.scrollTo(0, 360); true`);
    await sleep(600);
    await shot('demo-5-desktop');
  } else {
    await phone();
    await go('/?pagename=restaurant&table=3', 2500);
    await ev(fillCart);
    await sleep(400);
    await shot('wp-1-restaurant');
    await ev(`document.querySelector('.qrm-show').click(); true`);
    await sleep(500);
    await shot('wp-2-waiter');
    await desktop();
    await go('/wp-login.php', 2000);
    await ev(`document.getElementById('user_login').value='admin'; document.getElementById('user_pass').value='admin'; document.getElementById('loginform').submit(); true`);
    await sleep(4000);
    await go('/wp-admin/edit.php?post_type=qrm_item&qrm_section=restaurant-hot', 3000);
    await shot('wp-3-admin-items');
    const edit = await ev(`[...document.querySelectorAll('a.row-title')].find((a) => a.textContent.includes('Шашлык'))?.href ?? ''`);
    if (edit) {
      await send('Page.navigate', { url: edit });
      await sleep(3500);
      await shot('wp-4-admin-edit');
    }
    await go('/wp-admin/edit.php?post_type=qrm_item&page=qrm-qr', 3000);
    await ev(`document.getElementById('qrm-qr-to').value = 8; document.getElementById('qrm-qr-make').click(); true`);
    await sleep(500);
    await shot('wp-5-admin-qr');
    await phone();
    await go('/?pagename=prices', 2500);
    await shot('wp-6-hub');
  }
} finally {
  ws.close();
  chrome.kill();
  server?.kill();
  await sleep(400);
  rmSync(profile, { recursive: true, force: true });
}
