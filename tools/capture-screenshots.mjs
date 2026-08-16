/**
 * Capture the admin, one image per tab.
 *
 * Taking these by hand produced a set that did not look like one site: settings
 * changed between shots, some were scrolled and some were not, and a profile
 * dropdown was open in two of them. None of that is carelessness so much as an
 * unreasonable ask -- four identical-looking captures of a live application is
 * not something a person should be doing by hand.
 *
 * So the state is set through WP-CLI before anything is captured, and every shot
 * is taken from the top of a freshly loaded page at exactly the same viewport.
 *
 * Every tab is captured, not just the four the directory listing uses. The extra
 * three cost seconds and turn this into a layout check across the whole admin --
 * which is how the wrapping tab label and the full-width buttons were found in
 * the first place.
 *
 * Playwright comes in with @wordpress/scripts, so this adds no dependency.
 */

import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const SITE = process.env.OPENMM_SITE || 'http://localhost:8888';
const USER = process.env.OPENMM_USER || 'admin';
const PASS = process.env.OPENMM_PASS || 'password';

// 4:3 at twice the target, so the desktop layout is well clear of the 1100px
// breakpoint and the downsample supersamples rather than blurs.
const VIEWPORT = { width: 1600, height: 1200 };

const OUT = path.resolve( process.argv[ 2 ] || 'tmp' );

/**
 * Every tab, in screen order.
 *
 * `ship` marks the four the directory listing uses; the rest are captured for
 * review only. Their numbering matches the captions in readme.txt, so a
 * reordering here would need the captions changed to match.
 */
const TABS = [
	{ name: 'Status', file: 'screenshot-1.png', ship: true },
	{ name: 'Design', file: 'screenshot-2.png', ship: true },
	{ name: 'Targeting', file: 'screenshot-3.png', ship: true },
	{ name: 'Access', file: 'screenshot-4.png', ship: true },
	{ name: 'Content', file: 'tab-content.png', ship: false },
	{ name: 'Surfaces & SEO', file: 'tab-surfaces.png', ship: false },
	{ name: 'Subscribers', file: 'tab-subscribers.png', ship: false },
];

/**
 * Wait for the admin app to finish rendering.
 *
 * Deliberately forgiving. An earlier version waited on every image reporting
 * complete, which hung for thirty seconds and captured nothing; a screenshot
 * script that fails hard on a slow asset is worse than one that waits a beat and
 * takes the picture.
 *
 * @param {import('playwright').Page} page Page to settle.
 */
async function settle( page ) {
	await page.waitForSelector( '.openmm-app .openmm-tabs', { timeout: 20000 } );

	// Give React a moment past mount, then let the network go quiet if it will.
	await page.waitForLoadState( 'networkidle' ).catch( () => {} );
	await page.waitForTimeout( 800 );
}

const browser = await chromium.launch();
const context = await browser.newContext( {
	viewport: VIEWPORT,
	deviceScaleFactor: 1,
	reducedMotion: 'reduce',
} );

const page = await context.newPage();

console.log( `Signing in to ${ SITE }` );

await page.goto( `${ SITE }/wp-login.php`, { waitUntil: 'domcontentloaded' } );
await page.fill( '#user_login', USER );
await page.fill( '#user_pass', PASS );
await Promise.all( [
	page.waitForURL( /wp-admin/, { timeout: 30000 } ),
	page.click( '#wp-submit' ),
] );

await mkdir( OUT, { recursive: true } );

for ( const tab of TABS ) {
	try {
		await page.goto(
			`${ SITE }/wp-admin/admin.php?page=open-maintenance-mode`,
			{ waitUntil: 'domcontentloaded' }
		);

		await settle( page );

		// By visible label rather than index, so reordering the tabs cannot
		// silently shuffle which caption describes which picture.
		await page
			.getByRole( 'tab', { name: tab.name, exact: true } )
			.click();

		await settle( page );

		// Every shot starts from the top, which is what the hand-taken set
		// failed to do consistently.
		await page.evaluate( () => window.scrollTo( 0, 0 ) );

		// Park the pointer somewhere harmless: a stray hover opens the profile
		// dropdown or paints a region outline into the frame.
		await page.mouse.move( 4, 700 );
		await page.waitForTimeout( 300 );

		await page.screenshot( { path: path.join( OUT, tab.file ) } );

		console.log( `  ${ tab.ship ? '*' : ' ' } ${ tab.file.padEnd( 22 ) } ${ tab.name }` );
	} catch ( error ) {
		// One awkward tab should not cost the whole run. Save what the page
		// looked like when it gave up, which is far more use than a stack trace.
		const debug = path.join( OUT, `failed-${ tab.file }` );
		await page.screenshot( { path: debug } ).catch( () => {} );

		console.error( `  ! ${ tab.name }: ${ error.message.split( '\n' )[ 0 ] }` );
		console.error( `    what it looked like: ${ debug }` );
	}
}

await browser.close();

console.log( '\n* ships in wporg-assets; the rest are for reviewing the layout' );
