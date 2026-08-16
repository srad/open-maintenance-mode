/**
 * The tool rail beside the preview.
 *
 * Every modification the Design tab offers is listed here, visible at all times.
 * The previous version revealed controls on hover inside the preview, which
 * meant a first-time visitor could look at the screen and see nothing they could
 * change. A standing list costs a strip of width and removes that problem
 * entirely.
 */

import { Button } from '@wordpress/components';
import { __ } from '@wordpress/i18n';

import type { BackgroundPreset, Design, PreviewWidth, ToolId } from '../types';

/**
 * One entry in the tool rail.
 *
 * `summary` reads the current settings so each row states what it is set to
 * right now -- the rail doubles as a summary of the design, not just a menu.
 * It takes the preset list as well, because the background tool reports the
 * *name* of the chosen photo, which only the list knows.
 */
export interface Tool {
	id: ToolId;
	icon: string;
	label: () => string;
	summary: ( design: Design, backgrounds?: BackgroundPreset[] ) => string;
}

export const TOOLS: Tool[] = [
	{
		id: 'background',
		icon: 'format-image',
		label: () => __( 'Background', 'open-maintenance-mode' ),
		summary: ( design, backgrounds ) => {
			if ( 'preset' === design.bg_type ) {
				const preset = ( backgrounds || [] ).find(
					( item ) => item.slug === design.bg_preset
				);

				return preset
					? preset.label
					: __( 'Photo', 'open-maintenance-mode' );
			}

			if ( 'gradient' === design.bg_type ) {
				return __( 'Gradient', 'open-maintenance-mode' );
			}

			if ( 'image' === design.bg_type ) {
				return __( 'Your image', 'open-maintenance-mode' );
			}

			return design.bg_color;
		},
	},
	{
		id: 'colors',
		icon: 'art',
		label: () => __( 'Colours', 'open-maintenance-mode' ),
		summary: ( design ) => design.accent_color,
	},
	{
		id: 'layout',
		icon: 'align-center',
		label: () => __( 'Layout', 'open-maintenance-mode' ),
		summary: ( design ) =>
			'split' === design.layout
				? __( 'Left aligned', 'open-maintenance-mode' )
				: __( 'Centred', 'open-maintenance-mode' ),
	},
	{
		id: 'css',
		icon: 'editor-code',
		label: () => __( 'Custom CSS', 'open-maintenance-mode' ),
		summary: ( design ) =>
			design.custom_css?.trim()
				? __( 'In use', 'open-maintenance-mode' )
				: __( 'None', 'open-maintenance-mode' ),
	},
];

/**
 * A swatch shown beside a tool, when the setting has a colour to show.
 *
 */
function ToolSwatch( { design, id }: { design: Design; id: ToolId } ) {
	if ( 'colors' === id ) {
		return (
			<span
				className="openmm-tool__swatch"
				style={ { background: design.accent_color } }
			/>
		);
	}

	if ( 'background' === id && 'color' === design.bg_type ) {
		return (
			<span
				className="openmm-tool__swatch"
				style={ { background: design.bg_color } }
			/>
		);
	}

	if ( 'background' === id && 'gradient' === design.bg_type ) {
		return (
			<span
				className="openmm-tool__swatch"
				style={ { background: design.bg_gradient } }
			/>
		);
	}

	return null;
}

export interface CanvasToolsProps {
	design: Design;
	backgrounds: BackgroundPreset[];
	/** Tool whose editor is open, if any. */
	active: ToolId | null;
	onSelect: ( id: ToolId ) => void;
	width: PreviewWidth;
	onWidth: ( width: PreviewWidth ) => void;
}

export default function CanvasTools( {
	design,
	backgrounds,
	active,
	onSelect,
	width,
	onWidth,
}: CanvasToolsProps ) {
	return (
		<div
			className="openmm-tools"
			role="toolbar"
			aria-orientation="vertical"
			aria-label={ __( 'Design tools', 'open-maintenance-mode' ) }
		>
			<p className="openmm-tools__heading">
				{ __( 'Edit', 'open-maintenance-mode' ) }
			</p>

			{ TOOLS.map( ( tool ) => {
				const isActive = active === tool.id;

				return (
					<button
						key={ tool.id }
						type="button"
						className={ `openmm-tool${
							isActive ? ' is-active' : ''
						}` }
						aria-pressed={ isActive }
						onClick={ () => onSelect( tool.id ) }
					>
						<span
							className={ `dashicons dashicons-${ tool.icon }` }
							aria-hidden="true"
						/>
						<span className="openmm-tool__text">
							<span className="openmm-tool__label">
								{ tool.label() }
							</span>
							<span className="openmm-tool__summary">
								{ tool.summary( design, backgrounds ) }
							</span>
						</span>
						<ToolSwatch design={ design } id={ tool.id } />
					</button>
				);
			} ) }

			<p className="openmm-tools__heading">
				{ __( 'Preview at', 'open-maintenance-mode' ) }
			</p>

			<div className="openmm-tools__widths">
				<Button
					className={
						'desktop' === width ? 'is-selected' : undefined
					}
					aria-pressed={ 'desktop' === width }
					onClick={ () => onWidth( 'desktop' ) }
				>
					{ __( 'Desktop', 'open-maintenance-mode' ) }
				</Button>
				<Button
					className={ 'mobile' === width ? 'is-selected' : undefined }
					aria-pressed={ 'mobile' === width }
					onClick={ () => onWidth( 'mobile' ) }
				>
					{ __( 'Mobile', 'open-maintenance-mode' ) }
				</Button>
			</div>
		</div>
	);
}
