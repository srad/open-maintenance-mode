<?php
/**
 * Hook wiring tests.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

use OpenMM\Admin;
use OpenMM\Backgrounds;
use OpenMM\Settings;

/**
 * Guards the connections between the plugin and WordPress.
 *
 * A callback that is never registered fails silently: no error, no warning, the
 * feature simply does nothing. That is exactly how two admin-post actions ended
 * up dead after a prefix rename, so the names are pinned here.
 */
class WiringTest extends WP_UnitTestCase {

	/**
	 * Admin-post actions the admin screen links to.
	 *
	 * @return array<int, array<int, string>>
	 */
	public function admin_post_actions(): array {
		return array(
			array( 'admin_post_openmm_preview' ),
			array( 'admin_post_openmm_export_subscribers' ),
		);
	}

	/**
	 * Each admin-post action has a callback attached.
	 *
	 * @dataProvider admin_post_actions
	 *
	 * @param string $hook Hook name.
	 * @return void
	 */
	public function test_admin_post_action_is_registered( string $hook ): void {
		$this->assertNotFalse(
			has_action( $hook ),
			"Nothing is hooked to {$hook}; the feature it drives is silently dead."
		);
	}

	/**
	 * No stray callback is left on the pre-rename hook names.
	 *
	 * @return void
	 */
	public function test_old_prefix_hooks_are_gone(): void {
		foreach ( array( 'admin_post_omm_preview', 'admin_post_omm_export_subscribers' ) as $stale ) {
			$this->assertFalse( has_action( $stale ), "Stale hook {$stale} is still registered." );
		}
	}

	/**
	 * Every bundled background resolves to a file that exists.
	 *
	 * @return void
	 */
	public function test_bundled_backgrounds_exist(): void {
		$presets = Backgrounds::all();

		$this->assertNotEmpty( $presets );

		foreach ( array_keys( $presets ) as $slug ) {
			$path = OPENMM_DIR . 'assets/backgrounds/' . $slug . '.webp';

			$this->assertFileExists( $path, "Background {$slug} is offered but not shipped." );
			$this->assertNotEmpty( Backgrounds::url( $slug ) );
		}
	}

	/**
	 * The default background is one of the bundled presets.
	 *
	 * @return void
	 */
	public function test_default_background_is_valid(): void {
		$this->assertTrue( Backgrounds::exists( Backgrounds::default_slug() ) );
		$this->assertTrue( Backgrounds::exists( Settings::defaults()['design']['bg_preset'] ) );
	}

	/**
	 * Every preset declares the darkening its photograph needs.
	 *
	 * @return void
	 */
	public function test_presets_declare_min_overlay(): void {
		foreach ( Backgrounds::all() as $slug => $preset ) {
			$this->assertArrayHasKey( 'min_overlay', $preset, "{$slug} has no min_overlay." );
			$this->assertIsInt( $preset['min_overlay'] );
			$this->assertGreaterThanOrEqual( 0, $preset['min_overlay'] );
			$this->assertLessThanOrEqual( 100, $preset['min_overlay'] );
		}
	}

	/**
	 * The shipped defaults produce a readable page out of the box.
	 *
	 * The default overlay was 40% against a pale default photo, which measured
	 * 4.18:1 for white text -- below the 4.5:1 the plugin's own contrast warning
	 * enforces. Someone who installs the plugin and turns it on without touching
	 * anything must not get a page the plugin would itself flag.
	 *
	 * @return void
	 */
	public function test_default_overlay_clears_every_preset(): void {
		$defaults = Settings::defaults()['design'];
		$preset   = Backgrounds::all()[ $defaults['bg_preset'] ];

		$this->assertGreaterThanOrEqual(
			$preset['min_overlay'],
			$defaults['overlay'],
			'The default overlay is too low for the default photograph.'
		);

		foreach ( Backgrounds::all() as $slug => $entry ) {
			$this->assertGreaterThanOrEqual(
				$entry['min_overlay'],
				$defaults['overlay'],
				"Switching to {$slug} at the default overlay leaves text unreadable."
			);
		}
	}

	/**
	 * The admin receives everything the picker needs.
	 *
	 * `accent` was shipped in the registry but never passed to the admin, so the
	 * colour editor read undefined. Absent keys fail silently in JavaScript,
	 * which is why the payload shape is asserted rather than assumed.
	 *
	 * @return void
	 */
	public function test_admin_payload_is_complete(): void {
		$entries = Backgrounds::for_admin();

		$this->assertCount( count( Backgrounds::all() ), $entries );

		foreach ( $entries as $entry ) {
			foreach ( array( 'slug', 'label', 'accent', 'minOverlay', 'url' ) as $key ) {
				$this->assertArrayHasKey( $key, $entry, "Preset payload is missing {$key}." );
				$this->assertNotSame( '', $entry[ $key ] );
			}

			$this->assertMatchesRegularExpression( '/^#[0-9a-f]{6}$/i', $entry['accent'] );
		}
	}

