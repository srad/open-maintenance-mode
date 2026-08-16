<?php
/**
 * Settings storage, REST schema and sanitisation.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

namespace OpenMM;

defined( 'ABSPATH' ) || exit;

/**
 * The plugin's single option, its REST schema and its sanitiser.
 *
 * Everything reads settings through self::get(), which merges stored values over
 * the defaults. get_option() alone does not merge, so a key introduced in a later
 * version would come back missing for anyone who had already saved.
 */
final class Settings {

	/**
	 * Option name.
	 *
	 * @var string
	 */
	public const OPTION = 'openmm_settings';

	/**
	 * Per-request memoised merged settings.
	 *
	 * @var array|null
	 */
	private static ?array $cache = null;

	/**
	 * Register hooks.
	 *
	 * Registration happens on both hooks deliberately: without rest_api_init the
	 * setting never appears on /wp/v2/settings and the admin screen loads empty.
	 *
	 * @return void
	 */
	public static function hooks(): void {
		add_action( 'admin_init', array( self::class, 'register' ) );
		add_action( 'rest_api_init', array( self::class, 'register' ) );
		add_action( 'update_option_' . self::OPTION, array( self::class, 'on_save' ) );
		add_action( 'add_option_' . self::OPTION, array( self::class, 'on_save' ) );
	}

	/**
	 * Register the setting with WordPress.
	 *
	 * @return void
	 */
	public static function register(): void {
		register_setting(
			'options',
			self::OPTION,
			array(
				'type'              => 'object',
				'label'             => __( 'Open Maintenance Mode settings', 'open-maintenance-mode' ),
				'default'           => self::defaults(),
				'sanitize_callback' => array( self::class, 'sanitize' ),
				'show_in_rest'      => array(
					'schema' => self::schema(),
				),
			)
		);
	}

	/**
	 * Sanitise callback for the option.
	 *
	 * Delegates to Sanitizer so the sanitisation rules stay independently
	 * testable without touching the registration plumbing.
	 *
	 * @param mixed $value Raw incoming value.
	 * @return array
	 */
	public static function sanitize( $value ): array {
		return Sanitizer::settings( $value );
	}

	/**
	 * Invalidate caches when the option changes.
	 *
	 * @return void
	 */
	public static function on_save(): void {
		self::$cache = null;
		Targeting::flush_cache();
		Cache::purge_page_caches();
	}

	/**
	 * The merged settings array.
	 *
	 * @return array
	 */
	public static function get(): array {
		if ( null !== self::$cache ) {
			return self::$cache;
		}

		$stored = get_option( self::OPTION, array() );

		if ( ! is_array( $stored ) ) {
			$stored = array();
		}

		self::$cache = self::merge( self::defaults(), $stored );

		return self::$cache;
	}

	/**
	 * Reset the in-memory cache. Used by tests and after saves.
	 *
	 * @return void
	 */
	public static function flush(): void {
		self::$cache = null;
	}

	/**
	 * Recursively merge stored values over defaults.
	 *
	 * Associative arrays merge key by key; lists (patterns, roles, IPs, social
	 * links) are replaced wholesale, because merging a list would make removing
	 * an entry impossible.
	 *
	 * @param array $defaults Default values.
	 * @param array $stored   Stored values.
	 * @return array
	 */
	private static function merge( array $defaults, array $stored ): array {
		$out = $defaults;

		foreach ( $stored as $key => $value ) {
			if ( ! array_key_exists( $key, $defaults ) ) {
				continue;
			}

			if ( is_array( $defaults[ $key ] ) && is_array( $value ) && ! self::is_list( $defaults[ $key ] ) ) {
				$out[ $key ] = self::merge( $defaults[ $key ], $value );
				continue;
			}

			$out[ $key ] = $value;
		}

		return $out;
	}

	/**
	 * Whether an array is a zero-indexed list.
	 *
	 * @param array $value Array to inspect.
	 * @return bool
	 */
	private static function is_list( array $value ): bool {
		return array() === $value || array_keys( $value ) === range( 0, count( $value ) - 1 );
	}

