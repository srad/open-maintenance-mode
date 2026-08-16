/**
 * Pick pages and posts by searching or by ticking a list.
 *
 * Two ways in, deliberately: searching wins when you know the title, and the
 * browse-all tree wins when you would rather look at what exists. Nobody is
 * ever asked to type a post ID.
 */

import {
	Button,
	CheckboxControl,
	ComboboxControl,
	Modal,
	Notice,
	SelectControl,
	Spinner,
	ToggleControl,
} from '@wordpress/components';
import { useSelect } from '@wordpress/data';
import { store as coreStore } from '@wordpress/core-data';
import { useMemo, useState } from '@wordpress/element';
import { decodeEntities } from '@wordpress/html-entities';
import { __, sprintf } from '@wordpress/i18n';

import type { PostRecord, TargetingItem } from '../types';

/**
 * Post types that can actually be listed.
 *
 * A viewable type that is not REST-exposed returns nothing from
 * getEntityRecords, so offering it would hand the user an empty search box with
 * no explanation. Those types are named in a notice instead.
 */
function usePostTypes() {
	return useSelect( ( select ) => {
		const types = select( coreStore ).getPostTypes( { per_page: -1 } );

		if ( ! types ) {
			return { usable: null, unlistable: [] };
		}

		const viewable = types.filter(
			( type ) => type.viewable && 'attachment' !== type.slug
		);

		return {
			usable: viewable.filter( ( type ) => type.rest_base ),
			unlistable: viewable
				.filter( ( type ) => ! type.rest_base )
				.map( ( type ) => type.name ),
		};
	}, [] );
}

interface ChipProps {
	/** Selected item: id, post_type, with_children. */
	item: TargetingItem;
	/** Called when the row is removed. */
	onRemove: () => void;
	/** Called with the new include-children value. */
	onToggleChildren: ( withChildren: boolean ) => void;
}

/**
 * Render one selected item as a removable row.
 *
 */
function Chip( { item, onRemove, onToggleChildren }: ChipProps ) {
	const post = useSelect(
		( select ) =>
			select( coreStore ).getEntityRecord(
				'postType',
				item.post_type || 'page',
				item.id
			) as unknown as PostRecord | undefined,
		[ item.id, item.post_type ]
	);

	const hasResolved = useSelect(
		( select ) =>
			select( coreStore ).hasFinishedResolution( 'getEntityRecord', [
				'postType',
				item.post_type || 'page',
				item.id,
			] ),
		[ item.id, item.post_type ]
	);

	// A rule pointing at a deleted post has to look deleted. Rendering a blank
	// row instead is how stale rules survive for months unnoticed.
	const missing = hasResolved && ! post;

	return (
		<li className={ `openmm-chip${ missing ? ' is-missing' : '' }` }>
			<span className="openmm-chip-main">
				<span className="openmm-chip-title">
					{ ! hasResolved && <Spinner /> }
					{ missing &&
						sprintf(
							/* translators: %d: post ID. */
							__( '(deleted — ID %d)', 'open-maintenance-mode' ),
							item.id
						) }
					{ post &&
						decodeEntities(
							post.title?.rendered || post.slug || ''
						) }
				</span>
				<span className="openmm-chip-meta">
					{ item.post_type }
					{ post?.link ? ` · ${ post.link }` : '' }
				</span>
			</span>

			<ToggleControl
				className="openmm-field openmm-field--toggle"
				__nextHasNoMarginBottom
				label={ __( 'Include children', 'open-maintenance-mode' ) }
				checked={ !! item.with_children }
				onChange={ onToggleChildren }
			/>

			<Button isDestructive variant="tertiary" onClick={ onRemove }>
				{ __( 'Remove', 'open-maintenance-mode' ) }
			</Button>
		</li>
	);
}

/**
 * A checkbox tree of every item of one post type, in hierarchy order.
 */
interface BrowseAllModalProps {
	/** Post type slug being browsed. */
	postType: string;
	/** Ids already chosen, so their boxes show as ticked. */
	selectedIds: number[];
	/** Called with a post when its box is ticked. */
	onToggle: ( post: PostRecord ) => void;
	/** Called when the modal should close. */
	onClose: () => void;
}
function BrowseAllModal( {
	postType,
	selectedIds,
	onToggle,
	onClose,
}: BrowseAllModalProps ) {
	const posts = useSelect(
		( select ) =>
			select( coreStore ).getEntityRecords( 'postType', postType, {
				per_page: 100,
				orderby: 'title',
				order: 'asc',
				_fields: 'id,title,parent,slug',
			} ) as unknown as PostRecord[] | null,
		[ postType ]
	);

	// Depth-first so children sit under their parent rather than alphabetically
	// adrift from it.
	const ordered = useMemo( () => {
		if ( ! posts ) {
			return [];
		}

		const byParent = new Map< number, PostRecord[] >();

		posts.forEach( ( post ) => {
			const parent = post.parent || 0;

			if ( ! byParent.has( parent ) ) {
				byParent.set( parent, [] );
			}

			byParent.get( parent )?.push( post );
		} );

		const out: Array< { post: PostRecord; depth: number } > = [];

		const walk = ( parent: number, depth: number ) => {
			( byParent.get( parent ) || [] ).forEach( ( post ) => {
				out.push( { post, depth } );
				walk( post.id, depth + 1 );
			} );
		};

		walk( 0, 0 );

		// Anything whose parent is outside this page of results would otherwise
		// vanish from the list entirely.
		if ( out.length < posts.length ) {
			const seen = new Set( out.map( ( entry ) => entry.post.id ) );

			posts.forEach( ( post ) => {
				if ( ! seen.has( post.id ) ) {
					out.push( { post, depth: 0 } );
				}
			} );
		}

		return out;
	}, [ posts ] );

	return (
		<Modal
			title={ __( 'Choose content', 'open-maintenance-mode' ) }
			onRequestClose={ onClose }
			style={ { maxWidth: 640 } }
		>
			{ ! posts && <Spinner /> }

			{ posts && 0 === posts.length && (
				<p>
					{ __( 'Nothing published yet.', 'open-maintenance-mode' ) }
				</p>
			) }

			<div className="openmm-tree">
				{ ordered.map( ( { post, depth } ) => (
					<div
						key={ post.id }
						className="openmm-tree-item"
						style={ { paddingLeft: depth * 24 } }
					>
						<CheckboxControl
							className="openmm-field openmm-field--checkbox"
							__nextHasNoMarginBottom
							label={ decodeEntities(
								post.title?.rendered || post.slug || ''
							) }
							checked={ selectedIds.includes( post.id ) }
							onChange={ () => onToggle( post ) }
						/>
					</div>
				) ) }
			</div>

			{ posts && posts.length >= 100 && (
				<Notice status="info" isDismissible={ false }>
					{ __(
						'Showing the first 100 items. Use the search box for anything not listed.',
						'open-maintenance-mode'
					) }
				</Notice>
			) }

			<Button variant="primary" onClick={ onClose }>
				{ __( 'Done', 'open-maintenance-mode' ) }
			</Button>
		</Modal>
	);
}

