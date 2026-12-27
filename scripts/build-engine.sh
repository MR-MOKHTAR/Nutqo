#!/usr/bin/env bash
# Builds the native engine for Android and puts it where the Expo module picks it up.
#
#   scripts/build-engine.sh [arm64-v8a] [armeabi-v7a] [x86_64]     (default: arm64-v8a)
#
# Needs Rust (rustup) and the Android NDK: ANDROID_NDK_HOME, or the newest one under $ANDROID_HOME/ndk.
set -euo pipefail
cd "$(dirname "$0")/.."

ndk="${ANDROID_NDK_HOME:-}"
if [ -z "$ndk" ] && [ -d "${ANDROID_HOME:-/nonexistent}/ndk" ]; then
  ndk="$ANDROID_HOME/ndk/$(ls "$ANDROID_HOME/ndk" | sort -V | tail -1)"
fi
[ -d "$ndk" ] || { echo "Android NDK not found: set ANDROID_NDK_HOME" >&2; exit 1; }
bin="$(echo "$ndk"/toolchains/llvm/prebuilt/*/bin)"
api=24
out="$PWD/modules/tinyasr/android/src/main/jniLibs"

[ $# -gt 0 ] || set -- arm64-v8a
for abi in "$@"; do
  case "$abi" in
    arm64-v8a) target=aarch64-linux-android cc=aarch64-linux-android ;;
    # the engine's 32-bit kernels need NEON, which plain armv7 leaves off
    armeabi-v7a) target=thumbv7neon-linux-androideabi cc=armv7a-linux-androideabi ;;
    x86_64) target=x86_64-linux-android cc=x86_64-linux-android ;;
    *) echo "unknown ABI: $abi" >&2; exit 1 ;;
  esac
  rustup target add "$target" >/dev/null
  var="CARGO_TARGET_$(echo "$target" | tr 'a-z-' 'A-Z_')"
  # 16 KB pages: required by newer Android devices
  env "${var}_LINKER=$bin/$cc$api-clang" "${var}_RUSTFLAGS=-C link-arg=-Wl,-z,max-page-size=16384" \
    cargo build --manifest-path engine/Cargo.toml --release --lib --target "$target"
  mkdir -p "$out/$abi"
  cp "engine/target/$target/release/libnutqo_engine.so" "$out/$abi/"
  ls -l "$out/$abi/libnutqo_engine.so"
done
