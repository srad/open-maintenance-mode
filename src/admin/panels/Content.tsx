/**
 * Content tab: the words, logo, countdown, social links and subscribe form.
 */

import {
	BaseControl,
	Button,
	Card,
	CardBody,
	SelectControl,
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
import { toLocalInput, toUtcString } from '../utils/datetime';
import type { Content, PanelProps } from '../types';

const NETWORKS = [
	'bluesky',
	'facebook',
	'github',
	'instagram',
	'linkedin',
	'mastodon',
	'pinterest',
	'tiktok',
	'x',
	'youtube',
];

export default function ContentPanel( { settings, updateBranch }: PanelProps ) {
	const content = settings.content;
	const countdown = content.countdown;
	const subscribe = content.subscribe;
	const social = content.social;

	const set = ( value: Partial< Content > ) =>
		updateBranch( { branch: 'content', value } );

	return (
		<div className="openmm-panel">
			<div className="openmm-panel-section">
				<TextControl
					className="openmm-field openmm-field--text"
					__nextHasNoMarginBottom
					label={ __( 'Browser tab title', 'open-maintenance-mode' ) }
					help={ __(
						'Leave empty to generate one from your site name.',
						'open-maintenance-mode'
					) }
					value={ content.title || '' }
					onChange={ ( title ) => set( { title } ) }
				/>

				<TextControl
					className="openmm-field openmm-field--text"
					__nextHasNoMarginBottom
					label={ __( 'Headline', 'open-maintenance-mode' ) }
					value={ content.headline || '' }
					onChange={ ( headline ) => set( { headline } ) }
				/>

				<TextareaControl
					className="openmm-field openmm-field--textarea"
					__nextHasNoMarginBottom
					label={ __( 'Message', 'open-maintenance-mode' ) }
					help={ __(
						'Basic HTML is allowed: links, bold, lists.',
						'open-maintenance-mode'
					) }
					value={ content.body || '' }
					onChange={ ( body ) => set( { body } ) }
					rows={ 5 }
				/>

				<TextareaControl
					className="openmm-field openmm-field--textarea"
					__nextHasNoMarginBottom
					label={ __( 'Footer', 'open-maintenance-mode' ) }
					value={ content.footer || '' }
					onChange={ ( footer ) => set( { footer } ) }
					rows={ 2 }
				/>
			</div>

			<div className="openmm-panel-section">
				<BaseControl
					className="openmm-field openmm-field--group"
					__nextHasNoMarginBottom
				>
					<BaseControl.VisualLabel>
						{ __( 'Logo', 'open-maintenance-mode' ) }
					</BaseControl.VisualLabel>
					{ adminData.canUpload && (
						<MediaUpload
							allowedTypes={ [ 'image' ] }
							value={ content.logo_id || 0 }
							onSelect={ ( media ) =>
								set( { logo_id: media?.id || 0 } )
							}
							render={ ( { open } ) => (
								<div className="openmm-button-row">
									<Button
										variant="secondary"
										onClick={ open }
									>
										{ content.logo_id
											? __(
													'Replace logo',
													'open-maintenance-mode'
											  )
											: __(
													'Choose logo',
													'open-maintenance-mode'
											  ) }
									</Button>
									{ !! content.logo_id && (
										<Button
											variant="tertiary"
											isDestructive
											onClick={ () =>
												set( { logo_id: 0 } )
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
			</div>

			<Card className="openmm-panel-section">
				<CardBody>
					<ToggleControl
						className="openmm-field openmm-field--toggle"
						__nextHasNoMarginBottom
						label={ __(
							'Show a countdown',
							'open-maintenance-mode'
						) }
						checked={ !! countdown.enabled }
						onChange={ ( enabled ) =>
							set( { countdown: { ...countdown, enabled } } )
						}
					/>

					{ countdown.enabled && (
						<>
							<ToggleControl
								className="openmm-field openmm-field--toggle"
								__nextHasNoMarginBottom
								label={ __(
									'Count down to my scheduled end time',
									'open-maintenance-mode'
								) }
								help={ __(
									'Keeps the countdown and the schedule from disagreeing.',
									'open-maintenance-mode'
								) }
								checked={ !! countdown.sync_with_schedule }
								onChange={ ( sync_with_schedule ) =>
									set( {
										countdown: {
											...countdown,
											sync_with_schedule,
										},
									} )
								}
							/>

							{ ! countdown.sync_with_schedule && (
								<TextControl
									className="openmm-field openmm-field--text"
									__nextHasNoMarginBottom
									type="datetime-local"
									label={ __(
										'Count down to',
										'open-maintenance-mode'
									) }
									value={ toLocalInput(
										countdown.target_utc
									) }
									onChange={ ( value ) =>
										set( {
											countdown: {
												...countdown,
												target_utc:
													toUtcString( value ),
											},
										} )
									}
								/>
							) }
						</>
					) }
				</CardBody>
			</Card>

			<Card className="openmm-panel-section">
				<CardBody>
					<ToggleControl
						className="openmm-field openmm-field--toggle"
						__nextHasNoMarginBottom
						label={ __(
							'Collect email addresses',
							'open-maintenance-mode'
						) }
						help={ __(
							'Stored in your own database. Nothing is sent to a third party.',
							'open-maintenance-mode'
						) }
						checked={ !! subscribe.enabled }
						onChange={ ( enabled ) =>
							set( { subscribe: { ...subscribe, enabled } } )
						}
					/>

					{ subscribe.enabled && (
						<>
							<TextControl
								className="openmm-field openmm-field--text"
								__nextHasNoMarginBottom
								label={ __(
									'Form label',
									'open-maintenance-mode'
								) }
								value={ subscribe.label || '' }
								onChange={ ( label ) =>
									set( {
										subscribe: { ...subscribe, label },
									} )
								}
							/>
							<TextControl
								className="openmm-field openmm-field--text"
								__nextHasNoMarginBottom
								label={ __(
									'Thank you message',
									'open-maintenance-mode'
								) }
								value={ subscribe.success_message || '' }
								onChange={ ( success_message ) =>
									set( {
										subscribe: {
											...subscribe,
											success_message,
										},
									} )
								}
							/>
						</>
					) }
				</CardBody>
			</Card>

			<Card className="openmm-panel-section">
				<CardBody>
					<h3>{ __( 'Social links', 'open-maintenance-mode' ) }</h3>

					{ social.map( ( link, index ) => (
						<div className="openmm-field-row" key={ index }>
							<SelectControl
								className="openmm-field openmm-field--select"
								__nextHasNoMarginBottom
								label={ __(
									'Network',
									'open-maintenance-mode'
								) }
								value={ link.network }
								options={ NETWORKS.map( ( network ) => ( {
									label: network,
									value: network,
								} ) ) }
								onChange={ ( network ) =>
									set( {
										social: social.map( ( entry, i ) =>
											i === index
												? { ...entry, network }
												: entry
										),
									} )
								}
							/>
							<TextControl
								className="openmm-field openmm-field--text"
								__nextHasNoMarginBottom
								label={ __( 'URL', 'open-maintenance-mode' ) }
								type="url"
								value={ link.url }
								onChange={ ( url ) =>
									set( {
										social: social.map( ( entry, i ) =>
											i === index
												? { ...entry, url }
												: entry
										),
									} )
								}
							/>
							<Button
								isDestructive
								variant="tertiary"
								onClick={ () =>
									set( {
										social: social.filter(
											( _, i ) => i !== index
										),
									} )
								}
							>
								{ __( 'Remove', 'open-maintenance-mode' ) }
							</Button>
						</div>
					) ) }

					<Button
						variant="secondary"
						onClick={ () =>
							set( {
								social: [
									...social,
									{ network: 'x', url: '' },
								],
							} )
						}
					>
						{ __( 'Add a link', 'open-maintenance-mode' ) }
					</Button>
				</CardBody>
			</Card>

			<Card className="openmm-panel-section">
				<CardBody>
					<ToggleControl
						className="openmm-field openmm-field--toggle"
						__nextHasNoMarginBottom
						label={ __(
							'Show a way to log in',
							'open-maintenance-mode'
						) }
						help={ __(
							'Useful when the locked page is the only thing you can reach.',
							'open-maintenance-mode'
						) }
						checked={ !! content.show_login }
						onChange={ ( show_login ) => set( { show_login } ) }
					/>

					{ content.show_login && (
						<SelectControl
							className="openmm-field openmm-field--select"
							__nextHasNoMarginBottom
							label={ __(
								'Login style',
								'open-maintenance-mode'
							) }
							value={ content.login_style }
							options={ [
								{
									label: __(
										'A link to wp-login.php',
										'open-maintenance-mode'
									),
									value: 'link',
								},
								{
									label: __(
										'A login form on the page',
										'open-maintenance-mode'
									),
									value: 'form',
								},
							] }
							onChange={ ( login_style ) =>
								set( { login_style } )
							}
						/>
					) }
				</CardBody>
			</Card>
		</div>
	);
}
