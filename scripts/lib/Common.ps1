#Requires -Version 7
<#
.SYNOPSIS
    Shared helpers for the Open Maintenance Mode dev scripts.
#>

Set-StrictMode -Version Latest

# Repo root is two levels up from scripts/lib, resolved from the script's own
# location so every command works regardless of the current directory.
$script:RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..' '..')).Path

function Get-RepoRoot {
    return $script:RepoRoot
}

function Write-Step {
    param([Parameter(Mandatory)][string] $Message)
    Write-Host ''
    Write-Host "==> $Message" -ForegroundColor Cyan
}

function Write-Ok {
    param([Parameter(Mandatory)][string] $Message)
    Write-Host "    $Message" -ForegroundColor Green
}

function Write-Warn {
    param([Parameter(Mandatory)][string] $Message)
    Write-Host "    $Message" -ForegroundColor Yellow
}

function Write-Err {
    param([Parameter(Mandatory)][string] $Message)
    Write-Host "    $Message" -ForegroundColor Red
}

function Stop-WithError {
    param([Parameter(Mandatory)][string] $Message)
    Write-Err $Message
    exit 1
}

<#
.SYNOPSIS
    Fail early with a readable message rather than a raw daemon error.
#>
function Assert-Docker {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        Stop-WithError 'Docker was not found on PATH. Install Docker Desktop and reopen this terminal.'
    }

    docker info *> $null

    if ($LASTEXITCODE -ne 0) {
        Stop-WithError 'Docker Desktop is not running. Start it, wait for the whale icon to settle, then try again.'
    }
}

function Assert-Node {
    if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
        Stop-WithError 'Node.js was not found on PATH. Install Node 18 or newer.'
    }

    $version = (& node --version).TrimStart('v')
    $major = [int]($version.Split('.')[0])

    if ($major -lt 18) {
        Stop-WithError "Node 18 or newer is required; found $version."
    }
}

function Assert-Dependencies {
    if (-not (Test-Path (Join-Path (Get-RepoRoot) 'node_modules'))) {
        Stop-WithError 'Dependencies are missing. Run: .\scripts\omm.ps1 setup'
    }
}

<#
.SYNOPSIS
    Run a command and stop the script if it fails.
#>
function Invoke-Checked {
    param(
        [Parameter(Mandatory)][string] $Command,
        [Parameter(ValueFromRemainingArguments)][string[]] $Arguments = @()
    )

    Push-Location (Get-RepoRoot)
    try {
        & $Command @Arguments
        if ($LASTEXITCODE -ne 0) {
            Stop-WithError "Command failed with exit code ${LASTEXITCODE}: $Command $($Arguments -join ' ')"
        }
    }
    finally {
        Pop-Location
    }
}

function Invoke-WpEnv {
    param([Parameter(ValueFromRemainingArguments)][string[]] $Arguments = @())
    Invoke-Checked -Command 'npx' -Arguments (@('--yes', 'wp-env') + $Arguments)
}

<#
.SYNOPSIS
    Run WP-CLI inside the container.
.OUTPUTS
    The command's stdout, so callers can capture values.
#>
function Invoke-Wp {
    param([Parameter(ValueFromRemainingArguments)][string[]] $Arguments = @())

    Push-Location (Get-RepoRoot)
    try {
        # --quiet must not precede the container name: wp-env parses the first
        # positional argument as the container and rejects the flag as invalid.
        return (& npx --yes wp-env run cli wp @Arguments)
    }
    finally {
        Pop-Location
    }
}

<#
.SYNOPSIS
    Run a one-off container for tooling this machine does not have installed.
#>
function Invoke-InContainer {
    param(
        [Parameter(Mandatory)][string] $Image,
        [Parameter(Mandatory)][string] $CommandLine
    )

    $root = (Get-RepoRoot)

    # MSYS_NO_PATHCONV keeps Git Bash from rewriting the container-side path.
    $env:MSYS_NO_PATHCONV = '1'

    & docker run --rm -v "${root}:/app" -w /app $Image bash -lc $CommandLine

    if ($LASTEXITCODE -ne 0) {
        Stop-WithError "Container command failed: $CommandLine"
    }
}

function Get-SiteUrl {
    return 'http://localhost:8888'
}
