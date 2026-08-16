<?php
/**
 * Plugin bootstrap and hook wiring.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

namespace OpenMM;

defined( 'ABSPATH' ) || exit;

/**
 * Wires every component of the plugin together.
 *
 * This class holds no behaviour of its own beyond composition: each concern
 * lives in its own class so the decision logic stays unit testable.
 */
final class Plugin {

	/**
	 * Singleton instance.
	 *
	 * @var Plugin|null
	 */
	private static ?Plugin $instance = null;

	/**
	 * Whether boot() has already run.
	 *
	 * @var bool
	 */
	private bool $booted = false;

	/**
	 * Retrieve the shared instance.
	 *
	 * @return Plugin
	 */
	public static function instance(): Plugin {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}

		return self::$instance;
	}

	/**
	 * Private constructor; use instance().
	 */
	private function __construct() {}

	/**
	 * Register every hook the plugin uses.
	 *
	 * @return void
	 */
	public function boot(): void {
		if ( $this->booted ) {
			return;
		}

		$this->booted = true;

		Settings::hooks();
		Gatekeeper::hooks();
		Seo::hooks();
		Subscribers::hooks();
		Rest::hooks();
		Renderer::hooks();
		Admin::hooks();
		Admin_Bar::hooks();
	}

	/**
	 * Activation callback.
	 *
	 * Network activations are handled per site so that each site gets its own
	 * subscribers table.
	 *
	 * @param bool $network_wide Whether the plugin is being network activated.
	 * @return void
	 */
	public static function on_activate( bool $network_wide = false ): void {
		if ( $network_wide && is_multisite() ) {
			foreach ( self::site_ids() as $site_id ) {
				switch_to_blog( $site_id );
				Subscribers::install();
				restore_current_blog();
			}

			return;
		}

		Subscribers::install();
	}

	/**
	 * Deactivation callback.
	 *
	 * Deactivating removes the hooks, which lifts the lock on its own. The only
	 * cleanup needed is transient state that would otherwise go stale.
	 *
	 * @return void
	 */
	public static function on_deactivate(): void {
		Targeting::flush_cache();
	}

	/**
	 * All site IDs on the network, in batches so large networks do not exhaust memory.
	 *
	 * @return int[]
	 */
	public static function site_ids(): array {
		if ( ! is_multisite() ) {
			return array( get_current_blog_id() );
		}

		$ids    = array();
		$offset = 0;
		$batch  = 200;

		do {
			$found = get_sites(
				array(
					'fields' => 'ids',
					'number' => $batch,
					'offset' => $offset,
				)
			);

			$found_count = count( $found );
			$ids         = array_merge( $ids, array_map( 'intval', $found ) );
			$offset     += $batch;
		} while ( $found_count === $batch );

		return $ids;
	}
}
