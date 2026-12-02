#!/usr/bin/env bash
# Integration test on a real WordPress (Docker): install, activate the plugin, seed the demo menu,
# render the pages and check the output. Runs in CI.
set -euo pipefail
cd "$(dirname "$0")"
URL=http://localhost:8080
wp() { docker compose run --rm -T cli "$@"; }
get() { curl -fsS "$URL/?pagename=$1"; }
fail() { echo "FAIL: $*"; exit 1; }

docker compose up -d db wordpress
for i in $(seq 1 60); do curl -fsS -o /dev/null "$URL/wp-admin/install.php" && break; sleep 2; done

wp core install --url="$URL" --title="Усадьба «Берёзки»" --admin_user=admin --admin_password=admin --admin_email=admin@example.com --skip-email
wp language core install ru_RU --activate || echo "(no ru_RU language pack, continuing in English)"
wp plugin activate qr-menu-cart
wp eval-file /tests/seed.php
wp option update timezone_string Europe/Moscow >/dev/null

echo "--- restaurant"
R=$(get restaurant)
echo "$R" | grep -q 'class="qrm" data-key="restaurant"' || fail "menu container missing"
echo "$R" | grep -q 'Борщ с пампушками' || fail "items missing"
echo "$R" | grep -q '"cart":true' || fail "cart flag"
echo "$R" | grep -q '"title":"","subtitle"' || fail "the theme shows the page title: no second heading by default"
echo "$R" | grep -q '"lifetimeMin":15' || fail "lifetime"
echo "$R" | grep -q 'qr-menu-cart/assets/qr-menu.js' || fail "script not enqueued"
echo "$R" | grep -q 'qr-menu-cart/assets/qr-menu.css' || fail "style not enqueued"
echo "$R" | grep -q '<noscript><h3>Завтраки</h3><ul><li>Сырники со сметаной, 290 г' || fail "noscript fallback / order"
# Sections come in «Порядок» order, not alphabetically.
echo "$R" | grep -o '"title":"\(Завтраки\|Салаты\|Супы\|Горячее\|Десерты\|Напитки\)"' | tr '\n' ' ' | grep -q 'Завтраки.*Салаты.*Супы.*Горячее.*Десерты.*Напитки' || fail "section order"

echo "--- spa"
S=$(get spa)
echo "$S" | grep -q '"cart":false' || fail "spa must have no cart"
echo "$S" | grep -q 'Стоун-терапия' || fail "spa items"
# The hostile title must not break out of the JSON script tag.
echo "$S" | grep -q '</script><img' && fail "XSS: raw </script> in output"
echo "$S" | grep -q 'onerror=alert' && echo "$S" | grep -q '<img src=x' && fail "XSS: img tag in output"

echo "--- hub"
H=$(get prices)
[ "$(echo "$H" | grep -o 'class="qrm-tile"' | wc -l)" -eq 3 ] || fail "three tiles expected"
echo "$H" | grep -q 'qr-menu-cart/assets/qr-menu.js' && fail "hub must not load the menu script"

echo "--- missing section: hidden from visitors"
get missing | grep -q 'QR-меню: раздел' && fail "error text shown to a visitor"

echo "--- PHP notices"
for p in restaurant spa prices; do get $p | grep -Ei '(Warning|Notice|Deprecated|Fatal error)</b>:' && fail "PHP notice on $p"; done
docker compose exec -T wordpress sh -c 'cat wp-content/debug.log 2>/dev/null || true' | tee debug.log | grep -i 'qr-menu-cart' && fail "plugin wrote to debug.log"

echo "--- settings sanitization"
wp option update qrm_settings '{"lifetime":"9999","currency":"<b>€</b>","note":"ok"}' --format=json >/dev/null
wp eval 'echo wp_json_encode(QRM_Admin::sanitize(get_option("qrm_settings")));' | tee /dev/stderr | grep -q '"lifetime":240' || fail "lifetime clamp"
wp option update qrm_settings '{"lifetime":15,"currency":"₽","note":"Заказ никуда не отправляется: покажите этот экран официанту."}' --format=json >/dev/null

echo "WP OK"
