#!/usr/bin/env python3
"""Checks TinyASR's published models and prints their entries for src/models/catalog.json.

    scripts/make-catalog.py NUTQO_CLI ASSETS_DIR WORK_DIR MODEL...

For each model: downloads it from Hugging Face and from GitHub, makes sure that both unpack to the same
file, reads its languages, and transcribes three FLEURS clips (CC BY 4.0) for each language that FLEURS
has. Prints "ENTRY <json>" and "CER <model> <language> <percent>" lines.
"""
import csv, gzip, hashlib, io, json, pathlib, re, subprocess, sys, tarfile, time, unicodedata, urllib.error, urllib.request

HF = "https://huggingface.co/TelegramMessenger/TinyASR/resolve/7a22af6ecb5b28aab96afb92be6b528b079a4d7d/models/"
GITHUB = "https://raw.githubusercontent.com/dkaraush/tinyasr/39021c5372df3d311c9968583c60331e03ab097b/models/"
FLEURS = "https://huggingface.co/datasets/google/fleurs/resolve/main/data"
CONFIGS = dict(p.split(":") for p in """am:am_et ar:ar_eg be:be_by bg:bg_bg sr:sr_rs hr:hr_hr bs:bs_ba sl:sl_si mk:mk_mk bn:bn_in
el:el_gr en:en_us es:es_419 it:it_it pt:pt_br fa:fa_ir km:km_kh ru:ru_ru uk:uk_ua fr:fr_fr de:de_de gu:gu_in pa:pa_in or:or_in
as:as_in he:he_il hi:hi_in mr:mr_in ur:ur_pk hu:hu_hu fi:fi_fi et:et_ee id:id_id ms:ms_my ja:ja_jp ka:ka_ge hy:hy_am kk:kk_kz
ky:ky_kg ko:ko_kr ku-Sorani:ckb_iq lt:lt_lt lv:lv_lv mn:mn_mn my:my_mm nl:nl_nl sv:sv_se no-Bokmål:nb_no da:da_dk is:is_is
af:af_za pl:pl_pl cs:cs_cz sk:sk_sk ro:ro_ro ta:ta_in te:te_in kn:kn_in ml:ml_in tg:tg_tj th:th_th lo:lo_la tr:tr_tr az:az_az
uz-Latn:uz_uz vi:vi_vn yue:yue_hant_hk zh-Hans:cmn_hans_cn""".split())


def get(url):
    for wait in (5, 15, 30, 0):
        try:
            return urllib.request.urlopen(url, timeout=60)
        except urllib.error.URLError:
            if not wait:
                raise
            time.sleep(wait)


def letters(s):
    return [c for c in unicodedata.normalize("NFC", s).casefold() if unicodedata.category(c)[0] in "LN"]


def distance(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        last, row[0] = row[0], i
        for j, y in enumerate(b, 1):
            last, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, last + (x != y))
    return row[-1]


def clips(lang, work, count=3):
    base = f"{FLEURS}/{CONFIGS[lang]}"
    said = {r[1]: r[2] for r in csv.reader(io.StringIO(get(base + "/test.tsv").read().decode()), delimiter="\t", quoting=csv.QUOTE_NONE)}
    found = {}
    with get(base + "/audio/test.tar.gz") as r, tarfile.open(fileobj=r, mode="r|gz") as tar:
        for m in tar:
            name = pathlib.PurePosixPath(m.name).name
            if m.isfile() and name in said:
                (work / name).write_bytes(tar.extractfile(m).read())
                found[name] = said[name]
                if len(found) == count:
                    break
    return found


cli, assets, work = sys.argv[1], pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3])
work.mkdir(parents=True, exist_ok=True)
helpers = []
for f in ("silero_vad.onnx", "tinypar.tpar"):
    (work / f).write_bytes(gzip.decompress((assets / (f + ".gzip")).read_bytes()))
    helpers.append(str(work / f))
sha = lambda b: hashlib.sha256(b).hexdigest()
failed = False
for model in sys.argv[4:]:
    sources, raws = [], []
    for base in (HF, GITHUB):
        gz = get(base + model + ".tzf.gz").read()
        raws.append(gzip.decompress(gz))
        sources.append({"url": base + model + ".tzf.gz", "size": len(gz), "sha256": sha(gz)})
    if raws[0] != raws[1]:
        print(f"DIFFERENT {model}: Hugging Face and GitHub unpack to different files")
        sources.pop()
    tzf = work / "model.tzf"
    tzf.write_bytes(raws[0])
    info = subprocess.run([cli, str(tzf), *helpers, "-", "file"], capture_output=True, text=True)
    langs = re.search(r"languages: (.*)", info.stderr).group(1).split(", ")
    print("ENTRY", json.dumps({"id": model, "langs": langs, "size": len(raws[0]), "sha256": sha(raws[0]), "sources": sources}, ensure_ascii=False))
    for lang in langs:
        if lang not in CONFIGS:
            print(f"CER {model} {lang} untested")
            continue
        try:
            said = clips(lang, work)
        except Exception as e:
            print(f"CER {model} {lang} no clips: {e}")
            continue
        out = subprocess.run([cli, str(tzf), *helpers, lang, "file", *(str(work / n) for n in said)], capture_output=True, text=True)
        got = dict(l.split("\t", 1) for l in out.stdout.splitlines() if "\t" in l)
        wrong = sum(distance(letters(said[n]), letters(got.get(n, ""))) for n in said)
        cer = 100 * wrong / sum(len(letters(s)) for s in said.values())
        failed |= cer > 40
        print(f"CER {model} {lang} {cer:.1f}", "BAD" if cer > 40 else "", flush=True)
sys.exit(failed)
