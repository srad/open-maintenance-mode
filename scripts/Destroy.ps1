#Requires -Version 7
<#
.SYNOPSIS
    Remove containers and volumes entirely.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

Assert-Docker

Write-Step 'Destroying the environment'
Invoke-WpEnv 'destroy'
Write-Ok 'Gone.'
