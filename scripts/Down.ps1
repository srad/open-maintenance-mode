#Requires -Version 7
<#
.SYNOPSIS
    Stop the WordPress environment.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

Assert-Docker

Write-Step 'Stopping WordPress'
Invoke-WpEnv 'stop'
Write-Ok 'Stopped.'
