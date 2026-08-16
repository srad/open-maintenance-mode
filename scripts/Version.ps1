#Requires -Version 7
<#
.SYNOPSIS
    Bump the version in every place it appears.

.DESCRIPTION
    The plugin header, the VERSION constant, readme.txt's Stable tag and
    package.json must agree. Them drifting apart is the most common Plugin Check
    failure and the least interesting one to chase by hand.

.EXAMPLE
    .\scripts\omm.ps1 version 1.1.0
#>

[CmdletBinding()]
param(
    [Parameter(Mandatory, Position = 0)]
    [ValidatePattern('^\d+\.\d+\.\d+$')]
    [string] $NewVersion
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

$root = Get-RepoRoot

function Update-File {
    param(
        [Parameter(Mandatory)][string] $Path,
        [Parameter(Mandatory)][string] $Pattern,
        [Parameter(Mandatory)][string] $Replacement,
        [Parameter(Mandatory)][string] $Label
    )

    if (-not (Test-Path $Path)) {
        Write-Warn "Skipped $Label (missing $Path)"
        return
    }

    $content = Get-Content -Raw -LiteralPath $Path

    if ($content -notmatch $Pattern) {
        Write-Warn "Skipped $Label (pattern not found)"
        return
    }

    $updated = [regex]::Replace($content, $Pattern, $Replacement)
    Set-Content -LiteralPath $Path -Value $updated -NoNewline
    Write-Ok "Updated $Label"
}

Write-Step "Setting version to $NewVersion"

Update-File `
    -Path (Join-Path $root 'plugin' 'open-maintenance-mode.php') `
    -Pattern '(?m)^(\s*\*\s*Version:\s*)\d+\.\d+\.\d+' `
    -Replacement "`${1}$NewVersion" `
    -Label 'plugin header'

Update-File `
    -Path (Join-Path $root 'plugin' 'open-maintenance-mode.php') `
    -Pattern "(?m)^(const VERSION = ')\d+\.\d+\.\d+(';)" `
    -Replacement "`${1}$NewVersion`${2}" `
    -Label 'VERSION constant'

Update-File `
    -Path (Join-Path $root 'plugin' 'readme.txt') `
    -Pattern '(?m)^(Stable tag:\s*)\d+\.\d+\.\d+' `
    -Replacement "`${1}$NewVersion" `
    -Label 'readme.txt stable tag'

Update-File `
    -Path (Join-Path $root 'package.json') `
    -Pattern '(?m)^(\s*"version":\s*")\d+\.\d+\.\d+(")' `
    -Replacement "`${1}$NewVersion`${2}" `
    -Label 'package.json'

Write-Host ''
Write-Ok "Version set to $NewVersion. Add a changelog entry in plugin/readme.txt before releasing."
