#Requires -Version 7
<#
.SYNOPSIS
    Create the fixtures the manual and smoke tests rely on.

.DESCRIPTION
    Pretty permalinks are not optional here: URL pattern targeting is meaningless
    with plain permalinks, so the seed sets them. The page tree exists so the
    "include children" rule has something real to inherit through.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

Assert-Docker

Write-Step 'Activating the plugin'
Invoke-Wp 'plugin' 'activate' 'open-maintenance-mode' | Out-Null

Write-Step 'Setting pretty permalinks'
Invoke-Wp 'rewrite' 'structure' '/%postname%/' | Out-Null
Invoke-Wp 'rewrite' 'flush' | Out-Null

Write-Step 'Creating pages'

function New-SeedPage {
    param(
        [Parameter(Mandatory)][string] $Title,
        [Parameter(Mandatory)][string] $Slug,
        [int] $ParentId = 0
    )

    $existing = (Invoke-Wp 'post' 'list' '--post_type=page' "--name=$Slug" '--field=ID' '--format=ids')

    if (-not [string]::IsNullOrWhiteSpace($existing)) {
        return [int]($existing -split '\s+' | Select-Object -First 1)
    }

    $args = @(
        'post', 'create',
        '--post_type=page',
        '--post_status=publish',
        "--post_title=$Title",
        "--post_name=$Slug",
        '--porcelain'
    )

    if ($ParentId -gt 0) {
        $args += "--post_parent=$ParentId"
    }

    return [int](Invoke-Wp @args)
}

$docsId = New-SeedPage -Title 'Docs' -Slug 'docs'
New-SeedPage -Title 'Getting started' -Slug 'getting-started' -ParentId $docsId | Out-Null
New-SeedPage -Title 'Installation' -Slug 'installation' -ParentId $docsId | Out-Null
New-SeedPage -Title 'Contact' -Slug 'contact' | Out-Null
New-SeedPage -Title 'Shop' -Slug 'shop' | Out-Null

Write-Step 'Creating a post'
$hasPost = (Invoke-Wp 'post' 'list' '--post_type=post' '--name=hello-seed' '--field=ID' '--format=ids')

if ([string]::IsNullOrWhiteSpace($hasPost)) {
    Invoke-Wp 'post' 'create' '--post_type=post' '--post_status=publish' '--post_title=Hello seed' '--post_name=hello-seed' | Out-Null
}

Write-Step 'Creating users for bypass testing'

foreach ($user in @(
        @{ Login = 'seed_editor'; Role = 'editor'; Email = 'editor@example.test' },
        @{ Login = 'seed_subscriber'; Role = 'subscriber'; Email = 'subscriber@example.test' }
    )) {

    $exists = (Invoke-Wp 'user' 'get' $user.Login '--field=ID' '--quiet') 2>$null

    if ([string]::IsNullOrWhiteSpace($exists)) {
        Invoke-Wp 'user' 'create' $user.Login $user.Email "--role=$($user.Role)" '--user_pass=password' | Out-Null
    }
}

Write-Host ''
Write-Ok 'Seeded: /docs (with children), /contact, /shop, one post, two extra users.'
