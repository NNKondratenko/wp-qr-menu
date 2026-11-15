<?php
/**
 * Seeds the demo menu from demo/data.json into a real WordPress (run with `wp eval-file`).
 * Also creates the pages with the shortcodes and one hostile item to test escaping.
 */

$data = json_decode( file_get_contents( getenv( 'QRM_DATA' ) ?: '/data/data.json' ), true );

foreach ( array( 'restaurant' => 'Ресторан', 'spa' => 'СПА' ) as $slug => $name ) {
	$menu    = wp_insert_term( $name, 'qrm_section', array( 'slug' => $slug, 'description' => $data[ $slug ]['subtitle'] ) );
	$menu_id = $menu['term_id'];
	foreach ( $data[ $slug ]['sections'] as $i => $sec ) {
		$term = wp_insert_term( $sec['title'], 'qrm_section', array( 'slug' => $slug . '-' . $sec['id'], 'parent' => $menu_id ) );
		update_term_meta( $term['term_id'], 'qrm_order', $i );
		foreach ( $sec['items'] as $j => $it ) {
			$id = wp_insert_post(
				array(
					'post_type'    => 'qrm_item',
					'post_status'  => 'publish',
					'post_title'   => $it['title'],
					'post_excerpt' => isset( $it['desc'] ) ? $it['desc'] : '',
					'menu_order'   => $j,
					'meta_input'   => array(
						'_qrm_price' => $it['price'],
						'_qrm_unit'  => isset( $it['unit'] ) ? $it['unit'] : '',
						'_qrm_tags'  => isset( $it['tags'] ) ? implode( ', ', $it['tags'] ) : '',
						'_qrm_emoji' => isset( $it['emoji'] ) ? $it['emoji'] : '',
					),
				),
				true
			);
			wp_set_object_terms( $id, (int) $term['term_id'], 'qrm_section' );
		}
	}
}

// A title an attacker might type into the admin: must come out as text, never as markup.
$evil = wp_insert_post(
	array(
		'post_type'   => 'qrm_item',
		'post_status' => 'publish',
		'post_title'  => 'Тест </script><img src=x onerror=alert(1)> "кавычки"',
		'meta_input'  => array( '_qrm_price' => 1 ),
	)
);
wp_set_object_terms( $evil, 'spa-care', 'qrm_section' );

$pages = array(
	'restaurant' => array( 'Ресторан', '[qr_menu section="restaurant" cart="yes"]' ),
	'spa'        => array( 'СПА', '[qr_menu section="spa"]' ),
	'prices'     => array(
		'Цены',
		'[qr_price_hub][qr_tile title="Ресторан" url="/?pagename=restaurant" icon="🍽️" text="Меню с ценами и корзиной"][qr_tile title="СПА" url="/?pagename=spa" icon="🧖" text="Массаж, баня, уход"][qr_tile title="Услуги" url="/?pagename=services" icon="🛎️" text="Трансфер, беседки, прокат"][/qr_price_hub]',
	),
	'missing'    => array( 'Нет раздела', '[qr_menu section="nope"]' ),
);
foreach ( $pages as $slug => $p ) {
	wp_insert_post(
		array(
			'post_type'    => 'page',
			'post_status'  => 'publish',
			'post_name'    => $slug,
			'post_title'   => $p[0],
			'post_content' => $p[1],
		)
	);
}
echo "seeded\n";
