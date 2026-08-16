<?php
/**
 * Which requests fall inside the lock's scope.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

namespace OpenMM;

defined( 'ABSPATH' ) || exit;

/**
 * Decides whether a given URL is in scope for the lock.
 *
 * Pure by design: a Request_Context in, a verdict out, no WordPress query state
 * read directly. That is what lets the admin rule tester call exactly the same
 * code the gatekeeper runs, so the tester can never drift from real behaviour.
 */
final class Targeting {

	/**
	 * Transient holding the compiled rule set.
	 *
	 * @var string
	 */
	private const CACHE_KEY = 'openmm_rules';

	/**
	 * Per-request memoised compiled rules.
	 *
	 * @var array|null
	 */
	private static ?array $compiled = null;

	/**
	 * Whether a request is inside the lock's scope.
	 *
	 * @param Request_Context $context Request being judged.
	 * @return bool
	 */
	public static function is_locked( Request_Context $context ): bool {
		return 'locked' === self::evaluate( $context )['verdict'];
	}

	/**
	 * Evaluate the rules and explain the outcome.
	 *
	 * The explanation is what the admin rule tester renders, so it names the rule
	 * that decided rather than only the result.
	 *
	 * @param Request_Context $context Request being judged.
	 * @return array{verdict:string,reason:string,rule:string}
	 */
	public static function evaluate( Request_Context $context ): array {
		$settings  = Settings::get();
		$targeting = $settings['targeting'];
		$rules     = self::compiled();

		$match = self::matches( $context, $rules['unlock'] );

		if ( null !== $match ) {
			return array(
				'verdict' => 'public',
				'reason'  => 'unlock_rule',
				'rule'    => $match,
			);
		}

		if ( $context->is_front_page && empty( $targeting['lock_front_page'] ) ) {
			return array(
				'verdict' => 'public',
				'reason'  => 'front_page_excluded',
				'rule'    => 'lock_front_page',
			);
		}

		if ( $context->is_archive && empty( $targeting['lock_search_and_archives'] ) ) {
			return array(
				'verdict' => 'public',
				'reason'  => 'archives_excluded',
				'rule'    => 'lock_search_and_archives',
			);
		}

		if ( 'entire_site' === $targeting['scope'] ) {
			return array(
				'verdict' => 'locked',
				'reason'  => 'entire_site',
				'rule'    => 'scope',
			);
		}

		$match = self::matches( $context, $rules['lock'] );

		if ( null !== $match ) {
			return array(
				'verdict' => 'locked',
				'reason'  => 'lock_rule',
				'rule'    => $match,
			);
		}

		return array(
			'verdict' => 'public',
			'reason'  => 'no_rule_matched',
			'rule'    => '',
		);
	}

	/**
	 * Find the first rule in a set that matches the request.
	 *
	 * @param Request_Context $context Request being judged.
	 * @param array           $set     Compiled rule set.
	 * @return string|null Human readable rule description, or null when nothing matched.
	 */
	private static function matches( Request_Context $context, array $set ): ?string {
		foreach ( $set['ids'] as $id => $with_children ) {
			if ( $context->object_id === $id ) {
				return sprintf( 'content #%d', $id );
			}

			if ( $with_children && $context->object_id > 0 && self::has_ancestor( $context->object_id, $id ) ) {
				return sprintf( 'content #%d (child)', $id );
			}
		}

		foreach ( $set['patterns'] as $pattern => $regex ) {
			if ( preg_match( $regex, $context->path ) ) {
				return sprintf( 'pattern %s', $pattern );
			}
		}

		return null;
	}

	/**
	 * Whether a post has a given ancestor.
	 *
	 * @param int $post_id     Post to inspect.
	 * @param int $ancestor_id Candidate ancestor.
	 * @return bool
	 */
	private static function has_ancestor( int $post_id, int $ancestor_id ): bool {
		$ancestors = get_post_ancestors( $post_id );

		return in_array( $ancestor_id, array_map( 'intval', $ancestors ), true );
	}

