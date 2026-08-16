/**
 * Colour editor.
 *
 * Three compact swatches that open a picker on demand, rather than three full
 * ColorPicker widgets sitting side by side -- each of those is a saturation
 * square, a hue slider and a hex field, and three at once is a wall.
 */

import { Button, ColorPicker, Dropdown, Notice } from '@wordpress/components';
import { __, sprintf } from '@wordpress/i18n';

import { adminData } from '../../constants';
import { contrastRatio } from '../../utils/contrast';
import type { DesignEditorProps } from '../../types';

/**
 * Body text over a photograph is always light.
 *
 * This looks like it should depend on whether the photo is pale or dark, and an
 * earlier version did exactly that. It was wrong: a dark overlay is composited
 * over every photo, so even the palest one ends up dark behind the text.
 * Measured against the shipped files, dark text scores 2.4-2.8:1 on the pale
 * photos -- far below the 4.5:1 the contrast warning enforces. What actually
 * varies per photo is how much overlay it needs, which is what `minOverlay`
 * carries.
 */
const TEXT_OVER_PHOTO = '#f8fafc';

/**
 * A labelled colour swatch that opens a picker.
 *
 * @param {Object}   props
 * @param {string}   props.label    Field label.
 * @param {string}   props.value    Current hex colour.
 * @param {Function} props.onChange Called with a new hex colour.
 * @return {JSX.Element} The control.
 */
interface SwatchProps {
	label: string;
	value: string;
	onChange: ( value: string ) => void;
}

function Swatch( { label, value, onChange }: SwatchProps ) {
	return (
		<Dropdown
			className="openmm-swatch-field"
			contentClassName="openmm-swatch-popover"
			popoverProps={ { placement: 'bottom-start' } }
			renderToggle={ ( { isOpen, onToggle } ) => (
				<Button
					variant="secondary"
					onClick={ onToggle }
					aria-expanded={ isOpen }
					className="openmm-swatch-button"
				>
					<span
						className="openmm-swatch"
						style={ { background: value } }
					/>
					<span className="openmm-swatch-text">
						<span className="openmm-swatch-label">{ label }</span>
						<span className="openmm-swatch-value">{ value }</span>
					</span>
				</Button>
			) }
			renderContent={ () => (
				<ColorPicker
					color={ value }
					onChange={ onChange }
					enableAlpha={ false }
					copyFormat="hex"
				/>
			) }
		/>
	);
}

export default function ColorEditor( { design, set }: DesignEditorProps ) {
	const preset =
		'preset' === design.bg_type
			? ( adminData.backgrounds || [] ).find(
					( item ) => item.slug === design.bg_preset
			  )
			: null;

	const ratio = contrastRatio( design.text_color, design.bg_color );
	const overPhoto = 'image' === design.bg_type || 'preset' === design.bg_type;
	const lowContrast = ! overPhoto && ratio > 0 && ratio < 4.5;

	// Raising the overlay is part of matching a photo, not a separate step: a
	// pale photo needs more darkening before light text is legible on it, and
	// the measured minimum travels with the preset.
	const needsMoreOverlay =
		preset && ( design.overlay || 0 ) < ( preset.minOverlay || 0 );

	const matchPhoto = () => {
		if ( ! preset ) {
			return;
		}

		set( {
			accent_color: preset.accent,
			text_color: TEXT_OVER_PHOTO,
			overlay: Math.max( design.overlay || 0, preset.minOverlay || 0 ),
		} );
	};

	return (
		<div className="openmm-editor">
			<div className="openmm-swatch-row">
				<Swatch
					label={ __( 'Text', 'open-maintenance-mode' ) }
					value={ design.text_color }
					onChange={ ( text_color ) => set( { text_color } ) }
				/>
				<Swatch
					label={ __( 'Accent', 'open-maintenance-mode' ) }
					value={ design.accent_color }
					onChange={ ( accent_color ) => set( { accent_color } ) }
				/>
				<Swatch
					label={ __( 'Background', 'open-maintenance-mode' ) }
					value={ design.bg_color }
					onChange={ ( bg_color ) => set( { bg_color } ) }
				/>
			</div>

			{ preset && (
				<div className="openmm-match">
					<Button variant="tertiary" onClick={ matchPhoto }>
						{ __( 'Match photo', 'open-maintenance-mode' ) }
					</Button>
					<span
						className="openmm-swatch openmm-swatch--sm"
						style={ { background: preset.accent } }
					/>
					<span className="openmm-hint">
						{ __(
							'Takes the accent colour from the photo and darkens it enough to keep the text readable.',
							'open-maintenance-mode'
						) }
					</span>
				</div>
			) }

			{ /* A ratio against the flat background colour says nothing once a
			     photo is on top, so over a photo the meaningful warning is that
			     the photo is not darkened enough for the text to survive it. */ }
			{ needsMoreOverlay && (
				<Notice status="warning" isDismissible={ false }>
					{ sprintf(
						/* translators: %d: darkening percentage. */
						__(
							'This photo needs about %d%% darkening before light text is comfortably readable on it. Use Match photo, or raise Darken in the background editor.',
							'open-maintenance-mode'
						),
						preset.minOverlay
					) }
				</Notice>
			) }

			{ lowContrast && (
				<Notice status="warning" isDismissible={ false }>
					{ __(
						'Your text and background colours have low contrast. Some visitors will not be able to read this page.',
						'open-maintenance-mode'
					) }{ ' ' }
					{ `(${ ratio.toFixed( 2 ) }:1, ` }
					{ __( 'aim for at least 4.5:1', 'open-maintenance-mode' ) }
					{ ')' }
				</Notice>
			) }
		</div>
	);
}
