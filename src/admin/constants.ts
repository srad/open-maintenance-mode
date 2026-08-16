/**
 * Values shared across panels.
 */

import { __ } from '@wordpress/i18n';

import type { AdminData, Mode } from './types';

export const OPTION = 'openmm_settings';

/**
 * Data injected by class-admin.php.
 *
 * Defaults keep the app renderable in isolation rather than crashing when a
 * field is absent.
 */
export const adminData: AdminData = window.openmmAdmin || {
	homeUrl: '',
	previewUrl: '',
	exportUrl: '',
	restNamespace: 'openmm/v1',
	roles: {},
	capabilities: {},
	canEditCss: false,
	canUpload: false,
	hasToken: false,
	backgrounds: [],
	timezone: 'UTC',
	docsUrl: '',
	links: [],
};

export const MODES: Array< { value: Mode; label: string; hint: string } > = [
	{
		value: 'maintenance',
		label: __( 'Maintenance', 'open-maintenance-mode' ),
		hint: __(
			'Temporary downtime. Returns HTTP 503 so search engines know to come back later.',
			'open-maintenance-mode'
		),
	},
	{
		value: 'coming_soon',
		label: __( 'Coming soon', 'open-maintenance-mode' ),
		hint: __(
			'A site that is not launched yet. Returns HTTP 200 so the page can be indexed.',
			'open-maintenance-mode'
		),
	},
];

export const STATE_LABELS = {
	off: __( 'Off — your site is public', 'open-maintenance-mode' ),
	active: __( 'On — visitors see your page', 'open-maintenance-mode' ),
	scheduled: __( 'Scheduled — not started yet', 'open-maintenance-mode' ),
	expired: __(
		'Window ended — your site is public',
		'open-maintenance-mode'
	),
	disabled_by_constant: __(
		'Disabled in wp-config.php by OPENMM_DISABLE',
		'open-maintenance-mode'
	),
};
