/**
 * A typed seam over `@wordpress/media-utils`' MediaUpload.
 *
 * The upstream declaration is `declare class MediaUpload extends Component`
 * with no props generic, so its props type resolves to `{}` and *every* prop
 * the component actually requires -- `allowedTypes`, `value`, `onSelect`,
 * `render` -- is a type error at the call site. The component works fine; only
 * its types are missing.
 *
 * So the assertion is confined to this file. Three call sites import from here
 * and get a checked signature; none of them repeat the cast, and when
 * media-utils eventually ships real types this is the one place to delete.
 *
 * Import it from here rather than from '@wordpress/block-editor', whose
 * MediaUpload export is a placeholder that only becomes real inside the block
 * editor and renders nothing at all on a settings screen.
 */

import { MediaUpload as UntypedMediaUpload } from '@wordpress/media-utils';
import type { ComponentType, ReactElement } from 'react';

/**
 * The attachment shape handed to `onSelect`.
 *
 * Only the fields this plugin reads are named. The index signature keeps the
 * rest of a real attachment reachable without pretending we have modelled it.
 */
export interface MediaAttachment {
	id: number;
	url?: string;
	alt?: string;
	[ key: string ]: unknown;
}

export interface MediaUploadProps {
	/** MIME categories the picker will offer, e.g. `[ 'image' ]`. */
	allowedTypes?: string[];
	/** Attachment id currently selected, or 0 for none. */
	value?: number | number[];
	/** Title for the media modal. */
	title?: string;
	/** Whether more than one attachment may be chosen. */
	multiple?: boolean;
	/** Called with the chosen attachment. */
	onSelect: ( media: MediaAttachment ) => void;
	/** Renders the control that opens the modal. */
	render: ( props: { open: () => void } ) => ReactElement;
}

export const MediaUpload =
	UntypedMediaUpload as unknown as ComponentType< MediaUploadProps >;

export default MediaUpload;
