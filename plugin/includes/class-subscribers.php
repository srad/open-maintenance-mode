<?php
/**
 * Local subscriber storage.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

namespace OpenMM;

defined( 'ABSPATH' ) || exit;

/**
 * Stores notify-me addresses in the site's own database.
 *
 * No third-party service is contacted, which keeps the plugin free of external
 * requests and keeps the addresses under the site owner's control.
 */
final class Subscribers {

	// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery -- Custom table; no core API covers it.
	// phpcs:disable WordPress.DB.DirectDatabaseQuery.NoCaching -- Subscriber lists are read rarely and must not be stale.
	// phpcs:disable WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Only the table name is interpolated; every value is prepared.
	// phpcs:disable PluginCheck.Security.DirectDB.UnescapedDBParameter -- The table name is $wpdb->prefix plus a literal, so it carries no user input, and prepare() cannot bind an identifier.
	// phpcs:disable WordPress.DB.DirectDatabaseQuery.SchemaChange -- Creating and dropping our own table is the whole job of install() and uninstall.

	/**
	 * Option holding the installed schema version.
	 *
	 * @var string
	 */
	private const SCHEMA_OPTION = 'openmm_schema_version';

	/**
	 * Current schema version.
	 *
	 * @var int
	 */
	private const SCHEMA_VERSION = 1;

	/**
	 * Register hooks.
	 *
	 * @return void
	 */
	public static function hooks(): void {
		add_action( 'wp_initialize_site', array( self::class, 'on_new_site' ), 20 );
		add_action( 'plugins_loaded', array( self::class, 'maybe_upgrade' ) );
		add_action( 'admin_post_openmm_export_subscribers', array( self::class, 'export_csv' ) );
		add_filter( 'wp_privacy_personal_data_exporters', array( self::class, 'register_exporter' ) );
		add_filter( 'wp_privacy_personal_data_erasers', array( self::class, 'register_eraser' ) );
	}

	/**
	 * Table name for the current site.
	 *
	 * @return string
	 */
	public static function table(): string {
		global $wpdb;

		return $wpdb->prefix . 'openmm_subscribers';
	}

	/**
	 * Create or update the table.
	 *
	 * @return void
	 */
	public static function install(): void {
		global $wpdb;

		require_once ABSPATH . 'wp-admin/includes/upgrade.php';

		$table   = self::table();
		$collate = $wpdb->get_charset_collate();

		$sql = "CREATE TABLE {$table} (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			email varchar(190) NOT NULL,
			created_at datetime NOT NULL,
			ip_hash char(64) NOT NULL DEFAULT '',
			source varchar(60) NOT NULL DEFAULT '',
			PRIMARY KEY  (id),
			UNIQUE KEY email (email),
			KEY created_at (created_at)
		) {$collate};";

		dbDelta( $sql );

