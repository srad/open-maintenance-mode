#Requires -Version 7
<#
.SYNOPSIS
    Start the WordPress environment.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

Assert-Docker
Assert-Dependencies

Write-Step 'Starting WordPress'
Invoke-WpEnv 'start'

Write-Host ''
Write-Ok "Site:  $(Get-SiteUrl)"
Write-Ok "Admin: $(Get-SiteUrl)/wp-admin  --  admin / password"
