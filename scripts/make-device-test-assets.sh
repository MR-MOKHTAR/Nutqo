#!/usr/bin/env bash
# Puts the catalog and speech clips, in the formats phones produce, where the device tests look for them:
#   scripts/make-device-test-assets.sh CLIPS_DIR
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
out="$root/modules/tinyasr/android/src/androidTest/assets"
mkdir -p "$out"
cp "$root/src/models/catalog.json" "$out/"
ff() { ffmpeg -v error -y "$@"; }
for lang in fa ar; do
  ff -i "$1/$lang-0.wav" -c:a pcm_s16le "$out/$lang-0.wav"
  ff -i "$1/$lang-0.wav" -ar 44100 -ac 2 -c:a libmp3lame "$out/$lang-0.mp3"
  ff -i "$1/$lang-1.wav" -ar 44100 -ac 2 -c:a libmp3lame "$out/$lang-1.mp3"
  ff -i "$1/$lang-1.wav" -ar 48000 -c:a libopus "$out/$lang-1.ogg"
  ff -i "$1/$lang-2.wav" -ar 48000 -c:a aac "$out/$lang-2.m4a"
  ff -f lavfi -i color=c=black:s=320x240:r=10 -i "$1/$lang-3.wav" -shortest -c:v libx264 -pix_fmt yuv420p -c:a aac "$out/$lang-3.mp4"
done
ff -f lavfi -i color=c=black:s=320x240:r=10:d=1 -c:v libx264 -pix_fmt yuv420p "$out/silent-film.mp4"
ls -l "$out"
