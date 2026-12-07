#!/usr/bin/env bash
# build-video.sh — record, narrate and finish a verified demo video.
#
# Everything is local and free: Playwright drives the real app, a local
# Kokoro-82M neural voice narrates it, FFmpeg muxes and burns the captions.
# No API keys, no cloud, no macOS system voice.
#
# Usage: ./build-video.sh <demo-config.json> <output-dir>
#
# Env:
#   FFMPEG_BIN        explicit ffmpeg path (must have libass for captions)
#   NARRATOR_VOICE    Kokoro voice id (default bf_emma)
#   NARRATOR_SPEED    speech rate multiplier (default 1.0)
#   MUSIC_BED         optional music file to duck far under the voice
#   MUSIC_DB          music level in dB relative to full (default -24)
set -euo pipefail

CONFIG="${1:?usage: build-video.sh <config.json> <out-dir>}"
OUT="${2:?usage: build-video.sh <config.json> <out-dir>}"
SKILL="${SKILL:-$HOME/.config/opencode/skills/record-verified-demo}"
TOOLS="${TOOLS:-$(cd "$(dirname "$0")/../.." && pwd)/scripts}"
PYTHON="${PYTHON:-/opt/anaconda3/bin/python3}"
VOICE="${NARRATOR_VOICE:-bf_emma}"
SPEED="${NARRATOR_SPEED:-1.0}"
MUSIC_DB="${MUSIC_DB:--24}"

# Caption burning needs an ffmpeg built with libass. Pick the first one that
# has the subtitles filter.
pick_ffmpeg() {
  local candidates=()
  if [ -n "${FFMPEG_BIN:-}" ]; then candidates+=("$FFMPEG_BIN"); fi
  local on_path
  on_path="$(command -v ffmpeg || true)"
  if [ -n "$on_path" ]; then candidates+=("$on_path"); fi
  for c in /opt/anaconda3/lib/python3.12/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1 \
           /opt/homebrew/bin/ffmpeg \
           /usr/local/bin/ffmpeg; do
    if [ -x "$c" ]; then candidates+=("$c"); fi
  done
  local c filters
  for c in "${candidates[@]}"; do
    # Capture the filter list first: piping into `grep -q` can SIGPIPE the
    # producer, and with `set -o pipefail` that turns a match into a failure.
    filters="$("$c" -hide_banner -filters 2>/dev/null || true)"
    case "$filters" in
      *" subtitles "*)
        echo "$c"
        return 0
        ;;
    esac
  done
  echo "none"
}

FFMPEG="$(pick_ffmpeg)"
if [ "$FFMPEG" = "none" ]; then
  echo "build-video: no ffmpeg with libass found" >&2
  exit 1
fi
export FFMPEG_BIN="$FFMPEG"
echo "build-video: using ffmpeg $FFMPEG"

echo "build-video: recording (real take, assertions gate the run)"
node "$SKILL/scripts/driver.mjs" "$CONFIG" --out "$OUT"

echo "build-video: narrating (local neural voice: kokoro-82m, $VOICE)"
NARR_ARGS=("$OUT" --voice "$VOICE" --speed "$SPEED")
if [ -n "${MUSIC_BED:-}" ]; then
  NARR_ARGS+=(--music "$MUSIC_BED" --music-db "$MUSIC_DB")
fi
"$PYTHON" "$TOOLS/neural-narration.py" "${NARR_ARGS[@]}"

echo "build-video: styling captions"
python3 "$(dirname "$0")/srt-to-ass.py" "$OUT/captions.en.srt" "$OUT/captions.en.ass" \
  --width 1920 --height 1080 --fontsize 40 --margin-v 64

echo "build-video: finishing"
python3 "$SKILL/scripts/finish.py" "$OUT" --size 1920x1080 --srt "$OUT/captions.en.ass"

echo "build-video: done"
ls -la "$OUT"/*.mp4 "$OUT"/verify-sheet.png
