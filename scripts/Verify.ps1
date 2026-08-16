#Requires -Version 7
<#
.SYNOPSIS
    Every gate, in order, stopping at the first failure.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib' 'Common.ps1')

Assert-Node
Assert-Docker

# test, smoke and check all need running containers, so bring them up rather
# than failing confusingly when they happen to be down.
Write-Step 'Ensuring the environment is running'
Invoke-WpEnv 'start'

# TestJs runs before Test: it needs no container, so a broken assertion in the
# admin surfaces in seconds rather than after the PHP suite has spun up.
foreach ($stage in @('Build', 'Lint', 'TestJs', 'Test', 'Smoke', 'Check')) {
    & (Join-Path $PSScriptRoot "$stage.ps1")

    if ($LASTEXITCODE -ne 0 -and $null -ne $LASTEXITCODE) {
        Stop-WithError "$stage failed."
    }
}

Write-Host ''
Write-Ok 'All gates passed.'
