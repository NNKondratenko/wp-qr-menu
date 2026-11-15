<?php
/**
 * Plugin Name:       QR-меню с корзиной
 * Description:       Меню ресторана и прайс-листы (СПА, услуги) из админки WordPress. Гость собирает заказ в телефоне и показывает официанту: корзина нигде не хранится и не отправляется, очищается сама через 15 минут. QR-коды для столов.
 * Version:           1.0.0
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Author:            NNKondratenko
 * License:           MIT
 * Text Domain:       qr-menu-cart
 */

defined( 'ABSPATH' ) || exit;

define( 'QRM_VERSION', '1.0.0' );
define( 'QRM_FILE', __FILE__ );
define( 'QRM_DIR', plugin_dir_path( __FILE__ ) );
define( 'QRM_URL', plugin_dir_url( __FILE__ ) );

require_once QRM_DIR . 'includes/class-qrm-items.php';
require_once QRM_DIR . 'includes/class-qrm-shortcodes.php';
require_once QRM_DIR . 'includes/class-qrm-admin.php';

QRM_Items::init();
QRM_Shortcodes::init();
if ( is_admin() ) {
	QRM_Admin::init();
}

register_activation_hook(
	__FILE__,
	static function () {
		QRM_Items::register();
		flush_rewrite_rules();
	}
);

/** Plugin settings with defaults. */
function qrm_settings() {
	$s = get_option( 'qrm_settings', array() );
	return wp_parse_args(
		is_array( $s ) ? $s : array(),
		array(
			'lifetime' => 15,
			'currency' => '₽',
			'note'     => 'Заказ никуда не отправляется: покажите этот экран официанту.',
		)
	);
}
