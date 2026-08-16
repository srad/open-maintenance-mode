<?php
/**
 * Page cache cooperation.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

namespace OpenMM;

defined( 'ABSPATH' ) || exit;

/**
 * Keeps page caches from serving a stale lock, in either direction.
 *
 * A cached 503 that outlives the lock is the worst failure this plugin can
 * have, and a cached public page served while locked is the second worst.
 */
final class Cache {

	/**
	 * Tell page caches not to store this response.
	 *
	 * This runs on plugins_loaded rather than at render time: caches decide
	 * whether to buffer a response long before template_redirect, so defining
	 * the constant late is the same as never defining it.
	 *
	 * @return void
	 */
	public static function mark_uncacheable(): void {
		// These three constant names are the de facto contract shared by every
		// major page cache. They cannot carry our prefix and still be understood.
		if ( ! defined( 'DONOTCACHEPAGE' ) ) {
			define( 'DONOTCACHEPAGE', true ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedConstantFound -- Third-party cache contract.
		}

		if ( ! defined( 'DONOTCACHEOBJECT' ) ) {
			define( 'DONOTCACHEOBJECT', true ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedConstantFound -- Third-party cache contract.
		}

		if ( ! defined( 'DONOTCACHEDB' ) ) {
			define( 'DONOTCACHEDB', true ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedConstantFound -- Third-party cache contract.
		}
	}

	/**
	 * Send headers that stop shared and browser caches storing the response.
	 *
	 * @return void
	 */
	public static function send_headers(): void {
		if ( headers_sent() ) {
			return;
		}

		nocache_headers();
		header( 'Cache-Control: no-store, no-cache, must-revalidate, max-age=0' );
	}

	/**
	 * Purge whichever page cache is installed.
	 *
	 * Called after a settings save, because a change to the lock must take
	 * effect immediately rather than whenever the cache happens to expire.
	 *
	 * @return void
	 */
	public static function purge_page_caches(): void {
		if ( function_exists( 'w3tc_flush_all' ) ) {
			w3tc_flush_all();
		}

		if ( function_exists( 'wp_cache_clear_cache' ) ) {
			wp_cache_clear_cache();
		}

		if ( function_exists( 'rocket_clean_domain' ) ) {
			rocket_clean_domain();
		}

		if ( has_action( 'litespeed_purge_all' ) ) {
			do_action( 'litespeed_purge_all' ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- LiteSpeed Cache's own hook.
		}

		if ( class_exists( '\\WpeCommon' ) && method_exists( '\\WpeCommon', 'purge_varnish_cache' ) ) {
			\WpeCommon::purge_varnish_cache();
		}

		/**
		 * Fires after the plugin has asked known page caches to purge.
		 *
		 * Use this to flush a cache the plugin does not know about.
		 */
		do_action( 'openmm_purge_caches' );
	}
}
