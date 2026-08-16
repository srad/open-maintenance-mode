/**
 * Query helpers for the canvas tests.
 *
 * `querySelector` is typed as returning `Element | null`, so every assertion
 * about a fixture element would otherwise need its own null check and its own
 * cast to reach `style`, `dataset` or `click`. These narrow once and fail loudly
 * with the selector in the message, which is more useful in a test than the
 * `Cannot read properties of null` that an unchecked lookup would throw.
 */

/**
 * Find an element that the fixture is expected to contain.
 *
 * @param root     Document or element to search.
 * @param selector CSS selector.
 * @return The element.
 * @throws When nothing matches.
 */
export function must< T extends HTMLElement = HTMLElement >(
	root: Document | Element,
	selector: string
): T {
	const found = root.querySelector< T >( selector );

	if ( ! found ) {
		throw new Error( `expected the fixture to contain "${ selector }"` );
	}

	return found;
}

/**
 * Find an element that may legitimately be absent.
 *
 * Separate from `must` so a test asserting removal reads as deliberate rather
 * than as a missing check.
 *
 * @param root     Document or element to search.
 * @param selector CSS selector.
 * @return The element, or null.
 */
export function maybe< T extends HTMLElement = HTMLElement >(
	root: Document | Element,
	selector: string
): T | null {
	return root.querySelector< T >( selector );
}
