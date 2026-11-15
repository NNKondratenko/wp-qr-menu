const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createCart, money, plural, tableFrom } = require('../qr-menu-cart/assets/cart-core.js');

const MIN = 60_000;
const menu = {
  a: { title: 'Борщ', price: 390, unit: '300 г' },
  b: { title: 'Морс', price: 150.5 },
};

function memory() {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), map: m };
}

test('add, remove, totals', () => {
  let t = 0;
  const cart = createCart({ storage: null, lifetimeMs: 15 * MIN, now: () => t });
  cart.add('a');
  cart.add('a');
  cart.add('b');
  assert.equal(cart.count(), 3);
  assert.equal(cart.total(menu), 930.5);
  assert.deepEqual(cart.lines(menu).map((l) => [l.title, l.qty, l.sum]), [['Борщ', 2, 780], ['Морс', 1, 150.5]]);
  assert.equal(cart.remove('a'), 1);
  assert.equal(cart.remove('b'), 0);
  assert.equal(cart.remove('b'), 0, 'removing below zero is a no-op');
  assert.equal(cart.count(), 1);
});

test('auto-clear 15 minutes after the LAST change', () => {
  let t = 0;
  const cart = createCart({ storage: null, lifetimeMs: 15 * MIN, now: () => t });
  cart.add('a');
  t = 10 * MIN;
  cart.add('b'); // a change restarts the countdown
  t = 24 * MIN;
  assert.equal(cart.expired(), false);
  assert.equal(cart.msLeft(), 1 * MIN);
  t = 25 * MIN;
  assert.equal(cart.expired(), true);
  assert.equal(cart.expireIfNeeded(), true);
  assert.equal(cart.count(), 0);
  assert.equal(cart.msLeft(), null);
  assert.equal(cart.expired(), false, 'an empty cart never "expires"');
});

test('adding to an expired cart starts a new order', () => {
  let t = 0;
  const cart = createCart({ storage: null, lifetimeMs: 15 * MIN, now: () => t });
  cart.add('a');
  t = 16 * MIN;
  cart.add('b');
  assert.deepEqual(cart.lines(menu).map((l) => l.id), ['b']);
});

test('persists in storage, survives reload, survives broken data', () => {
  let t = 0;
  const storage = memory();
  const one = createCart({ storage, lifetimeMs: 15 * MIN, now: () => t, key: 'restaurant' });
  one.add('a');
  one.setTable('12');
  const two = createCart({ storage, lifetimeMs: 15 * MIN, now: () => t, key: 'restaurant' });
  assert.equal(two.qty('a'), 1);
  assert.equal(two.table(), '12');
  const other = createCart({ storage, lifetimeMs: 15 * MIN, now: () => t, key: 'spa' });
  assert.equal(other.count(), 0, 'separate menus keep separate carts');
  two.remove('a');
  two.setTable(null);
  assert.equal(storage.map.size, 0, 'an empty cart leaves nothing behind');
  storage.setItem('qrMenuCart.v1:x', '{broken');
  assert.equal(createCart({ storage, lifetimeMs: MIN, key: 'x' }).count(), 0);
  const throwing = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() {} };
  const c = createCart({ storage: throwing, lifetimeMs: MIN });
  c.add('a');
  assert.equal(c.count(), 1, 'works without storage');
});

test('items removed from the menu are dropped from the bill', () => {
  const cart = createCart({ storage: null, lifetimeMs: MIN });
  cart.add('gone');
  cart.add('a');
  assert.deepEqual(cart.lines(menu).map((l) => l.id), ['a']);
  assert.equal(cart.total(menu), 390);
});

test('money, plural, table from the QR link', () => {
  assert.equal(money(1290, '₽'), '1 290 ₽');
  assert.equal(money(150.5, '₽'), '150,50 ₽');
  assert.equal(money(1234567, ''), '1 234 567');
  assert.deepEqual([1, 2, 5, 11, 21, 22].map((n) => plural(n, ['позиция', 'позиции', 'позиций'])), ['позиция', 'позиции', 'позиций', 'позиций', 'позиция', 'позиции']);
  assert.equal(tableFrom('?table=12'), '12');
  assert.equal(tableFrom('?a=1&table=VIP-3'), 'VIP-3');
  assert.equal(tableFrom('', '#table-7'), '7');
  assert.equal(tableFrom('?table=<script>'), 'script');
  assert.equal(tableFrom('?x=1'), null);
});
