#!/usr/bin/env python3
"""Uses the installed app on an emulator in each language and prints pictures of it as base64 PNG (PIC lines)."""
import base64, os, pathlib, re, subprocess, sys, tarfile, csv, io, threading, time, urllib.request, xml.etree.ElementTree as ET

APP = "org.montazar.scribely"
BASE = "https://huggingface.co/datasets/google/fleurs/resolve/main/data"
# which sentences of FLEURS come from a file and which are spoken live
SCENES = {"ar": [("1714", "1867")], "en": [("1777", "1787"), ("1836", "1875"), ("1831", "1901")]}
work = pathlib.Path("work"); work.mkdir(exist_ok=True)
LANGS = {
    "en": ("en_us", "^Hello$", "^Download (?!a model)"),
    "fa": ("fa_ir", "^سلام$", "^دانلود "),
    "ar": ("ar_eg", "^أهلًا$", "^تنزيل "),
}

def clips(lang, config):
    want = {i for s in SCENES[lang] for i in s}
    tsv = urllib.request.urlopen(f"{BASE}/{config}/test.tsv", timeout=60).read().decode()
    rows = [r for r in csv.reader(io.StringIO(tsv), delimiter="\t", quoting=csv.QUOTE_NONE) if r[0] in want]
    left = {r[1]: r for r in rows}
    got = {}
    with urllib.request.urlopen(f"{BASE}/{config}/audio/test.tar.gz", timeout=60) as r, tarfile.open(fileobj=r, mode="r|gz") as tar:
        for m in tar:
            row = left.get(pathlib.PurePosixPath(m.name).name)
            if m.isfile() and row and row[0] not in got:
                p = work / f"{lang}-{row[0]}.wav"
                p.write_bytes(tar.extractfile(m).read())
                got[row[0]] = p
                print(lang, row[0], row[2])
                if len(got) == len(want):
                    break

if "--fetch" in sys.argv:
    for lang in SCENES:
        clips(lang, LANGS[lang][0])
    raise SystemExit

def adb(*a, **k): return subprocess.run(["adb", *a], capture_output=True, timeout=k.pop("timeout", 120), **k).stdout
def shell(c): return adb("shell", c).decode(errors="replace")

def nodes():
    for _ in range(3):
        shell("rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml")
        try: return [n.attrib for n in ET.fromstring(adb("exec-out", "cat", "/sdcard/ui.xml")).iter("node")]
        except ET.ParseError: time.sleep(0.5)
    return []

def find(what, only=None):
    for n in nodes():
        if any(re.search(what, n.get(k, "")) for k in ([only] if only else ["text", "content-desc"])): return n

def middle(n):
    a, b, c, d = map(int, re.findall(r"\d+", n["bounds"])); return (a + c) // 2, (b + d) // 2

def wait(what, seconds=40, only=None):
    end = time.time() + seconds
    while time.time() < end:
        if n := find(what, only): print("  sees", (n["text"] or n["content-desc"])[:90], flush=True); return n
        if hung := find("^Wait$"): shell("input tap %d %d" % middle(hung))
        time.sleep(0.5)
    pic("missing"); print([n["text"] or n["content-desc"] for n in nodes()]); raise SystemExit(f"FAILED: did not see {what}")

def tap(what, seconds=40, only=None):
    at = middle(wait(what, seconds, only)); shell("input tap %d %d" % at); time.sleep(0.8); return at

def pic(name):
    (work / "a.png").write_bytes(adb("exec-out", "screencap", "-p"))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", work / "a.png", "-vf", "scale=720:-1:flags=lanczos", work / "b.png"], check=True)
    b = base64.b64encode((work / "b.png").read_bytes()).decode()
    for i in range(0, len(b), 30000): print(f"PIC {name} {i // 30000} {b[i:i + 30000]}", flush=True)

def demo(**k): shell("am broadcast -a com.android.systemui.demo " + " ".join(f"-e {a} {b}" for a, b in k.items()))

def words(lang):
    s = open(f"src/i18n/{lang}.ts", encoding="utf-8").read()
    return lambda key: "^" + re.escape(re.search(rf"^\s+{key}: '([^']*)'", s, re.M)[1]) + "$"

adb("install", "-r", sys.argv[1], check=True, timeout=180)
shell("settings put global sysui_demo_allowed 1")
for lang, scenes in SCENES.items():
    _, hello, download = LANGS[lang]
    print("\n#", lang); t = words(lang)
    shell(f"am force-stop {APP}; pm clear {APP}; pm grant {APP} android.permission.RECORD_AUDIO"); time.sleep(3)
    demo(command="enter"); demo(command="clock", hhmm="0930"); demo(command="battery", level=100, plugged="false")
    demo(command="network", wifi="show", level=4, mobile="hide"); demo(command="notifications", visible="false")
    shell(f"am start -n {APP}/.MainActivity")
    tap(hello, 90)
    tap(download, 60, "content-desc")
    wait(t("readyTitle"), 300)
    for i, (file, live) in enumerate(scenes, 1):
        name = f"{lang}-{i}"
        mp3 = f"lecture-{i}.mp3" if lang == "en" else f"lecture-{i + 5}.mp3"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", work / f"{lang}-{file}.wav", work / mp3], check=True)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", work / f"{lang}-{live}.wav", "-af", "loudnorm=I=-16", "-ar", "16000", work / "live.wav"], check=True)
        adb("push", str(work / mp3), "/sdcard/Download/")
        shell(f"am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/{mp3}")
        if i > 1: tap(t("new")); wait(t("readyTitle"))
        tap(t("addFile")); time.sleep(2)
        if not find(f"^{mp3}$"): tap("Show roots"); tap("^Downloads$")
        tap(f"^{mp3}$"); tap(t("send")); wait(t("copy"), 90)
        at = middle(wait(t("record")))
        shell("input tap %d %d" % at); time.sleep(1.5)
        speech = threading.Thread(target=lambda: subprocess.run(["scripts/emulator-speak.py", work / "live.wav"])); speech.start()
        for n in range(4): time.sleep(2); pic(f"{name}-recording-{n}")
        speech.join(); time.sleep(1.5)
        shell("input tap %d %d" % at); time.sleep(4)
        pic(f"{name}-text")
    tap(t("menu")); pic(f"{lang}-sidebar"); tap(t("settings")); tap(t("manage")); wait(t("onPhone")); time.sleep(1); pic(f"{lang}-models")
