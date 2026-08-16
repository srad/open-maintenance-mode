/**
 * Locked page behaviour: countdown, subscribe form, live preview receiver.
 *
 * No dependencies and no build step. This file has to run on a site whose theme
 * or plugins may be mid-failure, so it assumes nothing beyond the DOM.
 */
( function () {
	'use strict';

	/**
	 * Start the countdown, if the page has one.
	 */
	function initCountdown() {
		var el = document.querySelector( '[data-openmm-countdown]' );

		if ( ! el ) {
			return;
		}

		var target = Date.parse( el.getAttribute( 'data-openmm-countdown' ) );

		if ( isNaN( target ) ) {
			el.hidden = true;
			return;
		}

		var units = {
			days: el.querySelector( '[data-openmm-unit="days"]' ),
			hours: el.querySelector( '[data-openmm-unit="hours"]' ),
			minutes: el.querySelector( '[data-openmm-unit="minutes"]' ),
			seconds: el.querySelector( '[data-openmm-unit="seconds"]' ),
		};

		function tick() {
			var remaining = Math.max( 0, target - Date.now() );
			var totalSeconds = Math.floor( remaining / 1000 );

			var days = Math.floor( totalSeconds / 86400 );
			var hours = Math.floor( ( totalSeconds % 86400 ) / 3600 );
			var minutes = Math.floor( ( totalSeconds % 3600 ) / 60 );
			var seconds = totalSeconds % 60;

			if ( units.days ) {
				units.days.textContent = String( days );
			}
			if ( units.hours ) {
				units.hours.textContent = String( hours );
			}
			if ( units.minutes ) {
				units.minutes.textContent = String( minutes );
			}
			if ( units.seconds ) {
				units.seconds.textContent = String( seconds );
			}

			if ( remaining <= 0 ) {
				window.clearInterval( timer );
			}
		}

		tick();
		var timer = window.setInterval( tick, 1000 );
	}

	/**
	 * Wire the subscribe form to the REST endpoint.
	 */
	function initSubscribe() {
		var form = document.querySelector( '[data-openmm-subscribe]' );

		if ( ! form ) {
			return;
		}

		var feedback = form.querySelector( '[data-openmm-feedback]' );
		var button = form.querySelector( 'button[type="submit"]' );

		form.addEventListener( 'submit', function ( event ) {
			event.preventDefault();

			var data = new FormData( form );

			if ( button ) {
				button.disabled = true;
			}

			if ( feedback ) {
				feedback.textContent = '';
				feedback.removeAttribute( 'data-state' );
			}

			window
				.fetch( form.getAttribute( 'data-endpoint' ), {
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
						'X-WP-Nonce': form.getAttribute( 'data-nonce' ) || '',
					},
					body: JSON.stringify( {
						email: data.get( 'email' ) || '',
						website: data.get( 'website' ) || '',
						rendered_at: data.get( 'rendered_at' ) || '',
					} ),
				} )
				.then( function ( response ) {
					return response.json().then( function ( body ) {
						return { ok: response.ok, body: body };
					} );
				} )
				.then( function ( result ) {
					if ( ! feedback ) {
						return;
					}

					if ( result.ok ) {
						feedback.textContent = result.body.message || '';
						form.reset();
					} else {
						feedback.textContent =
							( result.body && result.body.message ) || 'Something went wrong.';
						feedback.setAttribute( 'data-state', 'error' );
					}
				} )
				.catch( function () {
					if ( feedback ) {
						feedback.textContent = 'Something went wrong.';
						feedback.setAttribute( 'data-state', 'error' );
					}
				} )
				.then( function () {
					if ( button ) {
						button.disabled = false;
					}
				} );
		} );
	}

	/**
	 * Accept live preview updates from the admin screen.
	 *
	 * Only CSS custom properties and a small set of text nodes are ever written,
	 * and only for same-origin messages.
	 */
	function initPreviewBridge() {
		if ( ! document.body.classList.contains( 'openmm-is-preview' ) ) {
			return;
		}

		window.addEventListener( 'message', function ( event ) {
			if ( event.origin !== window.location.origin ) {
				return;
			}

			var payload = event.data;

			if ( ! payload || payload.type !== 'openmm-preview-update' ) {
				return;
			}

			if ( payload.vars && typeof payload.vars === 'object' ) {
				Object.keys( payload.vars ).forEach( function ( name ) {
					if ( name.indexOf( '--openmm-' ) === 0 ) {
						document.body.style.setProperty( name, String( payload.vars[ name ] ) );
					}
				} );
			}

			if ( payload.text && typeof payload.text === 'object' ) {
				Object.keys( payload.text ).forEach( function ( selector ) {
					var node = document.querySelector( selector );

					if ( node ) {
						node.textContent = String( payload.text[ selector ] );
					}
				} );
			}
		} );

		if ( window.parent !== window ) {
			window.parent.postMessage( { type: 'openmm-preview-ready' }, window.location.origin );
		}
	}

	function init() {
		initCountdown();
		initSubscribe();
		initPreviewBridge();
	}

	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
} )();
