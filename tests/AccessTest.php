<?php
/**
 * Bypass rule tests.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

use OpenMM\Access;
use OpenMM\Request_Context;
use OpenMM\Settings;

/**
 * Covers who gets past the lock.
 *
 * Every test here describes a way the lock could be defeated, which is why they
 * assert the negative cases as carefully as the positive ones.
 */
class AccessTest extends WP_UnitTestCase {

	/**
	 * Reset cached state between tests.
	 *
	 * @return void
	 */
	public function set_up(): void {
		parent::set_up();
		Settings::flush();
	}

	/**
	 * Store settings and clear caches.
	 *
	 * @param array $access Access settings to merge over the defaults.
	 * @return void
	 */
	private function set_access( array $access ): void {
		$settings           = Settings::defaults();
		$settings['access'] = array_merge( $settings['access'], $access );

		update_option( Settings::OPTION, $settings );
		Settings::flush();
	}

	/**
	 * Store a bypass token hash.
	 *
	 * @param string $hash Hashed token, or an empty string for none.
	 * @return void
	 */
	private function set_token( string $hash ): void {
		update_option( Access::TOKEN_OPTION, $hash );
	}

	/**
	 * An anonymous visitor is not allowed through.
	 *
	 * @return void
	 */
	public function test_anonymous_visitor_is_blocked(): void {
		$this->set_access( array() );

		$result = Access::evaluate( new Request_Context( path: '/' ) );

		$this->assertFalse( $result['allowed'] );
	}

	/**
	 * A correct token is accepted.
	 *
	 * @return void
	 */
	public function test_valid_token_is_accepted(): void {
		$this->set_access( array() );
		$this->set_token( wp_hash( 'correct-token' ) );

		$result = Access::evaluate(
			new Request_Context(
				path: '/',
				token: 'correct-token'
			)
		);

		$this->assertTrue( $result['allowed'] );
		$this->assertSame( 'bypass_token', $result['reason'] );
	}

	/**
	 * A wrong token is rejected.
	 *
	 * @return void
	 */
	public function test_wrong_token_is_rejected(): void {
		$this->set_access( array() );
		$this->set_token( wp_hash( 'correct-token' ) );

		$result = Access::evaluate(
			new Request_Context(
				path: '/',
				token: 'wrong-token'
			)
		);

		$this->assertFalse( $result['allowed'] );
	}

	/**
	 * An empty stored token never matches, even against an empty submission.
	 *
	 * Otherwise a site that had never generated a token would be wide open to
	 * anyone appending an empty query argument.
	 *
	 * @return void
	 */
	public function test_empty_token_never_matches(): void {
		$this->set_token( '' );

		$this->assertFalse( Access::token_matches( '' ) );
		$this->assertFalse( Access::token_matches( 'anything' ) );
	}

	/**
	 * A user with a bypass role is allowed through.
	 *
	 * @return void
	 */
	public function test_bypass_role_is_allowed(): void {
		$this->set_access( array( 'bypass_roles' => array( 'editor' ) ) );

		$result = Access::evaluate(
			new Request_Context(
				path: '/',
				is_logged_in: true,
				roles: array( 'editor' )
			)
		);

		$this->assertTrue( $result['allowed'] );
		$this->assertSame( 'bypass_role', $result['reason'] );
	}

	/**
	 * A logged-in user without the role or capability is still blocked.
	 *
	 * @return void
	 */
	public function test_other_roles_are_blocked(): void {
		$this->set_access(
			array(
				'bypass_roles' => array( 'administrator' ),
				'bypass_cap'   => 'manage_options',
			)
		);

		$result = Access::evaluate(
			new Request_Context(
				path: '/',
				is_logged_in: true,
				roles: array( 'subscriber' )
			)
		);

		$this->assertFalse( $result['allowed'] );
	}

	/**
	 * An allowlisted IP is let through.
	 *
	 * @return void
	 */
	public function test_allowlisted_ip_is_allowed(): void {
		$this->set_access( array( 'allow_ips' => array( '203.0.113.5' ) ) );

		$result = Access::evaluate(
			new Request_Context(
				path: '/',
				ip: '203.0.113.5'
			)
		);

		$this->assertTrue( $result['allowed'] );
		$this->assertSame( 'ip_allowlist', $result['reason'] );
	}

