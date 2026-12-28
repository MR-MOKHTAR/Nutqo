#!/usr/bin/env python3
"""Uses the installed app on an emulator the way a person would, and checks what the screen shows.

Screenshots go to the log as base64 JPEG, in lines starting with SHOT.
"""
import base64, hashlib, http.server, json, os, re, subprocess, sys, tempfile, threading, time, xml.etree.ElementTree as ET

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


def gone(what, message):
    check(not find(what), message)


def settings(menu, name, title):
    tap(menu)
    tap(name)
    wait(title)


def back(times=1):
    for _ in range(times):
        shell("input keyevent BACK")
        time.sleep(1)


def edge(what, where):
    """Whether something stands right at the left or right edge of the screen."""
    w = int(re.findall(r"(\d+)x\d+", shell("wm size"))[-1])
    x = middle(wait(what))[0] / w
    check(x < 0.15 if where == "left" else x > 0.85, f"{what} is not at the {where} edge")


new_apk, old_apk = "android/app/build/outputs/apk/release/app-release.apk", "test-data/old.apk"
assets = "modules/tinyasr/android/src/androidTest/assets"
# one sentence over and over: long enough to look at the app while it reads a file
subprocess.run(["ffmpeg", "-v", "error", "-y", "-stream_loop", "39", "-i", f"{assets}/fa-1.mp3", "-ac", "1", "-c:a", "libmp3lame", "test-data/long.mp3"], check=True)
for path in (f"{assets}/fa-1.mp3", f"{assets}/ar-1.mp3", "test-data/long.mp3"):
    there = "/sdcard/Download/" + os.path.basename(path)
    adb("push", path, there)
    shell(f"am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file://{there}")
old_android = "--only-start" in sys.argv  # the rest needs the dialogs and tools of newer Android versions



