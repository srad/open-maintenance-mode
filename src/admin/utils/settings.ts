/**
 * Filling in a partially stored settings object.
 *
 * The admin reads its settings through the `root`/`site` entity, which returns
 * the option exactly as stored. `Settings::merge()` -- the thing that layers a
 * stored option over the defaults -- runs in `Settings::get()`, which the REST
 * route never calls. So an option written by an older version, by WP-CLI, or by
 * anything that saved a subset arrives with whole branches missing.
 *
 * Every panel used to guard for that itself with `settings.content || {}`, one
 * fallback per branch, which is a defence each new field has to remember to
 * repeat -- and the one that gets forgotten throws
 * `can't access property "enabled"` and renders a blank screen.
 *
 * Merging once here makes the `Settings` type honest for everything downstream.
 */

import type { Settings } from '../types';

/**
 * Whether a value is a plain object rather than an array or null.
 */
function isPlainObject( value: unknown ): value is Record< string, unknown > {
	return (
		null !== value && 'object' === typeof value && ! Array.isArray( value )
	);
}

/**
 * Recursively layer stored values over defaults.
 *
 * Mirrors `Settings::merge()`: objects merge key by key, and **arrays replace
 * wholesale**. Merging a list would make removing its last entry impossible --
 * the default would come back every time -- which matters for the social links,
 * bypass roles, allowed IPs and targeting patterns.
 *
 * @param defaults Default values.
 * @param stored   Stored values, possibly partial.
 * @return The merged object.
 */
function merge( defaults: unknown, stored: unknown ): unknown {
	if ( undefined === stored || null === stored ) {
		return defaults;
	}

	if ( ! isPlainObject( defaults ) || ! isPlainObject( stored ) ) {
		return stored;
	}

	const out: Record< string, unknown > = { ...defaults };

	Object.keys( stored ).forEach( ( key ) => {
		out[ key ] = merge( defaults[ key ], stored[ key ] );
	} );

	return out;
}

/**
 * A complete settings object, whatever the stored one was missing.
 *
 * @param defaults Defaults, as printed by PHP.
 * @param stored   The stored option.
 * @return Settings with every branch present.
 */
export function withDefaults(
	defaults: Settings | undefined,
	stored: Partial< Settings > | undefined
): Settings {
	return merge( defaults, stored ) as Settings;
}
