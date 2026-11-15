/*
 * QR Menu cart: pure logic, no DOM. Used by qr-menu.js in the browser and by the Node tests.
 *
 * The cart is only for showing the order to the waiter: it is never sent anywhere and lives in the
 * guest's own browser (localStorage). It is cleared automatically N minutes after the last change.
 */
(function (root) {
  'use strict';

  var KEY = 'qrMenuCart.v1';

  /** «1 290 ₽» with a non-breaking thin grouping, no kopecks when whole. */
  function money(amount, currency) {
    var whole = Math.round(amount * 100) % 100 === 0;
    var s = (whole ? Math.round(amount) : amount.toFixed(2)).toString().replace('.', ',');
    var parts = s.split(',');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return parts.join(',') + (currency ? ' ' + currency : '');
  }

  function plural(n, forms) {
    var a = Math.abs(n) % 100;
    var b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b > 1 && b < 5) return forms[1];
    if (b === 1) return forms[0];
    return forms[2];
  }

  /** Table number from the QR link: ?table=12 or #table-12. Digits/letters only, up to 8 chars. */
  function tableFrom(search, hash) {
    var m = /[?&]table=([^&#]+)/.exec(search || '') || /table-([^&#]+)/.exec(hash || '');
    if (!m) return null;
    var t = decodeURIComponent(m[1]).replace(/[^0-9A-Za-zА-Яа-яЁё-]/g, '').slice(0, 8);
    return t || null;
  }

  /**
   * @param {object} o
   * @param {Storage|null} o.storage   localStorage or a stand-in; null = memory only
   * @param {number} o.lifetimeMs      auto-clear delay after the last change
   * @param {function} [o.now]         clock, injectable for tests
   * @param {string} [o.key]           storage key (one cart per menu)
   */
  function createCart(o) {
    var now = o.now || function () { return Date.now(); };
    var key = KEY + (o.key ? ':' + o.key : '');
    var state = { lines: {}, touched: 0, table: null };

    function read() {
      if (!o.storage) return;
      try {
        var raw = JSON.parse(o.storage.getItem(key) || 'null');
        if (raw && typeof raw === 'object' && raw.lines) state = { lines: raw.lines, touched: raw.touched || 0, table: raw.table || null };
      } catch (e) { /* broken or blocked storage: start empty */ }
    }
    function write() {
      if (!o.storage) return;
      try {
        if (count() === 0 && !state.table) o.storage.removeItem(key);
        else o.storage.setItem(key, JSON.stringify(state));
      } catch (e) { /* private mode: the cart still works for this page */ }
    }
    function count() {
      var n = 0;
      for (var id in state.lines) n += state.lines[id];
      return n;
    }
    function touch() {
      state.touched = now();
      write();
    }

    read();

    var api = {
      /** True when the cart had items and the lifetime has passed since the last change. */
      expired: function () {
        return count() > 0 && now() - state.touched >= o.lifetimeMs;
      },
      /** Clears an expired cart. Returns true if it did. */
      expireIfNeeded: function () {
        if (!api.expired()) return false;
        state.lines = {};
        write();
        return true;
      },
      qty: function (id) {
        return state.lines[id] || 0;
      },
      add: function (id) {
        api.expireIfNeeded();
        state.lines[id] = Math.min(99, (state.lines[id] || 0) + 1);
        touch();
        return state.lines[id];
      },
      remove: function (id) {
        api.expireIfNeeded();
        if (!state.lines[id]) return 0;
        state.lines[id] -= 1;
        if (state.lines[id] <= 0) delete state.lines[id];
        touch();
        return state.lines[id] || 0;
      },
      clear: function () {
        state.lines = {};
        touch();
      },
      count: count,
      table: function () {
        return state.table;
      },
      setTable: function (t) {
        state.table = t ? String(t).slice(0, 8) : null;
        write();
      },
      /** Milliseconds until the auto-clear, or null for an empty cart. */
      msLeft: function () {
        if (count() === 0) return null;
        return Math.max(0, state.touched + o.lifetimeMs - now());
      },
      /**
       * Lines joined with the menu. Items that disappeared from the menu are dropped.
       * @param {Object<string, {title:string, price:number, unit?:string}>} index
       */
      lines: function (index) {
        var out = [];
        for (var id in state.lines) {
          var item = index[id];
          if (!item) continue;
          out.push({ id: id, title: item.title, unit: item.unit || '', price: item.price, qty: state.lines[id], sum: Math.round(item.price * state.lines[id] * 100) / 100 });
        }
        return out;
      },
      total: function (index) {
        return api.lines(index).reduce(function (s, l) { return s + l.sum; }, 0);
      },
    };
    return api;
  }

  var core = { createCart: createCart, money: money, plural: plural, tableFrom: tableFrom };
  if (typeof module === 'object' && module.exports) module.exports = core;
  else root.QRMenuCore = core;
})(typeof self !== 'undefined' ? self : this);