	/**
	 * Default settings.
	 *
	 * @return array
	 */
	public static function defaults(): array {
		return array(
			'enabled'   => false,
			'mode'      => 'maintenance',
			'schedule'  => array(
				'enabled'   => false,
				'start_utc' => '',
				'end_utc'   => '',
			),
			'design'    => array(
				'bg_type'      => 'preset',
				'bg_color'     => '#0f172a',
				'bg_gradient'  => 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
				'bg_image_id'  => 0,
				'bg_preset'    => 'misty-forest',
				'blur'         => 0,
				// The default photo is a pale one, so 40% left white text at
				// 4.18:1 against it -- below the 4.5:1 the plugin's own contrast
				// warning enforces. Measured: 55% gives 5.97:1.
				'overlay'      => 55,
				'text_color'   => '#f8fafc',
				'accent_color' => '#38bdf8',
				'layout'       => 'center',
				'custom_css'   => '',
			),
			'content'   => array(
				'title'       => '',
				'headline'    => '',
				'body'        => '',
				'footer'      => '',
				'logo_id'     => 0,
				'show_login'  => true,
				'login_style' => 'link',
				'countdown'   => array(
					'enabled'            => false,
					'target_utc'         => '',
					'sync_with_schedule' => true,
				),
				'social'      => array(),
				'subscribe'   => array(
					'enabled'         => false,
					'label'           => '',
					'success_message' => '',
				),
			),
			'access'    => array(
				'bypass_cap'   => 'edit_posts',
				'bypass_roles' => array( 'administrator' ),
				'allow_ips'    => array(),
			),
			'targeting' => array(
				'scope'                    => 'entire_site',
				'lock'                     => array(
					'items'    => array(),
					'patterns' => array(),
				),
				'unlock'                   => array(
					'items'    => array(),
					'patterns' => array(),
				),
				'lock_front_page'          => true,
				'lock_search_and_archives' => true,
			),
			'surfaces'  => array(
				'lock_rest'   => false,
				'lock_feeds'  => false,
				'lock_xmlrpc' => false,
			),
			'seo'       => array(
				'send_503'         => true,
				'retry_after'      => 3600,
				'noindex'          => true,
				'block_robots_txt' => true,
				'disable_sitemaps' => true,
				'meta_title'       => '',
				'meta_description' => '',
				'og_image_id'      => 0,
			),
			'misc'      => array(
				'delete_data_on_uninstall' => false,
			),
		);
	}

	/**
	 * REST schema for the option.
	 *
	 * Every object level sets additionalProperties to false. Without that the
	 * settings controller accepts unknown keys and validation behaves
	 * inconsistently, which surfaces as a silently empty admin screen.
	 *
	 * @return array
	 */
	public static function schema(): array {
		$str  = static function (): array {
			return array( 'type' => 'string' );
		};
		$bool = static function (): array {
			return array( 'type' => 'boolean' );
		};
		$int  = static function (): array {
			return array( 'type' => 'integer' );
		};

		$enum = static function ( array $values ): array {
			return array(
				'type' => 'string',
				'enum' => $values,
			);
		};

		$obj = static function ( array $props ): array {
			return array(
				'type'                 => 'object',
				'additionalProperties' => false,
				'properties'           => $props,
			);
		};

		$list = static function ( array $items ): array {
			return array(
				'type'  => 'array',
				'items' => $items,
			);
		};

		$targets = $obj(
			array(
				'items'    => $list(
					$obj(
						array(
							'id'            => $int(),
							'post_type'     => $str(),
							'with_children' => $bool(),
						)
					)
				),
				'patterns' => $list( $str() ),
			)
		);

		return $obj(
			array(
				'enabled'   => $bool(),
				'mode'      => $enum( array( 'maintenance', 'coming_soon' ) ),
				'schedule'  => $obj(
					array(
						'enabled'   => $bool(),
						'start_utc' => $str(),
						'end_utc'   => $str(),
					)
				),
				'design'    => $obj(
					array(
						'bg_type'      => $enum( array( 'color', 'gradient', 'image', 'preset' ) ),
						'bg_color'     => $str(),
						'bg_gradient'  => $str(),
						'bg_image_id'  => $int(),
						'bg_preset'    => $str(),
						'blur'         => $int(),
						'overlay'      => $int(),
						'text_color'   => $str(),
						'accent_color' => $str(),
						'layout'       => $enum( array( 'center', 'split' ) ),
						'custom_css'   => $str(),
					)
				),
				'content'   => $obj(
					array(
						'title'       => $str(),
						'headline'    => $str(),
						'body'        => $str(),
						'footer'      => $str(),
						'logo_id'     => $int(),
						'show_login'  => $bool(),
						'login_style' => $enum( array( 'link', 'form' ) ),
						'countdown'   => $obj(
							array(
								'enabled'            => $bool(),
								'target_utc'         => $str(),
								'sync_with_schedule' => $bool(),
							)
						),
						'social'      => $list(
							$obj(
								array(
									'network' => $str(),
									'url'     => $str(),
								)
							)
						),
						'subscribe'   => $obj(
							array(
								'enabled'         => $bool(),
								'label'           => $str(),
								'success_message' => $str(),
							)
						),
					)
				),
				'access'    => $obj(
					array(
						'bypass_cap'   => $str(),
						'bypass_roles' => $list( $str() ),
						'allow_ips'    => $list( $str() ),
					)
				),
				'targeting' => $obj(
					array(
						'scope'                    => $enum( array( 'entire_site', 'selected_only' ) ),
						'lock'                     => $targets,
						'unlock'                   => $targets,
						'lock_front_page'          => $bool(),
						'lock_search_and_archives' => $bool(),
					)
				),
				'surfaces'  => $obj(
					array(
						'lock_rest'   => $bool(),
						'lock_feeds'  => $bool(),
						'lock_xmlrpc' => $bool(),
					)
				),
				'seo'       => $obj(
					array(
						'send_503'         => $bool(),
						'retry_after'      => $int(),
						'noindex'          => $bool(),
						'block_robots_txt' => $bool(),
						'disable_sitemaps' => $bool(),
						'meta_title'       => $str(),
						'meta_description' => $str(),
						'og_image_id'      => $int(),
					)
				),
				'misc'      => $obj(
					array(
						'delete_data_on_uninstall' => $bool(),
					)
				),
			)
		);
	}
}
