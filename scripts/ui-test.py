#!/usr/bin/env python3
"""Uses the installed app on an emulator the way a person would, and checks what the screen shows.

Screenshots go to the log as base64 JPEG, in lines starting with SHOT.
"""
import base64, os, re, subprocess, sys, tempfile, time, xml.etree.ElementTree as ET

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
        if not n and (hung := find("^Wait$")):  # the emulator's own home screen hangs now and then and covers the app
            if find("Nutqo isn't responding"):
                break
            print("  the emulator says something does not respond; waiting")
            shell("input tap %d %d" % middle(hung))
        if n:
            print("  sees:", (n["text"] or n["content-desc"])[:100])
            return n
        time.sleep(0.5)
    shot("missing")
    print("  on screen:", [n["text"] or n["content-desc"] for n in nodes() if n["text"] or n["content-desc"]])
    raise SystemExit(f"FAILED: did not see {what!r}")


def tap(what, seconds=30):
    n = wait(what, seconds)
    x, y = middle(n)
    shell(f"input tap {x} {y}")
    time.sleep(0.7)
    return x, y


def middle(n):
    a, b, c, d = map(int, re.findall(r"\d+", n["bounds"]))
    return (a + c) // 2, (b + d) // 2


def side(what):
    """On which half of the screen something stands."""
    w = int(re.findall(r"(\d+)x\d+", shell("wm size"))[-1])
    return "left" if middle(wait(what))[0] < w / 2 else "right"


failures = []


def check(ok, message):
    """Notes a failure that does not stand in the way of the rest."""
    if not ok:
        shot(f"failed-{len(failures)}")
        print("  FAILED:", message)
        failures.append(message)


def finish():
    raise SystemExit("\nFAILED: " + "; ".join(failures) if failures else 0)


def confirm():
    """Presses the second button of a dialog."""
    time.sleep(1)
    for n in nodes():
        if n["resource-id"].endswith("button1"):
            shell("input tap %d %d" % middle(n))
            time.sleep(1.5)
            return
    raise SystemExit("FAILED: no dialog")


def shot(name):
    png = adb("exec-out", "screencap", "-p")
    with tempfile.TemporaryDirectory() as d:
        open(d + "/a.png", "wb").write(png)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", d + "/a.png", "-vf", "scale=432:-1", "-q:v", "6", d + "/a.jpg"])
        print(f"SHOT {name} " + base64.b64encode(open(d + "/a.jpg", "rb").read()).decode())


def check_buttons(where):
    """The phone's own buttons at the bottom must stand out from what the app draws under them."""
    png = adb("exec-out", "screencap", "-p")
    grey = subprocess.run(["ffmpeg", "-v", "error", "-i", "-", "-vf", "crop=240:110:(iw-ow)/2:ih-118,format=gray", "-f", "rawvideo", "-"], input=png, capture_output=True).stdout
    print("  contrast of the phone's buttons:", max(grey) - min(grey))
    check(max(grey) - min(grey) > 80, f"the phone's buttons cannot be seen on {where}")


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


def start():
    shell(f"am start -W -n {APP}/.MainActivity")


def pick(name):
    """Picks a sound file in the phone's own file list."""
    time.sleep(2)
    file = "^" + re.escape(name) + "$"
    if not find(file):
        shot("file-picker")
        tap("Show roots|نمایش")
        tap("^Downloads$|^بارگیری|^التنزيلات$")
    tap(file)


new_apk, old_apk = "android/app/build/outputs/apk/release/app-release.apk", "test-data/old.apk"
clips = ("fa-1.mp3", "ar-1.mp3")
for c in clips:
    adb("push", f"modules/tinyasr/android/src/androidTest/assets/{c}", f"/sdcard/Download/{c}")
    shell(f"am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/{c}")
old_android = "--only-start" in sys.argv  # the rest needs the dialogs and tools of newer Android versions

if os.path.exists(old_apk) and not old_android:
    step("an update keeps the models of the version before")
    adb("install", "-r", old_apk, check=True, timeout=120)
    start()
    tap("^دانلود$", 60)
    wait("یا یک فایل صوتی انتخاب کن", 180)
    shell(f"am force-stop {APP}")
    print(" ", adb("install", "-r", new_apk, check=True, timeout=120).decode().strip())
    print(" ", re.findall(r"versionName=\S+", shell(f"dumpsys package {APP}"))[:1])
    start()
    tap("^فارسی$", 60)
    wait("^آمادهٔ ضبط$", 60)
    wait("^انتخاب مدل: فارسی$")
    shot("after-update")
    check_buttons("the studio")
    shell(f"pm clear {APP}")
else:
    adb("install", "-r", new_apk, check=True, timeout=120)

step("first start: the language")
start()
wait("^سلام$", 60)
shot("welcome")
tap("^فارسی$")
wait("^برای شروع یک مدل دانلود کنید$", 60)
shot("fa-no-model")
check_buttons("the first screen")
check(side("^انتخاب مدل") == "right" and side("^تنظیمات$") == "left", "Persian is not laid out from right to left")
shell(f"am force-stop {APP}")
start()
wait("^برای شروع یک مدل دانلود کنید$", 60)  # not asked again
check(side("^انتخاب مدل") == "right", "the layout did not last")
if old_android:
    finish()

