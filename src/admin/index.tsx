/**
 * Admin application entry point.
 */

import domReady from '@wordpress/dom-ready';
import { createRoot } from '@wordpress/element';

import App from './App';
import './style.scss';

domReady( () => {
	const container = document.getElementById( 'openmm-admin-root' );

	if ( ! container ) {
		return;
	}

	createRoot( container ).render( <App /> );
} );
