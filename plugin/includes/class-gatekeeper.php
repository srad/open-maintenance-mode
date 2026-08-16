<?php
/**
 * Request interception, status codes and headers.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

namespace OpenMM;

defined( 'ABSPATH' ) || exit;

/**
 * Decides whether to serve the locked page, and serves it.
 *
 * The never-intercept list below is load-bearing. template_redirect fires
 * before core dispatches robots.txt, favicons, feeds and sitemaps, so a naive
 * implementation answers all of them with maintenance HTML and silently
 * destroys the SEO behaviour the plugin is supposed to protect.
 */
final class Gatekeeper {

	/**
	 * Register hooks.
	 *
	 * @return void
	 */
	public static function hooks(): void {
		add_action( 'plugins_loaded', array( self::class, 'maybe_mark_uncacheable' ) );
		add_action( 'template_redirect', array( self::class, 'maybe_intercept' ), 1 );
		add_filter( 'rest_pre_dispatch', array( self::class, 'maybe_block_rest' ), 10, 3 );
		add_filter( 'xmlrpc_methods', array( self::class, 'maybe_block_xmlrpc' ) );
		add_filter( 'login_message', array( self::class, 'login_notice' ) );
	}

	/**
	 * Flag the response as uncacheable while the lock is active.
	 *
	 * @return void
	 */
	public static function maybe_mark_uncacheable(): void {
		if ( is_admin() ) {
			return;
		}

		if ( Status::is_active() ) {
			Cache::mark_uncacheable();
		}
	}

	/**
	 * Intercept a front-end request when the lock applies to it.
	 *
	 * @return void
	 */
	public static function maybe_intercept(): void {
		if ( ! Status::is_active() ) {
			return;
		}

		if ( self::is_never_intercepted() ) {
			return;
		}

		$context = Request_Context::from_globals();

		if ( ! Targeting::is_locked( $context ) ) {
			self::log_verdict( false, 'out_of_scope', $context );

			return;
		}

		$access = Access::evaluate( $context );

		if ( $access['allowed'] ) {
			// A token in the address bar leaks through history, logs and the
			// Referer of every outbound link, so trade it for a cookie and
			// redirect to the clean URL.
			if ( 'bypass_token' === $access['reason'] ) {
				Access::set_bypass_cookie( $context->token );
				wp_safe_redirect( remove_query_arg( Access::QUERY_ARG ) );
				exit;
			}

			self::log_verdict( false, $access['reason'], $context );

			return;
		}

		$show = true;

		/**
		 * Filter whether the maintenance page is shown for this request.
		 *
		 * Returning false lets the request through untouched.
		 *
		 * @param bool  $show    Whether to show the maintenance page.
		 * @param array $context Request context.
		 */
		$show = (bool) apply_filters( 'openmm_should_show_maintenance_page', $show, $context->to_array() );

		if ( ! $show ) {
			self::log_verdict( false, 'filtered_out', $context );

			return;
		}

		self::log_verdict( true, 'locked', $context );
		self::serve( $context );
	}

	/**
	 * Send headers and render the locked page, then stop.
	 *
	 * @param Request_Context $context Request being served.
	 * @return void
	 */
	private static function serve( Request_Context $context ): void {
		$settings = Settings::get();

		Cache::send_headers();

		if ( 'maintenance' === $settings['mode'] && ! empty( $settings['seo']['send_503'] ) ) {
			status_header( 503 );
			header( 'Retry-After: ' . Status::retry_after_seconds() );
		} else {
			status_header( 200 );
		}

		if ( ! empty( $settings['seo']['noindex'] ) ) {
			header( 'X-Robots-Tag: noindex, nofollow', true );
		}

		Renderer::render( $context );
		exit;
	}

	/**
	 * Requests the lock must never touch.
	 *
	 * @return bool
	 */
	private static function is_never_intercepted(): bool {
		if ( is_admin() || wp_doing_ajax() || wp_doing_cron() || wp_installing() ) {
			return true;
		}

		if ( defined( 'WP_CLI' ) && WP_CLI ) {
			return true;
		}

		if ( defined( 'REST_REQUEST' ) && REST_REQUEST ) {
			return true;
		}

		if ( function_exists( 'is_customize_preview' ) && is_customize_preview() ) {
			return true;
		}

		if ( is_robots() || is_favicon() ) {
			return true;
		}

		// Core renders sitemaps from template_redirect at priority 10 and there
		// is no is_sitemap() conditional, so the query var is the only signal
		// available this early.
		if ( '' !== (string) get_query_var( 'sitemap' ) ) {
			return true;
		}

		if ( is_feed() && empty( Settings::get()['surfaces']['lock_feeds'] ) ) {
			return true;
		}

		if ( self::is_reserved_script() ) {
			return true;
		}

		if ( Renderer::is_preview_request() ) {
			return true;
		}

		return false;
	}

