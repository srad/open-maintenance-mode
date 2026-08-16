# Open Maintenance Mode

A free, GPL-licensed maintenance mode and coming soon plugin for WordPress.

Copyright © 2026 [Saman Sedighi Rad](https://sedrad.com). Licensed under GPLv2 or later.

Everything is free. There is no pro tier and no feature held back.

## Links

[![Source](https://img.shields.io/badge/Source-open--maintenance--mode-181717?logo=github&logoColor=white)](https://github.com/srad/open-maintenance-mode)
[![Website](https://img.shields.io/badge/Website-sedrad.com-0f172a?logo=firefoxbrowser&logoColor=white)](https://sedrad.com)
[![Instagram](https://img.shields.io/badge/Instagram-sedrad__com-E4405F?logo=instagram&logoColor=white)](https://www.instagram.com/sedrad_com/)
[![Google Play](https://img.shields.io/badge/Google%20Play-sedrad.com-414141?logo=googleplay&logoColor=white)](https://play.google.com/store/apps/developer?id=sedrad.com)

- Source code — <https://github.com/srad/open-maintenance-mode>
- Website — <https://sedrad.com>
- Instagram — <https://www.instagram.com/sedrad_com/>
- Google Play — <https://play.google.com/store/apps/developer?id=sedrad.com>

## What makes it different

Most maintenance plugins get the visible part right and the invisible part wrong. This one is built around the parts you cannot see from a browser:

- **HTTP 503 with `Retry-After`** in maintenance mode, plain 200 in coming soon mode.
- **`robots.txt`, favicons, feeds and sitemaps keep working.** `template_redirect` fires before WordPress dispatches any of them, so a naive implementation answers all four with maintenance HTML and quietly destroys the site's crawl directives. The site still looks fine in a browser.
- **The REST API is closed too, if you want it.** A "locked" site normally still serves every post from `/wp-json/wp/v2/posts`.
- **No external requests at all.** No fonts, no CDN, no analytics, no phone-home.
- **A rule tester** that runs the same code as the gatekeeper, so it cannot tell you something different from what visitors get.

## Repository layout

```
plugin/     The plugin. Only this directory ships; it is what goes into SVN trunk.
src/        React admin screen in TypeScript, compiled into plugin/build.
tests/      PHPUnit tests.
scripts/    PowerShell development commands.
tools/      Development-only mu-plugin, mapped into the container.
```

Keeping everything shippable inside `plugin/` means the directory Plugin Check scans is byte-for-byte what users download, and packaging is a copy rather than an exclusion list somebody has to maintain.

## Getting started

Requires **Docker Desktop** (running) and **Node 18+**. No local PHP, Composer or WP-CLI needed — all of that runs in containers.

```powershell
.\scripts\omm.ps1 setup
```

That installs dependencies, starts WordPress, seeds test content and activates the plugin. Then:

- Site: <http://localhost:8888> — `admin` / `password`
- `.\scripts\omm.ps1 watch` rebuilds the admin bundle as you edit

## Commands

| Command | What it does |
|---|---|
| `setup` | Empty checkout to a browsable, seeded site |
| `up` / `down` / `reset` / `destroy` | Manage the environment |
| `seed` | Recreate test content |
| `build` / `watch` | Build the admin bundle |
| `wp <args>` | WP-CLI inside the container |
| `lint` | ESLint + `tsc --noEmit` + PHPCS |
| `test` | PHPUnit |
| `smoke` | HTTP assertions against the running site |
| `check` | Plugin Check — the wordpress.org gate |
| `verify` | All gates in order |
| `version <x.y.z>` | Bump the version everywhere it appears |
| `package` | Build a distributable zip |
| `banner` | Generate the wordpress.org header banners |
| `pot` | Regenerate the translation template |

## Testing

`test` covers the logic where a mistake is silent: targeting precedence and wildcards, every bypass path, schedule boundaries across timezones, and the settings sanitiser.

`smoke` covers what unit tests structurally cannot see — real HTTP responses, status codes and headers against a running site. It snapshots your settings first and restores them in a `finally`, so an aborted run never leaves your dev site locked.

**No gate sees the screen.** The CSS and the React render are covered by lint, build and looking — which is why `screenshots` is automated and drives all seven tabs. Every visual defect in this project has been found by eye: the blank admin screen described below passed the build, ESLint, `tsc`, 57 JS tests, 66 PHP tests, 14 smoke checks and Plugin Check. Run `screenshots` and open them.

### Type checking is its own gate

The admin is TypeScript, and `lint` runs `tsc --noEmit` as a separate step from ESLint. It has to: `@wordpress/scripts` compiles `.ts`/`.tsx` through `babel-loader`, which **strips** types without checking them. A type error compiles, bundles and ships in silence unless `tsc` runs on its own.

The `@wordpress/*` packages are devDependencies here purely for their `.d.ts` files — at runtime they stay externals mapped to the `wp.*` globals by `@wordpress/dependency-extraction-webpack-plugin`, so none of them are in the bundle.

Their type coverage is uneven. `components` is fully typed; `core-data` is partial and its `getEntityRecord` returns a union that does not narrow by entity; `media-utils` declares `MediaUpload` with no props at all. Where a cast is unavoidable it is confined to one place with the reason written down — `src/admin/components/MediaUpload.tsx` is the clearest example, and the file to delete if upstream ever ships real types.

### A note on the TypeScript pin

`typescript` is pinned to `~6.0.3`. `@wordpress/scripts` pulls in `@typescript-eslint` 6, which pulls in `ts-api-utils` 1.x, which reads the TypeScript compiler API directly. TypeScript 7 is the Go rewrite and restructured that API, so installing it makes `lint` fail outright with a `Cannot read properties of undefined` error that looks nothing like a version problem. Do not bump it past 6 until `@wordpress/scripts` ships a newer `@typescript-eslint`.

### Why webpack.config.js exists

It sets one thing: the entry name. Passing the entry positionally (`wp-scripts build src/admin/index.tsx`) names the output after the whole filename, so the bundle lands at `build/index.tsx.js` while `class-admin.php` enqueues `build/index.js` — the admin screen then renders blank with no error anywhere.

### Translations are extracted from the build, not from src

`wp i18n make-pot` has never read `.ts`/`.tsx` ([wp-cli/i18n-command#176](https://github.com/wp-cli/i18n-command/issues/176)) and it reports success when it finds nothing — so pointing it at `src/` produced a template holding only the PHP strings and left the entire admin screen untranslatable. `pot` therefore scans the compiled `plugin/build`, which is the workaround the WP-CLI docs give.

**Run `build` before `pot`**, or you regenerate against a stale bundle. The result should hold **269** strings; if it is 55, it is scanning `src/` again.

The cost is that JS references read `plugin/build/index.js:3`, because the bundle is minified. Source maps do not improve them on this version.

### The settings object arrives incomplete

The admin reads settings through the `root`/`site` entity, which returns the option **exactly as stored**. `Settings::merge()` — the thing that layers a stored option over the defaults — runs in `Settings::get()`, which the REST route never calls. An option written by an older version, by WP-CLI, or by anything that saved a subset is missing whole branches.

`src/admin/utils/settings.ts` merges `adminData.defaults` over it once, in `App.tsx`. That is what lets every panel read `settings.content.countdown` without a guard of its own. Remove it and the admin renders blank with `can't access property "enabled"` — which is precisely how it broke once, with every gate green.

## Requirements

- WordPress 6.5+
- PHP 8.0+

PHP 8.0 is the floor because named arguments are what let the lock engine take a single `Request_Context` instead of four same-typed positional strings that a call site can silently transpose.

## Releasing

```powershell
.\scripts\omm.ps1 version 1.1.0   # header, VERSION constant, readme.txt, package.json
.\scripts\omm.ps1 verify          # must be clean
.\scripts\omm.ps1 package
```

Then, in the SVN checkout:

```bash
# Copy dist/open-maintenance-mode/* into trunk, then:
svn cp trunk tags/1.1.0
svn ci -m "Release 1.1.0"
```

Only the contents of `plugin/` ever reach SVN. `node_modules/`, `vendor/`, `src/` and `tests/` do not. `plugin/build/` **is** committed — SVN has no build step, so the compiled bundle has to be there.

Banner, icon and screenshots live in `wporg-assets/` and go to SVN `/assets`, never into the plugin zip.

## Hooks

```php
// Decide per-request whether the maintenance page is shown.
add_filter( 'openmm_should_show_maintenance_page', function ( $show, $context ) {
	return $show;
}, 10, 2 );

// Supply the real client IP when behind a trusted proxy.
add_filter( 'openmm_client_ip', function ( $ip ) {
	return $ip;
} );

// Use your own template.
add_filter( 'openmm_template_path', function ( $path ) {
	return $path;
} );

// Flush a page cache the plugin does not know about.
add_action( 'openmm_purge_caches', function () {} );
```

## Locked out?

```php
define( 'OPENMM_DISABLE', true );
```

in `wp-config.php` switches the lock off unconditionally.
