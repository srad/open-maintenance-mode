#Requires -Version 7
<#
.SYNOPSIS
    Build a distributable zip from plugin/ only.

.DESCRIPTION
    Everything shippable already lives in plugin/, so packaging is a copy rather
    than an exclusion list to maintain. The build is refreshed first: shipping a
    stale bundle is silent and would not fail any other gate.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

$root = Get-RepoRoot
$slug = 'open-maintenance-mode'
$dist = Join-Path $root 'dist'
$stage = Join-Path $dist $slug

Write-Step 'Refreshing the admin bundle'
& (Join-Path $PSScriptRoot 'Build.ps1')

$headerPath = Join-Path $root 'plugin' "$slug.php"
$header = Get-Content -Raw -LiteralPath $headerPath

if ($header -notmatch '(?m)^\s*\*\s*Version:\s*(\d+\.\d+\.\d+)') {
    Stop-WithError 'Could not read the version from the plugin header.'
}

$version = $Matches[1]

Write-Step "Packaging version $version"

if (Test-Path $stage) {
    Remove-Item -Recurse -Force $stage
}

New-Item -ItemType Directory -Force -Path $stage | Out-Null

Copy-Item -Path (Join-Path $root 'plugin' '*') -Destination $stage -Recurse -Force

# Belt and braces: nothing here should exist inside plugin/ in the first place.
foreach ($unwanted in @('node_modules', 'vendor', '.git', 'tests')) {
    $path = Join-Path $stage $unwanted
    if (Test-Path $path) {
        Write-Warn "Removed unexpected $unwanted from the package."
        Remove-Item -Recurse -Force $path
    }
}

$zip = Join-Path $dist "$slug-$version.zip"

if (Test-Path $zip) {
    Remove-Item -Force $zip
}

Compress-Archive -Path $stage -DestinationPath $zip -CompressionLevel Optimal

$size = [math]::Round((Get-Item $zip).Length / 1KB, 1)

Write-Host ''
Write-Ok "Wrote $zip ($size KB)"
Write-Host '    SVN: copy dist\open-maintenance-mode\* into trunk, then svn cp trunk tags\' -ForegroundColor DarkGray
