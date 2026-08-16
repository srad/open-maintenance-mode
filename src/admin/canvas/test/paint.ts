/**
 * Preview rendering tests.
 *
 * Every case here corresponds to a bug that actually shipped and was found by
 * hand. They are the class of failure a linter and a build cannot see: the code
 * is valid, it compiles, and it quietly does the wrong thing.
 */

import { backgroundUrl, cssVariables, paint, paintText } from '../paint';
import type { PreviewSettings } from '../paint';
import { must } from '../../testing/dom';
import type { BackgroundType, Design } from '../../types';

const PRESETS = [
	{ slug: 'misty-forest', url: 'https://example.test/misty-forest.webp' },
	{ slug: 'red-desert', url: 'https://example.test/red-desert.webp' },
];

/**
 * Settings with the given design branch merged over sensible defaults.
 *
 * @param design Design overrides.
 * @return Settings object.
 */
function withDesign( design: Partial< Design > ): PreviewSettings {
	return {
		mode: 'maintenance',
		design: {
			bg_type: 'preset',
			bg_preset: 'misty-forest',
			bg_color: '#0f172a',
			bg_gradient: 'linear-gradient(135deg, #0f172a, #1e293b)',
			bg_image_id: 0,
			blur: 0,
			overlay: 55,
			text_color: '#f8fafc',
			accent_color: '#38bdf8',
			layout: 'center',
			...design,
		},
	};
}

/**
 * A document shaped like the rendered maintenance page.
 *
 * @param withImage Whether the template rendered the image layers.
 * @return A fresh document.
 */
function makeDoc( withImage: boolean ) {
	const doc = document.implementation.createHTMLDocument( 'preview' );

	doc.body.innerHTML =
		( withImage
			? '<div class="openmm-bg" role="presentation"></div>' +
			  '<div class="openmm-bg-overlay" role="presentation"></div>'
			: '' ) +
		'<main class="openmm-shell"><div class="openmm-card">' +
		'<h1 class="openmm-headline">We will be back shortly</h1>' +
		'</div></main>';

	return doc;
}

describe( 'backgroundUrl', () => {
	it( 'returns the URL of the chosen preset', () => {
		expect(
			backgroundUrl(
				withDesign( { bg_type: 'preset', bg_preset: 'red-desert' } ),
				PRESETS,
				null
			)
		).toBe( 'https://example.test/red-desert.webp' );
	} );

	// The bug: this returned null, which paint() reads as "leave the document
	// alone", so the old photo stayed on top of the new colour and the preview
	// looked frozen.
	it( 'reports no image for a solid colour, so the layer is removed', () => {
		expect(
			backgroundUrl( withDesign( { bg_type: 'color' } ), PRESETS, null )
		).toBe( '' );
	} );

	it( 'reports no image for a gradient, so the layer is removed', () => {
		expect(
			backgroundUrl(
				withDesign( { bg_type: 'gradient' } ),
				PRESETS,
				null
			)
		).toBe( '' );
	} );

	it( 'reports no image for an upload with nothing selected', () => {
		expect(
			backgroundUrl(
				withDesign( { bg_type: 'image', bg_image_id: 0 } ),
				PRESETS,
				null
			)
		).toBe( '' );
	} );

	// Distinct from '': the image exists but its URL has not arrived, and
	// removing the layer here would make the preview flicker on every upload.
	it( 'reports unknown for an upload whose URL has not resolved', () => {
		expect(
			backgroundUrl(
				withDesign( { bg_type: 'image', bg_image_id: 42 } ),
				PRESETS,
				null
			)
		).toBeNull();
	} );

	it( 'returns the resolved URL for an upload once it is known', () => {
		expect(
			backgroundUrl(
				withDesign( { bg_type: 'image', bg_image_id: 42 } ),
				PRESETS,
				'https://example.test/upload.jpg'
			)
		).toBe( 'https://example.test/upload.jpg' );
	} );

	it( 'reports no image for a preset that no longer exists', () => {
		expect(
			backgroundUrl(
				withDesign( { bg_preset: 'deleted-preset' } ),
				PRESETS,
				null
			)
		).toBe( '' );
	} );
} );

describe( 'cssVariables', () => {
	it( 'uses the gradient as the background for a gradient type', () => {
		const vars = cssVariables(
			withDesign( {
				bg_type: 'gradient',
				bg_gradient: 'linear-gradient(red, blue)',
			} )
		);

		expect( vars[ '--openmm-bg' ] ).toBe( 'linear-gradient(red, blue)' );
	} );

	it( 'uses the flat colour for every other type', () => {
		( [ 'color', 'preset', 'image' ] as BackgroundType[] ).forEach(
			( bg_type ) => {
				const vars = cssVariables(
					withDesign( { bg_type, bg_color: '#123456' } )
				);

				expect( vars[ '--openmm-bg' ] ).toBe( '#123456' );
			}
		);
	} );

	it( 'converts overlay percentage to the 0-1 the stylesheet expects', () => {
		expect(
			cssVariables( withDesign( { overlay: 55 } ) )[ '--openmm-overlay' ]
		).toBe( '0.55' );
		expect(
			cssVariables( withDesign( { overlay: 0 } ) )[ '--openmm-overlay' ]
		).toBe( '0' );
	} );

	it( 'gives blur a px unit, because a bare number is not a length', () => {
		expect(
			cssVariables( withDesign( { blur: 12 } ) )[ '--openmm-blur' ]
		).toBe( '12px' );
	} );

	it( 'maps the split layout to left alignment', () => {
		const vars = cssVariables( withDesign( { layout: 'split' } ) );

		expect( vars[ '--openmm-align' ] ).toBe( 'flex-start' );
		expect( vars[ '--openmm-text-align' ] ).toBe( 'left' );
	} );

	it( 'falls back rather than emitting undefined into the stylesheet', () => {
		const vars = cssVariables( {} );

		Object.values( vars ).forEach( ( value ) => {
			expect( value ).not.toContain( 'undefined' );
		} );
	} );
} );

