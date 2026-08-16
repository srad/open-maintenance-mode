<?php
/**
 * Plugin Name:       Open Maintenance Mode
 * Plugin URI:        https://sedrad.com/open-maintenance-mode
 * Description:       Free and open source maintenance mode and coming soon page, with targeting rules, scheduling, access control and correct SEO behaviour.
 * Version:           1.0.0
 * Requires at least: 6.5
 * Requires PHP:      8.0
 * Author:            Saman Sedighi Rad
 * Author URI:        https://sedrad.com
 * License:           GPLv2 or later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       open-maintenance-mode
 * Domain Path:       /languages
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

namespace OpenMM;

defined( 'ABSPATH' ) || exit;

const VERSION = '1.0.0';

define( 'OPENMM_VERSION', VERSION );
define( 'OPENMM_FILE', __FILE__ );
define( 'OPENMM_DIR', plugin_dir_path( __FILE__ ) );
define( 'OPENMM_URL', plugin_dir_url( __FILE__ ) );
define( 'OPENMM_BASENAME', plugin_basename( __FILE__ ) );

/**
 * Autoload plugin classes.
 *
 * Maps `OpenMM\Some_Class` to `includes/class-some-class.php`.
 *
 * @param string $class_name Fully qualified class name.
 * @return void
 */
function autoload( string $class_name ): void {
	if ( ! str_starts_with( $class_name, __NAMESPACE__ . '\\' ) ) {
		return;
	}

	$relative = substr( $class_name, strlen( __NAMESPACE__ ) + 1 );
	$file     = OPENMM_DIR . 'includes/class-' . strtolower( str_replace( '_', '-', $relative ) ) . '.php';

	if ( is_readable( $file ) ) {
		require_once $file;
	}
}

spl_autoload_register( __NAMESPACE__ . '\\autoload' );

register_activation_hook( __FILE__, array( Plugin::class, 'on_activate' ) );
register_deactivation_hook( __FILE__, array( Plugin::class, 'on_deactivate' ) );

Plugin::instance()->boot();
