/**
 * Targeting tab: what exactly is locked.
 */

import {
	Card,
	CardBody,
	RadioControl,
	ToggleControl,
} from '@wordpress/components';
import { __, _n, sprintf } from '@wordpress/i18n';

import ContentPicker from '../components/ContentPicker';
import PatternList from '../components/PatternList';
import RuleTester from '../components/RuleTester';
import type {
	PanelProps,
	Targeting,
	TargetingRule,
	TargetingScope,
} from '../types';

/**
 * Describe the current configuration in a sentence.
 *
 * A rule list is easy to misread; a plain sentence is not.
 *
 * @param targeting Targeting settings.
 * @return Human readable summary.
 */
function summarise( targeting: Targeting ): string {
	const lockItems = targeting.lock?.items?.length || 0;
	const lockPatterns = targeting.lock?.patterns?.length || 0;
	const unlockItems = targeting.unlock?.items?.length || 0;
	const unlockPatterns = targeting.unlock?.patterns?.length || 0;

	const describe = ( items: number, patterns: number ) => {
		const parts = [];

		if ( items ) {
			parts.push(
				sprintf(
					/* translators: %d: number of pages or posts. */
					_n( '%d item', '%d items', items, 'open-maintenance-mode' ),
					items
				)
			);
		}

		if ( patterns ) {
			parts.push(
				sprintf(
					/* translators: %d: number of URL patterns. */
					_n(
						'%d URL pattern',
						'%d URL patterns',
						patterns,
						'open-maintenance-mode'
					),
					patterns
				)
			);
		}

		// The spaces live here rather than inside the translated string:
		// translations must not carry flanking whitespace, and joining on a
		// bare "and" would read "3 itemsand2 URL patterns".
		return parts.join( ` ${ __( 'and', 'open-maintenance-mode' ) } ` );
	};

	if ( 'entire_site' === targeting.scope ) {
		const exceptions = describe( unlockItems, unlockPatterns );

		return exceptions
			? sprintf(
					/* translators: %s: description of the exceptions. */
					__(
						'Locking the entire site, except %s.',
						'open-maintenance-mode'
					),
					exceptions
			  )
			: __( 'Locking the entire site.', 'open-maintenance-mode' );
	}

	const locked = describe( lockItems, lockPatterns );

	return locked
		? sprintf(
				/* translators: %s: description of the locked content. */
				__(
					'Locking only %s. Everything else stays public.',
					'open-maintenance-mode'
				),
				locked
		  )
		: __(
				'Nothing is selected, so nothing will be locked.',
				'open-maintenance-mode'
		  );
}

