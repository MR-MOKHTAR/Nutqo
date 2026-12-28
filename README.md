<img src="assets/icon.png" width="88" alt="Scribely icon">

# Scribely

**English** | [فارسی](README.fa.md) | [العربية](README.ar.md)

An Android app that turns speech into text on the phone itself. It is built with React Native (Expo) and runs the open-source [TinyASR](https://github.com/dkaraush/tinyasr) engine and models.

<p align="center">
  <img src="docs/screenshots/en-recording.png" width="250" alt="Recording speech, with the text appearing as it is spoken">
  <img src="docs/screenshots/en-text.png" width="250" alt="A finished conversation with a file and a recording">
  <img src="docs/screenshots/en-models.png" width="250" alt="The list of models to download">
</p>

## Features

- **Offline:** after a model is downloaded, no internet is needed and audio never leaves the phone.
- **38 models:** more than 70 languages, including Persian, Arabic and English, at about 30 to 40 MB each.
- **Live or from a file:** speak into the microphone, or open an audio or video file.
- **Conversations:** every transcript is saved on the phone, ready to copy or share. The audio is not kept.
- **Updates:** the app looks for a new version once a day and installs it only when you agree.
- **Interface:** Persian, Arabic and English.

## Install

Download the file for your phone from the [latest release](https://github.com/MR-MOKHTAR/scribely-android/releases/latest). Android 7 or later is required.

- `Scribely-…-arm64.apk` for almost all phones
- `Scribely-…-arm32.apk` for old 32-bit phones

## Build

You need Node 22, Rust (rustup), JDK 17 and the Android SDK with the NDK. The app has its own native code, so it does not run in Expo Go.

```bash
npm install
npm run engine            # for an emulator: npm run engine -- x86_64
npx expo run:android
```

To run the checks:

```bash
npm run typecheck && npm test && npx eslint src
cargo test --release --manifest-path engine/Cargo.toml
```

## Release

1. Raise the version in `app.json` (with `versionCode`) and `package.json`.
2. Write what is new in [RELEASE_NOTES.md](RELEASE_NOTES.md).
3. Push a tag with the same version, such as `v0.5.1`.

GitHub Actions then builds, tests, signs and publishes the release, and installed apps offer it as an update. The signing key is not in this repository. It comes from the secrets `NUTQO_KEY_BASE64` and `NUTQO_KEY_PASSWORD`, and if it is lost, installed apps can no longer be updated.

## License

[GPL-3.0-or-later](LICENSE), the same as [TinyASR](https://github.com/dkaraush/tinyasr) and [its models](https://huggingface.co/TelegramMessenger/TinyASR). Also included: [Silero VAD](https://github.com/snakers4/silero-vad) (MIT), the [Vazirmatn](https://github.com/rastikerdar/vazirmatn) font (OFL 1.1) and [Material Symbols](https://github.com/google/material-design-icons) (Apache 2.0). The tests and screenshots use clips from [FLEURS](https://huggingface.co/datasets/google/fleurs) (CC BY 4.0).
