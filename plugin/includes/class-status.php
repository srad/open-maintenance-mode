<?php
/**
 * Whether the lock is active right now.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

namespace OpenMM;

defined( 'ABSPATH' ) || exit;

/**
 * Resolves the lock's current state from the toggle and the schedule window.
 *
 * The state is deliberately richer than a boolean so the admin can explain
 * itself: "scheduled to start in 3 hours" and "window ended 2 hours ago" are
 * both states a user needs to see, and both look identical through a bool.
 */
final class Status {

	/**
	 * Lock is switched off.
	 *
	 * @var string
	 */
	public const OFF = 'off';

	/**
	 * Lock is on and enforcing right now.
	 *
	 * @var string
	 */
	public const ACTIVE = 'active';

	/**
	 * Lock is on but its window has not started.
	 *
	 * @var string
	 */
	public const SCHEDULED = 'scheduled';

	/**
	 * Lock is on but its window has passed.
	 *
	 * @var string
	 */
	public const EXPIRED = 'expired';

	/**
	 * Lock is disabled by the OPENMM_DISABLE constant.
	 *
	 * @var string
	 */
	public const DISABLED_BY_CONSTANT = 'disabled_by_constant';

	/**
	 * Whether the lock is currently enforcing.
	 *
	 * @return bool
	 */
	public static function is_active(): bool {
		return self::ACTIVE === self::state();
	}

	/**
	 * The lock's current state.
	 *
	 * @return string One of the class constants.
	 */
	public static function state(): string {
		if ( defined( 'OPENMM_DISABLE' ) && OPENMM_DISABLE ) {
			return self::DISABLED_BY_CONSTANT;
		}

		$settings = Settings::get();

		if ( empty( $settings['enabled'] ) ) {
			return self::OFF;
		}

		$schedule = $settings['schedule'];

		if ( empty( $schedule['enabled'] ) ) {
			return self::ACTIVE;
		}

		$now   = self::now();
		$start = self::to_timestamp( (string) $schedule['start_utc'] );
		$end   = self::to_timestamp( (string) $schedule['end_utc'] );

		if ( null !== $start && $now < $start ) {
			return self::SCHEDULED;
		}

		if ( null !== $end && $now >= $end ) {
			return self::EXPIRED;
		}

		return self::ACTIVE;
	}

	/**
	 * Seconds until the scheduled end, for the Retry-After header.
	 *
	 * Falls back to the configured fixed value when there is no end date, and is
	 * always clamped positive: an elapsed end date would otherwise produce a
	 * negative Retry-After.
	 *
	 * @return int
	 */
	public static function retry_after_seconds(): int {
		$settings = Settings::get();
		$fallback = max( 60, (int) $settings['seo']['retry_after'] );

		if ( empty( $settings['schedule']['enabled'] ) ) {
			return $fallback;
		}

		$end = self::to_timestamp( (string) $settings['schedule']['end_utc'] );

		if ( null === $end ) {
			return $fallback;
		}

		$remaining = $end - self::now();

		return $remaining > 0 ? $remaining : $fallback;
	}

	/**
	 * The scheduled end as an ISO 8601 string, or an empty string.
	 *
	 * @return string
	 */
	public static function scheduled_end(): string {
		$settings = Settings::get();

		if ( empty( $settings['schedule']['enabled'] ) ) {
			return '';
		}

		return (string) $settings['schedule']['end_utc'];
	}

	/**
	 * Current time as a UTC timestamp.
	 *
	 * @return int
	 */
	private static function now(): int {
		return current_datetime()->getTimestamp();
	}

	/**
	 * Convert a stored UTC datetime string to a timestamp.
	 *
	 * @param string $value Stored value.
	 * @return int|null Null when unset or unparseable.
	 */
	private static function to_timestamp( string $value ): ?int {
		$value = trim( $value );

		if ( '' === $value ) {
			return null;
		}

		try {
			$date = new \DateTimeImmutable( $value, new \DateTimeZone( 'UTC' ) );
		} catch ( \Exception $e ) {
			return null;
		}

		return $date->getTimestamp();
	}
}
