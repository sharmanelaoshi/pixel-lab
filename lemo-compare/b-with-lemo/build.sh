#!/bin/sh
# One-command build of Waiting Weather. Needs the Lemo-Opuscar library (setup.sh deps) and ffmpeg.
set -e
LIB=${LIB:-/root/lemo-opuscar}
HERE=$(cd "$(dirname "$0")" && pwd)
export LIB
[ -f "$LIB/core/render/video.mjs" ] || { echo "set LIB to the library folder"; exit 1; }
[ -f "$HERE/paper.jpg" ] || (cd "$HERE" && "$LIB/.venv/bin/python" paper.py)
[ -f "$HERE/fonts.css" ] || (cd "$HERE" && node fetch_fonts.mjs)
cd "$LIB"
node core/render/events.mjs "$HERE"
node core/render/readcheck.mjs "$HERE"
node core/render/video.mjs "$HERE" --fps 24 --workers 3 --out "$HERE/out/video.mp4"
"$LIB/.venv/bin/python" "$HERE/mix.py"
# The library's master step (needs ffmpeg 7+); on ffmpeg 6 see master6.sh
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/waiting-weather.mp4" 24 1 || sh "$HERE/master6.sh"
