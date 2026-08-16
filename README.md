<div align="center">

<img src="wporg-assets/icon-256x256.png" width="128" alt="Open Maintenance Mode">

# Open Maintenance Mode

**Maintenance mode and coming soon for WordPress — free, open source, no pro tier.**

[![WordPress](https://img.shields.io/badge/WordPress-6.5%2B-21759B?logo=wordpress&logoColor=white)](https://wordpress.org/)
[![Tested up to](https://img.shields.io/badge/tested%20up%20to-7.0-21759B?logo=wordpress&logoColor=white)](https://wordpress.org/download/releases/)
[![PHP](https://img.shields.io/badge/PHP-8.0%2B-777BB4?logo=php&logoColor=white)](https://www.php.net/supported-versions.php)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-wp--element-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Tests](https://img.shields.io/badge/tests-123%20passing-3FB950?logo=jest&logoColor=white)](#testing)
[![Plugin Check](https://img.shields.io/badge/Plugin%20Check-clean-3FB950?logo=wordpress&logoColor=white)](https://wordpress.org/plugins/plugin-check/)
[![License](https://img.shields.io/badge/license-GPLv2%2B-blue?logo=gnu&logoColor=white)](plugin/LICENSE)

</div>

## What makes it different

Most maintenance plugins get the visible part right and the invisible part wrong. This one is built around the parts you cannot see from a browser:

- **HTTP 503 with `Retry-After`** in maintenance mode, plain 200 in coming soon mode.
- **`robots.txt`, favicons, feeds and sitemaps keep working.** `template_redirect` fires before WordPress dispatches any of them, so a naive implementation answers all four with maintenance HTML and quietly destroys the site's crawl directives. The site still looks fine in a browser.
- **The REST API is closed too, if you want it.** A "locked" site normally still serves every post from `/wp-json/wp/v2/posts`.
- **No external requests at all.** No fonts, no CDN, no analytics, no phone-home.
- **A rule tester** that runs the same code as the gatekeeper, so it cannot tell you something different from what visitors get.

## Screenshots

| | |
|---|---|
| ![Status tab](wporg-assets/screenshot-1.png) | ![Design tab](wporg-assets/screenshot-2.png) |
| **Status** — the main switch, mode and scheduling. | **Design** — the preview is the editor, with every tool beside it. |
| ![Targeting tab](wporg-assets/screenshot-3.png) | ![Access tab](wporg-assets/screenshot-4.png) |
| **Targeting** — choose what stays public, and test a URL against the rules. | **Access** — bypass roles, capabilities and the secret preview link. |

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

`test:js` covers the preview renderer, the hotspot injector, the settings merge and the local/UTC boundary in jsdom.

No gate renders the admin screen. `screenshots` drives headless Chromium through all seven tabs and is the only check on the CSS and the React output.

## Development notes

### TypeScript

`lint` runs `tsc --noEmit` as a step of its own because `@wordpress/scripts` compiles through `babel-loader`, which strips types without checking them. Without a separate `tsc` run, a type error builds and ships silently.

The `@wordpress/*` packages are devDependencies for their `.d.ts` files only. At runtime they remain externals mapped to the `wp.*` globals by `@wordpress/dependency-extraction-webpack-plugin`, so none of them reach the bundle.

Their type coverage is uneven: `components` is complete, `core-data` is partial and its `getEntityRecord` returns a union that does not narrow by entity, and `media-utils` declares `MediaUpload` with no props. Casts are confined to a single place and commented — `src/admin/components/MediaUpload.tsx` is the seam to delete if upstream ships real types.

`typescript` is pinned to `~6.0.3`. `@wordpress/scripts` depends on `@typescript-eslint` 6 and in turn `ts-api-utils` 1.x, which reads the compiler API directly. TypeScript 7 restructured that API, and installing it fails `lint` with an error unrelated in appearance to a version mismatch.

### Build

`webpack.config.js` sets the entry name. A positional entry (`wp-scripts build src/admin/index.tsx`) names the output after the full filename, producing `build/index.tsx.js` while `class-admin.php` enqueues `build/index.js`.

### Translations

`wp i18n make-pot` does not read `.ts`/`.tsx` ([wp-cli/i18n-command#176](https://github.com/wp-cli/i18n-command/issues/176)) and exits successfully when it extracts nothing, so `pot` scans the compiled `plugin/build` instead of `src`. Run `build` first; the template should contain 269 strings.

JavaScript references therefore point at `plugin/build/index.js`, since the bundle is minified. Source maps do not improve them.

### Settings

The admin reads settings through the `root`/`site` entity, which returns the option as stored. `Settings::merge()` runs in `Settings::get()`, which REST does not call, so a stored option can be missing entire branches.

`src/admin/utils/settings.ts` merges `adminData.defaults` over it once in `App.tsx`, which is what allows the panels to read nested settings without guarding each branch.

## Requirements

PHP 8.0 is the floor because named arguments let the lock engine take a single `Request_Context` rather than four same-typed positional strings a call site can silently transpose.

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

## Links

[![Source](https://img.shields.io/badge/Source-open--maintenance--mode-181717?logo=github&logoColor=white)](https://github.com/srad/open-maintenance-mode)
[![Website](https://img.shields.io/badge/Website-sedrad.com-0f172a?logo=firefoxbrowser&logoColor=white)](https://sedrad.com)
[![Instagram](https://img.shields.io/badge/Instagram-sedrad__com-E4405F?logo=instagram&logoColor=white)](https://www.instagram.com/sedrad_com/)
[![Google Play](https://img.shields.io/badge/Google%20Play-sedrad.com-414141?logo=googleplay&logoColor=white)](https://play.google.com/store/apps/developer?id=sedrad.com)

## Licence

Copyright © 2026 [Saman Sedighi Rad](https://sedrad.com).

Licensed under the [GNU General Public License v2 or later](plugin/LICENSE). You may use, modify and redistribute it, including commercially, provided derivative works remain under the same licence and ship their source.

The bundled background photographs are CC0; see [`plugin/assets/backgrounds/CREDITS.txt`](plugin/assets/backgrounds/CREDITS.txt).
