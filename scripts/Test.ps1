#Requires -Version 7
<#
.SYNOPSIS
    Run PHPUnit inside the test container.

.DESCRIPTION
    The suite runs from wp-content/omm-dev, which is the repo root mapped into
    the container. Without that mapping vendor/, tests/ and phpunit.xml.dist
    would not exist container-side and PHPUnit could not run at all.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

Assert-Docker

if (-not (Test-Path (Join-Path (Get-RepoRoot) 'vendor'))) {
    Write-Warn 'vendor/ is missing; installing PHP dev dependencies first.'
    Invoke-InContainer -Image 'composer:2' -CommandLine 'composer install --no-interaction --no-progress'
}

Write-Step 'Running PHPUnit'
Invoke-WpEnv 'run' 'tests-cli' '--env-cwd=wp-content/omm-dev' './vendor/bin/phpunit'
Write-Ok 'Tests passed.'
