#Requires -Version 7
<#
.SYNOPSIS
    Regenerate the translation template.

.DESCRIPTION
    Scans the PHP in plugin/ and the *built* bundle in plugin/build, not src/.

    src/ is excluded because it is TypeScript: `wp i18n make-pot` has never
    scanned .ts/.tsx (wp-cli/i18n-command#176), and it says nothing when it
    finds no strings -- so pointing it at src/ silently produced a template
    with only the PHP strings in it, leaving the whole admin screen
    untranslatable. Scanning the compiled JavaScript instead is the workaround
    the WP-CLI documentation gives, and it takes the count from 55 to 269.

    The cost is that every JS reference reads `plugin/build/index.js:3`,
    because the bundle is minified. Emitting a source map does not improve them
    on this version. Correct msgids with useless line numbers beat accurate
    line numbers for a fifth of the strings.

    Run `build` first: this reads what is in plugin/build, so an out-of-date
    bundle yields an out-of-date template.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

Assert-Docker

Write-Step 'Generating languages/open-maintenance-mode.pot'

Invoke-WpEnv 'run' 'cli' '--env-cwd=wp-content/omm-dev' `
    'wp' 'i18n' 'make-pot' '.' 'plugin/languages/open-maintenance-mode.pot' `
    '--slug=open-maintenance-mode' `
    '--domain=open-maintenance-mode' `
    '--exclude=node_modules,vendor,dist,tests,scripts,tools,wporg-assets,src'

Write-Ok 'Translation template updated.'
