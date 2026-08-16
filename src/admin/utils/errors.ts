/**
 * Reading a message off a rejected apiFetch.
 *
 * `catch ( e )` gives `unknown`, and the three panels that call the REST API all
 * want the same thing from it: a WordPress error response carries `message`,
 * a thrown Error carries `message`, and a network failure can carry neither.
 * Narrowing it in one place keeps every call site from either repeating the
 * check or casting past it.
 *
 * @param error Whatever was thrown.
 * @return The message, or an empty string when there is nothing usable.
 */
export function errorMessage( error: unknown ): string {
	if (
		error &&
		typeof error === 'object' &&
		'message' in error &&
		typeof ( error as { message: unknown } ).message === 'string'
	) {
		return ( error as { message: string } ).message;
	}

	return '';
}
