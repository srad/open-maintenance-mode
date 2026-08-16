/**
 * A repeater of URL patterns with wildcard support.
 */

import { Button, Notice, TextControl } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Explain why a pattern will not be accepted, or null when it is fine.
 *
 * Mirrors OpenMM\Targeting::normalize_pattern() so the user finds out here rather
 * than by noticing the rule silently vanished after saving.
 *
 * @param {string} pattern Candidate pattern.
 * @return {?string} Message, or null.
 */
function validate( pattern: string ): string | null {
	const trimmed = pattern.trim();

	if ( '' === trimmed ) {
		return null;
	}

	if ( '*' === trimmed ) {
		return __(
			'A lone * would match your whole site. Use the scope setting for that instead.',
			'open-maintenance-mode'
		);
	}

	if ( /[<>"']/.test( trimmed ) ) {
		return __(
			'Remove quotes and angle brackets.',
			'open-maintenance-mode'
		);
	}

	if ( ! trimmed.startsWith( '/' ) && ! trimmed.startsWith( '*' ) ) {
		return __(
			'Patterns normally start with / — this one will be treated as though it does.',
			'open-maintenance-mode'
		);
	}

	return null;
}

export interface PatternListProps {
	label: string;
	/** Optional guidance shown under the field. */
	help?: string;
	patterns: string[];
	onChange: ( patterns: string[] ) => void;
}

export default function PatternList( {
	label,
	help,
	patterns,
	onChange,
}: PatternListProps ) {
	const [ draft, setDraft ] = useState( '' );

	const draftError = validate( draft );

	const add = () => {
		const trimmed = draft.trim();

		if (
			'' === trimmed ||
			'*' === trimmed ||
			patterns.includes( trimmed )
		) {
			return;
		}

		onChange( [ ...patterns, trimmed ] );
		setDraft( '' );
	};

	return (
		<div className="openmm-pattern-list">
			<TextControl
				className="openmm-field openmm-field--text"
				__nextHasNoMarginBottom
				label={ label }
				help={
					help ||
					__(
						'Use * as a wildcard. It matches across slashes, so /shop/* also covers /shop/a/b.',
						'open-maintenance-mode'
					)
				}
				value={ draft }
				placeholder="/shop/*"
				onChange={ setDraft }
				onKeyDown={ ( event ) => {
					if ( 'Enter' === event.key ) {
						event.preventDefault();
						add();
					}
				} }
			/>

			{ draftError && (
				<Notice status="warning" isDismissible={ false }>
					{ draftError }
				</Notice>
			) }

			<Button
				variant="secondary"
				onClick={ add }
				disabled={ '' === draft.trim() }
			>
				{ __( 'Add pattern', 'open-maintenance-mode' ) }
			</Button>

			{ patterns.length > 0 && (
				<ul className="openmm-chip-list">
					{ patterns.map( ( pattern ) => (
						<li className="openmm-chip" key={ pattern }>
							<span className="openmm-chip-main">
								<code>{ pattern }</code>
							</span>
							<Button
								isDestructive
								variant="tertiary"
								onClick={ () =>
									onChange(
										patterns.filter(
											( entry ) => entry !== pattern
										)
									)
								}
							>
								{ __( 'Remove', 'open-maintenance-mode' ) }
							</Button>
						</li>
					) ) }
				</ul>
			) }
		</div>
	);
}
