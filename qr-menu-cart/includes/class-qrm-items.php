<?php
/**
 * Menu items: a custom post type «Позиция меню» and a hierarchical taxonomy «Раздел меню».
 *
 * Top-level sections are menus (Ресторан, СПА), their children are categories (Салаты, Супы…).
 * Price, portion/duration, tags and an emoji (used when there is no photo) are post meta.
 */

defined( 'ABSPATH' ) || exit;

class QRM_Items {
	const POST_TYPE = 'qrm_item';
	const TAXONOMY  = 'qrm_section';

	public static function init() {
		add_action( 'init', array( __CLASS__, 'register' ) );
		add_action( 'add_meta_boxes', array( __CLASS__, 'meta_box' ) );
		add_action( 'save_post_' . self::POST_TYPE, array( __CLASS__, 'save' ), 10, 2 );
		add_filter( 'manage_' . self::POST_TYPE . '_posts_columns', array( __CLASS__, 'columns' ) );
		add_action( 'manage_' . self::POST_TYPE . '_posts_custom_column', array( __CLASS__, 'column' ), 10, 2 );
		add_action( self::TAXONOMY . '_add_form_fields', array( __CLASS__, 'term_add_field' ) );
		add_action( self::TAXONOMY . '_edit_form_fields', array( __CLASS__, 'term_edit_field' ) );
		add_action( 'created_' . self::TAXONOMY, array( __CLASS__, 'term_save' ) );
		add_action( 'edited_' . self::TAXONOMY, array( __CLASS__, 'term_save' ) );
	}

	public static function register() {
		register_post_type(
			self::POST_TYPE,
			array(
				'labels'       => array(
					'name'          => 'Меню',
					'singular_name' => 'Позиция меню',
					'menu_name'     => 'QR-меню',
					'add_new'       => 'Добавить позицию',
					'add_new_item'  => 'Новая позиция меню',
					'edit_item'     => 'Изменить позицию',
					'all_items'     => 'Все позиции',
					'search_items'  => 'Найти позицию',
					'not_found'     => 'Позиций пока нет',
				),
				'public'       => false,
				'show_ui'      => true,
				'show_in_rest' => false, // classic edit screen: a simple form for staff
				'menu_icon'    => 'dashicons-food',
				'supports'     => array( 'title', 'excerpt', 'thumbnail', 'page-attributes' ),
				'map_meta_cap' => true,
			)
		);
		register_taxonomy(
			self::TAXONOMY,
			self::POST_TYPE,
			array(
				'labels'            => array(
					'name'          => 'Разделы меню',
					'singular_name' => 'Раздел меню',
					'add_new_item'  => 'Новый раздел',
					'edit_item'     => 'Изменить раздел',
					'parent_item'   => 'Родительский раздел (меню)',
				),
				'hierarchical'      => true,
				'public'            => false,
				'show_ui'           => true,
				'show_admin_column' => true,
				'show_in_rest'      => false,
			)
		);
	}

	// ───────────────────────── item fields ─────────────────────────

	public static function meta_box() {
		add_meta_box( 'qrm_item_fields', 'Цена и подача', array( __CLASS__, 'meta_box_html' ), self::POST_TYPE, 'normal', 'high' );
	}

	public static function meta_box_html( $post ) {
		wp_nonce_field( 'qrm_item_save', 'qrm_item_nonce' );
		$price = get_post_meta( $post->ID, '_qrm_price', true );
		$unit  = get_post_meta( $post->ID, '_qrm_unit', true );
		$tags  = get_post_meta( $post->ID, '_qrm_tags', true );
		$emoji = get_post_meta( $post->ID, '_qrm_emoji', true );
		?>
		<table class="form-table" role="presentation">
			<tr><th><label for="qrm_price">Цена</label></th>
				<td><input type="number" step="0.01" min="0" id="qrm_price" name="qrm_price" value="<?php echo esc_attr( $price ); ?>" class="small-text" required> <?php echo esc_html( qrm_settings()['currency'] ); ?></td></tr>
			<tr><th><label for="qrm_unit">Выход / длительность</label></th>
				<td><input type="text" id="qrm_unit" name="qrm_unit" value="<?php echo esc_attr( $unit ); ?>" class="regular-text" placeholder="300 г · 400 мл · 60 мин"></td></tr>
			<tr><th><label for="qrm_tags">Метки</label></th>
				<td><input type="text" id="qrm_tags" name="qrm_tags" value="<?php echo esc_attr( $tags ); ?>" class="regular-text" placeholder="вег, острое">
					<p class="description">Через запятую.</p></td></tr>
			<tr><th><label for="qrm_emoji">Значок</label></th>
				<td><input type="text" id="qrm_emoji" name="qrm_emoji" value="<?php echo esc_attr( $emoji ); ?>" class="small-text" maxlength="8" placeholder="🍲">
					<p class="description">Показывается, если у позиции нет фото (блок «Изображение записи»). Описание — поле «Отрывок», порядок — «Атрибуты → Порядок».</p></td></tr>
		</table>
		<?php
	}

