#!/usr/bin/env python3
"""Uses the installed app on an emulator the way a person would, and checks what the screen shows.

Screenshots go to the log as base64 JPEG, in lines starting with SHOT.
"""
import base64, re, subprocess, sys, tempfile, time, xml.etree.ElementTree as ET

APP = "org.montazar.nutqo"
refs = dict(l.rstrip("\n").split("\t") for l in open("test-data/refs.tsv", encoding="utf-8"))


def adb(*a, check=False, timeout=60):
    return subprocess.run(["adb", *a], capture_output=True, timeout=timeout, check=check).stdout


def shell(cmd, **k):
    return adb("shell", cmd, **k).decode(errors="replace")


def nodes():
    """What is on screen. Empty while the screen keeps moving, as it does during live speech."""
    for _ in range(3):
        shell("rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml")
        x = adb("exec-out", "cat", "/sdcard/ui.xml")
        try:
            return [n.attrib for n in ET.fromstring(x).iter("node")]
        except ET.ParseError:
            time.sleep(0.5)
    return []


def find(what):
    for n in nodes():
        if re.search(what, n.get("text", "")) or re.search(what, n.get("content-desc", "")):
            return n
    return None


def wait(what, seconds=30):
    end = time.time() + seconds
    while time.time() < end:
        n = find(what)
        if n:
            print("  sees:", (n["text"] or n["content-desc"])[:100])
            return n
        time.sleep(0.5)
    shot("missing")
    print("  on screen:", [n["text"] or n["content-desc"] for n in nodes() if n["text"] or n["content-desc"]])
    raise SystemExit(f"FAILED: did not see {what!r}")


def tap(what, seconds=30):
    n = wait(what, seconds)
    a, b, c, d = map(int, re.findall(r"\d+", n["bounds"]))
    shell(f"input tap {(a + c) // 2} {(b + d) // 2}")
    time.sleep(0.7)


def press_stop():
    """The round stop button, by its place: the screen moves too much to be read then."""
    w, h = map(int, re.findall(r"(\d+)x(\d+)", shell("wm size"))[-1])
    shell(f"input tap {w // 2} {round(h * 0.845)}")


def confirm():
    """Presses the second button of a dialog."""
    time.sleep(1)
    for n in nodes():
        if n["resource-id"].endswith("button1"):
            a, b, c, d = map(int, re.findall(r"\d+", n["bounds"]))
            shell(f"input tap {(a + c) // 2} {(b + d) // 2}")
            time.sleep(1.5)
            return
    raise SystemExit("FAILED: no dialog")


def shot(name):
    png = adb("exec-out", "screencap", "-p")
    with tempfile.TemporaryDirectory() as d:
        open(d + "/a.png", "wb").write(png)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", d + "/a.png", "-vf", "scale=432:-1", "-q:v", "6", d + "/a.jpg"])
        print(f"SHOT {name} " + base64.b64encode(open(d + "/a.jpg", "rb").read()).decode())


def step(s):
    print(f"\n# {s}")


def heard(clip, limit):
    """Checks the text on screen against what the clip says."""
    from collections import Counter
    norm = lambda s: re.sub(r"[^\w\s]", " ", s.replace("\u200c", " ").replace("ي", "ی").replace("ك", "ک")).split()
    want = Counter(norm(refs[clip]))
    screen = Counter(norm(" ".join(n["text"] for n in nodes())))
    share = sum((want & screen).values()) / sum(want.values())
    print(f"  {share:.0%} of the words of {clip} are on screen")
    if share < limit:
        shot("wrong-text")
        print([n["text"] for n in nodes() if n["text"]])
        raise SystemExit("FAILED: the text is wrong")


assets = "modules/tinyasr/android/src/androidTest/assets"
adb("push", f"{assets}/fa-1.mp3", "/sdcard/Download/fa-1.mp3")
shell("cmd media.scan 2>/dev/null; am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/fa-1.mp3")

step("first start")
shell(f"am start -W -n {APP}/.MainActivity")
wait("^دانلود$", 60)
shot("first-start")
if "--only-start" in sys.argv:  # the rest needs the dialogs and tools of newer Android versions
    raise SystemExit(0)

step("download, broken off by the network and gone on")
# a slow connection: 1 MB a second (Android 13 and newer)
shell("settings put global ingress_rate_limit_bytes_per_second 1000000")
time.sleep(2)
tap("^دانلود$")
wait("٪ از")
time.sleep(4)
shell("svc wifi disable; svc data disable")
wait("در انتظار اینترنت", 60)
shot("waiting-for-network")
shell("svc wifi enable; svc data enable")
time.sleep(6)
tap("^توقف$")
wait("٪ از .* دانلود شده")
shot("paused")
shell(f"am force-stop {APP}")
shell(f"am start -W -n {APP}/.MainActivity")
wait("٪ از .* دانلود شده", 60)
shell("settings put global ingress_rate_limit_bytes_per_second -1")
tap("ادامهٔ دانلود")
wait("یا یک فایل صوتی انتخاب کن", 180)
shot("ready")

step("a sound file")
tap("^فایل صوتی$")
time.sleep(2)
if not find(r"^fa-1\.mp3$"):
    shot("file-picker")
    tap("Show roots|نمایش")
    tap("^Downloads$")
tap(r"^fa-1\.mp3$")
wait("^کپی$", 90)
heard("fa-1.wav", 0.8)
shot("file-text")
tap("^کپی$")
tap("^اشتراک$")
time.sleep(2)
shot("share")
shell("input keyevent BACK")
time.sleep(1)

step("live speech")
tap("^پاک کردن$")
confirm()
wait("یا یک فایل صوتی انتخاب کن")
tap("^شروع گفتار$")
tap("(?i)while using the app", 15)
time.sleep(5)
player = subprocess.Popen([sys.executable, "scripts/emulator-speak.py", "test-data/fa-2.wav"])
time.sleep(8)
shot("listening")
print("  playing ended with", player.wait())
time.sleep(1.5)
shot("heard-all")
press_stop()
wait("^شروع گفتار$", 60)
shot("live-text")
heard("fa-2.wav", 0.7)

step("leaving the app ends listening and keeps the text")
tap("^شروع گفتار$")
time.sleep(4)
shell("input keyevent HOME")
time.sleep(3)
shell(f"am start -W -n {APP}/.MainActivity")
wait("^شروع گفتار$")
heard("fa-2.wav", 0.7)

step("languages, dark theme, large text")
shell("cmd uimode night yes; settings put system font_scale 1.3")
time.sleep(3)
shot("home-dark-large")
tap("مدیریت زبان‌ها")
wait("^عربی$")
shot("languages-dark-large")
shell("cmd uimode night no; settings put system font_scale 1.0")
time.sleep(3)
# Android restarts the screen when the text size changes, which leads back to the first page
if not find("^حذف$"):
    tap("مدیریت زبان‌ها")
shot("languages")
tap("^حذف$")
confirm()
if find("روی گوشی است"):
    raise SystemExit("FAILED: the model was not deleted")
shell("input keyevent BACK")
wait("^دانلود$")
print("\nThe app passed.")
