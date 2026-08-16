#Requires -Version 7
<#
.SYNOPSIS
    Production build of the admin bundle.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

Assert-Node
Assert-Dependencies

Write-Step 'Building the admin bundle'
Invoke-Checked -Command 'npm' -Arguments @('run', 'build')
Write-Ok 'Built to plugin/build.'
