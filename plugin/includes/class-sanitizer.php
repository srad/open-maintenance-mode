<?php
/**
 * Deep sanitisation of the settings option.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

namespace OpenMM;

defined( 'ABSPATH' ) || exit;

/**
 * Sanitises the settings array independently of the REST schema.
 *
 * The schema alone is not a security boundary: settings can also be written by
 * other code paths, and a value that fails schema validation makes the settings
 * endpoint return null rather than an error. Everything is re-checked here.
 */
final class Sanitizer {

	/**
	 * Sanitise a complete settings array.
	 *
	 * Unknown keys are dropped and missing keys fall back to the current stored
	 * value, so a partial write never blanks unrelated settings.
	 *
	 * @param mixed $value Raw incoming value.
	 * @return array
	 */
	public static function settings( $value ): array {
		$defaults = Settings::defaults();
		$current  = Settings::get();

		if ( ! is_array( $value ) ) {
			return $current;
		}

		$in  = $value;
		$out = $current;

		$out['enabled'] = self::bool( $in['enabled'] ?? $current['enabled'] );
		$out['mode']    = self::enum( $in['mode'] ?? '', array( 'maintenance', 'coming_soon' ), $current['mode'] );

		$out['schedule']  = self::schedule( $in['schedule'] ?? array(), $current['schedule'] );
		$out['design']    = self::design( $in['design'] ?? array(), $current['design'] );
		$out['content']   = self::content( $in['content'] ?? array(), $current['content'] );
		$out['access']    = self::access( $in['access'] ?? array(), $current['access'] );
		$out['targeting'] = self::targeting( $in['targeting'] ?? array(), $current['targeting'] );
		$out['surfaces']  = self::surfaces( $in['surfaces'] ?? array(), $current['surfaces'] );
		$out['seo']       = self::seo( $in['seo'] ?? array(), $current['seo'] );

		$out['misc'] = array(
			'delete_data_on_uninstall' => self::bool(
				$in['misc']['delete_data_on_uninstall'] ?? $current['misc']['delete_data_on_uninstall']
			),
		);

		unset( $defaults );

		return $out;
	}

	/**
	 * Sanitise the schedule block.
	 *
	 * @param mixed $in      Incoming values.
	 * @param array $current Current values.
	 * @return array
	 */
	private static function schedule( $in, array $current ): array {
		$in = is_array( $in ) ? $in : array();

		return array(
			'enabled'   => self::bool( $in['enabled'] ?? $current['enabled'] ),
			'start_utc' => self::datetime( $in['start_utc'] ?? $current['start_utc'] ),
			'end_utc'   => self::datetime( $in['end_utc'] ?? $current['end_utc'] ),
		);
	}

	/**
	 * Sanitise the design block.
	 *
	 * @param mixed $in      Incoming values.
	 * @param array $current Current values.
	 * @return array
	 */
	private static function design( $in, array $current ): array {
		$in = is_array( $in ) ? $in : array();

		return array(
			'bg_type'      => self::enum( $in['bg_type'] ?? '', array( 'color', 'gradient', 'image', 'preset' ), $current['bg_type'] ),
			'bg_color'     => self::color( $in['bg_color'] ?? '', $current['bg_color'] ),
			'bg_gradient'  => self::gradient( $in['bg_gradient'] ?? '', $current['bg_gradient'] ),
			'bg_image_id'  => self::attachment_id( $in['bg_image_id'] ?? 0 ),
			'bg_preset'    => self::preset( $in['bg_preset'] ?? $current['bg_preset'] ),
			'blur'         => self::range( $in['blur'] ?? $current['blur'], 0, 30 ),
			'overlay'      => self::range( $in['overlay'] ?? $current['overlay'], 0, 100 ),
			'text_color'   => self::color( $in['text_color'] ?? '', $current['text_color'] ),
			'accent_color' => self::color( $in['accent_color'] ?? '', $current['accent_color'] ),
			'layout'       => self::enum( $in['layout'] ?? '', array( 'center', 'split' ), $current['layout'] ),
			'custom_css'   => self::custom_css( $in['custom_css'] ?? null, $current['custom_css'] ),
		);
	}

