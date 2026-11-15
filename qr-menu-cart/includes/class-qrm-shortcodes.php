<?php
/**
 * Shortcodes:
 *   [qr_menu section="restaurant" cart="yes" title="Ресторан" subtitle="…"]  — a menu or price list
 *   [qr_price_hub][qr_tile title="Ресторан" url="/restaurant/" icon="🍽️" text="Меню и цены"]…[/qr_price_hub]
 */

defined( 'ABSPATH' ) || exit;

class QRM_Shortcodes {
	public static function init() {
		add_shortcode( 'qr_menu', array( __CLASS__, 'menu' ) );
		add_shortcode( 'qr_price_hub', array( __CLASS__, 'hub' ) );
		add_shortcode( 'qr_tile', array( __CLASS__, 'tile' ) );
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'register_assets' ) );
	}

	public static function register_assets() {
		wp_register_style( 'qrm', QRM_URL . 'assets/qr-menu.css', array(), QRM_VERSION );
		wp_register_script( 'qrm-core', QRM_URL . 'assets/cart-core.js', array(), QRM_VERSION, true );
		wp_register_script( 'qrm', QRM_URL . 'assets/qr-menu.js', array( 'qrm-core' ), QRM_VERSION, true );
	}

	/** Builds the JSON the front end renders. Public for tests and for themes that render their own markup. */
	public static function menu_data( $atts ) {
		$atts = shortcode_atts(
			array(
				'section'  => '',
				'cart'     => 'no',
				'title'    => '',
				'subtitle' => '',
			),
			$atts,
			'qr_menu'
		);
		$menu = get_term_by( 'slug', sanitize_title( $atts['section'] ), QRM_Items::TAXONOMY );
		if ( ! $menu ) {
			return null;
		}
		$s        = qrm_settings();
		$sections = array();
		foreach ( QRM_Items::sections( $menu ) as $term ) {
			$items = QRM_Items::items( $term );
			if ( ! $items ) {
				continue;
			}
			$sections[] = array(
				'id'    => $term->slug,
				'title' => $term->term_id === $menu->term_id ? '' : $term->name,
				'items' => $items,
			);
		}
		return array(
			'key'         => $menu->slug,
			// The page title usually already says «Ресторан»: show a heading only when asked for.
			'title'       => $atts['title'],
			'subtitle'    => '' !== $atts['subtitle'] ? $atts['subtitle'] : wp_strip_all_tags( $menu->description ),
			'currency'    => $s['currency'],
			'cart'        => in_array( strtolower( $atts['cart'] ), array( 'yes', '1', 'true', 'да' ), true ),
			'lifetimeMin' => max( 1, (int) $s['lifetime'] ),
			'note'        => $s['note'],
			'sections'    => $sections,
		);
	}

	public static function menu( $atts ) {
		$data = self::menu_data( (array) $atts );
		if ( null === $data ) {
			return current_user_can( 'edit_posts' )
				? '<p class="qrm-error">QR-меню: раздел «' . esc_html( isset( $atts['section'] ) ? $atts['section'] : '' ) . '» не найден. Укажите ярлык раздела из «QR-меню → Разделы меню».</p>'
				: '';
		}
		wp_enqueue_style( 'qrm' );
		wp_enqueue_script( 'qrm' );
		// JSON_HEX_* keeps «</script>» and quotes in titles from breaking out of the script tag.
		$json = wp_json_encode( $data, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE );
		return '<div class="qrm" data-key="' . esc_attr( $data['key'] ) . '">'
			. '<script type="application/json" class="qrm-data">' . $json . '</script>'
			. '<noscript>' . self::plain_list( $data ) . '</noscript>'
			. '</div>';
	}

	/** Without JavaScript (and for search engines) the menu is still a readable price list. */
	private static function plain_list( $data ) {
		$html = '';
		foreach ( $data['sections'] as $sec ) {
			if ( $sec['title'] ) {
				$html .= '<h3>' . esc_html( $sec['title'] ) . '</h3>';
			}
			$html .= '<ul>';
			foreach ( $sec['items'] as $it ) {
				$html .= '<li>' . esc_html( $it['title'] ) . ( $it['unit'] ? ', ' . esc_html( $it['unit'] ) : '' ) . ' — ' . esc_html( number_format_i18n( $it['price'], 0 ) . ' ' . $data['currency'] ) . '</li>';
			}
			$html .= '</ul>';
		}
		return $html;
	}

	public static function hub( $atts, $content = '' ) {
		wp_enqueue_style( 'qrm' );
		return '<div class="qrm-hub">' . do_shortcode( (string) $content ) . '</div>';
	}

	public static function tile( $atts ) {
		$a = shortcode_atts(
			array(
				'title' => '',
				'url'   => '#',
				'icon'  => '',
				'text'  => '',
			),
			$atts,
			'qr_tile'
		);
		return '<a class="qrm-tile" href="' . esc_url( $a['url'] ) . '">'
			. ( $a['icon'] ? '<span class="qrm-tile-icon" aria-hidden="true">' . esc_html( $a['icon'] ) . '</span>' : '' )
			. '<span class="qrm-tile-title">' . esc_html( $a['title'] ) . '</span>'
			. ( $a['text'] ? '<span class="qrm-tile-text">' . esc_html( $a['text'] ) . '</span>' : '' )
			. '</a>';
	}
}
