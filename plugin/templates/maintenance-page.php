<?php
/**
 * The locked page.
 *
 * Overridable by copying to `open-maintenance-mode/maintenance-page.php` in a
 * theme, or by filtering `openmm_template_path`.
 *
 * @package OpenMaintenanceMode
 *
 * @var array $data View data prepared by OpenMM\Renderer::view_data().
 */

declare( strict_types = 1 );

defined( 'ABSPATH' ) || exit;

$openmm_style_vars = '';

foreach ( $data['css_vars'] as $openmm_name => $openmm_value ) {
	$openmm_style_vars .= $openmm_name . ':' . $openmm_value . ';';
}
?>
<!DOCTYPE html>
<html lang="<?php echo esc_attr( $data['locale'] ); ?>" dir="<?php echo esc_attr( $data['text_direction'] ); ?>">
<head>
	<meta charset="<?php bloginfo( 'charset' ); ?>" />
	<meta name="viewport" content="width=device-width, initial-scale=1" />
	<title><?php echo esc_html( $data['title'] ); ?></title>
	<?php
	echo $data['head_tags']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Markup assembled from individually escaped values in Seo::head_tags().
	?>
	<?php // phpcs:ignore WordPress.WP.EnqueuedResources.NonEnqueuedStylesheet -- Standalone document rendered outside the theme; there is no wp_head() to enqueue into. ?>
	<link rel="stylesheet" href="<?php echo esc_url( OPENMM_URL . 'assets/css/maintenance.css?ver=' . OPENMM_VERSION ); ?>" />
	<?php if ( '' !== trim( $data['custom_css'] ) ) : ?>
		<style id="openmm-custom-css">
			<?php
			// Validated on save: unbalanced braces, unclosed comments and any
			// closing style tag are rejected there rather than stripped here.
			echo $data['custom_css']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Validated CSS; escaping it here would break the stylesheet. See OpenMM\Sanitizer::custom_css().
			?>
		</style>
	<?php endif; ?>
</head>
<body
	class="openmm-body openmm-layout-<?php echo esc_attr( $data['settings']['design']['layout'] ); ?><?php echo $data['is_preview'] ? ' openmm-is-preview' : ''; ?>"
	style="<?php echo esc_attr( $openmm_style_vars ); ?>"
