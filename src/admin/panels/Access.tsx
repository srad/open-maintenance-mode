/**
 * Access tab: who gets past the lock.
 */

import {
	Button,
	Card,
	CardBody,
	CheckboxControl,
	FormTokenField,
	Notice,
	SelectControl,
	Spinner,
} from '@wordpress/components';
import apiFetch from '@wordpress/api-fetch';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import { adminData } from '../constants';
import { errorMessage } from '../utils/errors';
import type { Access, BypassLink, PanelProps } from '../types';

export default function AccessPanel( { settings, updateBranch }: PanelProps ) {
	const access = settings.access;
	const [ token, setToken ] = useState< BypassLink | null >( null );
	const [ busy, setBusy ] = useState( false );
	const [ error, setError ] = useState< string | null >( null );
	const [ copied, setCopied ] = useState( false );

	// The token hash lives outside the settings object so it can never be
	// written through the settings endpoint, so its existence is reported
	// separately and updated locally once a new one is generated.
	const [ hasToken, setHasToken ] = useState( !! adminData.hasToken );

	const set = ( value: Partial< Access > ) =>
		updateBranch( { branch: 'access', value } );

	const rotate = async () => {
		setBusy( true );
		setError( null );

		try {
			const response = await apiFetch< BypassLink >( {
				path: `/${ adminData.restNamespace }/token`,
				method: 'POST',
			} );

			setToken( response );
			setHasToken( true );
			setCopied( false );
		} catch ( e ) {
			setError(
				errorMessage( e ) ||
					__(
						'The link could not be generated.',
						'open-maintenance-mode'
					)
			);
		} finally {
			setBusy( false );
		}
	};

	const copy = async () => {
		if ( ! token?.url ) {
			return;
		}

		try {
			await window.navigator.clipboard.writeText( token.url );
			setCopied( true );
		} catch ( e ) {
			setError(
				__(
					'Copying failed. Select the link and copy it manually.',
					'open-maintenance-mode'
				)
			);
		}
	};

	return (
		<div className="openmm-panel">
			<Card className="openmm-panel-section">
				<CardBody>
					<h3>
						{ __( 'Logged-in users', 'open-maintenance-mode' ) }
					</h3>

					<SelectControl
						className="openmm-field openmm-field--select"
						__nextHasNoMarginBottom
						label={ __(
							'Let anyone through who can',
							'open-maintenance-mode'
						) }
						value={ access.bypass_cap }
						options={ Object.entries( adminData.capabilities ).map(
							( [ value, label ] ) => ( { label, value } )
						) }
						onChange={ ( bypass_cap ) => set( { bypass_cap } ) }
					/>

					<fieldset className="openmm-fieldset">
						<legend>
							{ __( 'Or by role', 'open-maintenance-mode' ) }
						</legend>

						{ Object.entries( adminData.roles ).map(
							( [ slug, label ] ) => (
								<CheckboxControl
									className="openmm-field openmm-field--checkbox"
									__nextHasNoMarginBottom
									key={ slug }
									label={ label }
									checked={ (
										access.bypass_roles || []
									).includes( slug ) }
									onChange={ ( checked ) => {
										const roles = new Set(
											access.bypass_roles || []
										);

										if ( checked ) {
											roles.add( slug );
										} else {
											roles.delete( slug );
										}

										set( {
											bypass_roles: Array.from( roles ),
										} );
									} }
								/>
							)
						) }
					</fieldset>
				</CardBody>
			</Card>

			<Card className="openmm-panel-section">
				<CardBody>
					<h3>{ __( 'IP addresses', 'open-maintenance-mode' ) }</h3>

					<FormTokenField
						className="openmm-field openmm-field--tokens"
						__nextHasNoMarginBottom
						label={ __(
							'Always allow these addresses',
							'open-maintenance-mode'
						) }
						value={ access.allow_ips }
						// FormTokenField hands back either a plain string or a
						// { value, title } token, depending on how the entry was
						// made. The setting is a list of strings, so normalise
						// rather than storing an object the sanitiser would drop.
						onChange={ ( tokens ) =>
							set( {
								allow_ips: tokens.map( ( entry ) =>
									typeof entry === 'string'
										? entry
										: entry.value
								),
							} )
						}
						placeholder="203.0.113.5"
					/>

					<p>
						{ __(
							'Plain addresses or CIDR ranges such as 192.168.1.0/24. Only the connecting address is checked; proxy headers are ignored because they can be forged.',
							'open-maintenance-mode'
						) }
					</p>
				</CardBody>
			</Card>

			<Card className="openmm-panel-section">
				<CardBody>
					<h3>
						{ __( 'Secret preview link', 'open-maintenance-mode' ) }
					</h3>
					<p>
						{ __(
							'Share this with anyone who needs to see the site without an account. Opening it once grants access for 30 days on that browser.',
							'open-maintenance-mode'
						) }
					</p>

					{ error && (
						<Notice
							status="error"
							onRemove={ () => setError( null ) }
						>
							{ error }
						</Notice>
					) }

					{ token && (
						<>
							<Notice status="warning" isDismissible={ false }>
								{ __(
									'Copy this now. It is shown once and cannot be retrieved later.',
									'open-maintenance-mode'
								) }
							</Notice>
							<code className="openmm-token-value">
								{ token.url }
							</code>
							<Button variant="secondary" onClick={ copy }>
								{ copied
									? __( 'Copied', 'open-maintenance-mode' )
									: __(
											'Copy link',
											'open-maintenance-mode'
									  ) }
							</Button>{ ' ' }
						</>
					) }

					<Button
						variant="secondary"
						onClick={ rotate }
						disabled={ busy }
					>
						{ busy && <Spinner /> }
						{ hasToken
							? __(
									'Generate a new link',
									'open-maintenance-mode'
							  )
							: __( 'Generate a link', 'open-maintenance-mode' ) }
					</Button>

					{ hasToken && (
						<p>
							{ __(
								'A link already exists. Generating a new one immediately revokes the old one.',
								'open-maintenance-mode'
							) }
						</p>
					) }
				</CardBody>
			</Card>
		</div>
	);
}
