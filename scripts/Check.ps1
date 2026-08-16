#Requires -Version 7
<#
.SYNOPSIS
    Run Plugin Check, the wordpress.org submission gate.

.DESCRIPTION
    Because plugin/ holds only shippable files and is mapped in under the real
    slug, the scanned directory is byte-for-byte what users download. No
    packaging step is needed to make the check meaningful.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

Assert-Docker

Write-Step 'Running Plugin Check'
Invoke-WpEnv 'run' 'cli' 'wp' 'plugin' 'check' 'open-maintenance-mode'
Write-Ok 'Plugin Check clean.'
