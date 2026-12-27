#!/usr/bin/env python3
"""Word error rate of transcripts: scripts/wer.py REFS.tsv TRANSCRIPTS.tsv [MAX_PERCENT]

Both files hold "name<TAB>text" lines. Punctuation, vowel marks and the spelling variants of Arabic
and Persian letters are ignored. Exits with 1 above MAX_PERCENT, or when a transcript is missing.
"""
import re, sys, unicodedata

SAME = str.maketrans({"ي": "ی", "ى": "ی", "ك": "ک", "أ": "ا", "إ": "ا", "آ": "ا", "ة": "ه", "ۀ": "ه", "ؤ": "و", "ئ": "ی", "\u200c": " ", "ـ": ""})


def words(s):
    s = unicodedata.normalize("NFC", s).translate(SAME)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = "".join(str(unicodedata.digit(c)) if c.isdigit() else c for c in s)
    return re.sub(r"[^\w\s]", " ", s).lower().split()


def distance(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        last, row[0] = row[0], i
        for j, y in enumerate(b, 1):
            last, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, last + (x != y))
    return row[-1]


def table(path):
    lines = (l.rstrip("\n").split("\t", 1) for l in open(path, encoding="utf-8") if "\t" in l)
    return {k: v for k, v in lines}


refs, got = table(sys.argv[1]), table(sys.argv[2])
if not got or set(got) - set(refs):
    sys.exit("no transcripts, or some without a reference")
wrong = total = 0
for name, text in got.items():
    r, h = words(refs[name]), words(text)
    d = distance(r, h)
    wrong, total = wrong + d, total + len(r)
    print(f"{name}: {d}/{len(r)}\n  said: {refs[name]}\n  got:  {text}")
wer = 100 * wrong / total
print(f"WER {wer:.1f}% over {len(got)} clips, {total} words")
if len(sys.argv) > 3 and wer > float(sys.argv[3]):
    sys.exit(f"above {sys.argv[3]}%")
