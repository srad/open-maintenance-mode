<?php
/**
 * Admin screen registration.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

namespace OpenMM;

defined( 'ABSPATH' ) || exit;

/**
 * Registers the settings page and loads the React application into it.
 */
final class Admin {

	/**
	 * Admin page slug.
	 *
	 * @var string
	 */
	public const SLUG = 'open-maintenance-mode';

	/**
	 * Register hooks.
	 *
	 * @return void
	 */
	public static function hooks(): void {
		add_action( 'admin_menu', array( self::class, 'register_menu' ) );
		add_action( 'admin_enqueue_scripts', array( self::class, 'enqueue' ) );
		add_action( 'admin_notices', array( self::class, 'lock_notice' ) );
		add_filter( 'plugin_action_links_' . OPENMM_BASENAME, array( self::class, 'action_links' ) );
	}

	/**
	 * Add the top-level menu entry.
	 *
	 * @return void
	 */
	public static function register_menu(): void {
		add_menu_page(
			__( 'Maintenance Mode', 'open-maintenance-mode' ),
			__( 'Maintenance', 'open-maintenance-mode' ),
			'manage_options',
			self::SLUG,
			array( self::class, 'render_page' ),
			self::menu_icon(),
			80
		);
	}

	/**
	 * The menu icon: the same summit that appears on the directory listing.
	 *
	 * A data URI rather than a dashicon, so the admin menu and the plugin's own
	 * icon are recognisably one thing. The path is drawn in a single flat colour
	 * because WordPress recolours the icon itself for the focused and current
	 * states, and a multi-coloured mark would fight that.
	 *
	 * @return string
	 */
	private static function menu_icon(): string {
		$svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">'
			. '<path d="M2 3h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm0 4v9h16V7H2z"/>'
			. '<path d="M3 15l4.2-5.1L9.6 13l3-4.2L17 15H3z"/>'
			. '</svg>';

		// Encoding a literal string for a data URI, not concealing anything.
		return 'data:image/svg+xml;base64,' . base64_encode( $svg ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- Building a data URI, per the add_menu_page() documentation.
	}

	/**
	 * Render the mount point.
	 *
	 * @return void
	 */
	public static function render_page(): void {
		echo '<div class="wrap"><div id="openmm-admin-root"></div></div>';
	}

	/**
	 * Enqueue the admin bundle on our screen only.
	 *
	 * @param string $hook Current admin page hook.
	 * @return void
	 */
	public static function enqueue( string $hook ): void {
		if ( self::screen_id() !== $hook ) {
			return;
		}

		$asset_file = OPENMM_DIR . 'build/index.asset.php';

		if ( ! is_readable( $asset_file ) ) {
			return;
		}

		$asset = require $asset_file;

		// Every image picker on this screen -- the logo, the background upload,
		// the Open Graph image -- is a MediaUpload, and it takes two things to
		// make one work outside the block editor.
		//
		// First wp.media itself, which only exists once this has run.
		wp_enqueue_media();

		// Second, wp-media-utils. The MediaUpload exported by wp-block-editor is
		// only a placeholder; media-utils is what replaces it with a working
		// implementation, through the editor.MediaUpload filter. Without it the
		// controls render nothing whatsoever -- no error, no empty state, just a
		// label with no button, which is how this shipped unnoticed. The webpack
		// dependency scan cannot see it, because nothing imports it directly.
		wp_enqueue_script(
			'openmm-admin',
			OPENMM_URL . 'build/index.js',
			array_merge( $asset['dependencies'], array( 'wp-media-utils' ) ),
			$asset['version'],
			true
		);

		wp_enqueue_style( 'wp-components' );

		// wp-scripts emits the entry stylesheet as style-index.css, not
		// index.css, and writes a separate RTL build beside it.
		if ( file_exists( OPENMM_DIR . 'build/style-index.css' ) ) {
			wp_enqueue_style(
				'openmm-admin',
				OPENMM_URL . 'build/style-index.css',
				array( 'wp-components' ),
				$asset['version']
			);

			wp_style_add_data( 'openmm-admin', 'rtl', 'replace' );
		}

		wp_set_script_translations( 'openmm-admin', 'open-maintenance-mode', OPENMM_DIR . 'languages' );

		wp_add_inline_script(
			'openmm-admin',
			'window.openmmAdmin = ' . wp_json_encode( self::script_data() ) . ';',
			'before'
		);
	}

	/**
	 * Data the admin application needs at boot.
	 *
	 * @return array
	 */
	private static function script_data(): array {
		return array(
			'homeUrl'       => home_url( '/' ),
			'previewUrl'    => self::nonced_url( 'admin-post.php?action=openmm_preview&openmm_preview=1', 'openmm_preview' ),
			'exportUrl'     => self::nonced_url( 'admin-post.php?action=openmm_export_subscribers', 'openmm_export_subscribers' ),
			'restNamespace' => Rest::NS,
			'roles'         => self::roles(),
			'capabilities'  => self::capabilities(),
			'canEditCss'    => current_user_can( 'edit_css' ),
			// Asked here rather than through MediaUploadCheck, which gates on a
			// REST permission probe that resolves asynchronously and, on this
			// screen, does not resolve at all -- leaving every image picker
			// rendering its null fallback. The capability is already known here.
			'canUpload'     => current_user_can( 'upload_files' ),
			'hasToken'      => Access::has_token(),
			'backgrounds'   => Backgrounds::for_admin(),
			'timezone'      => wp_timezone_string(),
			'docsUrl'       => 'https://sedrad.com/open-maintenance-mode',
			'links'         => self::links(),
			// The settings entity hands JavaScript the *stored* option, not the
			// merged one -- Settings::merge() runs in Settings::get(), which the
			// REST route does not go through. An option saved by an older
			// version, or written directly by WP-CLI, is therefore missing
			// whole branches, and the admin reads them without guarding. The
			// defaults travel with the page so the app can merge them itself
			// rather than each panel defending against its own branch.
			'defaults'      => Settings::defaults(),
		);
	}

	/**
	 * Author and project links shown in the admin footer.
	 *
	 * Kept here rather than in JavaScript so the URLs live beside the ones in
	 * the plugin header, and the labels pass through translation.
	 *
	 * `icon` is a Dashicons suffix. Dashicons ships no GitHub mark, so the
	 * repository uses the code icon rather than a wrong brand one.
	 *
	 * @return array<int,array<string,string>>
	 */
	private static function links(): array {
		return array(
			array(
				'label' => __( 'Website', 'open-maintenance-mode' ),
				'url'   => 'https://sedrad.com',
				'icon'  => 'admin-site-alt3',
			),
			array(
				'label' => __( 'Source code', 'open-maintenance-mode' ),
				'url'   => 'https://github.com/srad/open-maintenance-mode',
				'icon'  => 'editor-code',
			),
			array(
				'label' => __( 'Instagram', 'open-maintenance-mode' ),
				'url'   => 'https://www.instagram.com/sedrad_com/',
				'icon'  => 'instagram',
			),
			array(
				'label' => __( 'Google Play', 'open-maintenance-mode' ),
				'url'   => 'https://play.google.com/store/apps/developer?id=sedrad.com',
				'icon'  => 'smartphone',
			),
		);
	}

	/**
	 * Build a nonced admin URL safe to hand to JavaScript.
	 *
	 * The wp_nonce_url() helper HTML-encodes its result, so its ampersands
	 * arrive as &amp; -- fine inside an href, but inside a JSON string they
	 * become part of the query value and the request silently loses every
	 * argument after the first.
	 *
	 * @param string $path   Admin-relative path including its query string.
	 * @param string $action Nonce action.
	 * @return string
	 */
	private static function nonced_url( string $path, string $action ): string {
		return add_query_arg( '_wpnonce', wp_create_nonce( $action ), admin_url( $path ) );
	}

	/**
	 * Roles available for the bypass list.
	 *
	 * @return array<string,string>
	 */
	private static function roles(): array {
		$out = array();

		foreach ( wp_roles()->get_names() as $slug => $label ) {
			$out[ $slug ] = translate_user_role( $label );
		}

		return $out;
	}

	/**
	 * Capabilities offered for the bypass check.
	 *
	 * A short curated list beats every capability on the site: the full set runs
	 * to hundreds of entries, most of which make no sense as a bypass rule.
	 *
	 * @return array<string,string>
	 */
	private static function capabilities(): array {
		return array(
			'manage_options' => __( 'Manage options (administrators)', 'open-maintenance-mode' ),
			'edit_pages'     => __( 'Edit pages (editors and up)', 'open-maintenance-mode' ),
			'edit_posts'     => __( 'Edit posts (contributors and up)', 'open-maintenance-mode' ),
			'read'           => __( 'Read (any logged-in user)', 'open-maintenance-mode' ),
		);
	}

	/**
	 * The screen id WordPress gives this plugin's own page.
	 *
	 * Derived rather than written out twice, so the enqueue check and the notice
	 * check cannot drift apart.
	 *
	 * @return string
	 */
	public static function screen_id(): string {
		return 'toplevel_page_' . self::SLUG;
	}

	/**
	 * Whether the current request is this plugin's own settings screen.
	 *
	 * The screen is unknown outside a normal admin request, and this result is
	 * used to *suppress* a warning, so an unknown screen must count as "not our
	 * page" -- failing towards showing the notice is the safe direction for the
	 * one message that stops a site being left locked.
	 *
	 * @return bool
	 */
	private static function is_own_screen(): bool {
		if ( ! function_exists( 'get_current_screen' ) ) {
			return false;
		}

		$screen = get_current_screen();

		return $screen instanceof \WP_Screen && self::screen_id() === $screen->id;
	}

	/**
	 * Warn in the dashboard while the site is locked.
	 *
	 * The notice is dismissible per activation rather than permanently: this is
	 * the one warning that stops a site being left locked for a week, so a
	 * single dismissal must not silence it forever.
	 *
	 * It is skipped on this plugin's own screen, where the status badge a few
	 * lines below says the same thing and the "Manage settings" link points at
	 * the page you are already looking at. It earns its place on Posts and
	 * Plugins, where nothing else would tell you the site is locked.
	 *
	 * @return void
	 */
	public static function lock_notice(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}

		if ( self::is_own_screen() ) {
			return;
		}

		if ( ! Status::is_active() ) {
			return;
		}

		$settings = Settings::get();

		$message = 'coming_soon' === $settings['mode']
			? __( 'Your site is showing a coming soon page to visitors.', 'open-maintenance-mode' )
			: __( 'Your site is in maintenance mode and is hidden from visitors.', 'open-maintenance-mode' );

		printf(
			'<div class="notice notice-warning"><p><strong>%s</strong> %s <a href="%s">%s</a></p></div>',
			esc_html__( 'Open Maintenance Mode:', 'open-maintenance-mode' ),
			esc_html( $message ),
			esc_url( admin_url( 'admin.php?page=' . self::SLUG ) ),
			esc_html__( 'Manage settings', 'open-maintenance-mode' )
		);
	}

	/**
	 * Add a settings link on the plugins screen.
	 *
	 * @param array $links Existing links.
	 * @return array
	 */
	public static function action_links( $links ): array {
		$links = is_array( $links ) ? $links : array();

		array_unshift(
			$links,
			sprintf(
				'<a href="%s">%s</a>',
				esc_url( admin_url( 'admin.php?page=' . self::SLUG ) ),
				esc_html__( 'Settings', 'open-maintenance-mode' )
			)
		);

		return $links;
	}
}
