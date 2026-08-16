<?php
/**
 * Value object describing the request being judged.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

namespace OpenMM;

defined( 'ABSPATH' ) || exit;

/**
 * Everything the lock engine needs to know about a request.
 *
 * WordPress state is resolved once by the caller and handed in, which is what
 * lets Targeting and Access stay pure and testable without user or query
 * fixtures. Construction is by named arguments only; there is no positional
 * ordering to get wrong.
 */
final class Request_Context {

	/**
	 * Constructor.
	 *
	 * @param string $path         Request path relative to the site root, lowercased, no query string.
	 * @param string $full_url     Absolute URL of the request.
	 * @param int    $object_id    Queried object ID, 0 when there is none.
	 * @param string $ip           Client IP address.
	 * @param string $token        Bypass token supplied via query string, if any.
	 * @param bool   $cookie_token Whether a valid-looking bypass cookie was sent.
	 * @param bool   $is_front_page Whether this is the site front page.
	 * @param bool   $is_archive   Whether this is a search, archive or similar non-singular view.
	 * @param bool   $is_logged_in Whether a user is logged in.
	 * @param array  $roles        Roles of the current user.
	 */
	public function __construct(
		public readonly string $path = '/',
		public readonly string $full_url = '',
		public readonly int $object_id = 0,
		public readonly string $ip = '',
		public readonly string $token = '',
		public readonly bool $cookie_token = false,
		public readonly bool $is_front_page = false,
		public readonly bool $is_archive = false,
		public readonly bool $is_logged_in = false,
		public readonly array $roles = array()
	) {}

	/**
	 * Build a context from the current WordPress request.
	 *
	 * @return Request_Context
	 */
	public static function from_globals(): self {
		$request_uri = isset( $_SERVER['REQUEST_URI'] )
			? sanitize_text_field( wp_unslash( $_SERVER['REQUEST_URI'] ) )
			: '/';

		$full_url = home_url( $request_uri );
		$user     = wp_get_current_user();

		return new self(
			path: Targeting::normalize_path( $request_uri ),
			full_url: $full_url,
			object_id: (int) get_queried_object_id(),
			ip: Access::client_ip(),
			token: Access::token_from_request(),
			cookie_token: Access::has_bypass_cookie(),
			is_front_page: is_front_page(),
			is_archive: is_archive() || is_search() || is_home() || is_post_type_archive(),
			is_logged_in: is_user_logged_in(),
			roles: $user instanceof \WP_User ? array_map( 'strval', $user->roles ) : array()
		);
	}

	/**
	 * Build a context for an arbitrary URL, used by the admin rule tester.
	 *
	 * @param string $url URL to describe.
	 * @return Request_Context
	 */
	public static function from_url( string $url ): self {
		$object_id = (int) url_to_postid( $url );
		$path      = Targeting::normalize_path( (string) wp_parse_url( $url, PHP_URL_PATH ) );
		$home_path = Targeting::normalize_path( (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH ) );

		return new self(
			path: $path,
			full_url: $url,
			object_id: $object_id,
			is_front_page: $path === $home_path,
			is_archive: 0 === $object_id && $path !== $home_path
		);
	}

	/**
	 * Representation used by filters and the debug logger.
	 *
	 * @return array
	 */
	public function to_array(): array {
		return array(
			'path'          => $this->path,
			'full_url'      => $this->full_url,
			'object_id'     => $this->object_id,
			'ip'            => $this->ip,
			'is_front_page' => $this->is_front_page,
			'is_archive'    => $this->is_archive,
			'is_logged_in'  => $this->is_logged_in,
			'roles'         => $this->roles,
		);
	}
}