	/**
	 * Sanitise the content block.
	 *
	 * @param mixed $in      Incoming values.
	 * @param array $current Current values.
	 * @return array
	 */
	private static function content( $in, array $current ): array {
		$in        = is_array( $in ) ? $in : array();
		$countdown = is_array( $in['countdown'] ?? null ) ? $in['countdown'] : array();
		$subscribe = is_array( $in['subscribe'] ?? null ) ? $in['subscribe'] : array();

		return array(
			'title'       => self::text( $in['title'] ?? $current['title'] ),
			'headline'    => self::text( $in['headline'] ?? $current['headline'] ),
			'body'        => wp_kses_post( (string) ( $in['body'] ?? $current['body'] ) ),
			'footer'      => wp_kses_post( (string) ( $in['footer'] ?? $current['footer'] ) ),
			'logo_id'     => self::attachment_id( $in['logo_id'] ?? 0 ),
			'show_login'  => self::bool( $in['show_login'] ?? $current['show_login'] ),
			'login_style' => self::enum( $in['login_style'] ?? '', array( 'link', 'form' ), $current['login_style'] ),
			'countdown'   => array(
				'enabled'            => self::bool( $countdown['enabled'] ?? $current['countdown']['enabled'] ),
				'target_utc'         => self::datetime( $countdown['target_utc'] ?? $current['countdown']['target_utc'] ),
				'sync_with_schedule' => self::bool( $countdown['sync_with_schedule'] ?? $current['countdown']['sync_with_schedule'] ),
			),
			'social'      => self::social( $in['social'] ?? $current['social'] ),
			'subscribe'   => array(
				'enabled'         => self::bool( $subscribe['enabled'] ?? $current['subscribe']['enabled'] ),
				'label'           => self::text( $subscribe['label'] ?? $current['subscribe']['label'] ),
				'success_message' => self::text( $subscribe['success_message'] ?? $current['subscribe']['success_message'] ),
			),
		);
	}

	/**
	 * Sanitise the access block.
	 *
	 * @param mixed $in      Incoming values.
	 * @param array $current Current values.
	 * @return array
	 */
	private static function access( $in, array $current ): array {
		$in = is_array( $in ) ? $in : array();

		$roles = array_keys( wp_roles()->get_names() );
		$caps  = isset( $in['bypass_cap'] ) ? sanitize_key( (string) $in['bypass_cap'] ) : $current['bypass_cap'];

		return array(
			'bypass_cap'   => '' !== $caps ? $caps : 'edit_posts',
			'bypass_roles' => self::string_list( $in['bypass_roles'] ?? $current['bypass_roles'], $roles ),
			'allow_ips'    => self::ip_list( $in['allow_ips'] ?? $current['allow_ips'] ),
		);
	}

	/**
	 * Sanitise the targeting block.
	 *
	 * @param mixed $in      Incoming values.
	 * @param array $current Current values.
	 * @return array
	 */
	private static function targeting( $in, array $current ): array {
		$in = is_array( $in ) ? $in : array();

		return array(
			'scope'                    => self::enum( $in['scope'] ?? '', array( 'entire_site', 'selected_only' ), $current['scope'] ),
			'lock'                     => self::target_set( $in['lock'] ?? $current['lock'] ),
			'unlock'                   => self::target_set( $in['unlock'] ?? $current['unlock'] ),
			'lock_front_page'          => self::bool( $in['lock_front_page'] ?? $current['lock_front_page'] ),
			'lock_search_and_archives' => self::bool( $in['lock_search_and_archives'] ?? $current['lock_search_and_archives'] ),
		);
	}

	/**
	 * Sanitise one lock/unlock target set.
	 *
	 * @param mixed $in Incoming value.
	 * @return array
	 */
	private static function target_set( $in ): array {
		$in       = is_array( $in ) ? $in : array();
		$items    = is_array( $in['items'] ?? null ) ? $in['items'] : array();
		$patterns = is_array( $in['patterns'] ?? null ) ? $in['patterns'] : array();

		$clean_items = array();

		foreach ( $items as $item ) {
			if ( ! is_array( $item ) ) {
				continue;
			}

			$id = absint( $item['id'] ?? 0 );

			if ( 0 === $id ) {
				continue;
			}

			$clean_items[ $id ] = array(
				'id'            => $id,
				'post_type'     => sanitize_key( (string) ( $item['post_type'] ?? 'page' ) ),
				'with_children' => self::bool( $item['with_children'] ?? false ),
			);
		}

		$clean_patterns = array();

		foreach ( $patterns as $pattern ) {
			$pattern = Targeting::normalize_pattern( (string) $pattern );

			if ( '' !== $pattern ) {
				$clean_patterns[] = $pattern;
			}
		}

		return array(
			'items'    => array_values( $clean_items ),
			'patterns' => array_values( array_unique( $clean_patterns ) ),
		);
	}

