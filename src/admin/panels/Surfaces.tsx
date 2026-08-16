/**
 * Surfaces & SEO tab: what else besides HTML pages is locked, and how search
 * engines are told about it.
 */

import {
	BaseControl,
	Button,
	Card,
	CardBody,
	Notice,
	TextControl,
	TextareaControl,
	ToggleControl,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';

// The typed seam over media-utils. MediaUploadCheck is skipped deliberately: it
// gates on an async REST probe that never resolves here. The capability comes
// from PHP, where it is known synchronously.
import { MediaUpload } from '../components/MediaUpload';
import { adminData } from '../constants';
import type { PanelProps } from '../types';

export default function SurfacesPanel( {
	settings,
	updateBranch,
}: PanelProps ) {
	const surfaces = settings.surfaces || {};
	const seo = settings.seo || {};

	const isMaintenance = 'maintenance' === settings.mode;

	return (
		<div className="openmm-panel">
			<Card className="openmm-panel-section">
				<CardBody>
					<h3>
						{ __( 'Beyond page views', 'open-maintenance-mode' ) }
					</h3>
					<p>
						{ __(
							'A locked site still answers the REST API, feeds and XML-RPC unless you turn them off here. Without this, your posts remain readable at /wp-json/wp/v2/posts.',
							'open-maintenance-mode'
						) }
					</p>

					<ToggleControl
						className="openmm-field openmm-field--toggle"
						__nextHasNoMarginBottom
						label={ __(
							'Require login for the REST API',
							'open-maintenance-mode'
						) }
						help={ __(
							'The subscribe form and embeds keep working.',
							'open-maintenance-mode'
						) }
						checked={ !! surfaces.lock_rest }
						onChange={ ( lock_rest ) =>
							updateBranch( {
								branch: 'surfaces',
								value: { lock_rest },
							} )
						}
					/>

					<ToggleControl
						className="openmm-field openmm-field--toggle"
						__nextHasNoMarginBottom
						label={ __(
							'Lock RSS and Atom feeds',
							'open-maintenance-mode'
						) }
						checked={ !! surfaces.lock_feeds }
						onChange={ ( lock_feeds ) =>
							updateBranch( {
								branch: 'surfaces',
								value: { lock_feeds },
							} )
						}
					/>

					<ToggleControl
						className="openmm-field openmm-field--toggle"
						__nextHasNoMarginBottom
						label={ __(
							'Disable XML-RPC',
							'open-maintenance-mode'
						) }
						checked={ !! surfaces.lock_xmlrpc }
						onChange={ ( lock_xmlrpc ) =>
							updateBranch( {
								branch: 'surfaces',
								value: { lock_xmlrpc },
							} )
						}
					/>
				</CardBody>
			</Card>

			<Card className="openmm-panel-section">
				<CardBody>
					<h3>{ __( 'Search engines', 'open-maintenance-mode' ) }</h3>

					{ isMaintenance ? (
						<ToggleControl
							className="openmm-field openmm-field--toggle"
							__nextHasNoMarginBottom
							label={ __(
								'Send HTTP 503',
								'open-maintenance-mode'
							) }
							help={ __(
								'Tells crawlers the outage is temporary so your rankings survive it. Leave this on.',
								'open-maintenance-mode'
							) }
							checked={ !! seo.send_503 }
							onChange={ ( send_503 ) =>
								updateBranch( {
									branch: 'seo',
									value: { send_503 },
								} )
							}
						/>
					) : (
						<Notice status="info" isDismissible={ false }>
							{ __(
								'Coming soon mode always returns HTTP 200 so the page can be indexed.',
								'open-maintenance-mode'
							) }
						</Notice>
					) }

					{ isMaintenance && seo.send_503 && (
						<TextControl
							className="openmm-field openmm-field--text"
							__nextHasNoMarginBottom
							type="number"
							label={ __(
								'Retry-After (seconds)',
								'open-maintenance-mode'
							) }
							help={ __(
								'Ignored when a scheduled end time is set: the remaining time is used instead.',
								'open-maintenance-mode'
							) }
							value={ seo.retry_after }
							min={ 60 }
							onChange={ ( value ) =>
								updateBranch( {
									branch: 'seo',
									value: {
										retry_after:
											parseInt( value, 10 ) || 3600,
									},
								} )
							}
						/>
					) }

					<ToggleControl
						className="openmm-field openmm-field--toggle"
						__nextHasNoMarginBottom
						label={ __(
							'Add a noindex tag',
							'open-maintenance-mode'
						) }
						checked={ !! seo.noindex }
						onChange={ ( noindex ) =>
							updateBranch( {
								branch: 'seo',
								value: { noindex },
							} )
						}
					/>

					<ToggleControl
						className="openmm-field openmm-field--toggle"
						__nextHasNoMarginBottom
						label={ __(
							'Disallow crawling in robots.txt',
							'open-maintenance-mode'
						) }
						checked={ !! seo.block_robots_txt }
						onChange={ ( block_robots_txt ) =>
							updateBranch( {
								branch: 'seo',
								value: { block_robots_txt },
							} )
						}
					/>

					<ToggleControl
						className="openmm-field openmm-field--toggle"
						__nextHasNoMarginBottom
						label={ __(
							'Turn off sitemaps',
							'open-maintenance-mode'
						) }
						checked={ !! seo.disable_sitemaps }
						onChange={ ( disable_sitemaps ) =>
							updateBranch( {
								branch: 'seo',
								value: { disable_sitemaps },
							} )
						}
					/>
				</CardBody>
			</Card>

			<Card className="openmm-panel-section">
				<CardBody>
					<h3>
						{ __(
							'How the page looks when shared',
							'open-maintenance-mode'
						) }
					</h3>

					<TextControl
						className="openmm-field openmm-field--text"
						__nextHasNoMarginBottom
						label={ __( 'Title', 'open-maintenance-mode' ) }
						value={ seo.meta_title || '' }
						onChange={ ( meta_title ) =>
							updateBranch( {
								branch: 'seo',
								value: { meta_title },
							} )
						}
					/>

					<TextareaControl
						className="openmm-field openmm-field--textarea"
						__nextHasNoMarginBottom
						label={ __( 'Description', 'open-maintenance-mode' ) }
						value={ seo.meta_description || '' }
						onChange={ ( meta_description ) =>
							updateBranch( {
								branch: 'seo',
								value: { meta_description },
							} )
						}
						rows={ 3 }
					/>

					<BaseControl
						className="openmm-field openmm-field--group"
						__nextHasNoMarginBottom
					>
						<BaseControl.VisualLabel>
							{ __( 'Image', 'open-maintenance-mode' ) }
						</BaseControl.VisualLabel>
						{ adminData.canUpload && (
							<MediaUpload
								allowedTypes={ [ 'image' ] }
								value={ seo.og_image_id || 0 }
								onSelect={ ( media ) =>
									updateBranch( {
										branch: 'seo',
										value: { og_image_id: media?.id || 0 },
									} )
								}
								render={ ( { open } ) => (
									<div className="openmm-button-row">
										<Button
											variant="secondary"
											onClick={ open }
										>
											{ seo.og_image_id
												? __(
														'Replace image',
														'open-maintenance-mode'
												  )
												: __(
														'Choose image',
														'open-maintenance-mode'
												  ) }
										</Button>
										{ !! seo.og_image_id && (
											<Button
												variant="tertiary"
												isDestructive
												onClick={ () =>
													updateBranch( {
														branch: 'seo',
														value: {
															og_image_id: 0,
														},
													} )
												}
											>
												{ __(
													'Remove',
													'open-maintenance-mode'
												) }
											</Button>
										) }
									</div>
								) }
							/>
						) }
					</BaseControl>
				</CardBody>
			</Card>
		</div>
	);
}