	/**
	 * The compiled rule set.
	 *
	 * @return array
	 */
	private static function compiled(): array {
		if ( null !== self::$compiled ) {
			return self::$compiled;
		}

		$settings = Settings::get();
		$hash     = md5( (string) wp_json_encode( $settings['targeting'] ) );
		$cached   = get_transient( self::CACHE_KEY );

		if ( is_array( $cached ) && ( $cached['hash'] ?? '' ) === $hash ) {
			self::$compiled = $cached['rules'];

			return self::$compiled;
		}

		$rules = array(
			'lock'   => self::compile_set( $settings['targeting']['lock'] ),
			'unlock' => self::compile_set( $settings['targeting']['unlock'] ),
		);

		set_transient(
			self::CACHE_KEY,
			array(
				'hash'  => $hash,
				'rules' => $rules,
			),
			DAY_IN_SECONDS
		);

		self::$compiled = $rules;

		return self::$compiled;
	}

	/**
	 * Compile one lock/unlock set into lookup structures.
	 *
	 * @param array $set Raw settings for the set.
	 * @return array{ids:array<int,bool>,patterns:array<string,string>}
	 */
	private static function compile_set( array $set ): array {
		$ids = array();

		foreach ( $set['items'] as $item ) {
			$ids[ (int) $item['id'] ] = ! empty( $item['with_children'] );
		}

		$patterns = array();

		foreach ( $set['patterns'] as $pattern ) {
			$regex = self::compile_pattern( (string) $pattern );

			if ( '' !== $regex ) {
				$patterns[ $pattern ] = $regex;
			}
		}

		return array(
			'ids'      => $ids,
			'patterns' => $patterns,
		);
	}

	/**
	 * Compile a wildcard pattern into an anchored regex.
	 *
	 * Only `*` is supported, and it crosses slash boundaries so `/shop/*` covers
	 * `/shop/a/b`. User supplied regex is never accepted: this runs on every
	 * front-end request, so a catastrophically backtracking pattern would be a
	 * self-inflicted denial of service.
	 *
	 * @param string $pattern Wildcard pattern.
	 * @return string Regex, or an empty string when the pattern is unusable.
	 */
	public static function compile_pattern( string $pattern ): string {
		$pattern = self::normalize_pattern( $pattern );

		if ( '' === $pattern ) {
			return '';
		}

		$quoted = preg_quote( $pattern, '#' );
		$regex  = str_replace( '\*', '.*', $quoted );

		return '#^' . $regex . '$#';
	}

	/**
	 * Normalise a pattern for storage and comparison.
	 *
	 * A bare wildcard is rejected: it would silently lock or unlock everything
	 * while looking like a narrow rule.
	 *
	 * @param string $pattern Raw pattern.
	 * @return string Normalised pattern, or an empty string when invalid.
	 */
	public static function normalize_pattern( string $pattern ): string {
		$pattern = trim( $pattern );

		if ( '' === $pattern || '*' === $pattern ) {
			return '';
		}

		if ( preg_match( '/[<>"\']/', $pattern ) ) {
			return '';
		}

		$pattern = strtolower( $pattern );
		$pattern = strtok( $pattern, '?' );

		if ( false === $pattern ) {
			return '';
		}

		if ( ! str_starts_with( $pattern, '/' ) && ! str_starts_with( $pattern, '*' ) ) {
			$pattern = '/' . $pattern;
		}

		return self::trim_trailing_slash( $pattern );
	}

	/**
	 * Normalise a request path for comparison.
	 *
	 * The path is made relative to the site's home path so subdirectory installs
	 * behave the same as root installs.
	 *
	 * @param string $path Raw path or URI.
	 * @return string
	 */
	public static function normalize_path( string $path ): string {
		$path = (string) strtok( $path, '?' );
		$path = strtolower( $path );

		$home = wp_parse_url( home_url( '/' ), PHP_URL_PATH );
		$home = is_string( $home ) ? strtolower( rtrim( $home, '/' ) ) : '';

		if ( '' !== $home && str_starts_with( $path, $home ) ) {
			$path = substr( $path, strlen( $home ) );
		}

		if ( '' === $path || ! str_starts_with( $path, '/' ) ) {
			$path = '/' . $path;
		}

		return self::trim_trailing_slash( $path );
	}

	/**
	 * Remove a trailing slash while preserving the root path.
	 *
	 * @param string $path Path to trim.
	 * @return string
	 */
	private static function trim_trailing_slash( string $path ): string {
		if ( '/' === $path ) {
			return $path;
		}

		return rtrim( $path, '/' );
	}

	/**
	 * Drop the compiled rule cache.
	 *
	 * @return void
	 */
	public static function flush_cache(): void {
		self::$compiled = null;
		delete_transient( self::CACHE_KEY );
	}
}
