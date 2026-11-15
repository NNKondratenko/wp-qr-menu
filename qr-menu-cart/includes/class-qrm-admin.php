<?php
/**
 * Admin: settings (cart lifetime, currency, note) and printable QR codes for tables.
 */

defined( 'ABSPATH' ) || exit;

class QRM_Admin {
	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'menu' ) );
		add_action( 'admin_init', array( __CLASS__, 'settings' ) );
		add_action( 'admin_enqueue_scripts', array( __CLASS__, 'assets' ) );
	}

	public static function menu() {
		$parent = 'edit.php?post_type=' . QRM_Items::POST_TYPE;
		add_submenu_page( $parent, 'QR-коды для столов', 'QR-коды для столов', 'edit_posts', 'qrm-qr', array( __CLASS__, 'qr_page' ) );
		add_submenu_page( $parent, 'Настройки QR-меню', 'Настройки', 'manage_options', 'qrm-settings', array( __CLASS__, 'settings_page' ) );
	}

	public static function settings() {
		register_setting(
			'qrm',
			'qrm_settings',
			array(
				'type'              => 'array',
				'sanitize_callback' => array( __CLASS__, 'sanitize' ),
			)
		);
	}

	public static function sanitize( $in ) {
		$in = is_array( $in ) ? $in : array();
		return array(
			'lifetime' => min( 240, max( 1, isset( $in['lifetime'] ) ? (int) $in['lifetime'] : 15 ) ),
			'currency' => mb_substr( sanitize_text_field( isset( $in['currency'] ) ? $in['currency'] : '₽' ), 0, 5 ),
			'note'     => mb_substr( sanitize_text_field( isset( $in['note'] ) ? $in['note'] : '' ), 0, 200 ),
		);
	}

	public static function settings_page() {
		$s = qrm_settings();
		?>
		<div class="wrap">
			<h1>Настройки QR-меню</h1>
			<form method="post" action="options.php">
				<?php settings_fields( 'qrm' ); ?>
				<table class="form-table" role="presentation">
					<tr><th><label for="qrm-lifetime">Очищать корзину через</label></th>
						<td><input type="number" min="1" max="240" id="qrm-lifetime" name="qrm_settings[lifetime]" value="<?php echo esc_attr( $s['lifetime'] ); ?>" class="small-text"> мин после последнего изменения</td></tr>
					<tr><th><label for="qrm-currency">Валюта</label></th>
						<td><input type="text" id="qrm-currency" name="qrm_settings[currency]" value="<?php echo esc_attr( $s['currency'] ); ?>" class="small-text"></td></tr>
					<tr><th><label for="qrm-note">Подсказка на экране заказа</label></th>
						<td><input type="text" id="qrm-note" name="qrm_settings[note]" value="<?php echo esc_attr( $s['note'] ); ?>" class="large-text"></td></tr>
				</table>
				<?php submit_button(); ?>
			</form>
			<h2>Как вставить на страницу</h2>
			<p><code>[qr_menu section="restaurant" cart="yes"]</code> — меню с корзиной. <code>section</code> — ярлык раздела верхнего уровня.</p>
			<p><code>[qr_menu section="spa"]</code> — прайс-лист без корзины.</p>
			<p><code>[qr_price_hub][qr_tile title="Ресторан" url="/restaurant/" icon="🍽️" text="Меню и цены"][qr_tile title="СПА" url="/spa/" icon="🧖"][/qr_price_hub]</code> — плашки разделов.</p>
		</div>
		<?php
	}

	public static function assets( $hook ) {
		if ( false === strpos( (string) $hook, 'qrm-qr' ) ) {
			return;
		}
		wp_enqueue_script( 'qrm-qrcode', QRM_URL . 'assets/vendor/qrcode.js', array(), '2.0.4', true );
		wp_enqueue_script( 'qrm-admin-qr', QRM_URL . 'assets/admin-qr.js', array( 'qrm-qrcode' ), QRM_VERSION, true );
		wp_enqueue_style( 'qrm-admin-qr', QRM_URL . 'assets/admin-qr.css', array(), QRM_VERSION );
	}

	public static function qr_page() {
		$pages = get_posts(
			array(
				'post_type'   => 'page',
				'post_status' => 'publish',
				'numberposts' => 200,
				's'           => '[qr_menu',
			)
		);
		// Menus with a cart first: those are the ones that go on the tables.
		usort(
			$pages,
			static function ( $a, $b ) {
				$ca = false !== strpos( $a->post_content, 'cart="yes"' );
				$cb = false !== strpos( $b->post_content, 'cart="yes"' );
				return $ca === $cb ? strcmp( $a->post_title, $b->post_title ) : ( $ca ? -1 : 1 );
			}
		);
		$default = $pages ? get_permalink( $pages[0] ) : home_url( '/' );
		?>
		<div class="wrap qrm-qr-page">
			<h1>QR-коды для столов</h1>
			<p>Гость сканирует код на столе, открывается меню, а номер стола сразу стоит в заказе для официанта.</p>
			<div class="qrm-qr-form">
				<label>Страница меню
					<select id="qrm-qr-url">
						<?php foreach ( $pages as $p ) : ?>
							<option value="<?php echo esc_url( get_permalink( $p ) ); ?>"><?php echo esc_html( get_the_title( $p ) ); ?></option>
						<?php endforeach; ?>
						<option value="">Другой адрес…</option>
					</select>
				</label>
				<input type="url" id="qrm-qr-custom" class="regular-text" placeholder="<?php echo esc_attr( $default ); ?>" hidden>
				<label>Столы с <input type="number" id="qrm-qr-from" value="1" min="1" class="small-text"></label>
				<label>по <input type="number" id="qrm-qr-to" value="12" min="1" class="small-text"></label>
				<label>Подпись <input type="text" id="qrm-qr-caption" value="<?php echo esc_attr( get_bloginfo( 'name' ) ); ?>" class="regular-text"></label>
				<button type="button" class="button button-primary" id="qrm-qr-make">Показать</button>
				<button type="button" class="button" onclick="window.print()">Печать</button>
			</div>
			<div id="qrm-qr-grid" class="qrm-qr-grid"></div>
		</div>
		<?php
	}
}
