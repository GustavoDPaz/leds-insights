param(
    [int]$Port = 4173,
    [switch]$Refresh
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

if ($Refresh -or -not (Test-Path ".\data\stats.json")) {
    Write-Host "Coletando dados de leds-conectafapes via gh CLI..." -ForegroundColor Cyan
    python .\collect.py
}

Write-Host "Servindo LEDS Insights em http://localhost:$Port" -ForegroundColor Green
python -m http.server $Port
