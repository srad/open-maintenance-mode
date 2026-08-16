#Requires -Version 7
<#
.SYNOPSIS
    HTTP assertions against the running site.

.DESCRIPTION
    Drives real requests rather than unit-level fakes, because the failures that
    matter here are exactly the ones a unit test cannot see: a 503 served for
    robots.txt, a REST endpoint still handing out posts, a page cache holding a
    stale lock.

    Live settings are snapshotted before the run and restored in a finally block.
    A smoke run that aborts halfway must never leave the dev site locked.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

Assert-Docker

$site = Get-SiteUrl
$script:Failures = 0
$script:Checks = 0

function Get-Response {
    param(
        [Parameter(Mandatory)][string] $Path,
        [string] $Cookie = ''
    )

    $headers = @{}
    if ($Cookie) {
        $headers['Cookie'] = $Cookie
    }

    try {
        return Invoke-WebRequest -Uri "$site$Path" -Method Get -Headers $headers `
            -MaximumRedirection 0 -SkipHttpErrorCheck -ErrorAction Stop
    }
    catch {
        Write-Err "Request to $Path failed: $($_.Exception.Message)"
        return $null
    }
}

function Assert-Status {
    param(
        [Parameter(Mandatory)][string] $Label,
        [Parameter(Mandatory)][string] $Path,
        [Parameter(Mandatory)][int] $Expected,
        [string] $Cookie = ''
    )

    $script:Checks++
    $response = Get-Response -Path $Path -Cookie $Cookie

    if ($null -eq $response) {
        $script:Failures++
        return $null
    }

    if ($response.StatusCode -eq $Expected) {
        Write-Ok "PASS  $Label ($Path -> $Expected)"
    }
    else {
        Write-Err "FAIL  $Label ($Path -> $($response.StatusCode), expected $Expected)"
        $script:Failures++
    }

    return $response
}

function Assert-Contains {
    param(
        [Parameter(Mandatory)][string] $Label,
        [Parameter(Mandatory)][string] $Haystack,
        [Parameter(Mandatory)][string] $Needle
    )

    $script:Checks++

    if ($Haystack -like "*$Needle*") {
        Write-Ok "PASS  $Label"
    }
    else {
        Write-Err "FAIL  $Label (missing '$Needle')"
        $script:Failures++
    }
}

function Assert-NotContains {
    param(
        [Parameter(Mandatory)][string] $Label,
        [Parameter(Mandatory)][string] $Haystack,
        [Parameter(Mandatory)][string] $Needle
    )

    $script:Checks++

    if ($Haystack -notlike "*$Needle*") {
        Write-Ok "PASS  $Label"
    }
    else {
        Write-Err "FAIL  $Label (unexpectedly contains '$Needle')"
        $script:Failures++
    }
}

function Set-Lock {
    param([Parameter(Mandatory)][string] $Json)
    Invoke-Wp 'option' 'update' 'openmm_settings' '--format=json' $Json | Out-Null
}

Write-Step 'Snapshotting current settings'
$snapshot = (Invoke-Wp 'option' 'get' 'openmm_settings' '--format=json') -join ''

if ([string]::IsNullOrWhiteSpace($snapshot)) {
    $snapshot = '{}'
}

Write-Ok 'Saved. It will be restored even if this run aborts.'

try {
    # ------------------------------------------------------------------
    Write-Step 'Unlocked baseline'
    Set-Lock '{"enabled":false}'
    Assert-Status -Label 'site is public when the lock is off' -Path '/' -Expected 200 | Out-Null

    # ------------------------------------------------------------------
    Write-Step 'Maintenance mode returns 503 with Retry-After'
    Set-Lock '{"enabled":true,"mode":"maintenance","seo":{"send_503":true,"block_robots_txt":true,"retry_after":600}}'

    $response = Assert-Status -Label 'front page is 503' -Path '/' -Expected 503

    if ($null -ne $response) {
        $script:Checks++
        if ($response.Headers.ContainsKey('Retry-After')) {
            Write-Ok "PASS  Retry-After header present ($($response.Headers['Retry-After']))"
        }
        else {
            Write-Err 'FAIL  Retry-After header missing'
            $script:Failures++
        }

        Assert-Contains -Label 'locked page rendered' -Haystack $response.Content -Needle 'openmm-shell'
    }

    # ------------------------------------------------------------------
    # The regression most likely to slip through: template_redirect fires before
    # core dispatches robots.txt, so a naive gatekeeper answers it with HTML and
    # the site quietly loses its crawl directives.
    Write-Step 'Collateral routes are not swallowed'

    $robots = Get-Response -Path '/robots.txt'

    if ($null -ne $robots) {
        Assert-Contains -Label 'robots.txt still serves directives' -Haystack $robots.Content -Needle 'Disallow: /'
        Assert-NotContains -Label 'robots.txt is not the locked page' -Haystack $robots.Content -Needle 'openmm-shell'
    }

    $login = Get-Response -Path '/wp-login.php'

    if ($null -ne $login) {
        Assert-NotContains -Label 'wp-login.php is reachable' -Haystack $login.Content -Needle 'openmm-shell'
    }

    # ------------------------------------------------------------------
    Write-Step 'Coming soon mode returns 200'
    Set-Lock '{"enabled":true,"mode":"coming_soon","seo":{"send_503":true}}'
    Assert-Status -Label 'coming soon is SEO-safe 200' -Path '/' -Expected 200 | Out-Null

    # ------------------------------------------------------------------
    Write-Step 'REST surface'
    Set-Lock '{"enabled":true,"mode":"maintenance","surfaces":{"lock_rest":false}}'
    Assert-Status -Label 'REST open when surface locking is off' -Path '/?rest_route=/wp/v2/posts' -Expected 200 | Out-Null

    Set-Lock '{"enabled":true,"mode":"maintenance","surfaces":{"lock_rest":true}}'
    Assert-Status -Label 'REST gated when surface locking is on' -Path '/?rest_route=/wp/v2/posts' -Expected 401 | Out-Null

    # ------------------------------------------------------------------
    Write-Step 'Targeting rules'
    Set-Lock '{"enabled":true,"mode":"maintenance","surfaces":{"lock_rest":false},"targeting":{"scope":"entire_site","unlock":{"items":[],"patterns":["/contact"]}}}'

    Assert-Status -Label 'front page still locked' -Path '/' -Expected 503 | Out-Null
    Assert-Status -Label 'unlocked pattern stays public' -Path '/contact/' -Expected 200 | Out-Null

    Set-Lock '{"enabled":true,"mode":"maintenance","targeting":{"scope":"selected_only","unlock":{"items":[],"patterns":[]},"lock":{"items":[],"patterns":["/shop"]}}}'

    Assert-Status -Label 'selected content is locked' -Path '/shop/' -Expected 503 | Out-Null
    Assert-Status -Label 'everything else is public' -Path '/contact/' -Expected 200 | Out-Null
}
finally {
    Write-Step 'Restoring your settings'
    Set-Lock $snapshot
    Write-Ok 'Restored.'
}

Write-Host ''

if ($script:Failures -gt 0) {
    Stop-WithError "$script:Failures of $script:Checks checks failed."
}

Write-Ok "All $script:Checks checks passed."
