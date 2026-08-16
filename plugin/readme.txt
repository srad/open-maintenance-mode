=== Open Maintenance Mode ===
Contributors: srad
Tags: maintenance mode, coming soon, under construction, maintenance, launch
Requires at least: 6.5
Tested up to: 7.0
Requires PHP: 8.0
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Put your site into maintenance or coming soon mode, with real access control, scheduling and correct SEO behaviour. Free and open source.

== Description ==

Open Maintenance Mode hides your site behind a page you control while you work on it, and gets the details right that most maintenance plugins leave broken.

Everything is free. There is no pro version, no upsell, and no feature held back.

**Nothing leaves your server**

No external fonts, no CDN, no analytics, no phone-home. The plugin makes zero outbound requests, so it is GDPR-clean without any configuration.

**Correct SEO behaviour**

* Maintenance mode returns HTTP 503 with a `Retry-After` header, so search engines treat the outage as temporary instead of dropping your pages
* Coming soon mode returns HTTP 200, so a pre-launch page can be indexed
* `robots.txt`, favicons, feeds and sitemaps keep working — they are not swallowed by the maintenance page
* Optional `noindex`, robots disallow, and custom title, description and Open Graph tags

**Real access control**

* Let people through by capability or by role
* Allow specific IP addresses or CIDR ranges
* Generate a secret preview link so clients and colleagues can see the site without an account, and revoke it whenever you like

**Lock exactly what you want**

* Lock the whole site with exceptions, or lock only the pages you select
* Pick pages and posts from a searchable list or a browsable tree — never by typing IDs
* Match URLs with `*` wildcards for anything a list cannot express
* Test any URL against your rules and see which rule decided, before you rely on it

**Beyond page views**

A locked site normally still hands out every post through the REST API. You can close the REST API, feeds and XML-RPC too.

**Scheduling**

Set a start and end time and the site locks and unlocks itself. The countdown on the page can follow the same end time, so the two never disagree.

**The page itself**

* Logo, headline, message and footer
* Solid colour, gradient or full-screen image background with blur and overlay
* Countdown timer
* Email collection stored in your own database, exportable as CSV, with no third-party service involved
* Social links
* Custom CSS
* Accessible and responsive, with a contrast check that warns you before you ship an unreadable page

== Installation ==

1. Upload the plugin through Plugins → Add New → Upload, or install it from the plugin directory.
2. Activate it.
3. Go to **Maintenance** in the admin menu.
4. Write your message, then switch the lock on.

You will still see the site normally while logged in, so you can keep working.

== Frequently Asked Questions ==

= I locked myself out. How do I get back in? =

Add this line to `wp-config.php`:

`define( 'OPENMM_DISABLE', true );`

The lock is switched off entirely while that constant is set, no matter what the settings say. Remove the line when you are back in.

= Will this hurt my search rankings? =

Not if you use maintenance mode for what it is for. It returns HTTP 503 with a `Retry-After` header, which is exactly what Google asks for during planned downtime. Coming soon mode returns 200 instead, because a pre-launch page is something you may want indexed.

= Does it work with caching plugins? =

Yes. The plugin marks locked responses as uncacheable before caches decide whether to store them, and asks the common caching plugins to purge when you change settings.

= Can I keep one page public? =

Yes. On the Targeting tab, choose "the entire site, with exceptions" and add the pages or URL patterns that should stay reachable. Exceptions always win over locks.

= Where do collected email addresses go? =

Into a table in your own database. Nothing is sent anywhere else. You can export them as CSV, and they are included in WordPress's own personal data export and erasure tools.

= Is my IP allowlist safe behind Cloudflare? =

By default only the connecting address is checked, because forwarded headers can be forged and trusting them would let anyone bypass the allowlist. If you are behind a trusted proxy, use the `openmm_client_ip` filter to supply the real address.

= Can I change the page's HTML? =

Yes. Copy `templates/maintenance-page.php` into an `open-maintenance-mode` folder in your theme, or point the `openmm_template_path` filter wherever you like.

= Where is the source code? =

The full source, including the build tooling for the admin interface, is at https://github.com/srad/open-maintenance-mode

== Screenshots ==

1. The status tab, with the main switch, mode and scheduling.
2. Designing the page: the preview is the editor, with every tool beside it.
3. Targeting rules: choose what stays public, and test a URL against them.
4. Access control, including the secret preview link.

== Changelog ==

= 1.0.0 =
* First release.

== Upgrade Notice ==

= 1.0.0 =
First release.