describe( 'paint', () => {
	it( 'removes the photo layers when switching to a solid colour', () => {
		const doc = makeDoc( true );

		expect( doc.querySelector( '.openmm-bg' ) ).not.toBeNull();

		paint( {
			doc,
			settings: withDesign( { bg_type: 'color' } ),
			backgrounds: PRESETS,
		} );

		expect( doc.querySelector( '.openmm-bg' ) ).toBeNull();
		expect( doc.querySelector( '.openmm-bg-overlay' ) ).toBeNull();
	} );

	it( 'removes the photo layers when switching to a gradient', () => {
		const doc = makeDoc( true );

		paint( {
			doc,
			settings: withDesign( { bg_type: 'gradient' } ),
			backgrounds: PRESETS,
		} );

		expect( doc.querySelector( '.openmm-bg' ) ).toBeNull();
	} );

	// The template only renders these layers when an image was set, so going
	// from a colour to a photo means creating them, not updating them.
	it( 'creates the layers when switching from a colour to a photo', () => {
		const doc = makeDoc( false );

		paint( {
			doc,
			settings: withDesign( {
				bg_type: 'preset',
				bg_preset: 'red-desert',
			} ),
			backgrounds: PRESETS,
		} );

		const layer = must( doc, '.openmm-bg' );

		expect( layer ).not.toBeNull();
		expect( layer.style.backgroundImage ).toContain( 'red-desert.webp' );
		expect( doc.querySelector( '.openmm-bg-overlay' ) ).not.toBeNull();
	} );

	it( 'puts the overlay directly after the image, never before it', () => {
		const doc = makeDoc( false );

		paint( {
			doc,
			settings: withDesign( {} ),
			backgrounds: PRESETS,
		} );

		const layer = must( doc, '.openmm-bg' );

		expect( layer.nextElementSibling?.className ).toBe(
			'openmm-bg-overlay'
		);
	} );

	it( 'swaps the image without duplicating the layers', () => {
		const doc = makeDoc( true );

		paint( {
			doc,
			settings: withDesign( { bg_preset: 'misty-forest' } ),
			backgrounds: PRESETS,
		} );
		paint( {
			doc,
			settings: withDesign( { bg_preset: 'red-desert' } ),
			backgrounds: PRESETS,
		} );

		expect( doc.querySelectorAll( '.openmm-bg' ) ).toHaveLength( 1 );
		expect( doc.querySelectorAll( '.openmm-bg-overlay' ) ).toHaveLength(
			1
		);
		expect( must( doc, '.openmm-bg' ).style.backgroundImage ).toContain(
			'red-desert'
		);
	} );

	it( 'leaves the document alone when the image URL is unknown', () => {
		const doc = makeDoc( true );

		must( doc, '.openmm-bg' ).style.backgroundImage =
			"url('https://example.test/original.jpg')";

		paint( {
			doc,
			settings: withDesign( { bg_type: 'image', bg_image_id: 42 } ),
			backgrounds: PRESETS,
			mediaUrl: null,
		} );

		expect( must( doc, '.openmm-bg' ).style.backgroundImage ).toContain(
			'original.jpg'
		);
	} );

	it( 'writes the custom properties onto the body', () => {
		const doc = makeDoc( true );

		paint( {
			doc,
			settings: withDesign( { bg_type: 'color', bg_color: '#abcdef' } ),
			backgrounds: PRESETS,
		} );

		expect( doc.body.style.getPropertyValue( '--openmm-bg' ) ).toBe(
			'#abcdef'
		);
	} );

	it( 'does not throw on a document that has not loaded', () => {
		expect( () =>
			paint( { doc: null, settings: withDesign( {} ) } )
		).not.toThrow();
	} );
} );

describe( 'paintText', () => {
	it( 'writes the headline', () => {
		const doc = makeDoc( false );

		paintText( {
			doc,
			settings: { content: { headline: 'Back soon' } },
			fallback: 'fallback',
		} );

		expect( must( doc, '.openmm-headline' ).textContent ).toBe(
			'Back soon'
		);
	} );

	it( 'uses the fallback when no headline is set', () => {
		const doc = makeDoc( false );

		paintText( { doc, settings: { content: {} }, fallback: 'fallback' } );

		expect( must( doc, '.openmm-headline' ).textContent ).toBe(
			'fallback'
		);
	} );

	// textContent, never innerHTML: the headline is user input and a preview is
	// not a reason to introduce an injection point.
	it( 'does not interpret the headline as markup', () => {
		const doc = makeDoc( false );

		paintText( {
			doc,
			settings: { content: { headline: '<img src=x onerror=alert(1)>' } },
			fallback: '',
		} );

		expect( must( doc, '.openmm-headline' ).children ).toHaveLength( 0 );
	} );
} );
