/*
 * QR Menu front end. Renders every `.qrm` block from its JSON (<script type="application/json" class="qrm-data">),
 * adds the «show to the waiter» cart. No dependencies; scoped styles in qr-menu.css.
 */
(function () {
  'use strict';
  var Core = window.QRMenuCore;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function storage() {
    try {
      var k = '__qrm';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return localStorage;
    } catch (e) {
      return null;
    }
  }

  function mount(root) {
    var dataEl = root.querySelector('.qrm-data');
    if (!dataEl) return;
    var data;
    try {
      data = JSON.parse(dataEl.textContent);
    } catch (e) {
      return;
    }
    var cur = data.currency || '₽';
    var withCart = !!data.cart;
    var index = {};
    data.sections.forEach(function (s) {
      s.items.forEach(function (it) {
        index[it.id] = it;
      });
    });
    var cart = withCart
      ? Core.createCart({ storage: storage(), lifetimeMs: Math.max(1, data.lifetimeMin || 15) * 60000, key: data.key || 'menu' })
      : null;
    if (cart) {
      cart.expireIfNeeded();
      var t = Core.tableFrom(location.search, location.hash);
      if (t) cart.setTable(t);
    }
    var uid = 'qrm-' + (data.key || 'menu').replace(/[^a-z0-9-]/gi, '');

    // ── markup ──
    var nav = data.sections.length > 1
      ? '<nav class="qrm-nav" aria-label="Разделы меню">' +
        data.sections.map(function (s, i) {
          return '<a class="qrm-chip' + (i === 0 ? ' is-on' : '') + '" href="#' + uid + '-' + esc(s.id) + '">' + esc(s.title) + '</a>';
        }).join('') + '</nav>'
      : '';
    var html =
      (data.title ? '<header class="qrm-head"><h2 class="qrm-title">' + esc(data.title) + '</h2>' + (data.subtitle ? '<p class="qrm-sub">' + esc(data.subtitle) + '</p>' : '') + '</header>' : '') +
      nav +
      data.sections.map(function (s) {
        return '<section class="qrm-section" id="' + uid + '-' + esc(s.id) + '">' +
          (data.sections.length > 1 || s.title ? '<h3 class="qrm-h">' + esc(s.title) + '</h3>' : '') +
          '<div class="qrm-list">' + s.items.map(card).join('') + '</div></section>';
      }).join('') +
      (withCart ? bar() + sheet() : '');
    root.innerHTML = html;
    root.classList.add('qrm-ready');

    function card(it) {
      var pic = it.image
        ? '<img src="' + esc(it.image) + '" alt="" loading="lazy" decoding="async">'
        : '<span class="qrm-emoji" aria-hidden="true">' + esc(it.emoji || '🍽️') + '</span>';
      var tags = (it.tags || []).map(function (t) { return '<span class="qrm-tag">' + esc(t) + '</span>'; }).join('');
      return '<article class="qrm-item" data-id="' + esc(it.id) + '">' +
        '<div class="qrm-pic">' + pic + '</div>' +
        '<div class="qrm-body">' +
        '<h4 class="qrm-name">' + esc(it.title) + '</h4>' +
        (it.desc ? '<p class="qrm-desc">' + esc(it.desc) + '</p>' : '') +
        '<div class="qrm-meta">' + (it.unit ? '<span class="qrm-unit">' + esc(it.unit) + '</span>' : '') + tags + '</div>' +
        '<div class="qrm-row"><b class="qrm-price">' + Core.money(it.price, cur) + '</b>' + (withCart ? '<span class="qrm-step" data-step="' + esc(it.id) + '"></span>' : '') + '</div>' +
        '</div></article>';
    }
    function bar() {
      return '<div class="qrm-bar" hidden><span class="qrm-bar-sum"></span><button type="button" class="qrm-btn qrm-show">Показать официанту</button></div>';
    }
    function sheet() {
      return '<div class="qrm-sheet" role="dialog" aria-modal="true" aria-label="Заказ для официанта" hidden><div class="qrm-sheet-in">' +
        '<div class="qrm-sheet-top"><button type="button" class="qrm-back" aria-label="Вернуться к меню">←</button><h3>Мой заказ</h3>' +
        '<label class="qrm-table">Стол&nbsp;№ <input type="text" inputmode="numeric" maxlength="8" class="qrm-table-in"></label></div>' +
        '<ol class="qrm-lines"></ol>' +
        '<div class="qrm-total"><span>Итого</span><b class="qrm-total-sum"></b></div>' +
        '<p class="qrm-note">' + esc(data.note || 'Заказ никуда не отправляется: покажите этот экран официанту.') + '</p>' +
        '<p class="qrm-timer"></p>' +
        '<div class="qrm-sheet-actions"><button type="button" class="qrm-btn qrm-ghost qrm-clear">Очистить</button><button type="button" class="qrm-btn qrm-close">К меню</button></div>' +
        '</div></div>';
    }

    if (!cart) return spy();

    // ── cart ──
    var $bar = root.querySelector('.qrm-bar');
    var $sheet = root.querySelector('.qrm-sheet');
    var $table = root.querySelector('.qrm-table-in');

    function stepper(id) {
      var q = cart.qty(id);
      return q === 0
        ? '<button type="button" class="qrm-add" data-add="' + esc(id) + '">+ В заказ</button>'
        : '<button type="button" class="qrm-pm" data-remove="' + esc(id) + '" aria-label="Убрать одну">−</button><span class="qrm-q" aria-live="polite">' + q + '</span><button type="button" class="qrm-pm" data-add="' + esc(id) + '" aria-label="Добавить ещё">+</button>';
    }
    function minutesLeft() {
      var ms = cart.msLeft();
      if (ms == null) return '';
      var m = Math.ceil(ms / 60000);
      return 'Корзина очистится сама через ' + m + ' ' + Core.plural(m, ['минуту', 'минуты', 'минут']) + ' после последнего изменения.';
    }
    function render() {
      root.querySelectorAll('[data-step]').forEach(function (el) {
        el.innerHTML = stepper(el.getAttribute('data-step'));
        el.closest('.qrm-item').classList.toggle('is-in', cart.qty(el.getAttribute('data-step')) > 0);
      });
      var n = cart.count();
      var total = cart.total(index);
      $bar.hidden = n === 0;
      root.classList.toggle('qrm-has-bar', n > 0);
      $bar.querySelector('.qrm-bar-sum').textContent = n + ' ' + Core.plural(n, ['позиция', 'позиции', 'позиций']) + ' · ' + Core.money(total, cur);
      var lines = cart.lines(index);
      $sheet.querySelector('.qrm-lines').innerHTML = lines.length
        ? lines.map(function (l) {
          return '<li><span class="qrm-l-q">' + l.qty + '×</span><span class="qrm-l-t">' + esc(l.title) + (l.unit ? ' <small>' + esc(l.unit) + '</small>' : '') + '</span><span class="qrm-l-s">' + Core.money(l.sum, cur) + '</span></li>';
        }).join('')
        : '<li class="qrm-empty">Заказ пуст</li>';
      $sheet.querySelector('.qrm-total-sum').textContent = Core.money(total, cur);
      $sheet.querySelector('.qrm-timer').textContent = minutesLeft();
      if (document.activeElement !== $table) $table.value = cart.table() || '';
    }
    function open() {
      render();
      $sheet.hidden = false;
      document.documentElement.classList.add('qrm-lock');
      $sheet.querySelector('.qrm-close').focus();
    }
    function close() {
      $sheet.hidden = true;
      document.documentElement.classList.remove('qrm-lock');
    }

    root.addEventListener('click', function (e) {
      var a = e.target.closest('[data-add]');
      var r = e.target.closest('[data-remove]');
      if (a) {
        cart.add(a.getAttribute('data-add'));
        render();
      } else if (r) {
        cart.remove(r.getAttribute('data-remove'));
        render();
      } else if (e.target.closest('.qrm-show')) open();
      else if (e.target.closest('.qrm-close') || e.target.closest('.qrm-back')) close();
      else if (e.target.closest('.qrm-clear')) {
        cart.clear();
        render();
        close();
      } else if (e.target === $sheet) close();
    });
    $table.addEventListener('input', function () {
      cart.setTable($table.value.replace(/[^0-9A-Za-zА-Яа-яЁё-]/g, ''));
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$sheet.hidden) close();
    });
    function tick() {
      if (cart.expireIfNeeded()) {
        close();
        toast('Корзина очищена: прошло ' + (data.lifetimeMin || 15) + ' мин.');
      }
      render();
    }
    setInterval(tick, 20000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) tick();
    });
    function toast(text) {
      var t = document.createElement('div');
      t.className = 'qrm-toast';
      t.textContent = text;
      root.appendChild(t);
      setTimeout(function () { t.remove(); }, 3500);
    }

    render();
    spy();

    // ── highlight the section in view ──
    function spy() {
      var chips = root.querySelectorAll('.qrm-chip');
      if (!chips.length || !('IntersectionObserver' in window)) return;
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          chips.forEach(function (c) {
            var on = c.getAttribute('href') === '#' + en.target.id;
            c.classList.toggle('is-on', on);
            if (on && c.scrollIntoView) c.parentNode.scrollTo({ left: c.offsetLeft - 16, behavior: 'smooth' });
          });
        });
      }, { rootMargin: '-35% 0px -60% 0px' });
      root.querySelectorAll('.qrm-section').forEach(function (s) { io.observe(s); });
    }
  }

  function init() {
    document.querySelectorAll('.qrm:not(.qrm-ready)').forEach(mount);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
