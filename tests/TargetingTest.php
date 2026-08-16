<?php
/**
 * Targeting rule tests.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

use OpenMM\Request_Context;
use OpenMM\Settings;
use OpenMM\Targeting;

/**
 * Covers the rule engine that decides which URLs the lock applies to.
 *
 * These are the cases where a mistake is silent: an unlock rule that stops
 * winning, or a wildcard that quietly matches more than it should, both look
 * like a working plugin right up until a page leaks.
 */
class TargetingTest extends WP_UnitTestCase {

	/**
	 * Reset cached state between tests.
	 *
	 * @return void
	 */
	public function set_up(): void {
		parent::set_up();
		Settings::flush();
		Targeting::flush_cache();
	}

	/**
	 * Store settings and clear the caches that depend on them.
	 *
	 * @param array $targeting Targeting settings to merge over the defaults.
	 * @return void
	 */
	private function set_targeting( array $targeting ): void {
		$settings              = Settings::defaults();
		$settings['targeting'] = array_merge( $settings['targeting'], $targeting );

		update_option( Settings::OPTION, $settings );

		Settings::flush();
		Targeting::flush_cache();
	}

	/**
	 * Build a context for a path.
	 *
	 * @param string $path      Request path.
	 * @param int    $object_id Queried object ID.
	 * @return Request_Context
	 */
	private function context( string $path, int $object_id = 0 ): Request_Context {
		return new Request_Context(
			path: Targeting::normalize_path( $path ),
			full_url: home_url( $path ),
			object_id: $object_id
		);
	}

	/**
	 * Whole-site scope locks an ordinary page.
	 *
	 * @return void
	 */
	public function test_entire_site_locks_everything(): void {
		$this->set_targeting( array( 'scope' => 'entire_site' ) );

		$this->assertTrue( Targeting::is_locked( $this->context( '/anything/' ) ) );
	}

	/**
	 * An explicit unlock rule beats a whole-site lock.
	 *
	 * This precedence is the single most important rule in the engine: it is
	 * what "lock the site except these pages" depends on.
	 *
	 * @return void
	 */
	public function test_unlock_pattern_beats_entire_site(): void {
		$this->set_targeting(
			array(
				'scope'  => 'entire_site',
				'unlock' => array(
					'items'    => array(),
					'patterns' => array( '/contact' ),
				),
			)
		);

		$this->assertFalse( Targeting::is_locked( $this->context( '/contact/' ) ) );
		$this->assertTrue( Targeting::is_locked( $this->context( '/about/' ) ) );
	}

	/**
	 * Selected-only scope locks nothing until a rule matches.
	 *
	 * @return void
	 */
	public function test_selected_only_locks_nothing_by_default(): void {
		$this->set_targeting( array( 'scope' => 'selected_only' ) );

		$this->assertFalse( Targeting::is_locked( $this->context( '/anything/' ) ) );
	}

	/**
	 * Selected-only scope locks a matching pattern and nothing else.
	 *
	 * @return void
	 */
	public function test_selected_only_locks_matching_pattern(): void {
		$this->set_targeting(
			array(
				'scope' => 'selected_only',
				'lock'  => array(
					'items'    => array(),
					'patterns' => array( '/shop/*' ),
				),
			)
		);

		$this->assertTrue( Targeting::is_locked( $this->context( '/shop/socks' ) ) );
		$this->assertFalse( Targeting::is_locked( $this->context( '/blog/hello' ) ) );
	}

	/**
	 * A wildcard crosses slash boundaries.
	 *
	 * Documented behaviour, and the opposite reading is equally plausible, so it
	 * is pinned here rather than left to chance.
	 *
	 * @return void
	 */
	public function test_wildcard_crosses_path_separators(): void {
		$this->set_targeting(
			array(
				'scope' => 'selected_only',
				'lock'  => array(
					'items'    => array(),
					'patterns' => array( '/shop/*' ),
				),
			)
		);

		$this->assertTrue( Targeting::is_locked( $this->context( '/shop/a/b/c' ) ) );
	}

