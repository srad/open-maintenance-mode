<?php
/**
 * REST endpoints under openmm/v1.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

namespace OpenMM;

defined( 'ABSPATH' ) || exit;

/**
 * The plugin's own REST routes.
 */
final class Rest {

	/**
	 * Namespace for the plugin's routes.
	 *
	 * @var string
	 */
	public const NS = 'openmm/v1';

	/**
	 * How many subscribe attempts one IP may make per hour.
	 *
	 * @var int
	 */
	private const RATE_LIMIT = 5;

	/**
	 * Register hooks.
	 *
	 * @return void
	 */
	public static function hooks(): void {
		add_action( 'rest_api_init', array( self::class, 'register_routes' ) );
	}

	/**
	 * Register routes.
	 *
	 * @return void
	 */
	public static function register_routes(): void {
		register_rest_route(
			self::NS,
			'/subscribe',
			array(
				'methods'             => \WP_REST_Server::CREATABLE,
				'callback'            => array( self::class, 'subscribe' ),
				'permission_callback' => '__return_true',
				'args'                => array(
					'email'       => array(
						'type'     => 'string',
						'required' => true,
					),
					'website'     => array(
						'type'    => 'string',
						'default' => '',
					),
					'rendered_at' => array(
						'type'    => 'string',
						'default' => '',
					),
				),
			)
		);

		register_rest_route(
			self::NS,
			'/subscribers',
			array(
				'methods'             => \WP_REST_Server::READABLE,
				'callback'            => array( self::class, 'list_subscribers' ),
				'permission_callback' => array( self::class, 'can_manage' ),
				'args'                => array(
					'search'   => array(
						'type'    => 'string',
						'default' => '',
					),
					'page'     => array(
						'type'    => 'integer',
						'default' => 1,
					),
					'per_page' => array(
						'type'    => 'integer',
						'default' => 20,
					),
				),
			)
		);

		register_rest_route(
			self::NS,
			'/subscribers/(?P<id>\d+)',
			array(
				'methods'             => \WP_REST_Server::DELETABLE,
				'callback'            => array( self::class, 'delete_subscriber' ),
				'permission_callback' => array( self::class, 'can_manage' ),
			)
		);

		register_rest_route(
			self::NS,
			'/token',
			array(
				'methods'             => \WP_REST_Server::CREATABLE,
				'callback'            => array( self::class, 'rotate_token' ),
				'permission_callback' => array( self::class, 'can_manage' ),
			)
		);

		register_rest_route(
			self::NS,
			'/targeting/test',
			array(
				'methods'             => \WP_REST_Server::READABLE,
				'callback'            => array( self::class, 'test_targeting' ),
				'permission_callback' => array( self::class, 'can_manage' ),
				'args'                => array(
					'url' => array(
						'type'     => 'string',
						'required' => true,
					),
				),
			)
		);

		register_rest_route(
			self::NS,
			'/status',
			array(
				'methods'             => \WP_REST_Server::READABLE,
				'callback'            => array( self::class, 'status' ),
				'permission_callback' => array( self::class, 'can_manage' ),
			)
		);
	}

	/**
	 * Permission callback for administrative routes.
	 *
	 * @return bool
	 */
	public static function can_manage(): bool {
		return current_user_can( 'manage_options' );
	}

	/**
	 * Handle a subscribe submission.
	 *
	 * This is the plugin's only endpoint reachable by anonymous visitors while
	 * the site is locked, so it is treated as hostile input throughout.
	 *
	 * @param \WP_REST_Request $request Request.
	 * @return \WP_REST_Response|\WP_Error
	 */
	public static function subscribe( \WP_REST_Request $request ) {
		$settings = Settings::get();

		if ( empty( $settings['content']['subscribe']['enabled'] ) ) {
			return new \WP_Error( 'openmm_disabled', __( 'Subscriptions are not enabled.', 'open-maintenance-mode' ), array( 'status' => 404 ) );
		}

		// Honeypot: a real person never fills a field they cannot see.
		if ( '' !== trim( (string) $request->get_param( 'website' ) ) ) {
			return self::subscribe_success( $settings );
		}

		// Timing trap: a form submitted within two seconds of render was not
		// typed by a person.
		$rendered_at = (int) $request->get_param( 'rendered_at' );

		if ( $rendered_at > 0 && ( time() - $rendered_at ) < 2 ) {
			return self::subscribe_success( $settings );
		}

		$ip      = Access::client_ip();
		$ip_hash = '' !== $ip ? wp_hash( $ip ) : '';

		if ( '' !== $ip_hash && ! self::within_rate_limit( $ip_hash ) ) {
			return new \WP_Error(
				'openmm_rate_limited',
				__( 'Too many attempts. Please try again later.', 'open-maintenance-mode' ),
				array( 'status' => 429 )
			);
		}

		$result = Subscribers::add( (string) $request->get_param( 'email' ), $ip_hash );

		if ( is_wp_error( $result ) ) {
			$result->add_data( array( 'status' => 400 ) );

			return $result;
		}

		return self::subscribe_success( $settings );
	}

