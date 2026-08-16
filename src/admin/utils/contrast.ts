/**
 * WCAG contrast calculation.
 *
 * A "fully customisable" page whose text is unreadable is the most common way
 * these plugins fail their users, and it is invisible to the person choosing
 * the colours because they already know what it says.
 */

interface Rgb {
	r: number;
	g: number;
	b: number;
}

/**
 * Parse a hex colour into RGB components.
 *
 * @param hex Colour such as #fff or #ffffff.
 * @return Components, or null when unparseable.
 */
function parseHex( hex: string ): Rgb | null {
	if ( typeof hex !== 'string' ) {
		return null;
	}

	let value = hex.trim().replace( /^#/, '' );

	if ( value.length === 3 ) {
		value = value
			.split( '' )
			.map( ( c ) => c + c )
			.join( '' );
	}

	if ( ! /^[0-9a-f]{6}$/i.test( value ) ) {
		return null;
	}

	return {
		r: parseInt( value.slice( 0, 2 ), 16 ),
		g: parseInt( value.slice( 2, 4 ), 16 ),
		b: parseInt( value.slice( 4, 6 ), 16 ),
	};
}

/**
 * Relative luminance of one channel.
 *
 * @param channel Channel value, 0-255.
 * @return Linearised channel value.
 */
function linearise( channel: number ): number {
	const c = channel / 255;

	return c <= 0.03928 ? c / 12.92 : Math.pow( ( c + 0.055 ) / 1.055, 2.4 );
}

/**
 * Relative luminance of a colour.
 *
 * @param rgb Colour components.
 * @return Luminance between 0 and 1.
 */
function luminance( rgb: Rgb ): number {
	return (
		0.2126 * linearise( rgb.r ) +
		0.7152 * linearise( rgb.g ) +
		0.0722 * linearise( rgb.b )
	);
}

/**
 * Contrast ratio between two colours.
 *
 * @param foreground Foreground hex colour.
 * @param background Background hex colour.
 * @return Ratio from 1 to 21, or 0 when either colour is unparseable.
 */
export function contrastRatio(
	foreground: string,
	background: string
): number {
	const fg = parseHex( foreground );
	const bg = parseHex( background );

	if ( ! fg || ! bg ) {
		return 0;
	}

	const lighter = Math.max( luminance( fg ), luminance( bg ) );
	const darker = Math.min( luminance( fg ), luminance( bg ) );

	return ( lighter + 0.05 ) / ( darker + 0.05 );
}
