#Requires -Version 7
<#
.SYNOPSIS
    Wipe the database and re-seed.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

Assert-Docker

Write-Step 'Resetting the database'
Invoke-WpEnv 'clean' 'all'

Write-Step 'Re-seeding'
& (Join-Path $PSScriptRoot 'Seed.ps1')

Write-Ok 'Reset complete.'
