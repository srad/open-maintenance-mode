<?php
/**
 * Search engine behaviour while the site is locked.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

namespace OpenMM;

defined( 'ABSPATH' ) || exit;

/**
 * Robots, sitemaps and indexing directives.
 *
 * These only apply while the lock is active. Nothing here changes a site's SEO
 * once the lock lifts.
 */
final class Seo {

	/**
	 * Register hooks.
	 *
	 * @return void
	 */
	public static function hooks(): void {
		add_filter( 'robots_txt', array( self::class, 'robots_txt' ), 10, 2 );
		add_filter( 'wp_sitemaps_enabled', array( self::class, 'sitemaps_enabled' ) );
	}

	/**
	 * Disallow crawling while the site is locked.
	 *
	 * @param string $output Robots.txt content.
	 * @param bool   $is_public Whether the site is public.
	 * @return string
	 */
	public static function robots_txt( $output, $is_public ): string {
		$output = (string) $output;

		if ( ! Status::is_active() ) {
			return $output;
		}

		if ( empty( Settings::get()['seo']['block_robots_txt'] ) ) {
			return $output;
		}

		unset( $is_public );

		return "User-agent: *\nDisallow: /\n";
	}

	/**
	 * Turn sitemaps off while the site is locked.
	 *
	 * @param bool $enabled Whether sitemaps are enabled.
	 * @return bool
	 */
	public static function sitemaps_enabled( $enabled ): bool {
		if ( ! Status::is_active() ) {
			return (bool) $enabled;
		}

		if ( empty( Settings::get()['seo']['disable_sitemaps'] ) ) {
			return (bool) $enabled;
		}

		return false;
	}

	/**
	 * Meta tags for the locked page.
	 *
	 * Returned as markup rather than echoed so the template stays in control of
	 * where they land in the document.
	 *
	 * @return string
	 */
	public static function head_tags(): string {
		$settings = Settings::get();
		$seo      = $settings['seo'];
		$out      = '';

		if ( ! empty( $seo['noindex'] ) ) {
			$out .= '<meta name="robots" content="noindex, nofollow" />' . "\n";
		}

		$description = (string) $seo['meta_description'];

		if ( '' !== $description ) {
			$out .= '<meta name="description" content="' . esc_attr( $description ) . '" />' . "\n";
		}

		$out .= '<meta property="og:title" content="' . esc_attr( self::title() ) . '" />' . "\n";

		if ( '' !== $description ) {
			$out .= '<meta property="og:description" content="' . esc_attr( $description ) . '" />' . "\n";
		}

		$out .= '<meta property="og:type" content="website" />' . "\n";
		$out .= '<meta property="og:url" content="' . esc_url( home_url( '/' ) ) . '" />' . "\n";

		$og_image = absint( $seo['og_image_id'] );

		if ( $og_image > 0 ) {
			$src = wp_get_attachment_image_url( $og_image, 'large' );

			if ( is_string( $src ) ) {
				$out .= '<meta property="og:image" content="' . esc_url( $src ) . '" />' . "\n";
			}
		}

		return $out;
	}

	/**
	 * The document title for the locked page.
	 *
	 * @return string
	 */
	public static function title(): string {
		$settings = Settings::get();

		$candidates = array(
			(string) $settings['seo']['meta_title'],
			(string) $settings['content']['title'],
			(string) $settings['content']['headline'],
		);

		foreach ( $candidates as $candidate ) {
			if ( '' !== trim( $candidate ) ) {
				return $candidate;
			}
		}

		$name = get_bloginfo( 'name', 'display' );

		if ( 'coming_soon' === $settings['mode'] ) {
			/* translators: %s: site name. */
			return sprintf( __( '%s is coming soon', 'open-maintenance-mode' ), $name );
		}

		/* translators: %s: site name. */
		return sprintf( __( '%s is under maintenance', 'open-maintenance-mode' ), $name );
	}
}