step("download, broken off by the network and gone on")
# a slow connection: 1 MB a second (Android 13 and newer)
shell("settings put global ingress_rate_limit_bytes_per_second 1000000")
time.sleep(2)
tap("^دانلود فارسی$")
wait("٪ از")
time.sleep(4)
shell("svc wifi disable; svc data disable")
wait("در انتظار اینترنت", 60)
shot("fa-waiting-for-network")
shell("svc wifi enable; svc data enable")
time.sleep(6)
tap("^توقف دانلود فارسی$")
wait("متوقف در")
shell(f"am force-stop {APP}")
start()
wait("متوقف در", 60)
shell("settings put global ingress_rate_limit_bytes_per_second -1")
tap("^ادامهٔ دانلود فارسی$")
wait("^آمادهٔ ضبط$", 180)
shot("fa-ready")
check_buttons("the studio after a restart")

step("a sound file")
tap("^افزودن فایل صوتی$")
pick("fa-1.mp3")
wait("^کپی متن$", 90)
heard("fa-1.wav", 0.8)
tap("^کپی متن$")
shot("fa-file-text")
tap("^اشتراک متن$")
time.sleep(2)
shot("fa-share")
shell("input keyevent BACK")
time.sleep(1)

step("clearing the text, and taking that back")
tap("^پاک کردن متن$")
wait("^متن پاک شد$")
shot("fa-cleared")
tap("^برگرداندن$")
heard("fa-1.wav", 0.8)
tap("^پاک کردن متن$")

step("live speech")
# the screen moves too much to be read while it listens, so the button's place is kept
x, y = tap("^شروع ضبط$")
tap("(?i)while using the app", 15)
time.sleep(5)
subprocess.run("ffmpeg -hide_banner -i test-data/fa-2.wav -af volumedetect -f null - 2>&1 | grep _volume", shell=True)
player = subprocess.Popen([sys.executable, "scripts/emulator-speak.py", "test-data/fa-2.wav"])
time.sleep(6)
shot("fa-recording")
print("  playing ended with", player.wait())
time.sleep(1.5)
shell(f"input tap {x} {y}")
wait("^کپی متن$", 60)
shot("fa-live-text")
heard("fa-2.wav", 0.7)

step("leaving the app ends listening and keeps the text")
tap("^شروع ضبط$")
time.sleep(4)
shell("input keyevent HOME")
time.sleep(3)
start()
wait("^کپی متن$")
heard("fa-2.wav", 0.7)

step("the app in English, with the text still there")
tap("^تنظیمات$")
wait("^زبان برنامه$")
shot("fa-settings")
check_buttons("the settings")
tap("^English$")
wait("^Choose a model: Persian$", 60)
heard("fa-2.wav", 0.7)
shot("en-text")
check(side("^Choose a model") == "left" and side("^Settings$") == "right", "English is not laid out from left to right")
tap("^Choose a model")
wait("^Download and manage models$")
shot("en-model-sheet")
check_buttons("the model sheet")
row = wait("^Download and manage models$")
check(int(re.findall(r"\d+", row["bounds"])[3]) > 0.88 * int(re.findall(r"x(\d+)", shell("wm size"))[-1]), "the sheet does not stand at the bottom")
tap("^Download and manage models$")
wait("^Search by language$")
shot("en-models")
check_buttons("the models")
shell("input keyevent BACK")
tap("^Settings$")
wait("^App language$")
shot("en-settings")

step("the app in Arabic, with an Arabic model")
tap("^العربية$")
wait("^اختيار النموذج: الفارسية$", 60)
check(side("^اختيار النموذج") == "right", "Arabic is not laid out from right to left")
tap("^الإعدادات$")
wait("^لغة التطبيق$")
shot("ar-settings")
tap("^تنزيل النماذج وإدارتها$")
tap("^البحث عن لغة$")
shell("input text arabic")
shell("input keyevent BACK")  # the keyboard
time.sleep(1)
tap("^تنزيل العربية$")
wait("^حذف العربية$", 180)
shot("ar-models-found")
shell("input keyevent BACK")
time.sleep(1)
shell("input keyevent BACK")
tap("^اختيار النموذج")
tap("^العربية$")
wait("^الفصحى$")
shot("ar-model-sheet")
tap("^إغلاق$")
wait("^اختيار النموذج: العربية$")
tap("^مسح النص$")
wait("^جاهز للتسجيل$")
tap("^إضافة ملف صوتي$")
pick("ar-1.mp3")
wait("^نسخ النص$", 90)
heard("ar-1.wav", 0.7)
shot("ar-file-text")
check_buttons("the studio after the settings")

step("dark theme and large text")
shell("cmd uimode night yes; settings put system font_scale 1.3")
time.sleep(3)
shot("ar-dark-large")
tap("^الإعدادات$")
wait("^لغة التطبيق$")
shot("ar-settings-dark-large")
check_buttons("the dark settings")
shell("cmd uimode night no; settings put system font_scale 1.0")
time.sleep(3)

step("deleting a model")
shell(f"am force-stop {APP}")
start()
tap("^الإعدادات$", 60)
tap("^تنزيل النماذج وإدارتها$")
tap("^حذف العربية$")
confirm()
wait("^تنزيل العربية$")
shell("input keyevent BACK")
time.sleep(1)
shell("input keyevent BACK")
wait("^اختيار النموذج: الفارسية$")  # the model that is left takes over
finish()
