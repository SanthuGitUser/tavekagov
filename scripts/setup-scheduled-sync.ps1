#requires -RunAsAdministrator
<#
.SYNOPSIS
    Creates (or updates) a Windows Task Scheduler task that runs TavekaGov's
    nightly data sync.

.DESCRIPTION
    Registers a scheduled task named "TavekaGov Nightly Sync" that executes
    .\scripts\sync-all.ps1 every day at the configured time (default 23:00
    Asia/Kolkata / 17:30 UTC). The task:

      * Stages, commits, and pushes synced data (-Stage -Commit -Push)
      * Fails the task if any scraper exits non-zero (-FailOnError)
      * Skips pip installs (-SkipInstall) — run sync-all.ps1 manually once
        first to create the venv and install dependencies
      * Logs output to .\logs\sync-scheduled.log

    Windows Task Scheduler stores the task with the "Run whether user is
    logged on or not" option, so the sync runs even if you're not at the
    console. The task wakes the machine if it's asleep.

.PARAMETER Hour
    Hour of day (24h, local system time) to run the sync. Default: 23.

.PARAMETER Minute
    Minute of hour to run the sync. Default: 0.

.PARAMETER Push
    When set, the scheduled task includes -Push so commits are pushed to
    origin and the GitHub Pages deploy workflow is triggered. Without this
    flag, changes are committed locally only (safer for first-time setup).

.PARAMETER TaskName
    Name of the scheduled task. Default: "TavekaGov Nightly Sync".

.EXAMPLE
    .\scripts\setup-scheduled-sync.ps1 -Push
    Create the nightly sync task and push commits to origin.

.EXAMPLE
    .\scripts\setup-scheduled-sync.ps1 -Hour 2 -Minute 30
    Run the sync at 02:30 local time without pushing.

.NOTES
    Must be run as Administrator. Task Scheduler actions run under the
    current user's context by default; change the task's "Change User or
    Group" if you need a different account.

    TN government portals block many non-Indian / cloud IP addresses. Make
    sure the machine running this task can reach tn.gov.in, dipr.tn.gov.in,
    dvac.tn.gov.in, etc. Test first with:
        python Sync-Config\check_reachable.py
#>

[CmdletBinding()]
param(
  [int]$Hour = 23,
  [int]$Minute = 0,
  [switch]$Push,
  [string]$TaskName = "TavekaGov Nightly Sync"
)

$ErrorActionPreference = "Stop"

$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $repoRoot

$scriptPath = Join-Path $repoRoot "scripts\sync-all.ps1"
$logDir = Join-Path $repoRoot "logs"
$logPath = Join-Path $logDir "sync-scheduled.log"

# ---------------------------------------------------------------------------
# Build the PowerShell command line that Task Scheduler will execute.
# ---------------------------------------------------------------------------
$pushArgs = if ($Push) { "-Push" } else { "" }
$arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$scriptPath`" -SkipInstall -FailOnError -Stage -Commit $pushArgs"

# ---------------------------------------------------------------------------
# Create log directory if missing.
# ---------------------------------------------------------------------------
if (!(Test-Path -LiteralPath $logDir)) {
  New-Item -ItemType Directory -Path $logDir | Out-Null
}

# ---------------------------------------------------------------------------
# Remove any existing task with the same name so we can recreate it cleanly.
# ---------------------------------------------------------------------------
$existing = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
if ($existing) {
  Write-Host "Removing existing task: $TaskName"
  Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false | Out-Null
}

# ---------------------------------------------------------------------------
# Register the new scheduled task.
# ---------------------------------------------------------------------------
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument $arguments
$trigger = New-ScheduledTaskTrigger -Daily -At "$($Hour.ToString("D2")):$($Minute.ToString("D2"))"
$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -StartWhenAvailable `
  -WakeToRun `
  -RunOnlyIfNetworkAvailable

$principal = New-ScheduledTaskPrincipal -UserId ( [System.Security.Principal.WindowsIdentity]::Current.Name ) `
  -LogonType S4U `
  -RunLevel Highest

Register-ScheduledTask `
  -TaskName $TaskName `
  -Action $action `
  -Trigger $trigger `
  -Settings $settings `
  -Principal $principal `
  -Description "TavekaGov nightly data sync: runs scripts\sync-all.ps1, stages, commits, and (optionally) pushes synced data." | Out-Null

Write-Host "Scheduled task '$TaskName' created successfully." -ForegroundColor Green
Write-Host "  Schedule: Daily at $($Hour.ToString("D2")):$($Minute.ToString("D2")) local time"
Write-Host "  Command:  $arguments"
Write-Host "  Log:      $logPath"
Write-Host ""
Write-Host "Next steps:"
Write-Host "  1. Run sync-all.ps1 manually once to create the venv and install deps:"
Write-Host "         .\scripts\sync-all.ps1"
Write-Host "  2. Verify source portals are reachable from this machine:"
Write-Host "         python Sync-Config\check_reachable.py"
Write-Host "  3. Test the task: right-click 'Task Scheduler Library > $TaskName' > Run"
Write-Host "  4. Check .\logs\sync-scheduled.log for the first run's output"