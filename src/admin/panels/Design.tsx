/**
 * Design tab.
 *
 * The canvas is the primary way to edit. "All settings" underneath holds the
 * same controls in ordinary form fields, so nothing is reachable only by
 * clicking a preview: keyboard and screen-reader users keep a plain path, and
 * settings with no visual anchor -- custom CSS -- still have a home.
 */

import {
	Notice,
	Panel,
	PanelBody,
	SelectControl,
	TextareaControl,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';

import DesignCanvas from '../canvas/DesignCanvas';
import { adminData } from '../constants';
import type { Design, PanelProps } from '../types';

export default function DesignPanel( { settings, updateBranch }: PanelProps ) {
	const design = settings.design;

	const set = ( value: Partial< Design > ) =>
		updateBranch( { branch: 'design', value } );

	return (
		<div className="openmm-panel">
			<DesignCanvas settings={ settings } updateBranch={ updateBranch } />

			<Panel className="openmm-all-settings">
				<PanelBody
					title={ __( 'All settings', 'open-maintenance-mode' ) }
					initialOpen={ false }
				>
					<div className="openmm-panel-section">
						<SelectControl
							className="openmm-field openmm-field--select"
							__nextHasNoMarginBottom
							label={ __(
								'Background type',
								'open-maintenance-mode'
							) }
							value={ design.bg_type }
							options={ [
								{
									label: __(
										'Photo',
										'open-maintenance-mode'
									),
									value: 'preset',
								},
								{
									label: __(
										'Solid colour',
										'open-maintenance-mode'
									),
									value: 'color',
								},
								{
									label: __(
										'Gradient',
										'open-maintenance-mode'
									),
									value: 'gradient',
								},
								{
									label: __(
										'Uploaded image',
										'open-maintenance-mode'
									),
									value: 'image',
								},
							] }
							onChange={ ( bg_type ) => set( { bg_type } ) }
						/>

						<SelectControl
							className="openmm-field openmm-field--select"
							__nextHasNoMarginBottom
							label={ __( 'Layout', 'open-maintenance-mode' ) }
							value={ design.layout }
							options={ [
								{
									label: __(
										'Centred',
										'open-maintenance-mode'
									),
									value: 'center',
								},
								{
									label: __(
										'Left aligned',
										'open-maintenance-mode'
									),
									value: 'split',
								},
							] }
							onChange={ ( layout ) => set( { layout } ) }
						/>
					</div>

					<div className="openmm-panel-section">
						{ adminData.canEditCss ? (
							<TextareaControl
								className="openmm-field openmm-field--textarea openmm-field--css"
								__nextHasNoMarginBottom
								label={ __(
									'Custom CSS',
									'open-maintenance-mode'
								) }
								help={ __(
									'Applied to the maintenance page only. Unbalanced braces are rejected on save.',
									'open-maintenance-mode'
								) }
								value={ design.custom_css || '' }
								onChange={ ( custom_css ) =>
									set( { custom_css } )
								}
								rows={ 8 }
							/>
						) : (
							<Notice status="info" isDismissible={ false }>
								{ __(
									'Custom CSS is only available to users who can edit CSS.',
									'open-maintenance-mode'
								) }
							</Notice>
						) }
					</div>
				</PanelBody>
			</Panel>
		</div>
	);
}
