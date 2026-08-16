<?php
/**
 * Who may see the site while it is locked.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

namespace OpenMM;

defined( 'ABSPATH' ) || exit;

/**
 * Bypass rules: cookie, token link, capability, role and IP allowlist.
 */
final class Access {

	/**
	 * Bypass cookie name.
	 *
	 * @var string
	 */
	public const COOKIE = 'openmm_bypass';

	/**
	 * Option holding the hashed bypass token.
	 *
	 * Deliberately separate from the settings option. Keeping it out of the
	 * settings array means it can never be written through /wp/v2/settings at
	 * all, rather than relying on the sanitiser to strip it on every path -- and
	 * it means rotating the token does not have to fight its own sanitiser.
	 *
	 * @var string
	 */
	public const TOKEN_OPTION = 'openmm_bypass_token';

	/**
	 * Query argument carrying the bypass token.
	 *
	 * @var string
	 */
	public const QUERY_ARG = 'openmm_bypass';

	/**
	 * How long a bypass cookie lasts.
	 *
	 * Without an expiry the only way to revoke access would be rotating the
	 * token, which is too blunt an instrument to reach for casually.
	 *
	 * @var int
	 */
	public const COOKIE_LIFETIME = 30 * DAY_IN_SECONDS;

	/**
	 * Whether a visitor may bypass the lock.
	 *
	 * @param Request_Context $context Request being judged.
	 * @return array{allowed:bool,reason:string}
	 */
	public static function evaluate( Request_Context $context ): array {
		$access = Settings::get()['access'];

		if ( $context->cookie_token ) {
			return array(
				'allowed' => true,
				'reason'  => 'bypass_cookie',
			);
		}

		if ( '' !== $context->token && self::token_matches( $context->token ) ) {
			return array(
				'allowed' => true,
				'reason'  => 'bypass_token',
			);
		}

		if ( $context->is_logged_in ) {
			if ( array_intersect( $context->roles, (array) $access['bypass_roles'] ) ) {
				return array(
					'allowed' => true,
					'reason'  => 'bypass_role',
				);
			}

			$cap = (string) $access['bypass_cap'];

			if ( '' !== $cap && current_user_can( $cap ) ) {
				return array(
					'allowed' => true,
					'reason'  => 'bypass_capability',
				);
			}
		}

		if ( '' !== $context->ip && self::ip_allowed( $context->ip, (array) $access['allow_ips'] ) ) {
			return array(
				'allowed' => true,
				'reason'  => 'ip_allowlist',
			);
		}

		return array(
			'allowed' => false,
			'reason'  => '',
		);
	}