	/**
	 * CIDR ranges match inside the range and not outside it.
	 *
	 * @return void
	 */
	public function test_cidr_matching(): void {
		$this->assertTrue( Access::ip_matches( '192.168.1.20', '192.168.1.0/24' ) );
		$this->assertFalse( Access::ip_matches( '192.168.2.20', '192.168.1.0/24' ) );
		$this->assertTrue( Access::ip_matches( '10.0.0.1', '10.0.0.0/8' ) );
		$this->assertFalse( Access::ip_matches( '11.0.0.1', '10.0.0.0/8' ) );
	}

	/**
	 * An IPv6 address never matches an IPv4 rule.
	 *
	 * @return void
	 */
	public function test_mixed_address_families_do_not_match(): void {
		$this->assertFalse( Access::ip_matches( '::1', '127.0.0.0/8' ) );
	}

	/**
	 * A forwarded header cannot fake an allowlisted address.
	 *
	 * Trusting X-Forwarded-For by default would turn the allowlist into a
	 * bypass available to anyone who knows to send a header.
	 *
	 * @return void
	 */
	public function test_forwarded_header_is_ignored(): void {
		$_SERVER['REMOTE_ADDR']          = '198.51.100.10';
		$_SERVER['HTTP_X_FORWARDED_FOR'] = '203.0.113.5';

		$this->assertSame( '198.51.100.10', Access::client_ip() );

		unset( $_SERVER['HTTP_X_FORWARDED_FOR'] );
	}

	/**
	 * Sites behind a proxy can opt in through the documented filter.
	 *
	 * @return void
	 */
	public function test_client_ip_filter_is_honoured(): void {
		$_SERVER['REMOTE_ADDR'] = '198.51.100.10';

		$callback = static function () {
			return '203.0.113.5';
		};

		add_filter( 'openmm_client_ip', $callback );
		$this->assertSame( '203.0.113.5', Access::client_ip() );
		remove_filter( 'openmm_client_ip', $callback );
	}

	/**
	 * Allowlist entries are validated before they are stored.
	 *
	 * @return void
	 */
	public function test_ip_rule_validation(): void {
		$this->assertTrue( Access::is_valid_ip_rule( '203.0.113.5' ) );
		$this->assertTrue( Access::is_valid_ip_rule( '192.168.1.0/24' ) );
		$this->assertTrue( Access::is_valid_ip_rule( '::1' ) );
		$this->assertFalse( Access::is_valid_ip_rule( 'not-an-ip' ) );
		$this->assertFalse( Access::is_valid_ip_rule( '192.168.1.0/99' ) );
		$this->assertFalse( Access::is_valid_ip_rule( '192.168.1.0/abc' ) );
	}

	/**
	 * Rotating the token stores only a hash and returns the plaintext once.
	 *
	 * @return void
	 */
	public function test_rotate_token_stores_only_a_hash(): void {
		$token = Access::rotate_token();

		$this->assertNotEmpty( $token );

		$stored = (string) get_option( Access::TOKEN_OPTION, '' );

		$this->assertNotSame( $token, $stored );
		$this->assertSame( wp_hash( $token ), $stored );
		$this->assertTrue( Access::token_matches( $token ) );
		$this->assertTrue( Access::has_token() );
	}

	/**
	 * The token cannot be planted through the settings endpoint.
	 *
	 * It lives outside the settings object entirely, so a crafted settings write
	 * has nowhere to put one.
	 *
	 * @return void
	 */
	public function test_settings_cannot_carry_a_token(): void {
		$this->set_token( '' );

		$clean = Settings::sanitize(
			array(
				'access' => array( 'token_hash' => wp_hash( 'attacker' ) ),
			)
		);

		$this->assertArrayNotHasKey( 'token_hash', $clean['access'] );
		$this->assertFalse( Access::token_matches( 'attacker' ) );
	}
}
