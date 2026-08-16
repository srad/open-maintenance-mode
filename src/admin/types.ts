/**
 * The shape of the plugin option, and of the data PHP localises onto the page.
 *
 * This mirrors, by hand, three things that live in PHP and must agree:
 *
 *   - `Settings::defaults()`  -- plugin/includes/class-settings.php
 *   - `Settings::schema()`    -- the REST schema, same file
 *   - `Sanitizer::settings()` -- plugin/includes/class-sanitizer.php
 *
 * The literal unions below are the `Sanitizer::enum()` allow-lists. When you
 * change an allow-list in PHP, change it here; nothing enforces the pairing
 * automatically, which is exactly why the unions are written out rather than
 * left as `string`.
 */

export type Mode = 'maintenance' | 'coming_soon';

export type BackgroundType = 'color' | 'gradient' | 'image' | 'preset';

export type Layout = 'center' | 'split';

export type LoginStyle = 'link' | 'form';

export type TargetingScope = 'entire_site' | 'selected_only';

export interface Schedule {
	enabled: boolean;
	start_utc: string;
	end_utc: string;
}

export interface Design {
	bg_type: BackgroundType;
	bg_color: string;
	bg_gradient: string;
	bg_image_id: number;
	bg_preset: string;
	blur: number;
	overlay: number;
	text_color: string;
	accent_color: string;
	layout: Layout;
	custom_css: string;
}

export interface Countdown {
	enabled: boolean;
	target_utc: string;
	sync_with_schedule: boolean;
}

/**
 * `network` is a `sanitize_key()` result, not an enum -- PHP accepts any key and
 * the admin only offers the list in NETWORKS. Typing it as `string` keeps the
 * two honest: a saved value from an older version stays representable.
 */
export interface SocialLink {
	network: string;
	url: string;
}

export interface Subscribe {
	enabled: boolean;
	label: string;
	success_message: string;
}

export interface Content {
	title: string;
	headline: string;
	body: string;
	footer: string;
	logo_id: number;
	show_login: boolean;
	login_style: LoginStyle;
	countdown: Countdown;
	social: SocialLink[];
	subscribe: Subscribe;
}

export interface Access {
	bypass_cap: string;
	bypass_roles: string[];
	allow_ips: string[];
}

export interface TargetingItem {
	id: number;
	post_type: string;
	with_children: boolean;
}

export interface TargetingRule {
	items: TargetingItem[];
	patterns: string[];
}

export interface Targeting {
	scope: TargetingScope;
	lock: TargetingRule;
	unlock: TargetingRule;
	lock_front_page: boolean;
	lock_search_and_archives: boolean;
}

export interface Surfaces {
	lock_rest: boolean;
	lock_feeds: boolean;
	lock_xmlrpc: boolean;
}

export interface Seo {
	send_503: boolean;
	retry_after: number;
	noindex: boolean;
	block_robots_txt: boolean;
	disable_sitemaps: boolean;
	meta_title: string;
	meta_description: string;
	og_image_id: number;
}

export interface Misc {
	delete_data_on_uninstall: boolean;
}

export interface Settings {
	enabled: boolean;
	mode: Mode;
	schedule: Schedule;
	design: Design;
	content: Content;
	access: Access;
	targeting: Targeting;
	surfaces: Surfaces;
	seo: Seo;
	misc: Misc;
}

/**
 * The branches `updateBranch` can address, and the partial each one accepts.
 *
 * Keying the value to the branch is the point: it makes
 * `{ branch: 'seo', value: { logo_id: 1 } }` a compile error rather than a
 * silently dropped key that the sanitiser discards on save.
 */
export type SettingsBranch = {
	[ K in keyof Settings ]: Settings[ K ] extends object
		? Settings[ K ] extends readonly unknown[]
			? never
			: K
		: never;
}[ keyof Settings ];

export type BranchUpdate = {
	[ K in SettingsBranch ]: {
		branch: K;
		value: Partial< Settings[ K ] >;
	};
}[ SettingsBranch ];

export type UpdateBranch = ( update: BranchUpdate ) => void;

/** A panel that edits one or more branches of the settings object. */
export interface PanelProps {
	settings: Settings;
	updateBranch: UpdateBranch;
}

/* -------------------------------------------------------------------------- */
/* Data localised by PHP                                                       */
/* -------------------------------------------------------------------------- */

/**
 * One selectable background photo. See Backgrounds::for_admin().
 *
 * `minOverlay` is the darkening floor below which white text drops under the
 * 4.5:1 the contrast warning enforces; it is per-photo because a pale image
 * needs more of it.
 */
export interface BackgroundPreset {
	slug: string;
	label: string;
	accent: string;
	minOverlay: number;
	url: string;
}