		update_option( self::SCHEMA_OPTION, self::SCHEMA_VERSION );
	}

	/**
	 * Create the table on a newly added site.
	 *
	 * @param \WP_Site $site New site.
	 * @return void
	 */
	public static function on_new_site( $site ): void {
		if ( ! $site instanceof \WP_Site ) {
			return;
		}

		// wp_initialize_site can fire outside the admin, where this function is
		// not loaded yet.
		if ( ! function_exists( 'is_plugin_active_for_network' ) ) {
			require_once ABSPATH . 'wp-admin/includes/plugin.php';
		}

		if ( ! is_plugin_active_for_network( OPENMM_BASENAME ) ) {
			return;
		}

		switch_to_blog( (int) $site->blog_id );
		self::install();
		restore_current_blog();
	}

	/**
	 * Run the installer when the stored schema version is behind.
	 *
	 * @return void
	 */
	public static function maybe_upgrade(): void {
		if ( (int) get_option( self::SCHEMA_OPTION, 0 ) === self::SCHEMA_VERSION ) {
			return;
		}

		self::install();
	}

	/**
	 * Record a subscriber.
	 *
	 * @param string $email   Email address.
	 * @param string $ip_hash Hashed client IP.
	 * @param string $source  Where the subscription came from.
	 * @return bool|\WP_Error True on success, WP_Error on failure.
	 */
	public static function add( string $email, string $ip_hash = '', string $source = 'maintenance-page' ) {
		global $wpdb;

		$email = sanitize_email( $email );

		if ( ! is_email( $email ) ) {
			return new \WP_Error( 'openmm_invalid_email', __( 'That email address does not look right.', 'open-maintenance-mode' ) );
		}

		$table = self::table();

		$existing = $wpdb->get_var( $wpdb->prepare( "SELECT id FROM {$table} WHERE email = %s", $email ) );

		if ( null !== $existing ) {
			return true;
		}

		$inserted = $wpdb->insert(
			$table,
			array(
				'email'      => $email,
				'created_at' => current_time( 'mysql', true ),
				'ip_hash'    => $ip_hash,
				'source'     => $source,
			),
			array( '%s', '%s', '%s', '%s' )
		);

		if ( false === $inserted ) {
			return new \WP_Error( 'openmm_store_failed', __( 'We could not save your address. Please try again.', 'open-maintenance-mode' ) );
		}

		return true;
	}

	/**
	 * Fetch a page of subscribers.
	 *
	 * @param array $args Query arguments: search, page, per_page.
	 * @return array{items:array,total:int}
	 */
	public static function query( array $args = array() ): array {
		global $wpdb;

		$search   = isset( $args['search'] ) ? trim( (string) $args['search'] ) : '';
		$page     = max( 1, (int) ( $args['page'] ?? 1 ) );
		$per_page = min( 100, max( 1, (int) ( $args['per_page'] ?? 20 ) ) );
		$offset   = ( $page - 1 ) * $per_page;
		$table    = self::table();

		if ( '' !== $search ) {
			$like = '%' . $wpdb->esc_like( $search ) . '%';

			$total = (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$table} WHERE email LIKE %s", $like ) );

			$items = $wpdb->get_results( $wpdb->prepare( "SELECT id, email, created_at, source FROM {$table} WHERE email LIKE %s ORDER BY created_at DESC LIMIT %d OFFSET %d", $like, $per_page, $offset ), ARRAY_A );
		} else {

			$total = (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$table}" );

			$items = $wpdb->get_results( $wpdb->prepare( "SELECT id, email, created_at, source FROM {$table} ORDER BY created_at DESC LIMIT %d OFFSET %d", $per_page, $offset ), ARRAY_A );
		}

		return array(
			'items' => is_array( $items ) ? $items : array(),
			'total' => $total,
		);
	}

	/**
	 * Delete a subscriber by ID.
	 *
	 * @param int $id Row ID.
	 * @return bool
	 */
	public static function delete( int $id ): bool {
		global $wpdb;

		return (bool) $wpdb->delete( self::table(), array( 'id' => $id ), array( '%d' ) );
	}

	/**
	 * Stream every subscriber as CSV.
	 *
	 * @return void
	 */
	public static function export_csv(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'You are not allowed to export subscribers.', 'open-maintenance-mode' ), '', array( 'response' => 403 ) );
		}

		check_admin_referer( 'openmm_export_subscribers' );

		global $wpdb;

		$table = self::table();

		$rows = $wpdb->get_results( "SELECT email, created_at, source FROM {$table} ORDER BY created_at DESC", ARRAY_A );

		nocache_headers();
		header( 'Content-Type: text/csv; charset=utf-8' );
		header( 'Content-Disposition: attachment; filename=openmm-subscribers-' . gmdate( 'Y-m-d' ) . '.csv' );

		$out = fopen( 'php://output', 'w' );

		// Excel reads a BOM-less UTF-8 CSV as Latin-1 and mangles every
		// non-ASCII address, which is worse than offering no export at all.
		fwrite( $out, "\xEF\xBB\xBF" ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fwrite -- Writing to the output stream.

		fputcsv( $out, array( 'email', 'created_at_utc', 'source' ) );

		foreach ( (array) $rows as $row ) {
			fputcsv( $out, array( $row['email'], $row['created_at'], $row['source'] ) );
		}

		fclose( $out ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fclose -- Output stream.
		exit;
	}

	/**
	 * Register the privacy exporter.
	 *
	 * @param array $exporters Registered exporters.
	 * @return array
	 */
	public static function register_exporter( $exporters ): array {
		$exporters                          = is_array( $exporters ) ? $exporters : array();
		$exporters['open-maintenance-mode'] = array(
			'exporter_friendly_name' => __( 'Open Maintenance Mode subscribers', 'open-maintenance-mode' ),
			'callback'               => array( self::class, 'privacy_export' ),
		);

		return $exporters;
	}

	/**
	 * Register the privacy eraser.
	 *
	 * @param array $erasers Registered erasers.
	 * @return array
	 */
	public static function register_eraser( $erasers ): array {
		$erasers                          = is_array( $erasers ) ? $erasers : array();
		$erasers['open-maintenance-mode'] = array(
			'eraser_friendly_name' => __( 'Open Maintenance Mode subscribers', 'open-maintenance-mode' ),
			'callback'             => array( self::class, 'privacy_erase' ),
		);

		return $erasers;
	}

	/**
	 * Export a person's subscription, if any.
	 *
	 * @param string $email Email address being exported.
	 * @param int    $page  Page number.
	 * @return array
	 */
	public static function privacy_export( string $email, int $page = 1 ): array {
		global $wpdb;

		unset( $page );

		$table = self::table();

		$row = $wpdb->get_row( $wpdb->prepare( "SELECT email, created_at FROM {$table} WHERE email = %s", $email ), ARRAY_A );

		$data = array();

		if ( is_array( $row ) ) {
			$data[] = array(
				'group_id'    => 'openmm-subscribers',
				'group_label' => __( 'Maintenance page subscriptions', 'open-maintenance-mode' ),
				'item_id'     => 'openmm-subscriber',
				'data'        => array(
					array(
						'name'  => __( 'Email', 'open-maintenance-mode' ),
						'value' => $row['email'],
					),
					array(
						'name'  => __( 'Subscribed at (UTC)', 'open-maintenance-mode' ),
						'value' => $row['created_at'],
					),
				),
			);
		}

		return array(
			'data' => $data,
			'done' => true,
		);
	}

	/**
	 * Erase a person's subscription.
	 *
	 * @param string $email Email address being erased.
	 * @param int    $page  Page number.
	 * @return array
	 */
	public static function privacy_erase( string $email, int $page = 1 ): array {
		global $wpdb;

		unset( $page );

		$removed = (int) $wpdb->delete( self::table(), array( 'email' => $email ), array( '%s' ) );

		return array(
			'items_removed'  => $removed > 0,
			'items_retained' => false,
			'messages'       => array(),
			'done'           => true,
		);
	}

	/**
	 * Drop the table. Used by uninstall.
	 *
	 * @return void
	 */
	public static function drop_table(): void {
		global $wpdb;

		$table = self::table();

		$wpdb->query( "DROP TABLE IF EXISTS {$table}" );

		delete_option( self::SCHEMA_OPTION );
	}

	// phpcs:enable
}