export default function TargetingPanel( {
	settings,
	updateBranch,
}: PanelProps ) {
	const targeting = settings.targeting;
	const isWholeSite = 'entire_site' === targeting.scope;

	const set = ( value: Partial< Targeting > ) =>
		updateBranch( { branch: 'targeting', value } );

	// 'lock' and 'unlock' are the only branches shaped as a rule set, so naming
	// them here keeps a typo from silently creating a third one.
	const setSet = (
		which: 'lock' | 'unlock',
		value: Partial< TargetingRule >
	) => set( { [ which ]: { ...targeting[ which ], ...value } } );

	return (
		<div className="openmm-panel">
			<div className="openmm-summary">{ summarise( targeting ) }</div>

			<div className="openmm-panel-section">
				<RadioControl
					className="openmm-field openmm-field--radio"
					label={ __(
						'What should be locked?',
						'open-maintenance-mode'
					) }
					selected={ targeting.scope }
					options={ [
						{
							label: __(
								'The entire site, with exceptions',
								'open-maintenance-mode'
							),
							value: 'entire_site',
						},
						{
							label: __(
								'Only the content I select',
								'open-maintenance-mode'
							),
							value: 'selected_only',
						},
					] }
					// RadioControl is typed as returning a bare string; the two
					// options above are the whole TargetingScope union.
					onChange={ ( scope ) =>
						set( { scope: scope as TargetingScope } )
					}
				/>
			</div>

			{ /* The lists relabel themselves with the scope, so there is never an
			     ambiguous "is this the blocklist or the allowlist?" moment. */ }
			{ isWholeSite ? (
				<Card className="openmm-panel-section">
					<CardBody>
						<h3>
							{ __(
								'Keep these public',
								'open-maintenance-mode'
							) }
						</h3>
						<p>
							{ __(
								'Anything listed here stays reachable while the rest of the site is locked.',
								'open-maintenance-mode'
							) }
						</p>

						<ContentPicker
							label={ __(
								'Search for a page or post',
								'open-maintenance-mode'
							) }
							items={ targeting.unlock?.items || [] }
							onChange={ ( items ) =>
								setSet( 'unlock', { items } )
							}
						/>

						<PatternList
							label={ __(
								'Or add a URL pattern',
								'open-maintenance-mode'
							) }
							patterns={ targeting.unlock?.patterns || [] }
							onChange={ ( patterns ) =>
								setSet( 'unlock', { patterns } )
							}
						/>
					</CardBody>
				</Card>
			) : (
				<Card className="openmm-panel-section">
					<CardBody>
						<h3>{ __( 'Lock these', 'open-maintenance-mode' ) }</h3>
						<p>
							{ __(
								'Only what you list here is locked. Everything else stays public.',
								'open-maintenance-mode'
							) }
						</p>

						<ContentPicker
							label={ __(
								'Search for a page or post',
								'open-maintenance-mode'
							) }
							items={ targeting.lock?.items || [] }
							onChange={ ( items ) =>
								setSet( 'lock', { items } )
							}
						/>

						<PatternList
							label={ __(
								'Or add a URL pattern',
								'open-maintenance-mode'
							) }
							patterns={ targeting.lock?.patterns || [] }
							onChange={ ( patterns ) =>
								setSet( 'lock', { patterns } )
							}
						/>

						<h3>
							{ __(
								'Always keep public',
								'open-maintenance-mode'
							) }
						</h3>
						<p>
							{ __(
								'Exceptions win over everything above.',
								'open-maintenance-mode'
							) }
						</p>

						<PatternList
							label={ __(
								'Exception patterns',
								'open-maintenance-mode'
							) }
							patterns={ targeting.unlock?.patterns || [] }
							onChange={ ( patterns ) =>
								setSet( 'unlock', { patterns } )
							}
						/>
					</CardBody>
				</Card>
			) }

			<Card className="openmm-panel-section">
				<CardBody>
					<h3>
						{ __(
							'Pages without a single address',
							'open-maintenance-mode'
						) }
					</h3>
					<p>
						{ __(
							'Search results and archives have no page to select, so they get their own switches.',
							'open-maintenance-mode'
						) }
					</p>

					<ToggleControl
						className="openmm-field openmm-field--toggle"
						__nextHasNoMarginBottom
						label={ __(
							'Lock the front page',
							'open-maintenance-mode'
						) }
						checked={ !! targeting.lock_front_page }
						onChange={ ( lock_front_page ) =>
							set( { lock_front_page } )
						}
					/>

					<ToggleControl
						className="openmm-field openmm-field--toggle"
						__nextHasNoMarginBottom
						label={ __(
							'Lock search results and archives',
							'open-maintenance-mode'
						) }
						checked={ !! targeting.lock_search_and_archives }
						onChange={ ( lock_search_and_archives ) =>
							set( { lock_search_and_archives } )
						}
					/>
				</CardBody>
			</Card>

			<Card className="openmm-panel-section">
				<CardBody>
					<h3>
						{ __( 'Check your rules', 'open-maintenance-mode' ) }
					</h3>
					<p>
						{ __(
							'The test runs your saved rules through the same code that handles real visitors, so save your changes first.',
							'open-maintenance-mode'
						) }
					</p>
					<RuleTester />
				</CardBody>
			</Card>
		</div>
	);
}