/**
 * `window.openmmAdmin`, printed by Admin::admin_data().
 *
 * `roles` and `capabilities` are slug => label maps, not lists -- PHP builds
 * them as `array<string,string>`, so they arrive as JSON objects and the panels
 * read them with `Object.entries`.
 *
 * `canUpload` is asked of PHP rather than through MediaUploadCheck, whose async
 * REST probe never resolves on this screen -- see the comment in
 * class-admin.php.
 */
/**
 * An author or project link in the admin footer.
 *
 * `icon` is a Dashicons suffix -- the class is built as `dashicons-${icon}`.
 */
export interface AdminLink {
	label: string;
	url: string;
	icon: string;
}

export interface AdminData {
	homeUrl: string;
	previewUrl: string;
	exportUrl: string;
	restNamespace: string;
	roles: Record< string, string >;
	capabilities: Record< string, string >;
	canEditCss: boolean;
	canUpload: boolean;
	hasToken: boolean;
	backgrounds: BackgroundPreset[];
	timezone: string;
	docsUrl: string;
	links: AdminLink[];
	/**
	 * Settings::defaults(), used to complete a partially stored option before
	 * the panels see it. See src/admin/utils/settings.ts.
	 *
	 * Optional only so the standalone fallback in constants.ts does not have to
	 * restate the whole default tree and let it drift from PHP. PHP always
	 * sends it; when it is absent the merge passes the stored option through.
	 */
	defaults?: Settings;
}

/* -------------------------------------------------------------------------- */
/* REST responses                                                              */
/* -------------------------------------------------------------------------- */

/**
 * One row of the subscriber table.
 *
 * `id` is `number | string` on purpose: the rows come from
 * `$wpdb->get_results( ..., ARRAY_A )`, which returns every column as a string
 * regardless of its column type, so the JSON carries `"3"` rather than `3`
 * unless something casts it on the way out. Typing it as `number` would be a
 * comfortable lie that breaks the first time someone compares it with `===`.
 */
export interface Subscriber {
	id: number | string;
	email: string;
	created_at: string;
	source: string;
}

/** The subscribers listing. Mirrors Subscribers::page(): array{items,total}. */
export interface SubscriberList {
	items: Subscriber[];
	total: number;
}

/** The response from the bypass-link endpoint. */
export interface BypassLink {
	url: string;
}

/** The lock states Status::state() can report. */
export type LockState =
	| 'off'
	| 'active'
	| 'scheduled'
	| 'expired'
	| 'disabled_by_constant';

/**
 * The rule tester's answer for one URL. Mirrors Rest::test_targeting().
 *
 * `verdict` is the whole of what Targeting::evaluate() returns -- a URL is
 * either locked or public, and the tester exists to show which.
 */
export interface RuleTestResult {
	url: string;
	path: string;
	object_id: number;
	resolved: boolean;
	verdict: 'locked' | 'public';
	reason: string;
	rule: string;
	lock_state: LockState;
	lock_active: boolean;
}

/**
 * The fields the content picker asks for from a post record.
 *
 * `getEntityRecord`/`getEntityRecords` are typed as returning a union of every
 * entity core-data knows about, and that union does not narrow by the kind and
 * name arguments -- so reading `.title` off the result is an error even though
 * only post types are ever requested here. The picker sends an explicit
 * `_fields` list, so this is exactly what comes back.
 *
 * `title` is the rendered-object form; with `_fields=title` the REST API still
 * returns `{ rendered }` rather than a bare string.
 */
export interface PostRecord {
	id: number;
	title?: { rendered?: string };
	slug?: string;
	parent?: number;
	/**
	 * Permalink. Only present on the whole-record lookup the selected-item rows
	 * make, not on the field-limited search and browse queries.
	 */
	link?: string;
}

/* -------------------------------------------------------------------------- */
/* Design canvas                                                               */
/* -------------------------------------------------------------------------- */

/**
 * The editors the Design tab can open.
 *
 * Shared between the tool rail and the preview's click regions so the two
 * cannot drift: a region that reports an id no editor handles would fail
 * silently, which is the whole class of bug the canvas keeps producing.
 */
export type ToolId = 'background' | 'colors' | 'layout' | 'css';

/** The widths the canvas preview can be shown at. */
export type PreviewWidth = 'desktop' | 'mobile';

/**
 * What every editor beneath the canvas is handed.
 *
 * They all edit the same branch, so they all take the same pair: the current
 * design and a setter that merges a partial into it.
 */
export interface DesignEditorProps {
	design: Design;
	set: ( value: Partial< Design > ) => void;
}

declare global {
	interface Window {
		openmmAdmin?: AdminData;
		/** Set by WordPress when the site runs with SCRIPT_DEBUG on. */
		SCRIPT_DEBUG?: boolean;
	}
}
