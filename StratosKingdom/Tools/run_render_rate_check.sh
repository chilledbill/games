#!/usr/bin/env bash
# T24: runs the same scripted scenario at several render rates (simulation stays at 60 Hz)
# and checks that the per-tick trace digest is identical. Same build, same machine.
set -euo pipefail
cd "$(dirname "$0")/.."
GODOT="${GODOT:-godot}"
dotnet build StratosKingdom.csproj -nologo -v quiet
first=""
status=0
for fps in 30 60 120 144 240; do
  line=$("$GODOT" --headless --path . --fixed-fps "$fps" res://Tests/TestRunner.tscn -- --digest 2>&1 | grep '^DIGEST' || true)
  digest=$(echo "$line" | awk '{print $2}')
  echo "render ${fps} fps -> ${digest:-<none>}"
  if [ -z "$digest" ]; then status=1; continue; fi
  if [ -z "$first" ]; then first="$digest"; elif [ "$digest" != "$first" ]; then status=1; fi
done
if [ $status -eq 0 ]; then echo "T24 PASS: identical digest at every render rate"; else echo "T24 FAIL: digests differ or missing"; fi
exit $status
