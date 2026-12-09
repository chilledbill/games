# Windows PowerShell: runs the StratosKingdom test suite headless.
# Usage: .\Tools\run_tests.ps1 [-Godot "C:\Godot\Godot_v4.7.2-stable_mono_win64.exe"] [-Filter T02]
param(
    [string]$Godot = "godot",
    [string]$Filter = ""
)
Set-Location (Join-Path $PSScriptRoot "..")
dotnet build StratosKingdom.csproj -nologo -v quiet
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
& $Godot --headless --path . --import | Out-Null
$userArgs = @()
if ($Filter -ne "") { $userArgs += "--filter=$Filter" }
& $Godot --headless --path . --fixed-fps 60 res://Tests/TestRunner.tscn -- @userArgs
exit $LASTEXITCODE
