/**
 * Tests for the shared admin utilities.
 *
 * The datetime helpers sit on a boundary that is easy to get subtly wrong: a
 * datetime-local input speaks the browser's local time while everything is
 * stored in UTC, so a mistake here shifts every scheduled lock by the viewer's
 * offset without ever throwing.
 */

import { contrastRatio } from '../contrast';
import { toLocalInput, toUtcString } from '../datetime';

describe( 'contrastRatio', () => {
	it( 'gives the maximum ratio for black on white', () => {
		expect( contrastRatio( '#000000', '#ffffff' ) ).toBeCloseTo( 21, 1 );
	} );

	it( 'gives 1 for a colour against itself', () => {
		expect( contrastRatio( '#3858e9', '#3858e9' ) ).toBeCloseTo( 1, 5 );
	} );

	it( 'is symmetric', () => {
		expect( contrastRatio( '#123456', '#abcdef' ) ).toBeCloseTo(
			contrastRatio( '#abcdef', '#123456' ),
			5
		);
	} );

	it( 'accepts shorthand hex', () => {
		expect( contrastRatio( '#fff', '#000' ) ).toBeCloseTo(
			contrastRatio( '#ffffff', '#000000' ),
			5
		);
	} );

	// 0 rather than a misleading number, so callers can tell "unknown" from
	// "no contrast" and skip the warning instead of showing a false one.
	it( 'returns 0 for anything it cannot parse', () => {
		// null and undefined are past what the signature allows on purpose:
		// the values reach this from saved settings, and parseHex guards with
		// a typeof check precisely because a missing colour is possible. The
		// cast keeps the test honest about testing the runtime guard.
		[ '', 'red', 'rgb(0,0,0)', null, undefined, '#12345' ].forEach(
			( value ) => {
				expect( contrastRatio( value as string, '#ffffff' ) ).toBe( 0 );
			}
		);
	} );

	// The pairing the plugin ships. If this drops below 4.5 the default page
	// fails the plugin's own accessibility warning.
	it( 'keeps the shipped text colour readable on the shipped background', () => {
		expect( contrastRatio( '#f8fafc', '#0f172a' ) ).toBeGreaterThanOrEqual(
			4.5
		);
	} );
} );

describe( 'datetime helpers', () => {
	it( 'round-trips a local value back to itself', () => {
		const local = '2026-08-16T14:30';

		expect( toLocalInput( toUtcString( local ) ) ).toBe( local );
	} );

	it( 'stores UTC with a Z suffix and no milliseconds', () => {
		expect( toUtcString( '2026-08-16T14:30' ) ).toMatch(
			/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/
		);
	} );

	it( 'produces exactly the shape a datetime-local input accepts', () => {
		expect( toLocalInput( '2026-08-16T14:30:00Z' ) ).toMatch(
			/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/
		);
	} );

	it( 'treats empty as empty in both directions', () => {
		expect( toUtcString( '' ) ).toBe( '' );
		expect( toLocalInput( '' ) ).toBe( '' );
	} );

	// An unparseable stored value must not become "NaN-NaN-NaN" in the field.
	it( 'returns empty rather than garbage for an unparseable value', () => {
		expect( toLocalInput( 'not a date' ) ).toBe( '' );
		expect( toUtcString( 'not a date' ) ).toBe( '' );
	} );

	it( 'pads single-digit months, days and hours', () => {
		expect( toLocalInput( toUtcString( '2026-01-02T03:04' ) ) ).toBe(
			'2026-01-02T03:04'
		);
	} );
} );
