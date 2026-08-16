/**
 * Custom CSS editor.
 *
 * The one setting on this tab with nothing to click in the preview, which is
 * exactly why the tool rail lists it: otherwise it would be reachable only from
 * "All settings" and most people would never find it.
 */

import { Notice, TextareaControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';

import { adminData } from '../../constants';
import type { DesignEditorProps } from '../../types';

export default function CssEditor( { design, set }: DesignEditorProps ) {
	if ( ! adminData.canEditCss ) {
		return (
			<div className="openmm-editor">
				<Notice status="info" isDismissible={ false }>
					{ __(
						'Custom CSS is only available to users who can edit CSS.',
						'open-maintenance-mode'
					) }
				</Notice>
			</div>
		);
	}

	return (
		<div className="openmm-editor">
			<TextareaControl
				className="openmm-field openmm-field--textarea openmm-field--css"
				__nextHasNoMarginBottom
				label={ __( 'Custom CSS', 'open-maintenance-mode' ) }
				help={ __(
					'Applied to the maintenance page only. Unbalanced braces and unclosed comments are rejected when you save, rather than being stripped out silently.',
					'open-maintenance-mode'
				) }
				value={ design.custom_css || '' }
				onChange={ ( custom_css ) => set( { custom_css } ) }
				rows={ 10 }
			/>

			<p className="openmm-hint">
				{ __(
					'The preview does not apply custom CSS until you save, because it is rendered on the server.',
					'open-maintenance-mode'
				) }
			</p>
		</div>
	);
}
