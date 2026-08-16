<?php
/**
 * Settings merge and sanitisation tests.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

use OpenMM\Settings;

/**
 * Covers the defaults merge and the sanitiser.
 *
 * The merge test is the upgrade-safety test: without it, a key added in a later
 * release comes back missing for everyone who has already saved, and the first
 * thing they see is a fatal.
 */
class SettingsTest extends WP_UnitTestCase {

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
	 * Missing branches come back defaulted rather than absent.
	 *
	 * @return void
	 */
	public function test_defaults_merge_over_partial_storage(): void {
		update_option( Settings::OPTION, array( 'enabled' => true ) );
		Settings::flush();

		$settings = Settings::get();

		$this->assertTrue( $settings['enabled'] );
		$this->assertArrayHasKey( 'seo', $settings );
		$this->assertArrayHasKey( 'retry_after', $settings['seo'] );
		$this->assertSame( 3600, $settings['seo']['retry_after'] );
	}

	/**
	 * A nested branch merges key by key rather than wholesale.
	 *
	 * @return void
	 */
	public function test_nested_branches_merge_individually(): void {
		update_option(
			Settings::OPTION,
			array(
				'seo' => array( 'noindex' => false ),
			)
		);
		Settings::flush();

		$seo = Settings::get()['seo'];

		$this->assertFalse( $seo['noindex'] );
		$this->assertTrue( $seo['send_503'] );
	}

	/**
	 * A stored value that is not an array does not blow up.
	 *
	 * @return void
	 */
	public function test_corrupt_option_falls_back_to_defaults(): void {
		update_option( Settings::OPTION, 'not-an-array' );
		Settings::flush();

		$this->assertSame( Settings::defaults(), Settings::get() );
	}

	/**
	 * Lists are replaced, not merged, so entries can be removed.
	 *
	 * @return void
	 */
	public function test_lists_are_replaced_not_merged(): void {
		update_option(
			Settings::OPTION,
			array(
				'access' => array( 'bypass_roles' => array() ),
			)
		);
		Settings::flush();

		$this->assertSame( array(), Settings::get()['access']['bypass_roles'] );
	}

	/**
	 * Script tags never survive into the body copy.
	 *
	 * @return void
	 */
	public function test_body_strips_scripts(): void {
		$clean = Settings::sanitize(
			array(
				'content' => array( 'body' => 'Hello <script>alert(1)</script> world' ),
			)
		);

		$this->assertStringNotContainsString( '<script', $clean['content']['body'] );
		$this->assertStringContainsString( 'Hello', $clean['content']['body'] );
	}

	/**
	 * An invalid colour falls back rather than being stored.
	 *
	 * @return void
	 */
	public function test_invalid_colour_falls_back(): void {
		$clean = Settings::sanitize(
			array(
				'design' => array( 'bg_color' => 'javascript:alert(1)' ),
			)
		);

		$this->assertSame( Settings::defaults()['design']['bg_color'], $clean['design']['bg_color'] );
	}

	/**
	 * A valid colour is kept.
	 *
	 * @return void
	 */
	public function test_valid_colour_is_kept(): void {
		$clean = Settings::sanitize(
			array(
				'design' => array( 'bg_color' => '#ff0055' ),
			)
		);

		$this->assertSame( '#ff0055', $clean['design']['bg_color'] );
	}

	/**
	 * Nonsense IP entries are dropped and good ones survive.
	 *
	 * @return void
	 */
	public function test_ip_list_is_filtered(): void {
		$clean = Settings::sanitize(
			array(
				'access' => array(
					'allow_ips' => array( '203.0.113.5', 'nonsense', '192.168.0.0/24', '1.2.3.4/99' ),
				),
			)
		);

		$this->assertSame( array( '203.0.113.5', '192.168.0.0/24' ), $clean['access']['allow_ips'] );
	}

	/**
	 * A style breakout in custom CSS is refused.
	 *
	 * @return void
	 */
	public function test_custom_css_rejects_style_breakout(): void {
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );

		$clean = Settings::sanitize(
			array(
				'design' => array( 'custom_css' => 'body{color:red}</style><script>alert(1)</script>' ),
			)
		);

		$this->assertStringNotContainsString( '</style', $clean['design']['custom_css'] );
		$this->assertStringNotContainsString( '<script', $clean['design']['custom_css'] );
	}

	/**
	 * Unbalanced braces are refused rather than stored broken.
	 *
	 * @return void
	 */
	public function test_custom_css_rejects_unbalanced_braces(): void {
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );

		$clean = Settings::sanitize(
			array(
				'design' => array( 'custom_css' => 'body{color:red' ),
			)
		);

		$this->assertSame( '', $clean['design']['custom_css'] );
	}

	/**
	 * Valid CSS is stored unmodified.
	 *
	 * @return void
	 */
	public function test_valid_custom_css_is_kept(): void {
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );

		$css   = '.openmm-headline { letter-spacing: -0.03em; }';
		$clean = Settings::sanitize(
			array(
				'design' => array( 'custom_css' => $css ),
			)
		);

		$this->assertSame( $css, $clean['design']['custom_css'] );
	}

	/**
	 * A user without edit_css cannot change the CSS.
	 *
	 * @return void
	 */
	public function test_custom_css_requires_capability(): void {
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'subscriber' ) ) );

		$clean = Settings::sanitize(
			array(
				'design' => array( 'custom_css' => 'body{display:none}' ),
			)
		);

		$this->assertSame( '', $clean['design']['custom_css'] );
	}

	/**
	 * An unknown mode falls back instead of being stored.
	 *
	 * @return void
	 */
	public function test_unknown_enum_falls_back(): void {
		$clean = Settings::sanitize( array( 'mode' => 'nonsense' ) );

		$this->assertSame( 'maintenance', $clean['mode'] );
	}

	/**
	 * Numeric settings are clamped to their allowed range.
	 *
	 * @return void
	 */
	public function test_numbers_are_clamped(): void {
		$clean = Settings::sanitize(
			array(
				'design' => array(
					'blur'    => 9999,
					'overlay' => -20,
				),
			)
		);

		$this->assertSame( 30, $clean['design']['blur'] );
		$this->assertSame( 0, $clean['design']['overlay'] );
	}

	/**
	 * A bare wildcard pattern is dropped on save.
	 *
	 * @return void
	 */
	public function test_bare_wildcard_pattern_is_dropped(): void {
		$clean = Settings::sanitize(
			array(
				'targeting' => array(
					'lock' => array(
						'items'    => array(),
						'patterns' => array( '*', '/shop/*' ),
					),
				),
			)
		);

		$this->assertSame( array( '/shop/*' ), $clean['targeting']['lock']['patterns'] );
	}
}
