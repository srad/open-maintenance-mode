#Requires -Version 7
<#
.SYNOPSIS
    Development entry point for Open Maintenance Mode.

.DESCRIPTION
    One verb per task. Everything PHP-side runs in Docker, so no local PHP,
    Composer or WP-CLI installation is needed.

.EXAMPLE
    .\scripts\omm.ps1 setup
    Installs dependencies, starts WordPress in Docker and seeds test content.

.EXAMPLE
    .\scripts\omm.ps1 wp option get openmm_settings
    Runs WP-CLI inside the container.
#>

[CmdletBinding()]
param(
    [Parameter(Position = 0)]
    [string] $Command = 'help',

    [Parameter(Position = 1, ValueFromRemainingArguments)]
    [string[]] $Arguments = @()
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

function Show-Help {
    @"
Open Maintenance Mode - development commands

  Environment
    setup              Install dependencies, start WordPress, seed content
    up                 Start the environment
    down               Stop the environment
    reset              Wipe the database and re-seed
    destroy            Remove containers and volumes
    seed               (Re)create test content
    logs               Tail the WordPress container logs
    wp <args...>       Run WP-CLI inside the container

  Build
    build              Production build of the admin bundle
    watch              Rebuild the admin bundle on change

  Quality
    lint               ESLint plus PHPCS
    test               PHPUnit
    test:js            JavaScript unit tests (no container needed)
    smoke              HTTP assertions against the running site
    check              Plugin Check, the wordpress.org gate
    verify             build, lint, test:js, test, smoke, check

  Release
    version <x.y.z>    Bump the version everywhere it appears
    package            Build a distributable zip
    screenshots        Resize tmp/screenshot-N.png into wporg-assets/
    banner             Generate the wordpress.org header banners
    pot                Regenerate the translation template

Site: $(Get-SiteUrl)   Login: admin / password
"@ | Write-Host
}

$scriptFor = @{
    'setup'   = 'Setup.ps1'
    'up'      = 'Up.ps1'
    'down'    = 'Down.ps1'
    'reset'   = 'Reset.ps1'
    'destroy' = 'Destroy.ps1'
    'seed'    = 'Seed.ps1'
    'logs'    = 'Logs.ps1'
    'build'   = 'Build.ps1'
    'watch'   = 'Watch.ps1'
    'lint'    = 'Lint.ps1'
    'test'    = 'Test.ps1'
    'test:js' = 'TestJs.ps1'
    'testjs'  = 'TestJs.ps1'
    'smoke'   = 'Smoke.ps1'
    'check'   = 'Check.ps1'
    'verify'  = 'Verify.ps1'
    'package' = 'Package.ps1'
    'screenshots' = 'Screenshots.ps1'
    'banner'  = 'Banner.ps1'
    'version' = 'Version.ps1'
    'pot'     = 'Pot.ps1'
}

switch ($Command.ToLowerInvariant()) {
    { $_ -in @('help', '-h', '--help', '') } {
        Show-Help
        break
    }

    'wp' {
        Assert-Docker
        Invoke-Wp @Arguments
        break
    }

    default {
        if (-not $scriptFor.ContainsKey($Command)) {
            Write-Err "Unknown command: $Command"
            Show-Help
            exit 1
        }

        $target = Join-Path $PSScriptRoot $scriptFor[$Command]

        if (-not (Test-Path $target)) {
            Stop-WithError "Missing script: $target"
        }

        & $target @Arguments

        if ($LASTEXITCODE -ne 0 -and $null -ne $LASTEXITCODE) {
            exit $LASTEXITCODE
        }
    }
}