>
	<?php if ( '' !== $data['bg_url'] ) : ?>
		<div class="openmm-bg" style="background-image:url('<?php echo esc_url( $data['bg_url'] ); ?>')" role="presentation"></div>
		<div class="openmm-bg-overlay" role="presentation"></div>
	<?php endif; ?>

	<main class="openmm-shell">
		<div class="openmm-card">
			<?php if ( '' !== $data['logo_url'] ) : ?>
				<img
					class="openmm-logo"
					src="<?php echo esc_url( $data['logo_url'] ); ?>"
					alt="<?php echo esc_attr( $data['site_name'] ); ?>"
				/>
			<?php endif; ?>

			<h1 class="openmm-headline"><?php echo esc_html( $data['headline'] ); ?></h1>

			<?php if ( '' !== trim( $data['body'] ) ) : ?>
				<div class="openmm-body-text">
					<?php
					echo wp_kses_post( wpautop( $data['body'] ) );
					?>
				</div>
			<?php endif; ?>

			<?php if ( '' !== $data['countdown'] ) : ?>
				<div
					class="openmm-countdown"
					data-openmm-countdown="<?php echo esc_attr( $data['countdown'] ); ?>"
					aria-live="polite"
				>
					<div class="openmm-countdown-unit"><span data-openmm-unit="days">0</span><small><?php esc_html_e( 'days', 'open-maintenance-mode' ); ?></small></div>
					<div class="openmm-countdown-unit"><span data-openmm-unit="hours">0</span><small><?php esc_html_e( 'hours', 'open-maintenance-mode' ); ?></small></div>
					<div class="openmm-countdown-unit"><span data-openmm-unit="minutes">0</span><small><?php esc_html_e( 'minutes', 'open-maintenance-mode' ); ?></small></div>
					<div class="openmm-countdown-unit"><span data-openmm-unit="seconds">0</span><small><?php esc_html_e( 'seconds', 'open-maintenance-mode' ); ?></small></div>
				</div>
			<?php endif; ?>

			<?php if ( ! empty( $data['subscribe']['enabled'] ) ) : ?>
				<form
					class="openmm-subscribe"
					data-openmm-subscribe
					data-endpoint="<?php echo esc_url( $data['rest_url'] ); ?>"
					data-nonce="<?php echo esc_attr( $data['rest_nonce'] ); ?>"
					method="post"
				>
					<label class="openmm-subscribe-label" for="openmm-email">
						<?php
						$openmm_label = trim( (string) $data['subscribe']['label'] );
						echo esc_html( '' !== $openmm_label ? $openmm_label : __( 'Notify me when the site is back', 'open-maintenance-mode' ) );
						?>
					</label>
					<div class="openmm-subscribe-row">
						<input
							class="openmm-input"
							id="openmm-email"
							name="email"
							type="email"
							required
							autocomplete="email"
							placeholder="<?php esc_attr_e( 'you@example.com', 'open-maintenance-mode' ); ?>"
						/>
						<button class="openmm-button" type="submit"><?php esc_html_e( 'Subscribe', 'open-maintenance-mode' ); ?></button>
					</div>

					<?php // Honeypot: hidden from people, irresistible to bots. ?>
					<div class="openmm-hp" aria-hidden="true">
						<label for="openmm-website"><?php esc_html_e( 'Leave this field empty', 'open-maintenance-mode' ); ?></label>
						<input id="openmm-website" name="website" type="text" tabindex="-1" autocomplete="off" />
					</div>
					<input type="hidden" name="rendered_at" value="<?php echo esc_attr( (string) time() ); ?>" />

					<p class="openmm-subscribe-feedback" data-openmm-feedback role="status" aria-live="polite"></p>
				</form>
			<?php endif; ?>

			<?php if ( ! empty( $data['social'] ) ) : ?>
				<ul class="openmm-social">
					<?php foreach ( $data['social'] as $openmm_link ) : ?>
						<li>
							<a href="<?php echo esc_url( $openmm_link['url'] ); ?>" rel="noopener noreferrer" target="_blank">
								<?php echo esc_html( ucfirst( (string) $openmm_link['network'] ) ); ?>
							</a>
						</li>
					<?php endforeach; ?>
				</ul>
			<?php endif; ?>

			<?php if ( '' !== trim( $data['footer'] ) ) : ?>
				<div class="openmm-footer"><?php echo wp_kses_post( $data['footer'] ); ?></div>
			<?php endif; ?>

			<?php if ( $data['show_login'] && ! $data['is_preview'] ) : ?>
				<?php if ( 'form' === $data['login_style'] ) : ?>
					<div class="openmm-login-form">
						<?php
						wp_login_form(
							array(
								'echo'     => true,
								'redirect' => home_url( '/' ),
							)
						);
						?>
					</div>
				<?php else : ?>
					<p class="openmm-login-link">
						<a href="<?php echo esc_url( $data['login_url'] ); ?>"><?php esc_html_e( 'Log in', 'open-maintenance-mode' ); ?></a>
					</p>
				<?php endif; ?>
			<?php endif; ?>
		</div>
	</main>

	<?php // phpcs:ignore WordPress.WP.EnqueuedResources.NonEnqueuedScript -- Standalone document rendered outside the theme; there is no wp_footer() to enqueue into. ?>
	<script src="<?php echo esc_url( OPENMM_URL . 'assets/js/maintenance.js?ver=' . OPENMM_VERSION ); ?>"></script>
</body>
</html>
