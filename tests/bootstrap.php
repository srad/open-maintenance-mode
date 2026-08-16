<?php
/**
 * PHPUnit bootstrap.
 *
 * Loads the plugin from its *plugins* path rather than from the repo mapping so
 * the test run exercises the same file layout users receive.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

$openmm_tests_dir = getenv( 'WP_TESTS_DIR' );

if ( ! $openmm_tests_dir ) {
	$openmm_tests_dir = '/wordpress-phpunit';
}

if ( ! file_exists( $openmm_tests_dir . '/includes/functions.php' ) ) {
	echo "Could not find the WordPress test suite at {$openmm_tests_dir}.\n";
	echo "Run the tests through `.\scripts\omm.ps1 test`, which sets WP_TESTS_DIR inside the container.\n";
	exit( 1 );
}

require_once $openmm_tests_dir . '/includes/functions.php';

/**
 * Load the plugin under test.
 *
 * @return void
 */
function openmm_manually_load_plugin(): void {
	require dirname( __DIR__, 1 ) . '/plugin/open-maintenance-mode.php';
}

tests_add_filter( 'muplugins_loaded', 'openmm_manually_load_plugin' );

require $openmm_tests_dir . '/includes/bootstrap.php';
