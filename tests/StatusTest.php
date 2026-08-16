<?php
/**
 * Schedule and lock state tests.
 *
 * @package OpenMaintenanceMode
 */

declare( strict_types = 1 );

use OpenMM\Settings;
use OpenMM\Status;

/**
 * Covers when the lock is considered active.
 *
 * Schedule boundaries are stored in UTC precisely so these cases stay
 * predictable regardless of the site's timezone, which is what the timezone
 * tests below pin down.
 */
class StatusTest extends WP_UnitTestCase {

	/**
	 * Reset cached state between tests.
	 *
	 * @return void
	 */
	public function set_up(): void {
		parent::set_up();
		Settings::flush();
	}

	/**
	 * Store a settings shape.
	 *
	 * @param bool  $enabled  Whether the lock is on.
	 * @param array $schedule Schedule settings.
	 * @return void
	 */
	private function set_state( bool $enabled, array $schedule = array() ): void {
		$settings             = Settings::defaults();
		$settings['enabled']  = $enabled;
		$settings['schedule'] = array_merge( $settings['schedule'], $schedule );

		update_option( Settings::OPTION, $settings );
		Settings::flush();
	}

	/**
	 * A UTC timestamp offset from now.
	 *
	 * @param int $seconds Offset in seconds.
	 * @return string
	 */
	private function offset( int $seconds ): string {
		return gmdate( 'Y-m-d\TH:i:s\Z', time() + $seconds );
	}

	/**
	 * The toggle alone governs when there is no schedule.
	 *
	 * @return void
	 */
	public function test_disabled_is_off(): void {
		$this->set_state( false );

		$this->assertSame( Status::OFF, Status::state() );
		$this->assertFalse( Status::is_active() );
	}

	/**
	 * Enabled without a schedule is simply active.
	 *
	 * @return void
	 */
	public function test_enabled_without_schedule_is_active(): void {
		$this->set_state( true );

		$this->assertSame( Status::ACTIVE, Status::state() );
		$this->assertTrue( Status::is_active() );
	}

	/**
	 * A window that has not opened yet reads as scheduled, not active.
	 *
	 * @return void
	 */
	public function test_future_window_is_scheduled(): void {
		$this->set_state(
			true,
			array(
				'enabled'   => true,
				'start_utc' => $this->offset( HOUR_IN_SECONDS ),
				'end_utc'   => $this->offset( 2 * HOUR_IN_SECONDS ),
			)
		);

		$this->assertSame( Status::SCHEDULED, Status::state() );
		$this->assertFalse( Status::is_active() );
	}

	/**
	 * A window in progress is active.
	 *
	 * @return void
	 */
	public function test_current_window_is_active(): void {
		$this->set_state(
			true,
			array(
				'enabled'   => true,
				'start_utc' => $this->offset( -HOUR_IN_SECONDS ),
				'end_utc'   => $this->offset( HOUR_IN_SECONDS ),
			)
		);

		$this->assertSame( Status::ACTIVE, Status::state() );
	}

	/**
	 * A window that has passed lifts the lock on its own.
	 *
	 * @return void
	 */
	public function test_past_window_is_expired(): void {
		$this->set_state(
			true,
			array(
				'enabled'   => true,
				'start_utc' => $this->offset( -2 * HOUR_IN_SECONDS ),
				'end_utc'   => $this->offset( -HOUR_IN_SECONDS ),
			)
		);

		$this->assertSame( Status::EXPIRED, Status::state() );
		$this->assertFalse( Status::is_active() );
	}

	/**
	 * A window with only a start behaves as open ended.
	 *
	 * @return void
	 */
	public function test_open_ended_window(): void {
		$this->set_state(
			true,
			array(
				'enabled'   => true,
				'start_utc' => $this->offset( -HOUR_IN_SECONDS ),
				'end_utc'   => '',
			)
		);

		$this->assertSame( Status::ACTIVE, Status::state() );
	}

	/**
	 * The verdict does not change with the site's timezone.
	 *
	 * @return void
	 */
	public function test_timezone_does_not_change_the_verdict(): void {
		$this->set_state(
			true,
			array(
				'enabled'   => true,
				'start_utc' => $this->offset( -HOUR_IN_SECONDS ),
				'end_utc'   => $this->offset( HOUR_IN_SECONDS ),
			)
		);

		foreach ( array( 'UTC', 'Australia/Sydney', 'America/Los_Angeles', 'Europe/Berlin' ) as $timezone ) {
			update_option( 'timezone_string', $timezone );
			Settings::flush();

			$this->assertSame( Status::ACTIVE, Status::state(), "Failed for {$timezone}" );
		}

		update_option( 'timezone_string', 'UTC' );
	}

	/**
	 * Retry-After never goes negative once an end date has passed.
	 *
	 * A negative value is a malformed header, and the elapsed-window case is
	 * exactly when it would occur.
	 *
	 * @return void
	 */
	public function test_retry_after_is_never_negative(): void {
		$this->set_state(
			true,
			array(
				'enabled'   => true,
				'start_utc' => $this->offset( -2 * HOUR_IN_SECONDS ),
				'end_utc'   => $this->offset( -HOUR_IN_SECONDS ),
			)
		);

		$this->assertGreaterThan( 0, Status::retry_after_seconds() );
	}

	/**
	 * Retry-After counts down to a scheduled end.
	 *
	 * @return void
	 */
	public function test_retry_after_uses_the_scheduled_end(): void {
		$this->set_state(
			true,
			array(
				'enabled'   => true,
				'start_utc' => $this->offset( -60 ),
				'end_utc'   => $this->offset( 600 ),
			)
		);

		$retry = Status::retry_after_seconds();

		$this->assertGreaterThan( 500, $retry );
		$this->assertLessThanOrEqual( 600, $retry );
	}
}
