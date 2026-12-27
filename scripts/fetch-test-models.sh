#!/usr/bin/env bash
# Fetches and checks the models the tests need: scripts/fetch-test-models.sh OUT_DIR
set -euo pipefail
out="$1"; root="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$out"
python3 - "$root/src/models/catalog.json" "$out" <<'PY'
import gzip, hashlib, json, pathlib, sys, urllib.request
for m in json.load(open(sys.argv[1]))["models"]:
    s = m["sources"][0]
    gz = urllib.request.urlopen(s["url"], timeout=60).read()
    assert (len(gz), hashlib.sha256(gz).hexdigest()) == (s["size"], s["sha256"]), f"{s['url']} is not the file in the catalog"
    raw = gzip.decompress(gz)
    assert (len(raw), hashlib.sha256(raw).hexdigest()) == (m["size"], m["sha256"]), f"{m['id']}: unpacked file differs"
    pathlib.Path(sys.argv[2], m["id"] + ".tzf").write_bytes(raw)
    for other in m["sources"][1:]:
        r = urllib.request.urlopen(urllib.request.Request(other["url"], headers={"Range": "bytes=100-199"}), timeout=60)
        assert r.status == 206 and r.headers["Content-Range"] == f"bytes 100-199/{other['size']}", other["url"]
    r = urllib.request.urlopen(urllib.request.Request(s["url"], headers={"Range": "bytes=100-199"}), timeout=60)
    assert r.status == 206 and r.read() == gz[100:200], "no resuming"
    print(m["id"], "ok")
PY
for f in silero_vad.onnx tinypar.tpar; do
  gunzip -c < "$root/modules/tinyasr/android/src/main/assets/tinyasr/$f.gzip" > "$out/$f"
done