	public static function save( $post_id, $post ) {
		if ( ! isset( $_POST['qrm_item_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['qrm_item_nonce'] ) ), 'qrm_item_save' ) ) {
			return;
		}
		if ( ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) || ! current_user_can( 'edit_post', $post_id ) ) {
			return;
		}
		$price = isset( $_POST['qrm_price'] ) ? (float) str_replace( ',', '.', sanitize_text_field( wp_unslash( $_POST['qrm_price'] ) ) ) : 0;
		update_post_meta( $post_id, '_qrm_price', max( 0, round( $price, 2 ) ) );
		foreach ( array( 'unit', 'tags', 'emoji' ) as $f ) {
			$v = isset( $_POST[ 'qrm_' . $f ] ) ? sanitize_text_field( wp_unslash( $_POST[ 'qrm_' . $f ] ) ) : '';
			update_post_meta( $post_id, '_qrm_' . $f, mb_substr( $v, 0, 'emoji' === $f ? 8 : 120 ) );
		}
	}

	public static function columns( $cols ) {
		$out = array();
		foreach ( $cols as $k => $v ) {
			$out[ $k ] = $v;
			if ( 'title' === $k ) {
				$out['qrm_price'] = 'Цена';
				$out['qrm_unit']  = 'Выход';
			}
		}
		return $out;
	}

	public static function column( $col, $post_id ) {
		if ( 'qrm_price' === $col ) {
			echo esc_html( number_format_i18n( (float) get_post_meta( $post_id, '_qrm_price', true ), 0 ) . ' ' . qrm_settings()['currency'] );
		} elseif ( 'qrm_unit' === $col ) {
			echo esc_html( get_post_meta( $post_id, '_qrm_unit', true ) );
		}
	}

	// ───────────────────────── section order ─────────────────────────

	public static function term_add_field() {
		echo '<div class="form-field"><label for="qrm_order">Порядок</label><input type="number" name="qrm_order" id="qrm_order" value="0"><p>Меньше — выше в меню.</p></div>';
		wp_nonce_field( 'qrm_term_save', 'qrm_term_nonce' );
	}

	public static function term_edit_field( $term ) {
		$order = (int) get_term_meta( $term->term_id, 'qrm_order', true );
		echo '<tr class="form-field"><th><label for="qrm_order">Порядок</label></th><td><input type="number" name="qrm_order" id="qrm_order" value="' . esc_attr( $order ) . '"><p class="description">Меньше — выше в меню.</p>';
		wp_nonce_field( 'qrm_term_save', 'qrm_term_nonce' );
		echo '</td></tr>';
	}

	public static function term_save( $term_id ) {
		if ( ! isset( $_POST['qrm_term_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['qrm_term_nonce'] ) ), 'qrm_term_save' ) ) {
			return;
		}
		if ( ! current_user_can( 'manage_categories' ) ) {
			return;
		}
		$order = isset( $_POST['qrm_order'] ) ? (int) $_POST['qrm_order'] : 0;
		update_term_meta( $term_id, 'qrm_order', $order );
	}

	// ───────────────────────── data for the front end ─────────────────────────

	/** Child sections of a menu (or the menu itself if it has none), sorted by «Порядок», then name. */
	public static function sections( WP_Term $menu ) {
		$children = get_terms(
			array(
				'taxonomy'   => self::TAXONOMY,
				'parent'     => $menu->term_id,
				'hide_empty' => false,
			)
		);
		if ( is_wp_error( $children ) || ! $children ) {
			return array( $menu );
		}
		usort(
			$children,
			static function ( $a, $b ) {
				$oa = (int) get_term_meta( $a->term_id, 'qrm_order', true );
				$ob = (int) get_term_meta( $b->term_id, 'qrm_order', true );
				return $oa === $ob ? strcmp( $a->name, $b->name ) : $oa - $ob;
			}
		);
		return $children;
	}

	/** Published items of one section, in «Порядок» order. */
	public static function items( WP_Term $section ) {
		$posts = get_posts(
			array(
				'post_type'        => self::POST_TYPE,
				'post_status'      => 'publish',
				'numberposts'      => 500,
				'orderby'          => array(
					'menu_order' => 'ASC',
					'title'      => 'ASC',
				),
				'tax_query'        => array( // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_tax_query
					array(
						'taxonomy'         => self::TAXONOMY,
						'field'            => 'term_id',
						'terms'            => $section->term_id,
						'include_children' => false,
					),
				),
				'suppress_filters' => false,
			)
		);
		$out = array();
		foreach ( $posts as $p ) {
			$tags  = array_values( array_filter( array_map( 'trim', explode( ',', (string) get_post_meta( $p->ID, '_qrm_tags', true ) ) ) ) );
			$out[] = array(
				'id'    => 'i' . $p->ID,
				'title' => html_entity_decode( get_the_title( $p ), ENT_QUOTES, 'UTF-8' ),
				'desc'  => wp_strip_all_tags( $p->post_excerpt ),
				'price' => (float) get_post_meta( $p->ID, '_qrm_price', true ),
				'unit'  => (string) get_post_meta( $p->ID, '_qrm_unit', true ),
				'tags'  => $tags,
				'emoji' => (string) get_post_meta( $p->ID, '_qrm_emoji', true ),
				'image' => get_the_post_thumbnail_url( $p, 'medium' ) ?: null,
			);
		}
		return $out;
	}
}
