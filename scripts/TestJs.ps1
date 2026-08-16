#Requires -Version 7
<#
.SYNOPSIS
    Run the JavaScript unit tests.

.DESCRIPTION
    Covers the admin logic that lint and build cannot see: preview rendering,
    hotspot injection, colour contrast and the local/UTC datetime boundary.
    These run in jsdom, so they need no container and no running site.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

Assert-Node
Assert-Dependencies

Write-Step 'Running JavaScript tests'
Invoke-Checked -Command 'npm' -Arguments @('run', 'test:js')
Write-Ok 'JavaScript tests passed.'
