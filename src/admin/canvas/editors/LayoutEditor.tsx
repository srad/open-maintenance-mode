/**
 * Layout editor.
 *
 * Two arrangements, shown as pictures rather than named in a dropdown -- the
 * difference between them is entirely visual, so a preview of each says more
 * than the words "centred" and "left aligned".
 */

import { __ } from '@wordpress/i18n';

import type { DesignEditorProps, Layout } from '../../types';

const LAYOUTS: Array< {
	value: Layout;
	label: () => string;
	hint: () => string;
} > = [
	{
		value: 'center',
		label: () => __( 'Centred', 'open-maintenance-mode' ),
		hint: () =>
			__(
				'Everything stacked in the middle. The usual choice.',
				'open-maintenance-mode'
			),
	},
	{
		value: 'split',
		label: () => __( 'Left aligned', 'open-maintenance-mode' ),
		hint: () =>
			__(
				'Text against the left edge, which suits longer copy.',
				'open-maintenance-mode'
			),
	},
];

export default function LayoutEditor( { design, set }: DesignEditorProps ) {
	return (
		<div className="openmm-editor">
			<div
				className="openmm-layouts"
				role="radiogroup"
				aria-label={ __( 'Layout', 'open-maintenance-mode' ) }
			>
				{ LAYOUTS.map( ( layout ) => {
					const checked = design.layout === layout.value;

					return (
						<button
							key={ layout.value }
							type="button"
							role="radio"
							aria-checked={ checked }
							className={ `openmm-layout${
								checked ? ' is-checked' : ''
							}` }
							onClick={ () => set( { layout: layout.value } ) }
						>
							<span
								className={ `openmm-layout__figure is-${ layout.value }` }
								aria-hidden="true"
							>
								<span className="openmm-layout__bar is-title" />
								<span className="openmm-layout__bar" />
								<span className="openmm-layout__bar is-short" />
							</span>
							<span className="openmm-layout__label">
								{ layout.label() }
							</span>
							<span className="openmm-layout__hint">
								{ layout.hint() }
							</span>
						</button>
					);
				} ) }
			</div>
		</div>
	);
}
