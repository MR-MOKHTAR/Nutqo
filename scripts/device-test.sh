#!/usr/bin/env bash
# Runs on a started emulator, after the app and its device tests are built: first the native tests,
# then the app itself, used like a person would. Needs the files of make-device-test-assets.sh.
set -uo pipefail
cd "$(dirname "$0")/.."
failed=0
adb logcat -c
adb shell settings put global hidden_api_policy 1 >/dev/null

echo "::group::Native tests"
timeout 120 adb install -r -t "$(find modules/tinyasr/android/build/outputs/apk/androidTest -name '*.apk' | head -1)"
timeout 400 adb shell am instrument -w -r expo.modules.tinyasr.test/androidx.test.runner.AndroidJUnitRunner | tee test-data/instrument.txt | grep -E "INSTRUMENTATION_STATUS: test=|Error|error:|at expo.modules|^OK|FAILURES|Tests run|shortMsg"
grep -q '^OK (' test-data/instrument.txt || { failed=1; echo "--- all of it"; head -c 6000 test-data/instrument.txt; }
adb logcat -d -s NUTQO:I | sed -n 's/.*NUTQO *: //p' > test-data/device.txt
grep "^time" test-data/device.txt
for mode in file live; do
  grep "^$mode" test-data/device.txt | cut -f2- > test-data/$mode.tsv
  python3 - test-data/$mode.tsv <<'PY'
import re, sys
refs = dict(l.rstrip("\n").split("\t") for l in open("test-data/refs.tsv", encoding="utf-8"))
with open("test-data/refs-" + sys.argv[1].split("/")[-1], "w", encoding="utf-8") as f:
    for l in open(sys.argv[1], encoding="utf-8"):
        name = l.split("\t")[0]
        f.write(name + "\t" + refs[re.sub(r"\.\w+$", ".wav", name)] + "\n")
PY
  scripts/wer.py test-data/refs-$mode.tsv test-data/$mode.tsv 20 || failed=1
done
echo "::endgroup::"

echo "::group::The app"
timeout 120 adb install -r android/app/build/outputs/apk/release/app-release.apk
python3 -u scripts/ui-test.py $([ "$(adb shell getprop ro.build.version.sdk | tr -d "\r")" -ge 30 ] || echo --only-start) || failed=1
echo "::endgroup::"
[ $failed = 0 ] || adb logcat -d AndroidRuntime:E ReactNativeJS:V ReactNative:W DEBUG:F '*:S' | tail -80
exit $failed
