<?php
/**
 * Admin bar status indicator.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

namespace OpenMM;

defined( 'ABSPATH' ) || exit;

/**
 * Shows the lock's state in the admin bar, front end included.
 *
 * This is the always-visible counterpart to the dismissible dashboard notice:
 * whoever is browsing a locked site should never have to wonder why visitors
 * cannot see it.
 */
final class Admin_Bar {

	/**
	 * Register hooks.
	 *
	 * @return void
	 */
	public static function hooks(): void {
		add_action( 'admin_bar_menu', array( self::class, 'add_node' ), 100 );
		add_action( 'wp_head', array( self::class, 'styles' ) );
		add_action( 'admin_head', array( self::class, 'styles' ) );
	}

	/**
	 * Add the status node.
	 *
	 * @param \WP_Admin_Bar $bar Admin bar instance.
	 * @return void
	 */
	public static function add_node( $bar ): void {
		if ( ! $bar instanceof \WP_Admin_Bar ) {
			return;
		}

		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}

		$state = Status::state();

		if ( Status::OFF === $state ) {
			return;
		}

		$bar->add_node(
			array(
				'id'    => 'openmm-status',
				'title' => '<span class="openmm-bar-dot" aria-hidden="true"></span>' . esc_html( self::label( $state ) ),
				'href'  => admin_url( 'admin.php?page=' . Admin::SLUG ),
				'meta'  => array(
					'class' => 'openmm-bar-node openmm-bar-' . $state,
					'title' => self::label( $state ),
				),
			)
		);
	}

	/**
	 * Human readable label for a state.
	 *
	 * @param string $state Status state constant.
	 * @return string
	 */
	private static function label( string $state ): string {
		switch ( $state ) {
			case Status::ACTIVE:
				return 'coming_soon' === Settings::get()['mode']
					? __( 'Coming soon: on', 'open-maintenance-mode' )
					: __( 'Maintenance: on', 'open-maintenance-mode' );

			case Status::SCHEDULED:
				return __( 'Maintenance: scheduled', 'open-maintenance-mode' );

			case Status::EXPIRED:
				return __( 'Maintenance: window ended', 'open-maintenance-mode' );

			case Status::DISABLED_BY_CONSTANT:
				return __( 'Maintenance: disabled in wp-config', 'open-maintenance-mode' );

			default:
				return __( 'Maintenance', 'open-maintenance-mode' );
		}
	}

	/**
	 * Minimal styles for the indicator dot.
	 *
	 * @return void
	 */
	public static function styles(): void {
		if ( ! is_admin_bar_showing() || ! current_user_can( 'manage_options' ) ) {
			return;
		}

		if ( Status::OFF === Status::state() ) {
			return;
		}

		?>
		<style>
			#wpadminbar .openmm-bar-dot {
				display: inline-block;
				width: 8px;
				height: 8px;
				margin-right: 6px;
				border-radius: 50%;
				vertical-align: baseline;
				background: #f0b849;
			}
			#wpadminbar .openmm-bar-active .openmm-bar-dot { background: #d63638; }
			#wpadminbar .openmm-bar-scheduled .openmm-bar-dot { background: #2271b1; }
			#wpadminbar .openmm-bar-expired .openmm-bar-dot { background: #8c8f94; }
		</style>
		<?php
	}
}
