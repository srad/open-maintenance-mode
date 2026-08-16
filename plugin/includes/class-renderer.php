<?php
/**
 * Renders the locked page.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

namespace OpenMM;

defined( 'ABSPATH' ) || exit;

/**
 * Turns settings into the page a locked-out visitor sees.
 *
 * The page is a standalone document rather than a theme template: it has to
 * render for everyone, including on sites whose theme is mid-update or broken,
 * which is frequently why the site is locked in the first place.
 */
final class Renderer {

	/**
	 * Query argument marking a preview request.
	 *
	 * @var string
	 */
	public const PREVIEW_ARG = 'openmm_preview';

	/**
	 * Register hooks.
	 *
	 * @return void
	 */
	public static function hooks(): void {
		add_action( 'admin_post_openmm_preview', array( self::class, 'render_preview' ) );
	}

	/**
	 * Whether the current request is the preview route.
	 *
	 * @return bool
	 */
	public static function is_preview_request(): bool {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Presence check only; the preview handler verifies the nonce.
		return isset( $_GET[ self::PREVIEW_ARG ] );
	}

	/**
	 * Render the preview for the admin screen.
	 *
	 * Handled outside the gatekeeper because an administrator bypasses the lock,
	 * so previewing through the front end would just show them the live site.
	 *
	 * @return void
	 */
	public static function render_preview(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'You are not allowed to preview this page.', 'open-maintenance-mode' ), '', array( 'response' => 403 ) );
		}

		check_admin_referer( 'openmm_preview' );

		header( 'X-Robots-Tag: noindex, nofollow', true );
		Cache::send_headers();

		self::render( Request_Context::from_url( home_url( '/' ) ), true );
		exit;
	}

	/**
	 * Render the locked page.
	 *
	 * @param Request_Context $context    Request being served.
	 * @param bool            $is_preview Whether this is the admin preview.
	 * @return void
	 *
	 * @throws \Throwable Re-thrown when WP_DEBUG is on, so template errors are visible in development.
	 */
	public static function render( Request_Context $context, bool $is_preview = false ): void {
		$settings = Settings::get();
		$data     = self::view_data( $settings, $is_preview );

		$template = self::locate_template();

		// A fatal in an overridden template would take the whole site down, and
		// this page is the last thing standing when a site is already broken.
		try {
			include $template;
		} catch ( \Throwable $e ) {
			if ( defined( 'WP_DEBUG' ) && WP_DEBUG ) {
				throw $e;
			}

			include OPENMM_DIR . 'templates/maintenance-page.php';
		}

		unset( $context );
	}

	/**
	 * Find the template to use.
	 *
	 * @return string
	 */
	private static function locate_template(): string {
		$default = OPENMM_DIR . 'templates/maintenance-page.php';

		$theme = locate_template( array( 'open-maintenance-mode/maintenance-page.php' ) );

		if ( is_string( $theme ) && '' !== $theme ) {
			$default = $theme;
		}

		/**
		 * Filter the template used for the locked page.
		 *
		 * @param string $default Absolute path to the template.
		 */
		$path = (string) apply_filters( 'openmm_template_path', $default );

		return is_readable( $path ) ? $path : OPENMM_DIR . 'templates/maintenance-page.php';
	}

	/**
	 * Everything the template needs, already escaped where it is not markup.
	 *
	 * @param array $settings   Settings array.
	 * @param bool  $is_preview Whether this is the admin preview.
	 * @return array
	 */
	public static function view_data( array $settings, bool $is_preview = false ): array {
		$design  = $settings['design'];
		$content = $settings['content'];

		$logo_url = 0 !== absint( $content['logo_id'] )
			? (string) wp_get_attachment_image_url( absint( $content['logo_id'] ), 'medium' )
			: '';

		// A bundled preset and an uploaded image both end up as a URL behind the
		// same overlay, so the template does not need to know which it got.
		if ( 'preset' === $design['bg_type'] ) {
			$bg_url = Backgrounds::url( (string) $design['bg_preset'] );
		} elseif ( 'image' === $design['bg_type'] && 0 !== absint( $design['bg_image_id'] ) ) {
			$bg_url = (string) wp_get_attachment_image_url( absint( $design['bg_image_id'] ), 'full' );
		} else {
			$bg_url = '';
		}

		$countdown = self::countdown_target( $settings );

		return array(
			'settings'       => $settings,
			'is_preview'     => $is_preview,
			'title'          => Seo::title(),
			'headline'       => self::headline( $settings ),
			'body'           => (string) $content['body'],
			'footer'         => (string) $content['footer'],
			'logo_url'       => $logo_url,
			'bg_url'         => $bg_url,
			'countdown'      => $countdown,
			'social'         => (array) $content['social'],
			'show_login'     => (bool) $content['show_login'],
			'login_style'    => (string) $content['login_style'],
			'login_url'      => wp_login_url(),
			'subscribe'      => (array) $content['subscribe'],
			'head_tags'      => Seo::head_tags(),
			'css_vars'       => self::css_variables( $settings ),
			'custom_css'     => (string) $design['custom_css'],
			'rest_url'       => esc_url_raw( rest_url( 'openmm/v1/subscribe' ) ),
			'rest_nonce'     => wp_create_nonce( 'wp_rest' ),
			'site_name'      => get_bloginfo( 'name', 'display' ),
			'locale'         => get_bloginfo( 'language' ),
			'text_direction' => is_rtl() ? 'rtl' : 'ltr',
		);
	}

	/**
	 * The headline, falling back to something sensible per mode.
	 *
	 * @param array $settings Settings array.
	 * @return string
	 */
	private static function headline( array $settings ): string {
		$headline = trim( (string) $settings['content']['headline'] );

		if ( '' !== $headline ) {
			return $headline;
		}

		return 'coming_soon' === $settings['mode']
			? __( 'Something new is on the way', 'open-maintenance-mode' )
			: __( 'We will be back shortly', 'open-maintenance-mode' );
	}

	/**
	 * The countdown target, or an empty string when there is none.
	 *
	 * @param array $settings Settings array.
	 * @return string
	 */
	private static function countdown_target( array $settings ): string {
		$countdown = $settings['content']['countdown'];

		if ( empty( $countdown['enabled'] ) ) {
			return '';
		}

		if ( ! empty( $countdown['sync_with_schedule'] ) ) {
			$end = Status::scheduled_end();

			if ( '' !== $end ) {
				return $end;
			}
		}

		return (string) $countdown['target_utc'];
	}

	/**
	 * Design settings as CSS custom properties.
	 *
	 * Everything visual flows through these, which is what makes the live
	 * preview cheap: the admin rewrites variables rather than re-rendering.
	 *
	 * @param array $settings Settings array.
	 * @return array<string,string>
	 */
	public static function css_variables( array $settings ): array {
		$design = $settings['design'];

		$background = match ( $design['bg_type'] ) {
			'gradient' => (string) $design['bg_gradient'],
			default    => (string) $design['bg_color'],
		};

		return array(
			'--openmm-bg'         => $background,
			'--openmm-text'       => (string) $design['text_color'],
			'--openmm-accent'     => (string) $design['accent_color'],
			'--openmm-blur'       => absint( $design['blur'] ) . 'px',
			'--openmm-overlay'    => ( absint( $design['overlay'] ) / 100 ) . '',
			'--openmm-align'      => 'split' === $design['layout'] ? 'flex-start' : 'center',
			'--openmm-text-align' => 'split' === $design['layout'] ? 'left' : 'center',
		);
	}
}
