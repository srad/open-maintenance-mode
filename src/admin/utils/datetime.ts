/**
 * Datetime conversion for the schedule fields.
 *
 * A `datetime-local` input speaks the *browser's* local time, while everything
 * is stored in UTC. Converting in one place keeps that mismatch from leaking
 * into every panel that touches a date.
 */

/**
 * Convert a stored UTC string into a value a datetime-local input accepts.
 *
 * @param utc ISO 8601 UTC string, possibly empty.
 * @return Value formatted as YYYY-MM-DDTHH:MM, or an empty string.
 */
export function toLocalInput( utc: string ): string {
	if ( ! utc ) {
		return '';
	}

	const parsed = Date.parse( utc );

	if ( Number.isNaN( parsed ) ) {
		return '';
	}

	const date = new Date( parsed );
	const pad = ( value: number ) => String( value ).padStart( 2, '0' );

	return [
		date.getFullYear(),
		'-',
		pad( date.getMonth() + 1 ),
		'-',
		pad( date.getDate() ),
		'T',
		pad( date.getHours() ),
		':',
		pad( date.getMinutes() ),
	].join( '' );
}

/**
 * Convert a datetime-local value into a stored UTC string.
 *
 * @param local Value from a datetime-local input.
 * @return ISO 8601 UTC string, or an empty string.
 */
export function toUtcString( local: string ): string {
	if ( ! local ) {
		return '';
	}

	const parsed = Date.parse( local );

	if ( Number.isNaN( parsed ) ) {
		return '';
	}

	return new Date( parsed ).toISOString().replace( /\.\d{3}Z$/, 'Z' );
}
