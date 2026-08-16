/**
 * Settings-merge tests.
 *
 * This module exists because of a bug that reached the screen: the panels were
 * changed to read `settings.content.countdown` directly, trusting the types,
 * after the TypeScript migration removed their `|| {}` fallbacks. The types
 * were wrong -- the `root`/`site` entity returns the option exactly as stored,
 * and `Settings::merge()` runs in `Settings::get()`, which REST never calls. A
 * stored option missing a branch threw `can't access property "enabled"` and
 * rendered a blank admin screen, and every gate passed.
 *
 * So these cases are the shapes a stored option can actually arrive in.
 */

import { withDefaults } from '../settings';
import type { Settings } from '../../types';

/**
 * A defaults tree with the branches that matter here.
 *
 * Only a slice of Settings, cast at the boundary: naming every field would make
 * the test about transcribing the type rather than about merging.
 */
const DEFAULTS = {
	enabled: false,
	mode: 'maintenance',
	content: {
		headline: '',
		logo_id: 0,
		countdown: { enabled: false, target_utc: '', sync_with_schedule: true },
		social: [ { network: 'x', url: 'https://example.test' } ],
		subscribe: { enabled: false, label: '', success_message: '' },
	},
	access: {
		bypass_cap: 'edit_posts',
		bypass_roles: [ 'administrator' ],
		allow_ips: [],
	},
} as unknown as Settings;

describe( 'withDefaults', () => {
	it( 'fills in a branch the stored option never had', () => {
		const out = withDefaults( DEFAULTS, {
			enabled: true,
			content: { headline: 'Back soon' },
		} as Partial< Settings > );

		// The bug: this branch was absent, and the panel read .enabled off it.
		expect( out.content.countdown.enabled ).toBe( false );
		expect( out.content.subscribe.label ).toBe( '' );
	} );

	it( 'keeps stored values rather than the defaults', () => {
		const out = withDefaults( DEFAULTS, {
			enabled: true,
			content: { headline: 'Back soon' },
		} as Partial< Settings > );

		expect( out.enabled ).toBe( true );
		expect( out.content.headline ).toBe( 'Back soon' );
	} );

	it( 'merges a partially stored branch key by key', () => {
		const out = withDefaults( DEFAULTS, {
			content: { countdown: { enabled: true } },
		} as unknown as Partial< Settings > );

		expect( out.content.countdown.enabled ).toBe( true );
		// Present in defaults, absent from the stored half.
		expect( out.content.countdown.sync_with_schedule ).toBe( true );
	} );

	/*
	 * Lists replace, they do not merge -- the same rule Settings::merge()
	 * follows. Merging would make removing the last social link impossible,
	 * because the default would come back on every load.
	 */
	it( 'replaces a stored list instead of merging it', () => {
		const out = withDefaults( DEFAULTS, {
			content: { social: [] },
		} as unknown as Partial< Settings > );

		expect( out.content.social ).toEqual( [] );
	} );

	it( 'replaces a list wholesale rather than by index', () => {
		const out = withDefaults( DEFAULTS, {
			access: { bypass_roles: [ 'editor' ] },
		} as unknown as Partial< Settings > );

		expect( out.access.bypass_roles ).toEqual( [ 'editor' ] );
	} );

	it( 'returns the defaults when nothing is stored yet', () => {
		expect( withDefaults( DEFAULTS, undefined ) ).toEqual( DEFAULTS );
	} );

	it( 'keeps an explicit false rather than treating it as absent', () => {
		const out = withDefaults(
			{ enabled: true } as unknown as Settings,
			{ enabled: false } as Partial< Settings >
		);

		expect( out.enabled ).toBe( false );
	} );

	/*
	 * The fallback in constants.ts carries no defaults, so that the standalone
	 * copy does not restate the whole tree and drift from PHP. The stored
	 * option has to survive that.
	 */
	it( 'passes the stored option through when there are no defaults', () => {
		const stored = { enabled: true } as Partial< Settings >;

		expect( withDefaults( undefined, stored ) ).toEqual( stored );
	} );

	it( 'does not mutate the defaults it was given', () => {
		const before = JSON.stringify( DEFAULTS );

		withDefaults( DEFAULTS, {
			content: { countdown: { enabled: true } },
		} as unknown as Partial< Settings > );

		expect( JSON.stringify( DEFAULTS ) ).toBe( before );
	} );
} );
