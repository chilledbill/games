#!/usr/bin/env bash
# Runs the full StratosKingdom test suite headless and exits with its status.
# Usage: Tools/run_tests.sh [--filter=TEXT] [--unit-only]
# Requires GODOT to point at the Godot 4.7.2 .NET editor binary (default: "godot" on PATH).
set -euo pipefail
cd "$(dirname "$0")/.."
GODOT="${GODOT:-godot}"
dotnet build StratosKingdom.csproj -nologo -v quiet
"$GODOT" --headless --path . --import >/dev/null 2>&1 || true
"$GODOT" --headless --path . --fixed-fps 60 res://Tests/TestRunner.tscn -- "$@"