	/**
	 * Sanitise the surfaces block.
	 *
	 * @param mixed $in      Incoming values.
	 * @param array $current Current values.
	 * @return array
	 */
	private static function surfaces( $in, array $current ): array {
		$in = is_array( $in ) ? $in : array();

		return array(
			'lock_rest'   => self::bool( $in['lock_rest'] ?? $current['lock_rest'] ),
			'lock_feeds'  => self::bool( $in['lock_feeds'] ?? $current['lock_feeds'] ),
			'lock_xmlrpc' => self::bool( $in['lock_xmlrpc'] ?? $current['lock_xmlrpc'] ),
		);
	}

	/**
	 * Sanitise the SEO block.
	 *
	 * @param mixed $in      Incoming values.
	 * @param array $current Current values.
	 * @return array
	 */
	private static function seo( $in, array $current ): array {
		$in = is_array( $in ) ? $in : array();

		return array(
			'send_503'         => self::bool( $in['send_503'] ?? $current['send_503'] ),
			'retry_after'      => self::range( $in['retry_after'] ?? $current['retry_after'], 60, 31536000 ),
			'noindex'          => self::bool( $in['noindex'] ?? $current['noindex'] ),
			'block_robots_txt' => self::bool( $in['block_robots_txt'] ?? $current['block_robots_txt'] ),
			'disable_sitemaps' => self::bool( $in['disable_sitemaps'] ?? $current['disable_sitemaps'] ),
			'meta_title'       => self::text( $in['meta_title'] ?? $current['meta_title'] ),
			'meta_description' => self::text( $in['meta_description'] ?? $current['meta_description'] ),
			'og_image_id'      => self::attachment_id( $in['og_image_id'] ?? 0 ),
		);
	}

	/**
	 * Sanitise the social link list.
	 *
	 * @param mixed $in Incoming value.
	 * @return array
	 */
	private static function social( $in ): array {
		if ( ! is_array( $in ) ) {
			return array();
		}

		$out = array();

		foreach ( $in as $link ) {
			if ( ! is_array( $link ) ) {
				continue;
			}

			$network = sanitize_key( (string) ( $link['network'] ?? '' ) );
			$url     = sanitize_url( (string) ( $link['url'] ?? '' ), array( 'http', 'https', 'mailto' ) );

			if ( '' === $network || '' === $url ) {
				continue;
			}

			$out[] = array(
				'network' => $network,
				'url'     => $url,
			);
		}

		return $out;
	}

	/**
	 * Validate a bundled background slug against the registry.
	 *
	 * An unknown slug falls back to the default rather than being stored, so a
	 * preset removed in a later version cannot leave a site with no background.
	 *
	 * @param mixed $value Raw value.
	 * @return string
	 */
	private static function preset( $value ): string {
		$slug = sanitize_key( (string) $value );

		return Backgrounds::exists( $slug ) ? $slug : Backgrounds::default_slug();
	}

	/**
	 * Validate and gate custom CSS.
	 *
	 * Mirrors WP_Customize_Custom_CSS_Setting::validate(): unbalanced braces,
	 * unclosed comments and a closing style tag are all rejected outright rather
	 * than stripped, because strip_tags() is lossy on CSS and does not reliably
	 * prevent a breakout. The field is additionally gated on edit_css, which on
	 * multisite belongs to super admins only.
	 *
	 * @param mixed  $in      Incoming value, or null when absent.
	 * @param string $current Current stored value.
	 * @return string
	 */
	private static function custom_css( $in, string $current ): string {
		if ( null === $in ) {
			return $current;
		}

		if ( ! current_user_can( 'edit_css' ) ) {
			return $current;
		}

		$css = (string) $in;

		if ( '' === trim( $css ) ) {
			return '';
		}

		if ( false !== stripos( $css, '</style' ) ) {
			return $current;
		}

		if ( substr_count( $css, '{' ) !== substr_count( $css, '}' ) ) {
			return $current;
		}

		if ( substr_count( $css, '/*' ) !== substr_count( $css, '*/' ) ) {
			return $current;
		}

		return $css;
	}