class Releases(http.server.BaseHTTPRequestHandler):
    """Stands in for GitHub: says what the latest release is and serves its file, breaking off now and then."""
    protocol_version = "HTTP/1.1"
    apk = None  # nothing released
    down = False
    cuts = 0  # how many more answers break off
    starts = []

    def do_GET(self):
        body, code, start = b"{}", 404, 0
        if Releases.down:
            self.close_connection = True
            return self.connection.close()
        if Releases.apk:
            data = open(Releases.apk, "rb").read()
            code = 200
            if self.path == "/latest":
                asset = {"name": "Nutqo-9.9.9-x86_64.apk", "size": len(data), "digest": "sha256:" + hashlib.sha256(data).hexdigest(), "browser_download_url": "http://10.0.2.2:8765/apk"}
                body = json.dumps({"tag_name": "v9.9.9", "assets": [asset]}).encode()
            else:
                if m := re.match(r"bytes=(\d+)-", self.headers.get("Range", "")):
                    code, start = 206, int(m[1])
                body = data[start:]
                Releases.starts.append(start)
        self.send_response(code)
        self.send_header("Content-Length", str(len(body)))
        if code == 206:
            self.send_header("Content-Range", f"bytes {start}-{start + len(body) - 1}/{start + len(body)}")
        self.end_headers()
        if Releases.cuts > 0 and self.path != "/latest":
            Releases.cuts -= 1
            self.wfile.write(body[: len(body) // 3])
            self.close_connection = True
            return
        self.wfile.write(body)

    def log_message(self, *a):
        pass


threading.Thread(target=http.server.ThreadingHTTPServer(("0.0.0.0", 8765), Releases).serve_forever, daemon=True).start()


def version():
    return (re.findall(r"versionName=(\S+)", shell(f"dumpsys package {APP}")) or [""])[0]  # none while it is being replaced


if not old_android:
    step("an update keeps the models, the language and the conversations of the version before")
    Releases.apk = "test-data/other-key.apk"
    base = old_apk if os.path.exists(old_apk) else new_apk
    adb("install", "-r", base, check=True, timeout=120)
    print("  starts with", version())
    start()
    tap("^فارسی$", 60)
    tap("^دانلود فارسی$", 60)
    wait("^آمادهٔ ضبط$", 180)
    tap("^افزودن فایل صوتی$")
    pick("fa-1.mp3")
    tap("^تبدیل به متن$")
    wait("^کپی متن$", 90)
    shell(f"am force-stop {APP}")
    print(" ", adb("install", "-r", new_apk, check=True, timeout=120).decode().strip(), version())
    start()
    wait("^کپی متن$", 60)
    heard("fa-1.wav", 0.8)
    wait("^انتخاب مدل: فارسی$")

    step("the app hears of a newer version by itself, but not of one signed with another key")
    wait("^نسخهٔ ۹.۹.۹ آمده است$")
    shot("update-notice")
    check_buttons("the studio")
    tap("^به‌روزرسانی$")
    wait("نسخهٔ سالم Nutqo نبود", 120)
    shot("update-wrong-key")
    back()
    gone("^نسخهٔ ۹.۹.۹ آمده است$", "the notice came back for a version that cannot be used")

    step("a good one, over a connection that breaks off")
    Releases.apk, Releases.cuts, Releases.starts = "test-data/next.apk", 2, []
    settings("^باز کردن منو$", "^تنظیمات$", "^زبان برنامه$")
    tap("^بررسی$")
    tap("^دانلود نسخهٔ تازه$")
    wait("^اندروید یک بار اجازهٔ شما را", 180)
    print("  the requests began at", Releases.starts)
    check(len(Releases.starts) == 3 and Releases.starts[1] > 0 and Releases.starts[2] > Releases.starts[1], "the download did not go on from where it broke off")
    shot("update-permission")
    tap("^باز کردن آن صفحه$")
    wait("^Allow from this source$")
    shot("update-android-settings")
    tap("^Allow from this source$")
    back()
    if not find("(?i)^update$"):  # Android may have closed the app for the new permission
        start()
        tap("^نصب$", 60)
    wait("(?i)^update$")
    shot("update-question")
    tap("(?i)^update$")
    end = time.time() + 90
    while version() != "9.9.9" and time.time() < end:
        time.sleep(2)
    print("  now", version())
    check(version() == "9.9.9", "the update was not installed")
    time.sleep(3)
    shot("update-installed")
    start()
    wait("^کپی متن$", 60)
    heard("fa-1.wav", 0.8)
    wait("^انتخاب مدل: فارسی$")
    gone("۹.۹.۹", "the installed version is still offered")
    settings("^باز کردن منو$", "^تنظیمات$", "^زبان برنامه$")
    tap("^بررسی$")
    wait("^آخرین نسخه را دارید$")
    shot("update-current")

    step("moving to another signing key without losing anything")
    for apk, ok in (("other-key", False), ("handover", True), ("other-key", True), ("next", False)):
        result = subprocess.run(["adb", "install", "-r", f"test-data/{apk}.apk"], capture_output=True, text=True, timeout=120)
        print(f"  {apk}:", (result.stdout + result.stderr).strip().splitlines()[-1][:150])
        check(("Success" in result.stdout) == ok, f"{apk} was {'refused' if ok else 'accepted'}")
    start()
    wait("^کپی متن$", 60)
    heard("fa-1.wav", 0.8)

    step("after the move, the app updates itself to a version with the new key alone")
    adb("uninstall", APP)
    adb("install", new_apk, check=True, timeout=120)
    adb("install", "-r", "test-data/new-handover.apk", check=True, timeout=120)
    shell(f"appops set {APP} REQUEST_INSTALL_PACKAGES allow")
    Releases.apk = "test-data/other-key.apk"
    start()
    tap("^فارسی$", 60)
    wait("^نسخهٔ ۹.۹.۹ آمده است$", 60)
    tap("^به‌روزرسانی$")
    tap("(?i)^update$", 120)
    end = time.time() + 90
    while version() != "9.9.9" and time.time() < end:
        time.sleep(2)
    print("  now", version())
    check(version() == "9.9.9", "a version with the new key was not installed")
    Releases.apk = None
    adb("uninstall", APP)
adb("install", "-r", new_apk, check=True, timeout=120)

step("first start: the language")
start()
wait("^سلام$", 60)
shot("welcome")
tap("^فارسی$")
wait("^برای شروع یک مدل دانلود کنید$", 60)
shot("fa-no-model")
check_buttons("the first screen")
edge("^باز کردن منو$", "right")
edge("^شروع ضبط$", "left")
edge("^افزودن فایل صوتی$", "right")
shell(f"am force-stop {APP}")
start()
wait("^برای شروع یک مدل دانلود کنید$", 60)  # not asked again
edge("^باز کردن منو$", "right")
tap("^باز کردن منو$")
wait("^گفتگوهای شما اینجا فهرست می‌شوند")
shot("fa-empty-sidebar")
back()
wait("^برای شروع یک مدل دانلود کنید$")  # back closes the menu, not the app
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
gone("۰۰:۰۰", "the time shows before anything runs")
shot("fa-ready")

step("a sound file waits for the send button, and can be taken off")
tap("^افزودن فایل صوتی$")
pick("fa-1.mp3")
wait("^برداشتن فایل$")
time.sleep(4)
gone("^کپی متن$", "the file was read without being sent")
shot("fa-file")
tap("^برداشتن فایل$")
gone("^تبدیل به متن$", "the file is still there")
tap("^افزودن فایل صوتی$")
pick("fa-1.mp3")
edge("^تبدیل به متن$", "left")
tap("^تبدیل به متن$")
wait("^کپی متن$", 90)
heard("fa-1.wav", 0.8)
wait("^طول صدا: ۰۰:")
wait("^زمان تبدیل: ۰۰:")
tap("^کپی متن$")
shot("fa-file-text")
tap("^اشتراک متن$")
time.sleep(2)
shot("fa-share")
back()

step("live speech, in the same conversation")
# the screen moves too much to be read while it listens, so the button's place is kept
x, y = tap("^شروع ضبط$")
tap("(?i)while using the app", 15)
time.sleep(5)
player = subprocess.Popen([sys.executable, "scripts/emulator-speak.py", "test-data/fa-2.wav"])
time.sleep(6)
shot("fa-recording")
print("  playing ended with", player.wait())
time.sleep(1.5)
shell(f"input tap {x} {y}")
wait("^شروع ضبط$", 60)
time.sleep(1)
shot("fa-live-text")
heard("fa-2.wav", 0.7)

step("a new conversation; the app is killed while it listens")
tap("^گفتگوی جدید$")
wait("^آمادهٔ ضبط$")
tap("^شروع ضبط$")
time.sleep(5)
subprocess.run([sys.executable, "scripts/emulator-speak.py", "test-data/fa-2.wav"])
time.sleep(2)
shell(f"am force-stop {APP}")
start()
wait("^کپی متن$", 60)
shot("fa-after-kill")
gone("زمان تبدیل", "a recording shows a conversion time")
heard("fa-2.wav", 0.6)

step("a long file; the app is killed while it reads")
tap("^گفتگوی جدید$")
tap("^افزودن فایل صوتی$")
pick("long.mp3")
tap("^تبدیل به متن$")
time.sleep(6)
shot("fa-reading")
shell(f"am force-stop {APP}")
start()
wait("^کپی متن$", 60)
heard("fa-1.wav", 0.8)
wait("^زمان تبدیل: ۰۰:")
shot("fa-long-after-kill")

step("the list of conversations")
tap("^باز کردن منو$")
wait("^امروز$")
shot("fa-sidebar")
check(len([n for n in nodes() if n["content-desc"].startswith("گزینه‌های")]) == 3, "there are not three conversations")
tap("^زمانی که از همه")
wait("^کپی متن$")
heard("fa-2.wav", 0.6)
tap("^باز کردن منو$")
tap("^گزینه‌های زمانی")
wait("^اشتراک همهٔ متن$")
shot("fa-options")
tap("^تغییر نام$")
time.sleep(2)
shot("fa-rename")
shell("input text Lesson")
time.sleep(1)
tap("^ذخیره$")
wait("^Lesson$")
tap("^گزینه‌های Lesson$")
tap("^حذف$")
confirm()
gone("Lesson", "the conversation was not deleted")
back()
wait("^آمادهٔ ضبط$")

step("leaving the app ends listening and keeps the text")
tap("^باز کردن منو$")
tap("^این کمیسیون")
wait("^کپی متن$")
tap("^شروع ضبط$")
time.sleep(4)
shell("input keyevent HOME")
time.sleep(3)
start()
wait("^شروع ضبط$")
heard("fa-1.wav", 0.8)

step("the app in English, with the conversation still there")
settings("^باز کردن منو$", "^تنظیمات$", "^زبان برنامه$")
shot("fa-settings")
check_buttons("the settings")
Releases.down = True
tap("^بررسی$")
wait("^GitHub در دسترس نبود")
Releases.down = False
tap("^English$")
wait("^Choose a model: Persian$", 60)
heard("fa-1.wav", 0.8)
shot("en-text")
edge("^Open the menu$", "left")
edge("^Start recording$", "right")
edge("^Add an audio file$", "left")
tap("^Open the menu$")
wait("^Today$")
shot("en-sidebar")
back()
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
back()
settings("^Open the menu$", "^Settings$", "^App language$")

step("the app in Arabic, with an Arabic model")
tap("^العربية$")
wait("^اختيار النموذج: الفارسية$", 60)
edge("^فتح القائمة$", "right")
edge("^بدء التسجيل$", "left")
settings("^فتح القائمة$", "^الإعدادات$", "^لغة التطبيق$")
tap("^تنزيل النماذج وإدارتها$")
tap("^البحث عن لغة$")
shell("input text arabic")
back()  # the keyboard
tap("^تنزيل العربية$")
wait("^حذف العربية$", 180)
back(2)
tap("^اختيار النموذج")
tap("^العربية$")
wait("^الفصحى$")
shot("ar-model-sheet")
tap("^إغلاق$")
wait("^اختيار النموذج: العربية$")
tap("^محادثة جديدة$")
wait("^جاهز للتسجيل$")
tap("^إضافة ملف صوتي$")
pick("ar-1.mp3")
shot("ar-file")
tap("^تحويل إلى نص$")
wait("^نسخ النص$", 90)
heard("ar-1.wav", 0.7)
shot("ar-file-text")
check_buttons("the studio after the settings")

step("dark theme and large text")
shell("cmd uimode night yes; settings put system font_scale 1.3")
time.sleep(3)
shot("ar-dark-large")
tap("^فتح القائمة$")
wait("^اليوم$")
shot("ar-sidebar-dark-large")
check_buttons("the dark sidebar")
shell("cmd uimode night no; settings put system font_scale 1.0")
time.sleep(3)

step("deleting a model")
shell(f"am force-stop {APP}")
start()
wait("^نسخ النص$", 60)
settings("^فتح القائمة$", "^الإعدادات$", "^لغة التطبيق$")
tap("^تنزيل النماذج وإدارتها$")
tap("^حذف العربية$")
confirm()
wait("^تنزيل العربية$")
back(2)
wait("^اختيار النموذج: الفارسية$")  # the model that is left takes over
finish()
