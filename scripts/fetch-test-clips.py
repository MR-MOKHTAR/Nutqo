#!/usr/bin/env python3
"""Fetches a few Persian and Arabic test clips from FLEURS (google/fleurs, CC BY 4.0).

    scripts/fetch-test-clips.py OUT_DIR [CLIPS_PER_LANGUAGE]

Writes OUT_DIR/<lang>-<n>.wav and OUT_DIR/refs.tsv (file name, tab, what is said).
"""
import csv, io, pathlib, sys, tarfile, urllib.request

BASE = "https://huggingface.co/datasets/google/fleurs/resolve/main/data"
out = pathlib.Path(sys.argv[1])
count = int(sys.argv[2]) if len(sys.argv) > 2 else 3
out.mkdir(parents=True, exist_ok=True)
refs = []
for lang, config in (("fa", "fa_ir"), ("ar", "ar_eg")):
    tsv = urllib.request.urlopen(f"{BASE}/{config}/test.tsv", timeout=60).read().decode()
    said = {r[1]: r[2] for r in csv.reader(io.StringIO(tsv), delimiter="\t", quoting=csv.QUOTE_NONE)}
    n = 0
    # the archive is read as a stream and left after the clips we need
    with urllib.request.urlopen(f"{BASE}/{config}/audio/test.tar.gz", timeout=60) as r, tarfile.open(fileobj=r, mode="r|gz") as tar:
        for m in tar:
            name = pathlib.PurePosixPath(m.name).name
            if not m.isfile() or name not in said:
                continue
            (out / f"{lang}-{n}.wav").write_bytes(tar.extractfile(m).read())
            refs.append(f"{lang}-{n}.wav\t{said[name]}")
            n += 1
            if n == count:
                break
(out / "refs.tsv").write_text("\n".join(refs) + "\n", encoding="utf-8")
