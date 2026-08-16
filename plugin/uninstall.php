<?php
/**
 * Uninstall cleanup.
 *
 * Only runs when the user asked for it: deleting a plugin should not destroy
 * configuration by default, because plugins are removed and reinstalled for all
 * sorts of reasons that are not "I am done with this".
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

require_once __DIR__ . '/includes/class-settings.php';
require_once __DIR__ . '/includes/class-subscribers.php';

/**
 * Remove this site's data.
 *
 * @return void
 */
function openmm_uninstall_site(): void {
	$settings = get_option( \OpenMM\Settings::OPTION, array() );

	if ( ! is_array( $settings ) || empty( $settings['misc']['delete_data_on_uninstall'] ) ) {
		return;
	}

	delete_option( \OpenMM\Settings::OPTION );
	delete_option( 'openmm_bypass_token' );
	delete_transient( 'openmm_rules' );

	\OpenMM\Subscribers::drop_table();
}

if ( is_multisite() ) {
	// Walked in batches: an unbatched get_sites() on a large network is its own
	// outage, and leaving one orphan table per site behind is not acceptable
	// either.
	$openmm_offset = 0;
	$openmm_batch  = 200;

	do {
		$openmm_site_ids = get_sites(
			array(
				'fields' => 'ids',
				'number' => $openmm_batch,
				'offset' => $openmm_offset,
			)
		);

		foreach ( $openmm_site_ids as $openmm_site_id ) {
			switch_to_blog( (int) $openmm_site_id );
			openmm_uninstall_site();
			restore_current_blog();
		}

		$openmm_found   = count( $openmm_site_ids );
		$openmm_offset += $openmm_batch;
	} while ( $openmm_found === $openmm_batch );
} else {
	openmm_uninstall_site();
}
