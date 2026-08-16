/**
 * Ask the server what a given URL will actually do.
 *
 * Backed by the same Targeting code the gatekeeper runs, so the answer here
 * cannot drift from real behaviour the way a reimplementation in JS would.
 */

import { Button, Notice, Spinner, TextControl } from '@wordpress/components';
import apiFetch from '@wordpress/api-fetch';
import { useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import { adminData } from '../constants';
import { errorMessage } from '../utils/errors';
import type { RuleTestResult } from '../types';

export default function RuleTester() {
	const [ url, setUrl ] = useState( adminData.homeUrl || '' );
	const [ result, setResult ] = useState< RuleTestResult | null >( null );
	const [ busy, setBusy ] = useState( false );
	const [ error, setError ] = useState< string | null >( null );

	const run = async () => {
		setBusy( true );
		setError( null );
		setResult( null );

		try {
			const response = await apiFetch< RuleTestResult >( {
				path: `/${
					adminData.restNamespace
				}/targeting/test?url=${ encodeURIComponent( url ) }`,
			} );

			setResult( response );
		} catch ( e ) {
			setError(
				errorMessage( e ) ||
					__( 'The test could not run.', 'open-maintenance-mode' )
			);
		} finally {
			setBusy( false );
		}
	};

	return (
		<div className="openmm-rule-tester">
			<TextControl
				className="openmm-field openmm-field--text"
				__nextHasNoMarginBottom
				label={ __( 'Test a URL', 'open-maintenance-mode' ) }
				help={ __(
					'Check what your rules do to a specific address before you rely on them.',
					'open-maintenance-mode'
				) }
				value={ url }
				onChange={ setUrl }
				onKeyDown={ ( event ) => {
					if ( 'Enter' === event.key ) {
						event.preventDefault();
						run();
					}
				} }
			/>

			<Button
				variant="secondary"
				onClick={ run }
				disabled={ busy || ! url }
			>
				{ busy ? <Spinner /> : __( 'Test', 'open-maintenance-mode' ) }
			</Button>

			{ error && (
				<Notice status="error" onRemove={ () => setError( null ) }>
					{ error }
				</Notice>
			) }

			{ result && (
				<div
					className={ `openmm-tester-result is-${
						'locked' === result.verdict ? 'locked' : 'public'
					}` }
				>
					<p>
						<strong>
							{ 'locked' === result.verdict
								? __( 'Locked', 'open-maintenance-mode' )
								: __( 'Public', 'open-maintenance-mode' ) }
						</strong>
					</p>

					<p>
						{ result.rule
							? sprintf(
									/* translators: %s: name of the matching rule. */
									__(
										'Decided by: %s',
										'open-maintenance-mode'
									),
									result.rule
							  )
							: __(
									'No rule matched.',
									'open-maintenance-mode'
							  ) }
					</p>

					<p>
						{ sprintf(
							/* translators: %s: normalised request path. */
							__( 'Matched path: %s', 'open-maintenance-mode' ),
							result.path
						) }
					</p>

					{ ! result.resolved && (
						<Notice status="info" isDismissible={ false }>
							{ __(
								'This URL does not resolve to a single page or post, so only URL patterns and the archive settings apply to it.',
								'open-maintenance-mode'
							) }
						</Notice>
					) }

					{ ! result.lock_active && (
						<Notice status="warning" isDismissible={ false }>
							{ __(
								'This is what your rules say. The lock is not switched on right now, so the URL is reachable either way.',
								'open-maintenance-mode'
							) }
						</Notice>
					) }
				</div>
			) }
		</div>
	);
}
