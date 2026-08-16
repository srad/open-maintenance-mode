<?php
/**
 * Plugin Name: Open Maintenance Mode - dev debug
 * Description: Development-only logger for the gatekeeper's verdict. Never shipped.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

defined( 'ABSPATH' ) || exit;

add_action(
	'openmm_verdict',
	/**
	 * Log why a request was allowed or blocked.
	 *
	 * @param bool   $blocked Whether the request was blocked.
	 * @param string $reason  Machine readable reason.
	 * @param array  $context Request context.
	 * @return void
	 */
	static function ( bool $blocked, string $reason, array $context ): void {
		error_log( // phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log -- dev-only mu-plugin.
			sprintf(
				'[OMM] %s %s -- reason=%s',
				$blocked ? 'BLOCKED' : 'allowed',
				$context['path'] ?? '?',
				$reason
			)
		);
	},
	10,
	3
);
