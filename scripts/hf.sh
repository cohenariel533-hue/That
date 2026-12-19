#!/usr/bin/env bash
# HyperFrames launcher for this studio.
# Points HyperFrames at npm's ffmpeg-static / ffprobe-static binaries and at the
# preinstalled Chrome ($CHROME_PATH), then runs the CLI through the skill launcher.
#
#   scripts/hf.sh <project-dir> <hyperframes command> [args...]
#   e.g. scripts/hf.sh test-short render --quality delivery -o renders/test.mp4
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HF_VERSION="${HF_VERSION:-0.10.49}"

if [ ! -x "$ROOT/node_modules/ffmpeg-static/ffmpeg" ]; then
  (cd "$ROOT" && npm install --no-audit --no-fund >/dev/null)
fi
export HYPERFRAMES_FFMPEG_PATH="$(cd "$ROOT" && node -p "require('ffmpeg-static')")"
export HYPERFRAMES_FFPROBE_PATH="$(cd "$ROOT" && node -p "require('ffprobe-static').path")"
if [ -n "${CHROME_PATH:-}" ]; then
  export HYPERFRAMES_BROWSER_PATH="$CHROME_PATH"
fi

PROJECT="${1:?usage: scripts/hf.sh <project-dir> <command> [args...]}"
shift
cd "$ROOT/$PROJECT"
exec node "$ROOT/.claude/skills/hyperframes/scripts/plugin-cli.mjs" --cli-version "$HF_VERSION" "$@"
