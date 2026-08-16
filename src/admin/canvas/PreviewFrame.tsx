/**
 * The preview iframe, and the direct writes that keep it in sync.
 *
 * The preview is served from admin_url(), so it is same-origin with this screen
 * and its document can be written to directly. That is what lets an unsaved
 * background appear instantly without a round trip, and it keeps every line of
 * preview-only logic in the admin bundle rather than in the JavaScript real
 * visitors download.
 *
 * The rendering itself lives in ./paint.js, which has no React or store
 * dependencies and is covered by tests. This file is only the wiring.
 */

import { store as coreStore } from '@wordpress/core-data';
import { useCallback, useEffect, useRef, useState } from '@wordpress/element';
import { useSelect } from '@wordpress/data';
import { __ } from '@wordpress/i18n';

import { adminData } from '../constants';
import { paint, paintText } from './paint';
import type { Settings } from '../types';

/**
 * A live preview of the maintenance page.
 *
 */
export interface PreviewFrameProps {
	/** Current settings. */
	settings: Settings;
	/** Extra class for the frame element. */
	className?: string;
	/** Called with the preview document once loaded. */
	onReady?: ( doc: Document ) => void;
}

export default function PreviewFrame( {
	settings,
	className = '',
	onReady = () => {},
}: PreviewFrameProps ) {
	const frameRef = useRef< HTMLIFrameElement | null >( null );
	const [ generation, setGeneration ] = useState( 0 );
	const [ blocked, setBlocked ] = useState( false );

	// An uploaded background is stored as an attachment ID, so its URL has to be
	// looked up before the preview can show it.
	const imageId =
		'image' === settings.design?.bg_type
			? settings.design?.bg_image_id || 0
			: 0;

	const mediaUrl = useSelect(
		( select ) => {
			if ( ! imageId ) {
				return null;
			}

			return select( coreStore ).getMedia( imageId )?.source_url || null;
		},
		[ imageId ]
	);

	/**
	 * The preview document, or null when it cannot be reached.
	 */
	const doc = useCallback( (): Document | null => {
		try {
			return frameRef.current?.contentDocument || null;
		} catch ( e ) {
			// Structurally shouldn't happen -- the preview comes from
			// admin_url() -- but a filtered URL could make it cross-origin.
			return null;
		}
	}, [] );

	const render = useCallback(
		( target: Document ) => {
			const backgrounds = adminData.backgrounds || [];

			paint( { doc: target, settings, backgrounds, mediaUrl } );
			paintText( {
				doc: target,
				settings,
				fallback:
					'coming_soon' === settings.mode
						? __(
								'Something new is on the way',
								'open-maintenance-mode'
						  )
						: __(
								'We will be back shortly',
								'open-maintenance-mode'
						  ),
			} );
		},
		[ settings, mediaUrl ]
	);

	const onLoad = useCallback( () => {
		const target = doc();

		if ( ! target ) {
			setBlocked( true );
			return;
		}

		setBlocked( false );
		render( target );
		onReady( target );
	}, [ doc, render, onReady ] );

	// Repaint whenever settings change, so edits land without a reload. mediaUrl
	// is a dependency of `render` too: it arrives after the settings that
	// reference it, so leaving it out would show an uploaded image only on the
	// next unrelated edit.
	useEffect( () => {
		const target = doc();

		if ( target?.body ) {
			render( target );
		}
	}, [ render, doc, generation ] );

	const refresh = () => setGeneration( ( value ) => value + 1 );

	return (
		<div className="openmm-preview-frame-wrap">
			<iframe
				key={ generation }
				ref={ frameRef }
				className={ `openmm-preview-frame ${ className }`.trim() }
				src={ adminData.previewUrl }
				title={ __(
					'Maintenance page preview',
					'open-maintenance-mode'
				) }
				onLoad={ onLoad }
			/>

			{ blocked && (
				<p className="openmm-hint">
					{ __(
						'The preview cannot be updated live here. Use Refresh to see your changes.',
						'open-maintenance-mode'
					) }
				</p>
			) }

			<button
				type="button"
				className="openmm-preview-refresh"
				onClick={ refresh }
			>
				{ __( 'Refresh', 'open-maintenance-mode' ) }
			</button>
		</div>
	);
}
