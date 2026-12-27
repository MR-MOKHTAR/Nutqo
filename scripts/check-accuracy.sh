#!/usr/bin/env bash
# Transcribes the test clips and checks the word error rate, as whole files and as live sound:
#   scripts/check-accuracy.sh DATA_DIR COMMAND...
# CLIPS limits the number of clips per language, MODES the ways to test (file, live).
set -euo pipefail
data="$1"; shift
here="$(dirname "$0")"
for lang in fa ar; do
  clips=()
  for ((i = 0; i < ${CLIPS:-12}; i++)); do [ -f "$data/$lang-$i.wav" ] && clips+=("$data/$lang-$i.wav"); done
  for mode in ${MODES:-file live}; do
    echo "== $lang, $mode"
    "$@" "$data/$lang.tzf" "$data/silero_vad.onnx" "$data/tinypar.tpar" "$lang" "$mode" "${clips[@]}" > "$data/out.tsv"
    # the authors report about 5% on all of FLEURS; a dozen clips scatter a lot
    python3 "$here/wer.py" "$data/refs.tsv" "$data/out.tsv" 20
  done
done
