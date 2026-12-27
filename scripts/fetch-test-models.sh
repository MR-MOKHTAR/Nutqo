#!/usr/bin/env bash
# Fetches and checks the models the tests need: scripts/fetch-test-models.sh OUT_DIR
set -euo pipefail
out="$1"; root="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$out"
python3 - "$root/src/models/catalog.json" "$out" <<'PY'
import gzip, hashlib, json, pathlib, sys, time, urllib.error, urllib.request

def get(url, **headers):
    for wait in (5, 15, 30, 0):  # shared build machines are often told to slow down
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=60)
        except urllib.error.URLError as e:
            if not wait:
                raise
            print(url, e, "- trying again")
            time.sleep(wait)

for m in json.load(open(sys.argv[1]))["models"]:
    if m["id"] not in ("fa", "ar"):  # the rest is checked by .github/workflows/models.yml
        continue
    s = m["sources"][0]
    gz = get(s["url"]).read()
    assert (len(gz), hashlib.sha256(gz).hexdigest()) == (s["size"], s["sha256"]), f"{s['url']} is not the file in the catalog"
    raw = gzip.decompress(gz)
    assert (len(raw), hashlib.sha256(raw).hexdigest()) == (m["size"], m["sha256"]), f"{m['id']}: unpacked file differs"
    pathlib.Path(sys.argv[2], m["id"] + ".tzf").write_bytes(raw)
    for other in m["sources"][1:]:
        r = get(other["url"], Range="bytes=100-199")
        assert r.status == 206 and r.headers["Content-Range"] == f"bytes 100-199/{other['size']}", other["url"]
    r = get(s["url"], Range="bytes=100-199")
    assert r.status == 206 and r.read() == gz[100:200], "no resuming"
    print(m["id"], "ok")
PY
for f in silero_vad.onnx tinypar.tpar; do
  gunzip -c < "$root/modules/tinyasr/android/src/main/assets/tinyasr/$f.gzip" > "$out/$f"
done
