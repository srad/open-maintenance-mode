/**
 * React binding for the hotspot injector.
 *
 * The injection itself lives in ./hotspots.ts, which has no React dependency
 * and is covered by tests. This is only the memoisation.
 */

import { useCallback } from '@wordpress/element';

import { injectHotspots } from './hotspots';
import type { ToolId } from '../types';

export interface UseHotspotsOptions {
	/** Called with a target id when a hotspot fires. */
	onEdit: ( id: ToolId ) => void;
	/** Target id currently being edited, if any. */
	active?: ToolId | null;
}

/** An injector to run against a loaded preview document. */
export type HotspotInjector = ( doc: Document | null | undefined ) => void;

/**
 * Hook returning an injector to run against a loaded preview document.
 */
export default function useHotspots( {
	onEdit,
	active,
}: UseHotspotsOptions ): HotspotInjector {
	return useCallback(
		( doc: Document | null | undefined ) =>
			injectHotspots( { doc, onEdit, active } ),
		[ onEdit, active ]
	);
}
