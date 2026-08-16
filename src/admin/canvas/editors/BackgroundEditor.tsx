/**
 * Background editor: one gallery for every kind of background.
 *
 * There is no type dropdown. Photos, a solid colour, a gradient and your own
 * upload are all tiles in the same grid, so choosing what the page looks like is
 * a single decision made by looking rather than by reading a select.
 */

import {
	Button,
	ColorPicker,
	Dropdown,
	RangeControl,
	TextareaControl,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import type { ReactNode } from 'react';

// The typed seam over media-utils. MediaUploadCheck is skipped deliberately: it
// gates on an async REST probe that never resolves here. The capability comes
// from PHP, where it is known synchronously.
import { MediaUpload } from '../../components/MediaUpload';
import { adminData } from '../../constants';
import type { DesignEditorProps } from '../../types';

/**
 * One gallery tile.
 *
 * @param {Object}      props
 * @param {boolean}     props.checked  Whether this tile is the current choice.
 * @param {string}      props.label    Tile caption.
 * @param {Function}    props.onSelect Called when the tile is chosen.
 * @param {JSX.Element} props.children Tile face.
 * @return {JSX.Element} The tile.
 */
interface TileProps {
	checked: boolean;
	label: string;
	onSelect: () => void;
	children?: ReactNode;
}

function Tile( { checked, label, onSelect, children }: TileProps ) {
	return (
		<button
			type="button"
			role="radio"
			aria-checked={ checked }
			className={ `openmm-tile${ checked ? ' is-checked' : '' }` }
			onClick={ onSelect }
		>
			<span className="openmm-tile__face">{ children }</span>
			<span className="openmm-tile__label">{ label }</span>
		</button>
	);
}

export default function BackgroundEditor( { design, set }: DesignEditorProps ) {
	const presets = adminData.backgrounds || [];
	const type = design.bg_type;

	// Blur and overlay only mean something over a photograph. Showing them for
	// a flat colour is how the old tab ended up confusing.
	const overImage = 'preset' === type || 'image' === type;

	return (
		<div className="openmm-editor">
			<div
				className="openmm-gallery"
				role="radiogroup"
				aria-label={ __( 'Background', 'open-maintenance-mode' ) }
			>
				{ presets.map( ( preset ) => (
					<Tile
						key={ preset.slug }
						label={ preset.label }
						checked={
							'preset' === type &&
							design.bg_preset === preset.slug
						}
						onSelect={ () =>
							set( { bg_type: 'preset', bg_preset: preset.slug } )
						}
					>
						<img src={ preset.url } alt="" loading="lazy" />
					</Tile>
				) ) }

				<Tile
					label={ __( 'Solid colour', 'open-maintenance-mode' ) }
					checked={ 'color' === type }
					onSelect={ () => set( { bg_type: 'color' } ) }
				>
					<span
						className="openmm-tile__swatch"
						style={ { background: design.bg_color } }
					/>
				</Tile>

				<Tile
					label={ __( 'Gradient', 'open-maintenance-mode' ) }
					checked={ 'gradient' === type }
					onSelect={ () => set( { bg_type: 'gradient' } ) }
				>
					<span
						className="openmm-tile__swatch"
						style={ { background: design.bg_gradient } }
					/>
				</Tile>

				{ adminData.canUpload && (
					<MediaUpload
						allowedTypes={ [ 'image' ] }
						value={ design.bg_image_id || 0 }
						onSelect={ ( media ) =>
							set( {
								bg_type: 'image',
								bg_image_id: media?.id || 0,
							} )
						}
						render={ ( { open } ) => (
							<Tile
								label={ __(
									'Upload your own',
									'open-maintenance-mode'
								) }
								checked={ 'image' === type }
								onSelect={ open }
							>
								<span className="openmm-tile__upload">+</span>
							</Tile>
						) }
					/>
				) }
			</div>

			{ 'color' === type && (
				<Dropdown
					className="openmm-swatch-field"
					contentClassName="openmm-swatch-popover"
					popoverProps={ { placement: 'bottom-start' } }
					renderToggle={ ( { isOpen, onToggle } ) => (
						<Button
							variant="secondary"
							onClick={ onToggle }
							aria-expanded={ isOpen }
						>
							<span
								className="openmm-swatch"
								style={ { background: design.bg_color } }
							/>
							{ __(
								'Background colour',
								'open-maintenance-mode'
							) }
						</Button>
					) }
					renderContent={ () => (
						<ColorPicker
							color={ design.bg_color }
							onChange={ ( bg_color ) => set( { bg_color } ) }
							enableAlpha={ false }
							copyFormat="hex"
						/>
					) }
				/>
			) }

			{ 'gradient' === type && (
				<TextareaControl
					className="openmm-field openmm-field--textarea"
					__nextHasNoMarginBottom
					label={ __( 'Gradient CSS', 'open-maintenance-mode' ) }
					help={ __(
						'Any CSS gradient value, for example: linear-gradient(135deg, #0f172a, #1e293b)',
						'open-maintenance-mode'
					) }
					value={ design.bg_gradient || '' }
					onChange={ ( bg_gradient ) => set( { bg_gradient } ) }
					rows={ 2 }
				/>
			) }

			{ overImage && (
				<div className="openmm-field-row">
					<RangeControl
						className="openmm-field openmm-field--range"
						__nextHasNoMarginBottom
						label={ __( 'Blur', 'open-maintenance-mode' ) }
						value={ design.blur || 0 }
						onChange={ ( blur ) => set( { blur } ) }
						min={ 0 }
						max={ 30 }
					/>
					<RangeControl
						className="openmm-field openmm-field--range"
						__nextHasNoMarginBottom
						label={ __( 'Darken', 'open-maintenance-mode' ) }
						help={ __(
							'Keeps text readable over a busy photo.',
							'open-maintenance-mode'
						) }
						value={ design.overlay || 0 }
						onChange={ ( overlay ) => set( { overlay } ) }
						min={ 0 }
						max={ 100 }
					/>
				</div>
			) }

			{ 'preset' === type && (
				<p className="openmm-hint">
					{ __(
						'These photos are public domain and ship with the plugin, so nothing loads from another server.',
						'open-maintenance-mode'
					) }
				</p>
			) }
		</div>
	);
}