	/**
	 * Whether the request targets a core script that must stay reachable.
	 *
	 * @return bool
	 */
	private static function is_reserved_script(): bool {
		$script = isset( $_SERVER['SCRIPT_NAME'] )
			? sanitize_text_field( wp_unslash( $_SERVER['SCRIPT_NAME'] ) )
			: '';

		$reserved = array(
			'wp-login.php',
			'wp-register.php',
			'wp-cron.php',
			'wp-signup.php',
			'wp-activate.php',
			'wp-trackback.php',
			'xmlrpc.php',
		);

		foreach ( $reserved as $name ) {
			if ( str_ends_with( $script, '/' . $name ) || $script === $name ) {
				return true;
			}
		}

		return false;
	}

	/**
	 * Require authentication for the REST API while locked.
	 *
	 * The rest_pre_dispatch hook is used rather than rest_authentication_errors because
	 * only this hook receives the request, and therefore the route. Without the
	 * route the filter could only block everything, including the subscribe
	 * endpoint the locked page itself needs.
	 *
	 * @param mixed            $result  Response to replace the requested version with.
	 * @param \WP_REST_Server  $server  Server instance.
	 * @param \WP_REST_Request $request Request used to generate the response.
	 * @return mixed
	 */
	public static function maybe_block_rest( $result, $server, $request ) {
		if ( null !== $result ) {
			return $result;
		}

		if ( ! Status::is_active() ) {
			return $result;
		}

		if ( empty( Settings::get()['surfaces']['lock_rest'] ) ) {
			return $result;
		}

		if ( is_user_logged_in() ) {
			return $result;
		}

		$route = $request instanceof \WP_REST_Request ? (string) $request->get_route() : '';

		$allowed = array( '/openmm/v1', '/oembed/1.0' );

		foreach ( $allowed as $prefix ) {
			if ( str_starts_with( $route, $prefix ) ) {
				return $result;
			}
		}

		return new \WP_Error(
			'openmm_locked',
			__( 'This site is currently unavailable.', 'open-maintenance-mode' ),
			array( 'status' => 401 )
		);
	}

	/**
	 * Remove every XML-RPC method while locked.
	 *
	 * Filtering the method list rather than relying on xmlrpc_enabled matters:
	 * that option only disables the authenticated methods and leaves xmlrpc.php
	 * answering the rest.
	 *
	 * @param array $methods Registered XML-RPC methods.
	 * @return array
	 */
	public static function maybe_block_xmlrpc( $methods ): array {
		$methods = is_array( $methods ) ? $methods : array();

		if ( ! Status::is_active() ) {
			return $methods;
		}

		if ( empty( Settings::get()['surfaces']['lock_xmlrpc'] ) ) {
			return $methods;
		}

		return array();
	}

	/**
	 * Explain the lock on the login screen.
	 *
	 * @param string $message Existing login message.
	 * @return string
	 */
	public static function login_notice( $message ): string {
		$message = (string) $message;

		if ( ! Status::is_active() ) {
			return $message;
		}

		$notice = 'coming_soon' === Settings::get()['mode']
			? __( 'This site is not public yet. Sign in to preview it.', 'open-maintenance-mode' )
			: __( 'This site is in maintenance mode. Sign in to access it.', 'open-maintenance-mode' );

		return $message . '<p class="message">' . esc_html( $notice ) . '</p>';
	}

	/**
	 * Announce the verdict for the development logger.
	 *
	 * @param bool            $blocked Whether the request was blocked.
	 * @param string          $reason  Machine readable reason.
	 * @param Request_Context $context Request context.
	 * @return void
	 */
	private static function log_verdict( bool $blocked, string $reason, Request_Context $context ): void {
		/**
		 * Fires once the gatekeeper has decided what to do with a request.
		 *
		 * @param bool   $blocked Whether the request was blocked.
		 * @param string $reason  Machine readable reason.
		 * @param array  $context Request context.
		 */
		do_action( 'openmm_verdict', $blocked, $reason, $context->to_array() );
	}
}
