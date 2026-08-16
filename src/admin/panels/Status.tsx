/**
 * Status tab: the main switch, mode, schedule and config export/import.
 */

import {
	Button,
	Card,
	CardBody,
	Notice,
	RadioControl,
	TextControl,
	ToggleControl,
} from '@wordpress/components';
import { useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import type { ChangeEvent } from 'react';

import { MODES, adminData } from '../constants';
import { toLocalInput, toUtcString } from '../utils/datetime';
import type { Mode, PanelProps, Settings } from '../types';

interface StatusPanelProps extends PanelProps {
	/**
	 * Replace top-level keys wholesale.
	 *
	 * Only the settings import uses this: it arrives with a whole object rather
	 * than one branch, so `updateBranch` cannot express it.
	 */
	updateRoot: ( value: Partial< Settings > ) => void;
}

export default function StatusPanel( {
	settings,
	updateBranch,
	updateRoot,
}: StatusPanelProps ) {
	const [ importError, setImportError ] = useState< string | null >( null );
	const fileRef = useRef< HTMLInputElement | null >( null );

	const schedule = settings.schedule;

	/**
	 * Download the current configuration so it can move between environments.
	 */
	const exportSettings = () => {
		const blob = new Blob( [ JSON.stringify( settings, null, 2 ) ], {
			type: 'application/json',
		} );

		const url = URL.createObjectURL( blob );
		const link = document.createElement( 'a' );

		link.href = url;
		link.download = 'open-maintenance-mode-settings.json';
		document.body.appendChild( link );
		link.click();
		document.body.removeChild( link );
		URL.revokeObjectURL( url );
	};

	const importSettings = ( event: ChangeEvent< HTMLInputElement > ) => {
		const file = event.target.files?.[ 0 ];

		if ( ! file ) {
			return;
		}

		setImportError( null );

		const reader = new window.FileReader();

		reader.onload = () => {
			try {
				const parsed = JSON.parse( String( reader.result ) );

				if ( ! parsed || typeof parsed !== 'object' ) {
					throw new Error( 'not an object' );
				}

				// The server sanitises everything again on save, so a malformed
				// file cannot do damage; this check is only about a useful error.
				updateRoot( parsed );
			} catch ( e ) {
				setImportError(
					__(
						'That file could not be read as settings JSON.',
						'open-maintenance-mode'
					)
				);
			}
		};

		reader.readAsText( file );
		event.target.value = '';
	};

	return (
		<div className="openmm-panel">
			<div className="openmm-panel-section">
				<ToggleControl
					className="openmm-field openmm-field--toggle"
					__nextHasNoMarginBottom
					label={ __(
						'Enable maintenance mode',
						'open-maintenance-mode'
					) }
					help={ __(
						'While this is on, visitors see your page instead of the site.',
						'open-maintenance-mode'
					) }
					checked={ !! settings.enabled }
					onChange={ ( enabled ) => updateRoot( { enabled } ) }
				/>
			</div>

			<div className="openmm-panel-section">
				<RadioControl
					className="openmm-field openmm-field--radio"
					label={ __( 'Mode', 'open-maintenance-mode' ) }
					selected={ settings.mode }
					options={ MODES.map( ( mode ) => ( {
						label: `${ mode.label } — ${ mode.hint }`,
						value: mode.value,
					} ) ) }
					// RadioControl is typed as returning a bare string. The
					// options come from MODES, whose values are the Mode union,
					// so the value can only be one of them.
					onChange={ ( mode ) =>
						updateRoot( { mode: mode as Mode } )
					}
				/>
			</div>

			<Card className="openmm-panel-section">
				<CardBody>
					<ToggleControl
						className="openmm-field openmm-field--toggle"
						__nextHasNoMarginBottom
						label={ __(
							'Schedule a window',
							'open-maintenance-mode'
						) }
						help={ sprintf(
							/* translators: %s: site timezone name. */
							__(
								'Times are in your site timezone (%s). The lock turns itself on and off.',
								'open-maintenance-mode'
							),
							adminData.timezone
						) }
						checked={ !! schedule.enabled }
						onChange={ ( enabled ) =>
							updateBranch( {
								branch: 'schedule',
								value: { enabled },
							} )
						}
					/>

					{ schedule.enabled && (
						<div
							className="openmm-field-row"
							style={ { marginTop: 16 } }
						>
							<TextControl
								className="openmm-field openmm-field--text"
								__nextHasNoMarginBottom
								type="datetime-local"
								label={ __( 'Start', 'open-maintenance-mode' ) }
								value={ toLocalInput( schedule.start_utc ) }
								onChange={ ( value ) =>
									updateBranch( {
										branch: 'schedule',
										value: {
											start_utc: toUtcString( value ),
										},
									} )
								}
							/>
							<TextControl
								className="openmm-field openmm-field--text"
								__nextHasNoMarginBottom
								type="datetime-local"
								label={ __( 'End', 'open-maintenance-mode' ) }
								value={ toLocalInput( schedule.end_utc ) }
								onChange={ ( value ) =>
									updateBranch( {
										branch: 'schedule',
										value: {
											end_utc: toUtcString( value ),
										},
									} )
								}
							/>
						</div>
					) }
				</CardBody>
			</Card>

			<Card className="openmm-panel-section">
				<CardBody>
					<h3>
						{ __(
							'Move this configuration',
							'open-maintenance-mode'
						) }
					</h3>
					<p>
						{ __(
							'Export your settings as JSON to copy them to another site, then import the file there.',
							'open-maintenance-mode'
						) }
					</p>
					{ importError && (
						<Notice
							status="error"
							onRemove={ () => setImportError( null ) }
						>
							{ importError }
						</Notice>
					) }
					{ /* A pair, so they sit on one row. The bare {' '} that used
					     to separate them did nothing inside a flex column. */ }
					<div className="openmm-button-row">
						<Button variant="secondary" onClick={ exportSettings }>
							{ __( 'Export settings', 'open-maintenance-mode' ) }
						</Button>
						<Button
							variant="secondary"
							onClick={ () => fileRef.current?.click() }
						>
							{ __( 'Import settings', 'open-maintenance-mode' ) }
						</Button>
					</div>
					<input
						ref={ fileRef }
						type="file"
						accept="application/json,.json"
						onChange={ importSettings }
						style={ { display: 'none' } }
					/>
					<p>
						{ __(
							'Imported settings are applied to the form; nothing is stored until you save.',
							'open-maintenance-mode'
						) }
					</p>
				</CardBody>
			</Card>

			<Card className="openmm-panel-section">
				<CardBody>
					<h3>{ __( 'Locked out?', 'open-maintenance-mode' ) }</h3>
					<p>
						{ __(
							'Add this line to wp-config.php to switch the lock off no matter what is configured here:',
							'open-maintenance-mode'
						) }
					</p>
					<code className="openmm-token-value">
						define( &apos;OPENMM_DISABLE&apos;, true );
					</code>
				</CardBody>
			</Card>
		</div>
	);
}
