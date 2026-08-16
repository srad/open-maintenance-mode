/**
 * ESLint configuration.
 */

module.exports = {
	extends: [ 'plugin:@wordpress/eslint-plugin/recommended' ],
	overrides: [
		{
			files: [ 'src/**/*.{js,ts,tsx}' ],
			rules: {
				/**
				 * The settings object mirrors the PHP option and its REST schema,
				 * which are snake_case by WordPress convention. Renaming the keys
				 * in JavaScript would mean translating every key at the boundary,
				 * and a mistranslated key fails silently: the field just stops
				 * saving. Keeping one spelling across both languages is worth more
				 * than the naming rule here.
				 */
				camelcase: 'off',
			},
		},
		{
			/**
			 * TypeScript carries the parameter names, types and optionality that
			 * these rules exist to document, and it checks them -- a JSDoc @param
			 * only asserts. Requiring both means writing every signature twice
			 * and letting the copies drift; the interfaces above each component
			 * are the single description, with prose kept in the JSDoc block.
			 */
			files: [ 'src/**/*.{ts,tsx}' ],
			rules: {
				'jsdoc/require-param': 'off',
				'jsdoc/require-param-type': 'off',
				'jsdoc/require-returns-type': 'off',
			},
		},
		{
			// describe/it/expect are injected by the test runner, so without
			// this every assertion reads as an undefined global.
			files: [ 'src/**/test/**/*.{js,ts,tsx}' ],
			env: { jest: true },
		},
	],
};
