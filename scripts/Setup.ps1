#Requires -Version 7
<#
.SYNOPSIS
    Take an empty checkout to a browsable, seeded test site.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

Write-Step 'Checking prerequisites'
Assert-Node
Assert-Docker
Write-Ok 'Docker and Node look fine.'

Write-Step 'Installing Node dependencies'
Invoke-Checked -Command 'npm' -Arguments @('install')

Write-Step 'Installing PHP dev dependencies (in a container, no local PHP needed)'
Invoke-InContainer -Image 'composer:2' -CommandLine 'composer install --no-interaction --no-progress'

Write-Step 'Building the admin bundle'
& (Join-Path $PSScriptRoot 'Build.ps1')

Write-Step 'Starting WordPress (first run pulls images and can take a few minutes)'
Invoke-WpEnv 'start'

Write-Step 'Seeding test content'
& (Join-Path $PSScriptRoot 'Seed.ps1')

Write-Host ''
Write-Ok "Ready. $(Get-SiteUrl)  --  admin / password"
Write-Host '    Next: .\scripts\omm.ps1 watch' -ForegroundColor DarkGray