	/**
	 * The client IP address.
	 *
	 * Only REMOTE_ADDR is trusted. Proxy headers are attacker controlled, so
	 * honouring them by default would turn the allowlist into a bypass for
	 * anyone who knows to send a header. Sites behind a reverse proxy override
	 * this through the openmm_client_ip filter.
	 *
	 * @return string
	 */
	public static function client_ip(): string {
		$ip = isset( $_SERVER['REMOTE_ADDR'] )
			? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) )
			: '';

		/**
		 * Filter the client IP used for the allowlist check.
		 *
		 * @param string $ip Client IP derived from REMOTE_ADDR.
		 */
		$ip = (string) apply_filters( 'openmm_client_ip', $ip );

		return false !== filter_var( $ip, FILTER_VALIDATE_IP ) ? $ip : '';
	}

	/**
	 * The bypass token supplied on the query string.
	 *
	 * @return string
	 */
	public static function token_from_request(): string {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Public bypass link, validated by hash_equals below.
		if ( ! isset( $_GET[ self::QUERY_ARG ] ) ) {
			return '';
		}

		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Public bypass link, validated by hash_equals below.
		return sanitize_text_field( wp_unslash( $_GET[ self::QUERY_ARG ] ) );
	}

	/**
	 * Whether the request carries a valid bypass cookie.
	 *
	 * @return bool
	 */
	public static function has_bypass_cookie(): bool {
		if ( ! isset( $_COOKIE[ self::COOKIE ] ) ) {
			return false;
		}

		$value = sanitize_text_field( wp_unslash( $_COOKIE[ self::COOKIE ] ) );

		return self::token_matches( $value );
	}

	/**
	 * Compare a supplied token against the stored hash.
	 *
	 * @param string $token Candidate token.
	 * @return bool
	 */
	public static function token_matches( string $token ): bool {
		$stored = (string) get_option( self::TOKEN_OPTION, '' );

		if ( '' === $stored || '' === $token ) {
			return false;
		}

		return hash_equals( $stored, wp_hash( $token ) );
	}

	/**
	 * Generate a fresh bypass token, store its hash and return the plaintext.
	 *
	 * The plaintext is returned once and never stored, for the same reason
	 * application passwords work that way.
	 *
	 * @return string
	 */
	public static function rotate_token(): string {
		$token = wp_generate_password( 32, false, false );

		update_option( self::TOKEN_OPTION, wp_hash( $token ), false );

		return $token;
	}

	/**
	 * Whether a bypass token has been generated.
	 *
	 * @return bool
	 */
	public static function has_token(): bool {
		return '' !== (string) get_option( self::TOKEN_OPTION, '' );
	}

	/**
	 * Set the bypass cookie for a validated token.
	 *
	 * @param string $token Plaintext token.
	 * @return void
	 */
	public static function set_bypass_cookie( string $token ): void {
		setcookie(
			self::COOKIE,
			$token,
			array(
				'expires'  => time() + self::COOKIE_LIFETIME,
				'path'     => defined( 'COOKIEPATH' ) && COOKIEPATH ? COOKIEPATH : '/',
				'domain'   => defined( 'COOKIE_DOMAIN' ) && COOKIE_DOMAIN ? COOKIE_DOMAIN : '',
				'secure'   => is_ssl(),
				'httponly' => true,
				'samesite' => 'Lax',
			)
		);
	}

	/**
	 * Clear the bypass cookie.
	 *
	 * @return void
	 */
	public static function clear_bypass_cookie(): void {
		setcookie(
			self::COOKIE,
			'',
			array(
				'expires'  => time() - YEAR_IN_SECONDS,
				'path'     => defined( 'COOKIEPATH' ) && COOKIEPATH ? COOKIEPATH : '/',
				'httponly' => true,
				'samesite' => 'Lax',
			)
		);
	}

	/**
	 * Whether an IP matches any rule in the allowlist.
	 *
	 * @param string $ip    Client IP.
	 * @param array  $rules Allowlist entries, plain IPs or CIDR ranges.
	 * @return bool
	 */
	public static function ip_allowed( string $ip, array $rules ): bool {
		foreach ( $rules as $rule ) {
			if ( self::ip_matches( $ip, (string) $rule ) ) {
				return true;
			}
		}

		return false;
	}

	/**
	 * Whether an IP matches one allowlist rule.
	 *
	 * @param string $ip   Client IP.
	 * @param string $rule Plain IP or CIDR range.
	 * @return bool
	 */
	public static function ip_matches( string $ip, string $rule ): bool {
		$rule = trim( $rule );

		if ( '' === $rule ) {
			return false;
		}

		if ( ! str_contains( $rule, '/' ) ) {
			return $ip === $rule;
		}

		list( $subnet, $bits ) = explode( '/', $rule, 2 );

		$bits       = (int) $bits;
		$ip_packed  = inet_pton( $ip );
		$net_packed = inet_pton( $subnet );

		if ( false === $ip_packed || false === $net_packed ) {
			return false;
		}

		if ( strlen( $ip_packed ) !== strlen( $net_packed ) ) {
			return false;
		}

		$max_bits = strlen( $ip_packed ) * 8;

		if ( $bits < 0 || $bits > $max_bits ) {
			return false;
		}

		$whole_bytes = intdiv( $bits, 8 );
		$remainder   = $bits % 8;

		if ( $whole_bytes > 0 && strncmp( $ip_packed, $net_packed, $whole_bytes ) !== 0 ) {
			return false;
		}

		if ( 0 === $remainder ) {
			return true;
		}

		$mask = ~( ( 1 << ( 8 - $remainder ) ) - 1 ) & 0xFF;

		return ( ord( $ip_packed[ $whole_bytes ] ) & $mask ) === ( ord( $net_packed[ $whole_bytes ] ) & $mask );
	}

	/**
	 * Whether a string is a usable allowlist entry.
	 *
	 * @param string $rule Candidate entry.
	 * @return bool
	 */
	public static function is_valid_ip_rule( string $rule ): bool {
		$rule = trim( $rule );

		if ( ! str_contains( $rule, '/' ) ) {
			return false !== filter_var( $rule, FILTER_VALIDATE_IP );
		}

		list( $subnet, $bits ) = explode( '/', $rule, 2 );

		if ( false === filter_var( $subnet, FILTER_VALIDATE_IP ) ) {
			return false;
		}

		if ( ! ctype_digit( $bits ) ) {
			return false;
		}

		$packed   = inet_pton( $subnet );
		$max_bits = false !== $packed ? strlen( $packed ) * 8 : 0;

		return (int) $bits >= 0 && (int) $bits <= $max_bits;
	}

	/**
	 * The shareable bypass URL, when a token exists.
	 *
	 * @param string $token Plaintext token.
	 * @return string
	 */
	public static function bypass_url( string $token ): string {
		return add_query_arg( self::QUERY_ARG, rawurlencode( $token ), home_url( '/' ) );
	}
}
