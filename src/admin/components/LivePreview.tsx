/**
 * The sidebar preview shown beside the non-Design tabs.
 *
 * The frame and its live updating live in PreviewFrame, which the Design tab's
 * canvas uses too, so there is one implementation of "show the maintenance page
 * and keep it current" rather than two that can drift apart.
 */

import { __ } from '@wordpress/i18n';

import PreviewFrame from '../canvas/PreviewFrame';
import { adminData } from '../constants';
import type { Settings } from '../types';

export default function LivePreview( { settings }: { settings: Settings } ) {
	if ( ! adminData.previewUrl ) {
		return null;
	}

	return (
		<div>
			<div className="openmm-preview-head">
				<strong>{ __( 'Preview', 'open-maintenance-mode' ) }</strong>
			</div>

			<PreviewFrame settings={ settings } />

			<p className="openmm-hint">
				{ __(
					'Colours and the headline update as you type. Refresh to see other changes, which are rendered on the server.',
					'open-maintenance-mode'
				) }
			</p>
		</div>
	);
}
