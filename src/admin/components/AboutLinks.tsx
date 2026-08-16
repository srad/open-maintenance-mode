/**
 * Author and project links, shown once at the foot of the admin screen.
 *
 * Below the save bar rather than beside the tabs: it is the least important
 * thing on the page, and putting it in the header would compete with the state
 * badge that tells you whether the site is actually locked.
 *
 * The URLs and labels come from PHP so they sit beside the ones in the plugin
 * header and pass through translation.
 */

import { __ } from '@wordpress/i18n';

import { adminData } from '../constants';

export default function AboutLinks() {
	if ( ! adminData.links?.length ) {
		return null;
	}

	return (
		<div className="openmm-about">
			<span className="openmm-about__label">
				{ __( 'Open Maintenance Mode by', 'open-maintenance-mode' ) }{ ' ' }
				<a
					href="https://sedrad.com"
					target="_blank"
					rel="noopener noreferrer"
				>
					Saman Sedighi Rad
				</a>
			</span>

			<ul className="openmm-about__links">
				{ adminData.links.map( ( link ) => (
					<li key={ link.url }>
						<a
							href={ link.url }
							target="_blank"
							rel="noopener noreferrer"
						>
							<span
								className={ `dashicons dashicons-${ link.icon }` }
								aria-hidden="true"
							/>
							{ link.label }
						</a>
					</li>
				) ) }
			</ul>
		</div>
	);
}
