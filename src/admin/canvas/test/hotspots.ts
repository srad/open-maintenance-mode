/**
 * Preview click-region tests.
 *
 * The injector reaches into a document the plugin also styles, so the failure
 * mode is not an exception -- it is quietly overwriting something the template
 * relied on. That is what happened once: forcing position:relative onto the
 * background layer, which the stylesheet sets to position:fixed, collapsed it
 * and the image vanished from the preview entirely.
 */

import { MARKER, TARGETS, injectHotspots } from '../hotspots';
import { maybe, must } from '../../testing/dom';
import type { ToolId } from '../../types';

/**
 * A document shaped like the rendered maintenance page.
 *
 * @param options
 * @param options.withImage Whether the image layers are present.
 * @return A fresh document.
 */
function makeDoc( { withImage = true }: { withImage?: boolean } = {} ) {
	const doc = document.implementation.createHTMLDocument( 'preview' );

	// Static fixture markup, no external input.
	doc.body.innerHTML =
		( withImage
			? '<div class="openmm-bg"></div><div class="openmm-bg-overlay"></div>'
			: '' ) +
		'<main class="openmm-shell"><div class="openmm-card">' +
		'<h1 class="openmm-headline">Heading</h1>' +
		'</div></main>';

	// jsdom does not apply stylesheets, so the positioning the template relies
	// on is set inline to stand in for it.
	const layer = maybe( doc, '.openmm-bg' );

	if ( layer ) {
		layer.style.position = 'fixed';
	}

	must( doc, '.openmm-shell' ).style.position = 'relative';

	return doc;
}

describe( 'injectHotspots', () => {
	it( 'marks a region for every target', () => {
		const doc = makeDoc();

		injectHotspots( { doc, onEdit: () => {} } );

		expect( doc.querySelectorAll( `[${ MARKER }]` ) ).toHaveLength(
			TARGETS.length
		);
	} );

	// The bug. The background region must not be the .openmm-bg layer: it is
	// position:fixed, blurred, and sits below the overlay.
	it( 'never marks the background layer', () => {
		const doc = makeDoc();

		injectHotspots( { doc, onEdit: () => {} } );

		expect( must( doc, '.openmm-bg' ).hasAttribute( MARKER ) ).toBe(
			false
		);
	} );

	it( 'leaves the background layer position untouched', () => {
		const doc = makeDoc();

		injectHotspots( { doc, onEdit: () => {} } );

		expect( must( doc, '.openmm-bg' ).style.position ).toBe( 'fixed' );
	} );

	it( 'does not overwrite a position the template already set', () => {
		const doc = makeDoc();

		injectHotspots( { doc, onEdit: () => {} } );

		expect( must( doc, '.openmm-shell' ).style.position ).toBe(
			'relative'
		);
	} );

	it( 'runs twice without duplicating anything', () => {
		const doc = makeDoc();

		injectHotspots( { doc, onEdit: () => {} } );
		injectHotspots( { doc, onEdit: () => {} } );

		expect( doc.querySelectorAll( `[${ MARKER }]` ) ).toHaveLength(
			TARGETS.length
		);
		expect( doc.querySelectorAll( '#openmm-region-styles' ) ).toHaveLength(
			1
		);
	} );

	// A handler left behind on re-injection would fire twice per click, which
	// toggles the editor open and shut again in one go.
	it( 'does not stack handlers when re-injected', () => {
		const doc = makeDoc();
		const clicks: ToolId[] = [];

		injectHotspots( { doc, onEdit: ( id ) => clicks.push( id ) } );
		injectHotspots( { doc, onEdit: ( id ) => clicks.push( id ) } );

		must( doc, '.openmm-card' ).click();

		expect( clicks ).toHaveLength( 1 );
	} );

	it( 'still works when the page has no image layers', () => {
		const doc = makeDoc( { withImage: false } );

		injectHotspots( { doc, onEdit: () => {} } );

		expect(
			doc.querySelectorAll( `[${ MARKER }]` ).length
		).toBeGreaterThan( 0 );
	} );

	it( 'reports which target was clicked', () => {
		const doc = makeDoc();
		const clicked: ToolId[] = [];

		injectHotspots( { doc, onEdit: ( id ) => clicked.push( id ) } );

		must( doc, '.openmm-shell' ).click();

		expect( clicked ).toEqual( [ 'background' ] );
	} );

	// The card is inside the shell, so without stopPropagation a click on the
	// text would open the colour editor and be replaced by the background one.
	it( 'does not let an inner region fall through to the outer one', () => {
		const doc = makeDoc();
		const clicked: ToolId[] = [];

		injectHotspots( { doc, onEdit: ( id ) => clicked.push( id ) } );

		must( doc, '.openmm-card' ).click();

		expect( clicked ).toEqual( [ 'colors' ] );
	} );

	it( 'marks the open target so the canvas and preview agree', () => {
		const doc = makeDoc();

		injectHotspots( { doc, onEdit: () => {}, active: 'colors' } );

		const open = must( doc, `[${ MARKER }].is-open` );

		expect( open.getAttribute( MARKER ) ).toBe( 'colors' );
	} );

	it( 'clears the open marker when another target opens', () => {
		const doc = makeDoc();

		injectHotspots( { doc, onEdit: () => {}, active: 'colors' } );
		injectHotspots( { doc, onEdit: () => {}, active: 'background' } );

		expect( doc.querySelectorAll( `[${ MARKER }].is-open` ) ).toHaveLength(
			1
		);
		expect(
			must( doc, `[${ MARKER }].is-open` ).getAttribute( MARKER )
		).toBe( 'background' );
	} );

	it( 'does not throw on a document that has not loaded', () => {
		expect( () =>
			injectHotspots( { doc: null, onEdit: () => {} } )
		).not.toThrow();
	} );
} );
