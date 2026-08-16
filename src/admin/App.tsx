/**
 * Admin shell: tabs on the left, live preview on the right.
 */

import { useDispatch, useSelect } from '@wordpress/data';
import { store as coreStore, useEntityProp } from '@wordpress/core-data';
import { useCallback, useMemo, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
// Stable components only: __experimental / __unstable exports move between
// releases and Plugin Check flags them.
import {
	Button,
	Notice,
	Snackbar,
	Spinner,
	TabPanel,
} from '@wordpress/components';

import { OPTION, STATE_LABELS, adminData } from './constants';
import AboutLinks from './components/AboutLinks';
import LivePreview from './components/LivePreview';
import StatusPanel from './panels/Status';
import DesignPanel from './panels/Design';
import ContentPanel from './panels/Content';
import AccessPanel from './panels/Access';
import TargetingPanel from './panels/Targeting';
import SurfacesPanel from './panels/Surfaces';
import SubscribersPanel from './panels/Subscribers';
import { errorMessage } from './utils/errors';
import { withDefaults } from './utils/settings';
import type { LockState, Settings, UpdateBranch } from './types';

const TABS = [
	{ name: 'status', title: __( 'Status', 'open-maintenance-mode' ) },
	{ name: 'design', title: __( 'Design', 'open-maintenance-mode' ) },
	{ name: 'content', title: __( 'Content', 'open-maintenance-mode' ) },
	{ name: 'access', title: __( 'Access', 'open-maintenance-mode' ) },
	{ name: 'targeting', title: __( 'Targeting', 'open-maintenance-mode' ) },
	{
		name: 'surfaces',
		title: __( 'Surfaces & SEO', 'open-maintenance-mode' ),
	},
	{
		name: 'subscribers',
		title: __( 'Subscribers', 'open-maintenance-mode' ),
	},
];

/**
 * Derive the indicator state from the settings we already hold.
 *
 * The server is authoritative, but recomputing here keeps the badge honest
 * while there are unsaved changes rather than showing a stale answer.
 *
 * @param settings Current settings.
 * @return One of the STATE_LABELS keys.
 */
function deriveState( settings: Settings | undefined ): LockState {
	if ( ! settings?.enabled ) {
		return 'off';
	}

	if ( ! settings?.schedule?.enabled ) {
		return 'active';
	}

	const now = Date.now();
	const start = settings.schedule.start_utc
		? Date.parse( settings.schedule.start_utc )
		: null;
	const end = settings.schedule.end_utc
		? Date.parse( settings.schedule.end_utc )
		: null;

	if ( start && now < start ) {
		return 'scheduled';
	}

	if ( end && now >= end ) {
		return 'expired';
	}

	return 'active';
}

export default function App() {
	const [ notice, setNotice ] = useState< string | null >( null );
	const [ error, setError ] = useState< string | null >( null );

	// TabPanel renders its panels through a render prop and does not report the
	// active tab, so it is tracked here to decide whether the sidebar preview
	// would be a second copy of what the Design tab already shows.
	const [ tab, setTab ] = useState( TABS[ 0 ].name );
	const onCanvas = 'design' === tab;

	// useEntityProp returns [ value, setValue, fullValue ]; only the first two
	// are used here, and neither is typed by core-data.
	const [ stored, setSettings ] = useEntityProp( 'root', 'site', OPTION ) as [
		Partial< Settings > | undefined,
		( value: Settings ) => void,
		unknown,
	];

	// The entity hands back the option exactly as stored, which can be missing
	// whole branches. Completing it here is what lets every panel below read
	// `settings.content.countdown` without a guard of its own.
	const settings = useMemo(
		() =>
			undefined === stored
				? undefined
				: withDefaults( adminData.defaults, stored ),
		[ stored ]
	);
	const { saveEditedEntityRecord } = useDispatch( coreStore );

	const { isSaving, isDirty, hasLoaded } = useSelect(
		( select ) => {
			const store = select( coreStore );

			return {
				// The site entity is a singleton, so it has no record key --
				// "if requesting a global record (e.g. site settings), the key
				// can be omitted". core-data's types mark the key required
				// anyway, hence the undefined and the cast here and below.
				isSaving: store.isSavingEntityRecord(
					'root',
					'site',
					undefined as unknown as string
				),
				// Without this, an unsaved form and the server-rendered admin
				// notice can disagree with nothing on screen explaining why --
				// which reads as a bug even though both are correct.
				isDirty: store.hasEditsForEntityRecord(
					'root',
					'site',
					undefined as unknown as string
				),
				hasLoaded:
					store.hasFinishedResolution( 'getEntityRecord', [
						'root',
						'site',
						undefined as unknown as string,
					] ) || undefined !== settings,
			};
		},
		[ settings ]
	);

	/**
	 * Update one top-level branch of the settings object.
	 *
	 * Named rather than positional so a call site cannot silently swap the
	 * branch key and its value.
	 */
	const updateBranch = useCallback< UpdateBranch >(
		( { branch, value } ) => {
			if ( ! settings ) {
				return;
			}

			setSettings( {
				...settings,
				[ branch ]: { ...settings[ branch ], ...value },
			} );
		},
		[ settings, setSettings ]
	);

	const updateRoot = useCallback(
		( value: Partial< Settings > ) => {
			if ( ! settings ) {
				return;
			}

			setSettings( { ...settings, ...value } );
		},
		[ settings, setSettings ]
	);

	const save = useCallback( async () => {
		setError( null );

		try {
			await saveEditedEntityRecord(
				'root',
				'site',
				undefined as unknown as string
			);
			setNotice( __( 'Settings saved.', 'open-maintenance-mode' ) );
		} catch ( e ) {
			setError(
				errorMessage( e ) ||
					__(
						'Saving failed. Please try again.',
						'open-maintenance-mode'
					)
			);
		}
	}, [ saveEditedEntityRecord ] );

	const state = useMemo( () => deriveState( settings ), [ settings ] );

	if ( ! hasLoaded || undefined === settings ) {
		return (
			<div className="openmm-app">
				<Spinner />
			</div>
		);
	}

	const panelProps = { settings, updateBranch, updateRoot };

	return (
		<div className="openmm-app">
			<div className="openmm-header">
				<h1>{ __( 'Maintenance Mode', 'open-maintenance-mode' ) }</h1>
				<span className="openmm-header-status">
					<span
						className={ `openmm-dot is-${ state }` }
						aria-hidden="true"
					/>
					{ STATE_LABELS[ state ] }
					{ /* This badge reads the form, while the admin notice above
					     reads the database. Saying so is what stops a correct
					     difference between them looking like a fault. */ }
					{ isDirty && (
						<span className="openmm-badge-unsaved">
							{ __( 'unsaved', 'open-maintenance-mode' ) }
						</span>
					) }
				</span>
			</div>

			{ error && (
				<Notice status="error" onRemove={ () => setError( null ) }>
					{ error }
				</Notice>
			) }

			<div
				className={ `openmm-columns${
					onCanvas ? ' openmm-columns--wide' : ''
				}` }
			>
				<div className="openmm-main">
					<TabPanel
						className="openmm-tabs"
						tabs={ TABS }
						onSelect={ setTab }
					>
						{ ( active ) => {
							switch ( active.name ) {
								case 'status':
									return <StatusPanel { ...panelProps } />;
								case 'design':
									return <DesignPanel { ...panelProps } />;
								case 'content':
									return <ContentPanel { ...panelProps } />;
								case 'access':
									return <AccessPanel { ...panelProps } />;
								case 'targeting':
									return <TargetingPanel { ...panelProps } />;
								case 'surfaces':
									return <SurfacesPanel { ...panelProps } />;
								case 'subscribers':
									return (
										<SubscribersPanel { ...panelProps } />
									);
								default:
									return null;
							}
						} }
					</TabPanel>

					<div className="openmm-footer-bar">
						<Button
							variant="primary"
							onClick={ save }
							isBusy={ isSaving }
							disabled={ isSaving || ! isDirty }
						>
							{ isSaving
								? __( 'Saving…', 'open-maintenance-mode' )
								: __(
										'Save changes',
										'open-maintenance-mode'
								  ) }
						</Button>

						<span
							className="openmm-footer-state"
							role="status"
							aria-live="polite"
						>
							{ isDirty
								? __(
										'You have unsaved changes.',
										'open-maintenance-mode'
								  )
								: __(
										'Everything is saved.',
										'open-maintenance-mode'
								  ) }
						</span>

						<span className="openmm-footer-spacer" />
					</div>
				</div>

				{ /* The Design tab is itself a preview, and two live previews
					     on one screen is worse than one. */ }
				{ ! onCanvas && (
					<div className="openmm-preview">
						<LivePreview settings={ settings } />
					</div>
				) }
			</div>

			<AboutLinks />

			{ notice && (
				<Snackbar onRemove={ () => setNotice( null ) }>
					{ notice }
				</Snackbar>
			) }
		</div>
	);
}
