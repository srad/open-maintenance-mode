/**
 * Making regions of the preview clickable.
 *
 * The tool rail beside the canvas is the primary control and the one that
 * carries keyboard access, so these regions are a shortcut rather than the only
 * way in: click the thing you want to change instead of finding it in a list.
 *
 * They are click targets, not buttons. An earlier version injected floating
 * buttons that appeared on hover, which meant nothing on screen told you the
 * preview was editable until you happened to sweep a mouse over it.
 *
 * Kept free of React so it can be tested against a document directly. The
 * failure this module is responsible for is not an exception but a quiet
 * overwrite of something the template relied on.
 */

import type { ToolId } from '../types';

export const MARKER = 'data-openmm-region';

/** One clickable region of the preview, and the editor it opens. */
export interface HotspotTarget {
	id: ToolId;
	anchors: string[];
	label: string;
}

/**
 * An element this module has wired up.
 *
 * The handler is parked on the node itself so the cleanup pass can remove the
 * exact listener it added -- `removeEventListener` with a fresh closure would
 * silently do nothing and leak a handler on every re-run.
 */
interface HotspotElement extends HTMLElement {
	openmmHandler?: ( event: Event ) => void;
}

/**
 * Which parts of the page map to which editor.
 *
 * Ordered innermost first, so a click on the card reaches the colour editor
 * rather than the background one behind it.
 *
 * `anchors` is tried in order, so a region still resolves when its preferred
 * element was never rendered.
 */
export const TARGETS: HotspotTarget[] = [
	{
		id: 'colors',
		anchors: [ '.openmm-card' ],
		label: 'Text and colours',
	},
	{
		id: 'background',
		// Deliberately not .openmm-bg. That layer is position:fixed, sits under
		// the overlay at z-index 0, and carries the blur filter, so anything
		// placed in it would be blurred and unreachable -- and the styling below
		// would override its positioning and collapse the image entirely.
		anchors: [ '.openmm-shell' ],
		label: 'Background',
	},
];

const STYLES = `
[${ MARKER }] {
	cursor: pointer;
	outline: 2px dashed transparent;
	outline-offset: 6px;
	transition: outline-color .12s ease;
}
/* Hover only. The open editor is already marked in the tool rail, so outlining
   the region as well left a dashed line standing across the preview -- which in
   a screenshot reads as a rendering fault rather than a selection. The is-open
   class is still applied; it just no longer paints. */
[${ MARKER }]:hover {
	outline-color: rgba(255,255,255,.7);
}
@media (prefers-reduced-motion: reduce) {
	[${ MARKER }] { transition: none; }
}
`;

export interface InjectHotspotsOptions {
	/** The preview document. */
	doc: Document | null | undefined;
	/** Called with a target id when a region fires. */
	onEdit: ( id: ToolId ) => void;
	/** Target id currently being edited, if any. */
	active?: ToolId | null;
}

/**
 * Attach click regions to a loaded preview document.
 *
 * Safe to run repeatedly: it clears its own previous output first, because it
 * re-runs on every frame load and whenever the open editor changes.
 *
 */
export function injectHotspots( {
	doc,
	onEdit,
	active = null,
}: InjectHotspotsOptions ): void {
	if ( ! doc?.body ) {
		return;
	}

	doc.querySelectorAll< HotspotElement >( `[${ MARKER }]` ).forEach(
		( node ) => {
			node.removeAttribute( MARKER );
			node.removeAttribute( 'title' );
			node.classList.remove( 'is-open' );

			if ( node.dataset.openmmPositioned ) {
				node.style.removeProperty( 'position' );
				delete node.dataset.openmmPositioned;
			}

			if ( node.openmmHandler ) {
				node.removeEventListener( 'click', node.openmmHandler );
				delete node.openmmHandler;
			}
		}
	);

	let style = doc.getElementById( 'openmm-region-styles' );

	if ( ! style ) {
		style = doc.createElement( 'style' );
		style.id = 'openmm-region-styles';
		doc.head.appendChild( style );
	}

	style.textContent = STYLES;

	TARGETS.forEach( ( target ) => {
		const region = target.anchors
			.map( ( selector ) =>
				doc.querySelector< HotspotElement >( selector )
			)
			.find( Boolean );

		if ( ! region ) {
			// A renamed class in the template would remove the shortcut
			// silently, so say so where a developer looks.
			if ( window.SCRIPT_DEBUG ) {
				// eslint-disable-next-line no-console
				console.warn(
					`[openmm] no anchor for region "${
						target.id
					}" (tried ${ target.anchors.join( ', ' ) })`
				);
			}
			return;
		}

		region.setAttribute( MARKER, target.id );
		region.setAttribute( 'title', target.label );

		// Some elements are positioned by the template already. Overwriting
		// whatever is there is how the background layer's position:fixed got
		// clobbered and the image disappeared, so only fill a genuine gap -- and
		// record that we did, so the cleanup above undoes exactly what it added.
		const view = doc.defaultView;
		const current = view
			? view.getComputedStyle( region ).position
			: region.style.position;

		if ( ! current || 'static' === current ) {
			region.style.position = 'relative';
			region.dataset.openmmPositioned = '1';
		}

		if ( active === target.id ) {
			region.classList.add( 'is-open' );
		}

		const handler = ( event: Event ) => {
			// The card sits inside the shell, so without this a click on the
			// text would open the colour editor and then immediately be
			// replaced by the background one.
			event.stopPropagation();
			onEdit( target.id );
		};

		region.addEventListener( 'click', handler );
		region.openmmHandler = handler;
	} );
}
