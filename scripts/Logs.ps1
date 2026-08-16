#Requires -Version 7
<#
.SYNOPSIS
    Tail the WordPress container logs.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

Assert-Docker

Write-Step 'Tailing logs (Ctrl+C to stop)'
Invoke-WpEnv 'logs' 'development'