	/**
	 * The success response, used for real and silently-discarded submissions alike.
	 *
	 * @param array $settings Settings array.
	 * @return \WP_REST_Response
	 */
	private static function subscribe_success( array $settings ): \WP_REST_Response {
		$message = trim( (string) $settings['content']['subscribe']['success_message'] );

		if ( '' === $message ) {
			$message = __( 'Thanks. We will let you know when the site is back.', 'open-maintenance-mode' );
		}

		return new \WP_REST_Response(
			array(
				'success' => true,
				'message' => $message,
			),
			200
		);
	}

	/**
	 * Whether this IP is still under the hourly limit.
	 *
	 * @param string $ip_hash Hashed IP.
	 * @return bool
	 */
	private static function within_rate_limit( string $ip_hash ): bool {
		$key   = 'openmm_rl_' . substr( $ip_hash, 0, 32 );
		$count = (int) get_transient( $key );

		if ( $count >= self::RATE_LIMIT ) {
			return false;
		}

		set_transient( $key, $count + 1, HOUR_IN_SECONDS );

		return true;
	}

	/**
	 * List subscribers.
	 *
	 * @param \WP_REST_Request $request Request.
	 * @return \WP_REST_Response
	 */
	public static function list_subscribers( \WP_REST_Request $request ): \WP_REST_Response {
		$result = Subscribers::query(
			array(
				'search'   => (string) $request->get_param( 'search' ),
				'page'     => (int) $request->get_param( 'page' ),
				'per_page' => (int) $request->get_param( 'per_page' ),
			)
		);

		return new \WP_REST_Response( $result, 200 );
	}

	/**
	 * Delete a subscriber.
	 *
	 * @param \WP_REST_Request $request Request.
	 * @return \WP_REST_Response
	 */
	public static function delete_subscriber( \WP_REST_Request $request ): \WP_REST_Response {
		$deleted = Subscribers::delete( (int) $request->get_param( 'id' ) );

		return new \WP_REST_Response( array( 'deleted' => $deleted ), 200 );
	}

	/**
	 * Generate a fresh bypass token.
	 *
	 * The plaintext is returned exactly once; only its hash is stored.
	 *
	 * @return \WP_REST_Response
	 */
	public static function rotate_token(): \WP_REST_Response {
		$token = Access::rotate_token();

		return new \WP_REST_Response(
			array(
				'token' => $token,
				'url'   => Access::bypass_url( $token ),
			),
			200
		);
	}

	/**
	 * Explain what the targeting rules would do to a URL.
	 *
	 * Calls the same Targeting code the gatekeeper uses, so the tester cannot
	 * drift from real behaviour.
	 *
	 * @param \WP_REST_Request $request Request.
	 * @return \WP_REST_Response
	 */
	public static function test_targeting( \WP_REST_Request $request ): \WP_REST_Response {
		$url     = esc_url_raw( (string) $request->get_param( 'url' ) );
		$context = Request_Context::from_url( $url );
		$result  = Targeting::evaluate( $context );

		return new \WP_REST_Response(
			array(
				'url'         => $url,
				'path'        => $context->path,
				'object_id'   => $context->object_id,
				'resolved'    => $context->object_id > 0,
				'verdict'     => $result['verdict'],
				'reason'      => $result['reason'],
				'rule'        => $result['rule'],
				'lock_state'  => Status::state(),
				'lock_active' => Status::is_active(),
			),
			200
		);
	}

	/**
	 * Current lock status, for the admin status card.
	 *
	 * @return \WP_REST_Response
	 */
	public static function status(): \WP_REST_Response {
		return new \WP_REST_Response(
			array(
				'state'         => Status::state(),
				'active'        => Status::is_active(),
				'retry_after'   => Status::retry_after_seconds(),
				'scheduled_end' => Status::scheduled_end(),
				'has_token'     => Access::has_token(),
				'preview_url'   => wp_nonce_url( admin_url( 'admin-post.php?action=openmm_preview&openmm_preview=1' ), 'openmm_preview' ),
			),
			200
		);
	}
}
