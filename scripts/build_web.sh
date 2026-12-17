#!/usr/bin/env bash
# Build the Godot web export for Soulstream: Five Realms.
# Usage: bash scripts/build_web.sh [path-to-godot-binary]
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
GODOT="${1:-${GODOT_BIN:-$HOME/godot/Godot_v4.8-stable_linux.x86_64}}"

echo "== Godot: $GODOT"
"$GODOT" --headless --path "$ROOT/godot" --import >/dev/null 2>&1 || true

echo "== Invariant tests"
set +e
TEST_OUT="$("$GODOT" --headless --path "$ROOT/godot" --script res://tests/test_world.gd 2>&1)"
TEST_CODE=$?
set -e
echo "$TEST_OUT" | grep -E "TESTS_|FAIL" || true
if [ "$TEST_CODE" -ne 0 ]; then echo "TESTS FAILED"; exit 1; fi

echo "== Web export"
mkdir -p "$ROOT/build/web"
rm -f "$ROOT"/build/web/index.*
"$GODOT" --headless --path "$ROOT/godot" --export-release "Web" ../build/web/index.html 2>&1 | grep -E "DONE.*savepack|ERROR" | grep -v fontconfig || true
# Browsers request /favicon.ico on their own; serve the export icon there so the console stays clean.
if [ -f "$ROOT/build/web/index.png" ]; then
	cp "$ROOT/build/web/index.png" "$ROOT/build/web/favicon.ico"
fi
ls -la "$ROOT/build/web"
