#Requires -Version 7
<#
.SYNOPSIS
    Capture and process the four wordpress.org screenshots, end to end.

.DESCRIPTION
    Sets a known configuration, drives a real browser through each tab at
    1600x1200, then downsamples to the 880x660 the directory expects.

    Taking these by hand produced a set that did not look like one site:
    settings drifted between shots, some were scrolled and some were not, and a
    profile dropdown was open in two of them. Automating it removes the chore and
    -- more to the point -- makes the set consistent by construction and
    reproducible after any UI change.

    Your own settings are snapshotted first and restored in a finally block, so
    running this never leaves your dev site in the screenshot configuration.

.PARAMETER SkipCapture
    Reprocess whatever is already in tmp/ without opening a browser. Useful when
    you have taken the captures yourself.
#>

[CmdletBinding()]
param(
    [switch] $SkipCapture
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

$root = Get-RepoRoot
$src = Join-Path $root 'tmp'
$dest = Join-Path $root 'wporg-assets'
$names = 1..4 | ForEach-Object { "screenshot-$_.png" }

# The configuration the screenshots show. Deliberate, not whatever the dev site
# happened to be left in: the lock on so the plugin is visibly doing its job,
# and white body text, because red on a photograph is exactly what the plugin's
# own contrast warning exists to discourage.
$showcase = @'
{"enabled":true,"mode":"maintenance","design":{"bg_type":"preset","bg_preset":"green-valley","text_color":"#f8fafc","accent_color":"#38bdf8","overlay":55,"blur":0,"layout":"center"},"content":{"headline":"We will be back shortly","body":"We are making a few improvements. Check back soon."}}
'@

if (-not $SkipCapture) {
    Assert-Node
    Assert-Docker

    Write-Step 'Checking for the Chromium binary'

    # Playwright ships with @wordpress/scripts, so only the browser is missing.
    # It is a one-time ~150MB download.
    & npx --yes playwright install chromium 2>&1 | Select-Object -Last 2

    if ($LASTEXITCODE -ne 0) {
        Stop-WithError 'Could not install the Chromium binary for Playwright.'
    }

    Write-Step 'Snapshotting your settings'
    $snapshot = (Invoke-Wp 'option' 'get' 'openmm_settings' '--format=json') -join ''

    if ([string]::IsNullOrWhiteSpace($snapshot)) {
        $snapshot = '{}'
    }

    Write-Ok 'Saved. Restored even if this run aborts.'

    try {
        Write-Step 'Applying the screenshot configuration'
        Invoke-Wp 'option' 'update' 'openmm_settings' '--format=json' $showcase | Out-Null

        Write-Step 'Capturing (a browser runs headless for a few seconds)'
        Invoke-Checked -Command 'npx' -Arguments @(
            '--yes', 'node', (Join-Path $root 'tools' 'capture-screenshots.mjs'), $src
        )
    }
    finally {
        Write-Step 'Restoring your settings'
        Invoke-Wp 'option' 'update' 'openmm_settings' '--format=json' $snapshot | Out-Null
        Write-Ok 'Restored.'
    }
}

Write-Step 'Checking the captures'

# Named explicitly rather than globbed: tmp/ also holds the full-size Flickr
# originals, and a glob would sweep those in too.
$missing = $names | Where-Object { -not (Test-Path (Join-Path $src $_)) }

if ($missing) {
    Stop-WithError "Missing from tmp/: $($missing -join ', ')."
}

New-Item -ItemType Directory -Force -Path $dest | Out-Null

$script = @'
import pathlib, sys
from PIL import Image

W, H = 880, 660
AR = W / H
MIN_WIDTH = 1101          # below 1100 the admin collapses to one column
src = pathlib.Path(sys.argv[1])
dest = pathlib.Path(sys.argv[2])

for n in range(1, 5):
    p = src / f"screenshot-{n}.png"
    im = Image.open(p).convert("RGB")
    w, h = im.size

    if w < MIN_WIDTH:
        raise SystemExit(
            f"{p.name} is {w}x{h}. Captures must be wider than {MIN_WIDTH - 1}px, "
            "or the admin renders its single-column layout and the screenshot "
            "shows the wrong thing."
        )

    # Centre-crop to 4:3 only when needed; a 1600x1200 capture already matches.
    if abs(w / h - AR) > 0.001:
        if w / h > AR:
            nw = round(h * AR)
            im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
        else:
            nh = round(w / AR)
            im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))

    out = dest / f"screenshot-{n}.png"
    im.resize((W, H), Image.LANCZOS).save(out, optimize=True)
    print(f"  screenshot-{n}.png  {w}x{h} -> {W}x{H}  {out.stat().st_size // 1024} KB")
'@

$temp = Join-Path ([System.IO.Path]::GetTempPath()) 'openmm-screenshots.py'
Set-Content -LiteralPath $temp -Value $script -NoNewline

Write-Step 'Resizing to 880x660'
Invoke-Checked -Command 'python' -Arguments @($temp, $src, $dest)

Remove-Item -LiteralPath $temp -Force

Write-Host ''
Write-Ok 'Four screenshots written to wporg-assets/.'
Write-Host '    Captions in plugin/readme.txt must stay in this order:' -ForegroundColor DarkGray
Write-Host '    1 Status  2 Design  3 Targeting  4 Access' -ForegroundColor DarkGray
