#Requires -Version 7
<#
.SYNOPSIS
    ESLint and tsc over the React source, PHPCS over the plugin.

.DESCRIPTION
    The type check is its own gate because the build cannot be one: wp-scripts
    transpiles TypeScript through babel-loader, which strips the types without
    ever checking them. A type error compiles and ships silently unless tsc is
    run separately.

    PHPCS runs in a container because this machine has no local PHP. The
    ruleset targets PHP 8.0 so PHPCompatibility catches anything the declared
    minimum cannot run.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

Assert-Node
Assert-Dependencies

Write-Step 'Linting JavaScript'
Invoke-Checked -Command 'npm' -Arguments @('run', 'lint:js')
Write-Ok 'JavaScript clean.'

Write-Step 'Type checking'
Invoke-Checked -Command 'npm' -Arguments @('run', 'lint:types')
Write-Ok 'Types clean.'

Assert-Docker

if (-not (Test-Path (Join-Path (Get-RepoRoot) 'vendor'))) {
    Write-Warn 'vendor/ is missing; installing PHP dev dependencies first.'
    Invoke-InContainer -Image 'composer:2' -CommandLine 'composer install --no-interaction --no-progress'
}

Write-Step 'Linting PHP (WordPress standards + PHP 8.0 compatibility)'
Invoke-InContainer -Image 'php:8.2-cli' -CommandLine './vendor/bin/phpcs'
Write-Ok 'PHP clean.'
