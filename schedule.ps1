param(
    [switch]$Uninstall,
    [int]$StartHour = 8,
    [int]$EndHour = 19,
    [string]$TaskName = "LEDSInsightsCollect"
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

if ($Uninstall) {
    $existing = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
    if ($existing) {
        Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
        Write-Host "Tarefa agendada '$TaskName' removida." -ForegroundColor Yellow
    } else {
        Write-Host "Nenhuma tarefa '$TaskName' encontrada." -ForegroundColor DarkGray
    }
    exit 0
}

if ($StartHour -lt 0 -or $EndHour -gt 23 -or $StartHour -gt $EndHour) {
    throw "Intervalo de horas invalido: $StartHour..$EndHour"
}

$pythonCmd = Get-Command python -ErrorAction SilentlyContinue
if (-not $pythonCmd) {
    throw "Python nao encontrado no PATH."
}

$dataDir = Join-Path $PSScriptRoot "data"
if (-not (Test-Path $dataDir)) {
    New-Item -ItemType Directory -Path $dataDir | Out-Null
}

$logPath = Join-Path $dataDir "collect.log"
$collectScript = Join-Path $PSScriptRoot "collect.py"
$psArgs = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -Command `"Set-Location '$PSScriptRoot'; & '$($pythonCmd.Source)' '$collectScript' *>> '$logPath'`""

$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument $psArgs -WorkingDirectory $PSScriptRoot

$triggers = @()
for ($h = $StartHour; $h -le $EndHour; $h++) {
    $timeStr = "{0:D2}:00" -f $h
    $triggers += New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday,Tuesday,Wednesday,Thursday,Friday -At $timeStr
}

$settings = New-ScheduledTaskSettingsSet `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -StartWhenAvailable `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 15)

Register-ScheduledTask `
    -TaskName $TaskName `
    -Action $action `
    -Trigger $triggers `
    -Settings $settings `
    -Description "Atualiza data/stats.json do LEDS Insights a cada hora em dias uteis (${StartHour}h-${EndHour}h)." `
    -Force | Out-Null

Write-Host "Tarefa '$TaskName' agendada (Seg-Sex, ${StartHour}h-${EndHour}h, a cada 1h)." -ForegroundColor Green
Write-Host "Log em: $logPath" -ForegroundColor DarkGray
