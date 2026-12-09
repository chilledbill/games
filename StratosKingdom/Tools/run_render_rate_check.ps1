# Windows PowerShell: T24 render-rate independence check (see run_render_rate_check.sh).
param([string]$Godot = "godot")
Set-Location (Join-Path $PSScriptRoot "..")
dotnet build StratosKingdom.csproj -nologo -v quiet
$digests = @{}
foreach ($fps in 30, 60, 120, 144, 240) {
    $line = (& $Godot --headless --path . --fixed-fps $fps res://Tests/TestRunner.tscn -- --digest 2>&1) | Select-String '^DIGEST'
    $digest = if ($line) { ($line.ToString() -split ' ')[1] } else { "<none>" }
    Write-Host "render $fps fps -> $digest"
    $digests[$fps] = $digest
}
$unique = $digests.Values | Sort-Object -Unique
if ($unique.Count -eq 1 -and $unique -ne "<none>") { Write-Host "T24 PASS"; exit 0 } else { Write-Host "T24 FAIL"; exit 1 }