export interface ContentPickerProps {
	label: string;
	/** Optional guidance shown under the field. */
	help?: string;
	items: TargetingItem[];
	onChange: ( items: TargetingItem[] ) => void;
}

export default function ContentPicker( {
	label,
	help,
	items,
	onChange,
}: ContentPickerProps ) {
	const [ postType, setPostType ] = useState( 'page' );
	const [ search, setSearch ] = useState( '' );
	const [ browsing, setBrowsing ] = useState( false );

	const { usable, unlistable } = usePostTypes();

	const results = useSelect(
		( select ) => {
			if ( search.length < 2 ) {
				return [];
			}

			return ( select( coreStore ).getEntityRecords(
				'postType',
				postType,
				{
					search,
					per_page: 20,
					_fields: 'id,title,slug',
				}
			) || [] ) as unknown as PostRecord[];
		},
		[ postType, search ]
	);

	const selectedIds = items.map( ( item ) => item.id );

	const addItem = ( id: number ) => {
		if ( ! id || selectedIds.includes( id ) ) {
			return;
		}

		onChange( [
			...items,
			{ id, post_type: postType, with_children: false },
		] );
	};

	const toggleItem = ( post: PostRecord ) => {
		if ( selectedIds.includes( post.id ) ) {
			onChange( items.filter( ( item ) => item.id !== post.id ) );
			return;
		}

		addItem( post.id );
	};

	return (
		<div className="openmm-content-picker">
			<div className="openmm-field-row">
				<SelectControl
					className="openmm-field openmm-field--select"
					__nextHasNoMarginBottom
					label={ __( 'Content type', 'open-maintenance-mode' ) }
					value={ postType }
					options={
						usable
							? usable.map( ( type ) => ( {
									label: type.name,
									value: type.slug,
							  } ) )
							: [
									{
										label: __(
											'Pages',
											'open-maintenance-mode'
										),
										value: 'page',
									},
							  ]
					}
					onChange={ ( value ) => {
						setPostType( value );
						setSearch( '' );
					} }
				/>

				<ComboboxControl
					className="openmm-field openmm-field--combobox"
					__nextHasNoMarginBottom
					label={ label }
					help={ help }
					value={ null }
					options={ ( results || [] ).map( ( post ) => ( {
						label: decodeEntities(
							post.title?.rendered || post.slug || ''
						),
						// ComboboxControl option values are strings, so the id
						// round-trips through Number() in onChange below.
						value: String( post.id ),
					} ) ) }
					onFilterValueChange={ setSearch }
					// addItem rejects the NaN this produces for the null the
					// control sends when the field is cleared.
					onChange={ ( value ) => addItem( Number( value ) ) }
				/>
			</div>

			<Button variant="secondary" onClick={ () => setBrowsing( true ) }>
				{ __( 'Browse all', 'open-maintenance-mode' ) }
			</Button>

			{ unlistable.length > 0 && (
				<Notice status="info" isDismissible={ false }>
					{ sprintf(
						/* translators: %s: comma separated list of post type names. */
						__(
							'These content types cannot be listed here because they are not exposed to the REST API: %s. Use a URL pattern to target them.',
							'open-maintenance-mode'
						),
						unlistable.join( ', ' )
					) }
				</Notice>
			) }

			{ items.length > 0 && (
				<ul className="openmm-chip-list">
					{ items.map( ( item ) => (
						<Chip
							key={ item.id }
							item={ item }
							onRemove={ () =>
								onChange(
									items.filter(
										( entry ) => entry.id !== item.id
									)
								)
							}
							onToggleChildren={ ( with_children ) =>
								onChange(
									items.map( ( entry ) =>
										entry.id === item.id
											? { ...entry, with_children }
											: entry
									)
								)
							}
						/>
					) ) }
				</ul>
			) }

			{ browsing && (
				<BrowseAllModal
					postType={ postType }
					selectedIds={ selectedIds }
					onToggle={ toggleItem }
					onClose={ () => setBrowsing( false ) }
				/>
			) }
		</div>
	);
}
