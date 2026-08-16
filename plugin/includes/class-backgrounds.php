<?php
/**
 * The bundled background images.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

namespace OpenMM;

defined( 'ABSPATH' ) || exit;

/**
 * Registry for the photographs that ship with the plugin.
 *
 * Every image is CC0, so there is no attribution requirement and nothing here
 * has to appear on the front end. Provenance lives in assets/backgrounds/CREDITS.txt
 * and is surfaced in the admin so a site owner can check it without digging
 * through the plugin folder.
 */
final class Backgrounds {

	/**
	 * Directory the images live in, relative to the plugin root.
	 *
	 * @var string
	 */
	private const DIR = 'assets/backgrounds/';

	/**
	 * The bundled set.
	 *
	 * Keys are the stored setting values, so they must stay stable across
	 * releases: changing one silently resets the background on every site using
	 * it.
	 *
	 * `min_overlay` is the smallest darkening, as a percentage, at which white
	 * body text still reaches WCAG AA (4.5:1) over that photograph. The values
	 * are measured from the shipped files by sampling the band the text sits in
	 * and compositing the overlay colour over it, not estimated by eye.
	 *
	 * Note what this replaced: an earlier `tone` field described whether the
	 * photo itself was pale or dark, and the admin used it to pick a text
	 * colour. That was wrong, because a dark overlay is always composited on
	 * top, so every photo ends up dark behind the text and light text is always
	 * the right answer. What actually varies between photos is how much overlay
	 * they need, which is what this records.
	 *
	 * @return array<string, array<string, string|int>>
	 */
	public static function all(): array {
		$presets = array(
			'misty-forest' => array(
				'label'       => __( 'Misty forest', 'open-maintenance-mode' ),
				'accent'      => '#8fa5a8',
				'min_overlay' => 45,
			),
			'frozen-lake'  => array(
				'label'       => __( 'Frozen lake', 'open-maintenance-mode' ),
				'accent'      => '#7fa8c9',
				'min_overlay' => 40,
			),
			'snow-summit'  => array(
				'label'       => __( 'Snow summit', 'open-maintenance-mode' ),
				'accent'      => '#8ab4d8',
				'min_overlay' => 35,
			),
			'pine-slope'   => array(
				'label'       => __( 'Pine slope', 'open-maintenance-mode' ),
				'accent'      => '#7fa88a',
				'min_overlay' => 35,
			),
			'green-valley' => array(
				'label'       => __( 'Green valley', 'open-maintenance-mode' ),
				'accent'      => '#8ec36b',
				'min_overlay' => 20,
			),
			'red-desert'   => array(
				'label'       => __( 'Red desert', 'open-maintenance-mode' ),
				'accent'      => '#e0885c',
				'min_overlay' => 10,
			),
		);

		/**
		 * Filter the bundled background presets.
		 *
		 * Add your own by returning an extra entry whose key matches a file in
		 * the directory given by the omm_background_url filter.
		 *
		 * @param array $presets Preset definitions keyed by slug.
		 */
		return (array) apply_filters( 'openmm_background_presets', $presets );
	}

	/**
	 * Whether a slug names a bundled background.
	 *
	 * @param string $slug Candidate slug.
	 * @return bool
	 */
	public static function exists( string $slug ): bool {
		return array_key_exists( $slug, self::all() );
	}

	/**
	 * The default preset, used when none has been chosen.
	 *
	 * @return string
	 */
	public static function default_slug(): string {
		return 'misty-forest';
	}

	/**
	 * Public URL for a preset image.
	 *
	 * @param string $slug Preset slug.
	 * @return string Empty string when the slug is unknown.
	 */
	public static function url( string $slug ): string {
		if ( ! self::exists( $slug ) ) {
			return '';
		}

		$url = OPENMM_URL . self::DIR . $slug . '.webp';

		/**
		 * Filter the URL of a bundled background image.
		 *
		 * @param string $url  Absolute URL to the image.
		 * @param string $slug Preset slug.
		 */
		return (string) apply_filters( 'openmm_background_url', $url, $slug );
	}

	/**
	 * Preset definitions with their URLs, for the admin picker.
	 *
	 * @return array<int, array<string, string|int>>
	 */
	public static function for_admin(): array {
		$out = array();

		foreach ( self::all() as $slug => $preset ) {
			$out[] = array(
				'slug'       => $slug,
				'label'      => $preset['label'],
				'accent'     => $preset['accent'],
				'minOverlay' => (int) ( $preset['min_overlay'] ?? 40 ),
				'url'        => self::url( $slug ),
			);
		}

		return $out;
	}
}
