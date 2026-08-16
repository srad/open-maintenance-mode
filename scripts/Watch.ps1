#Requires -Version 7
<#
.SYNOPSIS
    Rebuild the admin bundle whenever a source file changes.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

Assert-Node
Assert-Dependencies

Write-Step 'Watching src/admin (Ctrl+C to stop)'
Invoke-Checked -Command 'npm' -Arguments @('run', 'start')
