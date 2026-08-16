/**
 * Webpack configuration.
 *
 * Extends the one @wordpress/scripts ships, changing only the entry.
 *
 * Passing an entry file positionally -- `wp-scripts build src/admin/index.tsx`
 * -- names the output after the whole filename, so the bundle came out as
 * `index.tsx.js` with `index.tsx.asset.php` beside it, while class-admin.php
 * looks for `build/index.js` and `build/index.asset.php`. The plugin then
 * enqueues nothing, with no error anywhere: the admin screen just renders an
 * empty page. Naming the entry explicitly keeps the output at `index.js`
 * whatever extension the source has.
 */

const defaultConfig = require( '@wordpress/scripts/config/webpack.config' );

module.exports = {
	...defaultConfig,
	entry: {
		index: './src/admin/index.tsx',
	},
};
