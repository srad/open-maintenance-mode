/**
 * The Design tab's editing surface.
 *
 * The preview is the subject and the rail beside it lists everything that can be
 * changed, so the whole set of options is visible without hunting. Clicking a
 * region of the preview opens the same editor -- a shortcut, not the only route,
 * which is what keeps the surface keyboard-navigable.
 */

import { Button, Card, CardBody } from '@wordpress/components';
import { useCallback, useEffect, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import type { ComponentType } from 'react';

import BackgroundEditor from './editors/BackgroundEditor';
import CanvasTools from './CanvasTools';
import ColorEditor from './editors/ColorEditor';
import CssEditor from './editors/CssEditor';
import LayoutEditor from './editors/LayoutEditor';
import PreviewFrame from './PreviewFrame';
import useHotspots from './useHotspots';
import { adminData } from '../constants';
import type {
	Design,
	DesignEditorProps,
	PanelProps,
	PreviewWidth,
	ToolId,
} from '../types';

/**
 * Which editor each tool opens.
 *
 * Keyed by the full ToolId union rather than by `string`, so the rail in
 * CanvasTools, the preview's click regions in hotspots.ts and this map cannot
 * drift apart: adding a tool without an editor stops being a silent no-op and
 * becomes a compile error.
 */
const EDITORS: Record<
	ToolId,
	{ title: () => string; Component: ComponentType< DesignEditorProps > }
> = {
	background: {
		title: () => __( 'Background', 'open-maintenance-mode' ),
		Component: BackgroundEditor,
	},
	colors: {
		title: () => __( 'Text and colours', 'open-maintenance-mode' ),
		Component: ColorEditor,
	},
	layout: {
		title: () => __( 'Layout', 'open-maintenance-mode' ),
		Component: LayoutEditor,
	},
	css: {
		title: () => __( 'Custom CSS', 'open-maintenance-mode' ),
		Component: CssEditor,
	},
};

export default function DesignCanvas( { settings, updateBranch }: PanelProps ) {
	const design = settings.design;
	const [ editing, setEditing ] = useState< ToolId | null >( 'background' );
	const [ width, setWidth ] = useState< PreviewWidth >( 'desktop' );
	const editorRef = useRef< HTMLDivElement | null >( null );
	const docRef = useRef< Document | null >( null );

	const set = useCallback(
		( value: Partial< Design > ) =>
			updateBranch( { branch: 'design', value } ),
		[ updateBranch ]
	);

	const onEdit = useCallback( ( target: ToolId ) => {
		setEditing( ( current ) => ( current === target ? null : target ) );
	}, [] );

	const inject = useHotspots( { onEdit, active: editing } );

	const onReady = useCallback(
		( doc: Document | null ) => {
			docRef.current = doc;
			inject( doc );
		},
		[ inject ]
	);

	// Re-inject when the open editor changes so the highlight follows it.
	useEffect( () => {
		if ( docRef.current ) {
			inject( docRef.current );
		}
	}, [ inject ] );

	// An editor opening below the canvas would otherwise land off-screen.
	useEffect( () => {
		if ( ! editing || ! editorRef.current ) {
			return;
		}

		const reduced = window.matchMedia(
			'(prefers-reduced-motion: reduce)'
		).matches;

		editorRef.current.scrollIntoView( {
			behavior: reduced ? 'auto' : 'smooth',
			block: 'nearest',
		} );
	}, [ editing ] );

	const open = editing ? EDITORS[ editing ] : null;

	return (
		<div className="openmm-canvas">
			<div className="openmm-canvas-layout">
				<div className={ `openmm-canvas-stage is-${ width }` }>
					<PreviewFrame settings={ settings } onReady={ onReady } />
				</div>

				<CanvasTools
					design={ design }
					backgrounds={ adminData.backgrounds || [] }
					active={ editing }
					onSelect={ onEdit }
					width={ width }
					onWidth={ setWidth }
				/>
			</div>

			<p className="openmm-canvas-hint">
				{ __(
					'Pick a tool, or click the part of the preview you want to change.',
					'open-maintenance-mode'
				) }
			</p>

			{ open && (
				<Card ref={ editorRef } className="openmm-editor-card">
					<CardBody>
						<div className="openmm-editor-head">
							<h3>{ open.title() }</h3>
							<Button
								variant="tertiary"
								onClick={ () => setEditing( null ) }
							>
								{ __( 'Close', 'open-maintenance-mode' ) }
							</Button>
						</div>

						<open.Component design={ design } set={ set } />
					</CardBody>
				</Card>
			) }
		</div>
	);
}
