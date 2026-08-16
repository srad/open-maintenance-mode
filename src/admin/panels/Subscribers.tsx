/**
 * Subscribers tab: everyone who asked to be told when the site returns.
 *
 * Built from stable components rather than DataViews, which is not a stable
 * public dependency in WordPress 6.5.
 */

import { Button, Notice, SearchControl, Spinner } from '@wordpress/components';
import apiFetch from '@wordpress/api-fetch';
import { useEffect, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import { adminData } from '../constants';
import { errorMessage } from '../utils/errors';
import type { Settings, SubscriberList } from '../types';

const PER_PAGE = 20;

export default function SubscribersPanel( {
	settings,
}: {
	settings: Settings;
} ) {
	const [ search, setSearch ] = useState( '' );
	const [ page, setPage ] = useState( 1 );
	const [ data, setData ] = useState< SubscriberList | null >( null );
	const [ error, setError ] = useState< string | null >( null );
	const [ loading, setLoading ] = useState( false );

	const enabled = !! settings.content?.subscribe?.enabled;

	const load = async ( {
		targetPage,
		term,
	}: {
		targetPage: number;
		term: string;
	} ) => {
		setLoading( true );
		setError( null );

		try {
			const query = new URLSearchParams( {
				page: String( targetPage ),
				per_page: String( PER_PAGE ),
				search: term,
			} );

			const response = await apiFetch< SubscriberList >( {
				path: `/${ adminData.restNamespace }/subscribers?${ query }`,
			} );

			setData( response );
		} catch ( e ) {
			setError(
				errorMessage( e ) ||
					__(
						'The list could not be loaded.',
						'open-maintenance-mode'
					)
			);
		} finally {
			setLoading( false );
		}
	};

	// Debounced so typing does not fire a request per keystroke.
	useEffect( () => {
		const timer = setTimeout( () => {
			load( { targetPage: page, term: search } );
		}, 250 );

		return () => clearTimeout( timer );
	}, [ page, search ] );

	const remove = async ( id: number | string ) => {
		try {
			await apiFetch( {
				path: `/${ adminData.restNamespace }/subscribers/${ id }`,
				method: 'DELETE',
			} );

			load( { targetPage: page, term: search } );
		} catch ( e ) {
			setError(
				errorMessage( e ) ||
					__(
						'That address could not be removed.',
						'open-maintenance-mode'
					)
			);
		}
	};

	const total = data?.total || 0;
	const pages = Math.max( 1, Math.ceil( total / PER_PAGE ) );

	return (
		<div className="openmm-panel">
			{ ! enabled && (
				<Notice
					status="info"
					isDismissible={ false }
					className="openmm-panel-section"
				>
					{ __(
						'The subscribe form is switched off. Turn it on in the Content tab to start collecting addresses.',
						'open-maintenance-mode'
					) }
				</Notice>
			) }

			{ error && (
				<Notice status="error" onRemove={ () => setError( null ) }>
					{ error }
				</Notice>
			) }

			<div className="openmm-panel-section">
				<SearchControl
					className="openmm-field openmm-field--search"
					__nextHasNoMarginBottom
					label={ __( 'Search addresses', 'open-maintenance-mode' ) }
					value={ search }
					onChange={ ( value ) => {
						setSearch( value );
						setPage( 1 );
					} }
				/>
			</div>

			{ loading && ! data && <Spinner /> }

			{ data && 0 === data.items.length && (
				<p>
					{ __(
						'Nobody has subscribed yet.',
						'open-maintenance-mode'
					) }
				</p>
			) }

			{ data && data.items.length > 0 && (
				<>
					<table className="wp-list-table widefat fixed striped">
						<thead>
							<tr>
								<th>
									{ __( 'Email', 'open-maintenance-mode' ) }
								</th>
								<th>
									{ __(
										'Subscribed (UTC)',
										'open-maintenance-mode'
									) }
								</th>
								<th />
							</tr>
						</thead>
						<tbody>
							{ data.items.map( ( row ) => (
								<tr key={ row.id }>
									<td>{ row.email }</td>
									<td>{ row.created_at }</td>
									<td>
										<Button
											isDestructive
											variant="tertiary"
											onClick={ () => remove( row.id ) }
										>
											{ __(
												'Remove',
												'open-maintenance-mode'
											) }
										</Button>
									</td>
								</tr>
							) ) }
						</tbody>
					</table>
					<p>
						{ sprintf(
							/* translators: 1: current page, 2: total pages, 3: total subscribers. */
							__(
								'Page %1$d of %2$d — %3$d total',
								'open-maintenance-mode'
							),
							page,
							pages,
							total
						) }
					</p>
					<Button
						variant="secondary"
						disabled={ page <= 1 }
						onClick={ () => setPage( page - 1 ) }
					>
						{ __( 'Previous', 'open-maintenance-mode' ) }
					</Button>{ ' ' }
					<Button
						variant="secondary"
						disabled={ page >= pages }
						onClick={ () => setPage( page + 1 ) }
					>
						{ __( 'Next', 'open-maintenance-mode' ) }
					</Button>
				</>
			) }

			<div className="openmm-panel-section">
				<Button variant="secondary" href={ adminData.exportUrl }>
					{ __( 'Export all as CSV', 'open-maintenance-mode' ) }
				</Button>
			</div>
		</div>
	);
}
