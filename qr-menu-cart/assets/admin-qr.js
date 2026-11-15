/* Printable QR cards for tables: «menu URL?table=N». Uses the vendored qrcode-generator (MIT). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  if (!$('qrm-qr-make')) return;

  function url() {
    var sel = $('qrm-qr-url');
    return sel.value || $('qrm-qr-custom').value || $('qrm-qr-custom').placeholder;
  }
  function withTable(base, n) {
    try {
      var u = new URL(base, location.href);
      u.searchParams.set('table', String(n));
      return u.toString();
    } catch (e) {
      return base + (base.indexOf('?') < 0 ? '?' : '&') + 'table=' + encodeURIComponent(n);
    }
  }
  function svg(text) {
    var qr = qrcode(0, 'M');
    qr.addData(encodeURI(decodeURI(text))); // ASCII-safe even for Cyrillic slugs
    qr.make();
    return qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  function make() {
    var from = Math.max(1, parseInt($('qrm-qr-from').value, 10) || 1);
    var to = Math.min(from + 199, Math.max(from, parseInt($('qrm-qr-to').value, 10) || from));
    var cap = $('qrm-qr-caption').value;
    var html = '';
    for (var n = from; n <= to; n++) {
      var link = withTable(url(), n);
      html += '<figure class="qrm-qr-card"><div class="qrm-qr-cap">' + esc(cap) + '</div>' + svg(link) +
        '<figcaption><b>Стол ' + n + '</b><span>Наведите камеру — откроется меню</span></figcaption></figure>';
    }
    $('qrm-qr-grid').innerHTML = html;
  }
  $('qrm-qr-url').addEventListener('change', function () {
    $('qrm-qr-custom').hidden = this.value !== '';
  });
  $('qrm-qr-make').addEventListener('click', make);
  make();
})();
