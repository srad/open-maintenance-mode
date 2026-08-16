/**
 * Turning settings into a rendered preview.
 *
 * Kept free of React and of WordPress data stores so it can be tested directly
 * against a document. The bugs this module is responsible for -- a background
 * that does not update, a layer that is never removed, a template's positioning
 * overwritten -- are all invisible to a linter and to a build, and all trivial
 * to assert here.
 */

import type { BackgroundPreset, Content, Design, Mode } from '../types';

/**
 * The slice of the settings this module reads.
 *
 * Deliberately partial all the way down. Every accessor below already guards
 * for a missing branch, the preview is painted while the user is mid-edit, and
 * the tests drive these functions with bare fragments like `{}` -- so a type
 * demanding a whole `Settings` would be a lie that only forced casts at the
 * call sites.
 */
export interface PreviewSettings {
	/**
	 * Not read here -- the headline fallback that depends on it is chosen by
	 * the caller and passed to `paintText`. It is named so that a whole
	 * settings object, which is what every real caller has, is accepted
	 * without stripping fields first.
	 */
	mode?: Mode;
	design?: Partial< Design >;
	content?: Partial< Content >;
}

/**
 * The part of a background preset this module needs.
 *
 * Only the slug is matched and only the URL is painted, so asking for the whole
 * BackgroundPreset would force every caller -- and every test fixture -- to
 * carry a label, an accent and a minimum overlay that nothing here reads. A
 * real preset satisfies this structurally.
 */
export type BackgroundChoice = Pick< BackgroundPreset, 'slug' | 'url' >;

/**
 * Translate design settings into the CSS custom properties the page reads.
 *
 * Mirrors OpenMM\Renderer::css_variables(). The two must agree: this copy
 * decides what the admin shows and the PHP one decides what a visitor gets, so
 * a change to either without the other makes the preview lie.
 *
 * @param settings Current settings.
 * @return Map of custom property names to values.
 */
export function cssVariables(
	settings: PreviewSettings
): Record< string, string > {
	const design = settings.design || {};

	const background =
		'gradient' === design.bg_type ? design.bg_gradient : design.bg_color;

	return {
		'--openmm-bg': background || '#0f172a',
		'--openmm-text': design.text_color || '#f8fafc',
		'--openmm-accent': design.accent_color || '#38bdf8',
		'--openmm-blur': `${ design.blur || 0 }px`,
		'--openmm-overlay': String( ( design.overlay || 0 ) / 100 ),
		'--openmm-align': 'split' === design.layout ? 'flex-start' : 'center',
		'--openmm-text-align': 'split' === design.layout ? 'left' : 'center',
	};
}

/**
 * Which image, if any, the current settings put behind the page.
 *
 * Three distinct answers, and conflating any two of them breaks something:
 *
 * - a URL: show that image
 * - `''`: there is no image, so remove any layer that is there. Colour and
 *   gradient backgrounds depend on this. Returning "unknown" here left the old
 *   photo sitting on top of the new colour, which looked like the preview had
 *   simply stopped responding
 * - `null`: unknown, so leave the document alone. Only an uploaded image whose
 *   URL has not resolved yet qualifies
 *
 * @param settings    Current settings.
 * @param backgrounds Bundled preset definitions.
 * @param mediaUrl    Resolved URL for an uploaded image, if known.
 * @return URL, empty string for none, or null for unknown.
 */
export function backgroundUrl(
	settings: PreviewSettings,
	backgrounds: BackgroundChoice[],
	mediaUrl: string | null
): string | null {
	const design = settings.design || {};

	if ( 'preset' === design.bg_type ) {
		const match = ( backgrounds || [] ).find(
			( preset ) => preset.slug === design.bg_preset
		);

		return match ? match.url : '';
	}

	if ( 'image' === design.bg_type ) {
		if ( ! design.bg_image_id ) {
			return '';
		}

		return mediaUrl || null;
	}

	// Solid colour and gradient: no image at all.
	return '';
}

export interface PaintOptions {
	/** The preview document. */
	doc: Document | null | undefined;
	/** Current settings. */
	settings: PreviewSettings;
	/** Bundled preset definitions. */
	backgrounds?: BackgroundChoice[];
	/** Resolved URL for an uploaded image. */
	mediaUrl?: string | null;
}

/**
 * Apply settings to a preview document.
 */
export function paint( {
	doc,
	settings,
	backgrounds = [],
	mediaUrl = null,
}: PaintOptions ): void {
	const body = doc?.body;

	if ( ! doc || ! body ) {
		return;
	}

	Object.entries( cssVariables( settings ) ).forEach( ( [ name, value ] ) => {
		body.style.setProperty( name, value );
	} );

	const url = backgroundUrl( settings, backgrounds, mediaUrl );

	if ( null === url ) {
		return;
	}

	let layer = doc.querySelector< HTMLElement >( '.openmm-bg' );
	let scrim = doc.querySelector< HTMLElement >( '.openmm-bg-overlay' );

	if ( ! url ) {
		// Switching to a colour or gradient: the layers must go, or the old
		// photo stays visible on top of the new background.
		if ( layer ) {
			layer.remove();
		}
		if ( scrim ) {
			scrim.remove();
		}
		return;
	}

	// Switching from a colour to a photo: the template renders these only when
	// an image was set, so they have to be created rather than updated.
	if ( ! layer ) {
		layer = doc.createElement( 'div' );
		layer.className = 'openmm-bg';
		layer.setAttribute( 'role', 'presentation' );
		body.insertBefore( layer, body.firstChild );
	}

	if ( ! scrim ) {
		scrim = doc.createElement( 'div' );
		scrim.className = 'openmm-bg-overlay';
		scrim.setAttribute( 'role', 'presentation' );
		layer.insertAdjacentElement( 'afterend', scrim );
	}

	layer.style.backgroundImage = `url('${ encodeURI( url ) }')`;
}

export interface PaintTextOptions {
	/** The preview document. */
	doc: Document | null | undefined;
	/** Current settings. */
	settings: PreviewSettings;
	/** Text to show when no headline is set. */
	fallback: string;
}

/**
 * Update the headline without waiting for a save.
 */
export function paintText( {
	doc,
	settings,
	fallback,
}: PaintTextOptions ): void {
	const node = doc?.querySelector( '.openmm-headline' );

	if ( ! node ) {
		return;
	}

	node.textContent = settings.content?.headline || fallback;
}