	/**
	 * A pattern must not match a path that merely starts the same way.
	 *
	 * @return void
	 */
	public function test_pattern_does_not_match_unrelated_prefix(): void {
		$this->set_targeting(
			array(
				'scope' => 'selected_only',
				'lock'  => array(
					'items'    => array(),
					'patterns' => array( '/shop' ),
				),
			)
		);

		$this->assertTrue( Targeting::is_locked( $this->context( '/shop' ) ) );
		$this->assertFalse( Targeting::is_locked( $this->context( '/shopping-cart' ) ) );
	}

	/**
	 * A bare wildcard is rejected rather than silently matching everything.
	 *
	 * @return void
	 */
	public function test_bare_wildcard_is_rejected(): void {
		$this->assertSame( '', Targeting::normalize_pattern( '*' ) );
		$this->assertSame( '', Targeting::compile_pattern( '*' ) );
	}

	/**
	 * Trailing slashes and casing do not change the verdict.
	 *
	 * @return void
	 */
	public function test_path_normalisation(): void {
		$this->assertSame( '/contact', Targeting::normalize_path( '/Contact/' ) );
		$this->assertSame( '/contact', Targeting::normalize_path( '/contact?utm=1' ) );
		$this->assertSame( '/', Targeting::normalize_path( '/' ) );
	}

	/**
	 * An item rule locks the post it names.
	 *
	 * @return void
	 */
	public function test_item_rule_locks_that_post(): void {
		$post_id = self::factory()->post->create( array( 'post_type' => 'page' ) );

		$this->set_targeting(
			array(
				'scope' => 'selected_only',
				'lock'  => array(
					'items'    => array(
						array(
							'id'            => $post_id,
							'post_type'     => 'page',
							'with_children' => false,
						),
					),
					'patterns' => array(),
				),
			)
		);

		$this->assertTrue( Targeting::is_locked( $this->context( '/whatever/', $post_id ) ) );
		$this->assertFalse( Targeting::is_locked( $this->context( '/whatever/', $post_id + 999 ) ) );
	}

	/**
	 * With children enabled, a rule reaches descendants.
	 *
	 * @return void
	 */
	public function test_item_rule_can_include_children(): void {
		$parent = self::factory()->post->create( array( 'post_type' => 'page' ) );
		$child  = self::factory()->post->create(
			array(
				'post_type'   => 'page',
				'post_parent' => $parent,
			)
		);

		$this->set_targeting(
			array(
				'scope' => 'selected_only',
				'lock'  => array(
					'items'    => array(
						array(
							'id'            => $parent,
							'post_type'     => 'page',
							'with_children' => true,
						),
					),
					'patterns' => array(),
				),
			)
		);

		$this->assertTrue( Targeting::is_locked( $this->context( '/parent/child/', $child ) ) );
	}

	/**
	 * Without children enabled, a descendant is untouched.
	 *
	 * @return void
	 */
	public function test_item_rule_without_children_ignores_descendants(): void {
		$parent = self::factory()->post->create( array( 'post_type' => 'page' ) );
		$child  = self::factory()->post->create(
			array(
				'post_type'   => 'page',
				'post_parent' => $parent,
			)
		);

		$this->set_targeting(
			array(
				'scope' => 'selected_only',
				'lock'  => array(
					'items'    => array(
						array(
							'id'            => $parent,
							'post_type'     => 'page',
							'with_children' => false,
						),
					),
					'patterns' => array(),
				),
			)
		);

		$this->assertFalse( Targeting::is_locked( $this->context( '/parent/child/', $child ) ) );
	}

	/**
	 * The evaluation names the rule that decided, for the admin rule tester.
	 *
	 * @return void
	 */
	public function test_evaluation_explains_itself(): void {
		$this->set_targeting(
			array(
				'scope'  => 'entire_site',
				'unlock' => array(
					'items'    => array(),
					'patterns' => array( '/contact' ),
				),
			)
		);

		$result = Targeting::evaluate( $this->context( '/contact' ) );

		$this->assertSame( 'public', $result['verdict'] );
		$this->assertSame( 'unlock_rule', $result['reason'] );
		$this->assertStringContainsString( '/contact', $result['rule'] );
	}
}