	/**
	 * Cast a value to boolean.
	 *
	 * @param mixed $value Raw value.
	 * @return bool
	 */
	private static function bool( $value ): bool {
		return (bool) rest_sanitize_boolean( $value );
	}

	/**
	 * Constrain a value to a list of allowed strings.
	 *
	 * @param mixed  $value    Raw value.
	 * @param array  $allowed  Allowed values.
	 * @param string $fallback Value to use when the input is not allowed.
	 * @return string
	 */
	private static function enum( $value, array $allowed, string $fallback ): string {
		$value = is_string( $value ) ? $value : '';

		return in_array( $value, $allowed, true ) ? $value : $fallback;
	}

	/**
	 * Sanitise a plain text field.
	 *
	 * @param mixed $value Raw value.
	 * @return string
	 */
	private static function text( $value ): string {
		return sanitize_text_field( (string) $value );
	}

	/**
	 * Sanitise a hex colour, falling back when invalid.
	 *
	 * @param mixed  $value    Raw value.
	 * @param string $fallback Current value.
	 * @return string
	 */
	private static function color( $value, string $fallback ): string {
		$color = sanitize_hex_color( (string) $value );

		return is_string( $color ) && '' !== $color ? $color : $fallback;
	}

	/**
	 * Sanitise a CSS gradient value.
	 *
	 * Gradients are free-form CSS, so they get the same breakout checks as custom
	 * CSS but without the capability gate, since they cannot contain selectors.
	 *
	 * @param mixed  $value    Raw value.
	 * @param string $fallback Current value.
	 * @return string
	 */
	private static function gradient( $value, string $fallback ): string {
		$value = trim( (string) $value );

		if ( '' === $value ) {
			return '';
		}

		if ( preg_match( '/[<>{};]/', $value ) ) {
			return $fallback;
		}

		return $value;
	}

	/**
	 * Validate an attachment ID, rejecting anything that is not an image.
	 *
	 * @param mixed $value Raw value.
	 * @return int
	 */
	private static function attachment_id( $value ): int {
		$id = absint( $value );

		if ( 0 === $id ) {
			return 0;
		}

		return wp_attachment_is_image( $id ) ? $id : 0;
	}

	/**
	 * Clamp an integer to a range.
	 *
	 * @param mixed $value Raw value.
	 * @param int   $min   Minimum.
	 * @param int   $max   Maximum.
	 * @return int
	 */
	private static function range( $value, int $min, int $max ): int {
		return max( $min, min( $max, (int) $value ) );
	}

	/**
	 * Sanitise an ISO 8601 UTC datetime string.
	 *
	 * @param mixed $value Raw value.
	 * @return string
	 */
	private static function datetime( $value ): string {
		$value = trim( (string) $value );

		if ( '' === $value ) {
			return '';
		}

		$timestamp = strtotime( $value . ' UTC' );

		if ( false === $timestamp ) {
			$timestamp = strtotime( $value );
		}

		if ( false === $timestamp ) {
			return '';
		}

		return gmdate( 'Y-m-d\TH:i:s\Z', $timestamp );
	}

	/**
	 * Sanitise a list of strings, optionally constrained to allowed values.
	 *
	 * @param mixed $value   Raw value.
	 * @param array $allowed Allowed values, empty for no constraint.
	 * @return array
	 */
	private static function string_list( $value, array $allowed = array() ): array {
		if ( ! is_array( $value ) ) {
			return array();
		}

		$out = array();

		foreach ( $value as $item ) {
			$item = sanitize_key( (string) $item );

			if ( '' === $item ) {
				continue;
			}

			if ( array() !== $allowed && ! in_array( $item, $allowed, true ) ) {
				continue;
			}

			$out[] = $item;
		}

		return array_values( array_unique( $out ) );
	}

	/**
	 * Sanitise a list of IP addresses and CIDR ranges.
	 *
	 * @param mixed $value Raw value.
	 * @return array
	 */
	private static function ip_list( $value ): array {
		if ( ! is_array( $value ) ) {
			return array();
		}

		$out = array();

		foreach ( $value as $entry ) {
			$entry = trim( (string) $entry );

			if ( '' === $entry ) {
				continue;
			}

			if ( Access::is_valid_ip_rule( $entry ) ) {
				$out[] = $entry;
			}
		}

		return array_values( array_unique( $out ) );
	}
}