	/**
	 * An unknown preset falls back rather than being stored.
	 *
	 * @return void
	 */
	public function test_unknown_preset_falls_back(): void {
		$clean = Settings::sanitize(
			array(
				'design' => array( 'bg_preset' => 'does-not-exist' ),
			)
		);

		$this->assertSame( Backgrounds::default_slug(), $clean['design']['bg_preset'] );
	}

	/**
	 * The REST routes the admin calls are registered.
	 *
	 * @return void
	 */
	public function test_rest_routes_are_registered(): void {
		do_action( 'rest_api_init' );

		$routes = rest_get_server()->get_routes();

		foreach ( array( '/openmm/v1/subscribe', '/openmm/v1/token', '/openmm/v1/targeting/test' ) as $route ) {
			$this->assertArrayHasKey( $route, $routes, "REST route {$route} is missing." );
		}
	}

	/**
	 * Capture whatever the lock notice prints on a given screen.
	 *
	 * @param string $screen Screen id to emulate.
	 * @return string
	 */
	private function notice_on( string $screen ): string {
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		set_current_screen( $screen );

		ob_start();
		Admin::lock_notice();

		return (string) ob_get_clean();
	}

	/**
	 * Turn the lock on or off.
	 *
	 * @param bool $enabled Whether the lock is active.
	 * @return void
	 */
	private function set_lock( bool $enabled ): void {
		$settings            = Settings::defaults();
		$settings['enabled'] = $enabled;

		update_option( Settings::OPTION, $settings );
		Settings::flush();
	}

	/**
	 * The notice appears where nothing else would report the lock.
	 *
	 * @return void
	 */
	public function test_lock_notice_shows_on_other_screens(): void {
		$this->set_lock( true );

		$this->assertStringContainsString( 'Open Maintenance Mode', $this->notice_on( 'edit-post' ) );
	}

	/**
	 * It stays quiet on the plugin's own screen, where the status badge already
	 * says the same thing and its link points at the current page.
	 *
	 * @return void
	 */
	public function test_lock_notice_is_silent_on_its_own_screen(): void {
		$this->set_lock( true );

		$this->assertSame( '', $this->notice_on( Admin::screen_id() ) );
	}

	/**
	 * No lock, no notice, anywhere.
	 *
	 * @return void
	 */
	public function test_lock_notice_is_silent_when_unlocked(): void {
		$this->set_lock( false );

		$this->assertSame( '', $this->notice_on( 'edit-post' ) );
	}

	/**
	 * The media library is available to the image pickers.
	 *
	 * Every image control on the screen -- logo, background upload, Open Graph
	 * image -- is a MediaUpload, and MediaUpload needs wp.media. Without
	 * wp_enqueue_media() they render nothing whatsoever: no error, no empty
	 * state, just a label with no button, which is exactly how this shipped
	 * unnoticed until the admin was screenshotted tab by tab.
	 *
	 * @return void
	 */
	public function test_media_library_is_enqueued_on_our_screen(): void {
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		set_current_screen( Admin::screen_id() );

		Admin::enqueue( Admin::screen_id() );

		$this->assertTrue(
			wp_script_is( 'media-editor', 'enqueued' ),
			'wp.media is missing, so every image picker on the screen is dead.'
		);

		// The half that is easy to miss. wp.media alone is not enough: the
		// MediaUpload from wp-block-editor is a placeholder, and media-utils is
		// what swaps in a working one. Nothing imports it, so the build cannot
		// discover it and only this assertion will notice if it is dropped.
		$this->assertTrue(
			wp_script_is( 'wp-media-utils', 'enqueued' ),
			'Without wp-media-utils the pickers render a label and no button.'
		);
	}

	/**
	 * Nothing is enqueued anywhere else.
	 *
	 * The deregister is not ceremony: enqueued scripts are global and survive
	 * between tests in one process, so without it this would pass or fail
	 * depending on whether the test above happened to run first.
	 *
	 * @return void
	 */
	public function test_nothing_is_enqueued_on_other_screens(): void {
		// Dequeue as well as deregister: deregistering alone leaves the handle
		// sitting in the queue, so the assertion would still see it.
		wp_dequeue_script( 'openmm-admin' );
		wp_deregister_script( 'openmm-admin' );

		Admin::enqueue( 'edit-post' );

		$this->assertFalse(
			wp_script_is( 'openmm-admin', 'enqueued' ),
			'The admin bundle is loading on screens it has no business on.'
		);
	}

	/**
	 * The suppression keys off a screen id that is derived, not typed twice.
	 *
	 * A literal repeated in the enqueue check and the notice check could drift,
	 * and the failure would be silent in both directions: styles not loading, or
	 * the notice appearing where it was meant to be hidden.
	 *
	 * @return void
	 */
	public function test_screen_id_matches_the_menu_slug(): void {
		$this->assertSame( 'toplevel_page_' . Admin::SLUG, Admin::screen_id() );
	}
}
