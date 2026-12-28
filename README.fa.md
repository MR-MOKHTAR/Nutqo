<div dir="rtl">

<img src="assets/icon.png" width="88" alt="آیکون Scribely">

# Scribely

[English](README.md) | **فارسی** | [العربية](README.ar.md)

اپ اندرویدی که گفتار را روی خود گوشی به متن تبدیل می‌کند. با React Native (Expo) ساخته شده و از موتور و مدل‌های متن‌باز [TinyASR](https://github.com/dkaraush/tinyasr) استفاده می‌کند.

<p align="center">
  <img src="docs/screenshots/fa-recording.png" width="250" alt="ضبط گفتار و نمایش هم‌زمان متن">
  <img src="docs/screenshots/fa-text.png" width="250" alt="یک گفتگوی کامل با یک فایل و یک ضبط">
  <img src="docs/screenshots/fa-models.png" width="250" alt="فهرست مدل‌ها برای دانلود">
</p>

## امکانات

- **آفلاین:** بعد از دانلود مدل، اینترنت لازم نیست و صدا از گوشی بیرون نمی‌رود.
- **۳۸ مدل:** بیش از ۷۰ زبان، از جمله فارسی، عربی و انگلیسی. هر مدل حدود ۳۰ تا ۴۰ مگابایت است.
- **گفتار زنده یا فایل:** با میکروفون حرف بزنید یا یک فایل صوتی یا ویدیویی باز کنید.
- **گفتگوها:** هر متن روی گوشی ذخیره می‌شود و می‌توانید آن را کپی کنید یا به اشتراک بگذارید. خود صدا نگه داشته نمی‌شود.
- **به‌روزرسانی:** اپ روزی یک بار نسخهٔ تازه را بررسی می‌کند و فقط با تأیید شما نصب می‌کند.
- **رابط کاربری:** فارسی، عربی و انگلیسی.

## نصب

فایل مناسب گوشی‌تان را از [آخرین نسخه](https://github.com/MR-MOKHTAR/scribely-android/releases/latest) دانلود کنید. اندروید ۷ یا بالاتر لازم است.

- فایل `Scribely-…-arm64.apk` برای تقریباً همهٔ گوشی‌ها
- فایل `Scribely-…-arm32.apk` برای گوشی‌های قدیمی ۳۲ بیتی

## ساخت از کد

برای ساخت اپ به Node 22، Rust (با rustup)، JDK 17 و Android SDK همراه با NDK نیاز دارید. اپ کد نیتیو خودش را دارد، پس در Expo Go اجرا نمی‌شود.

<div dir="ltr">

```bash
npm install
npm run engine            # for an emulator: npm run engine -- x86_64
npx expo run:android
```

</div>

برای اجرای آزمون‌ها:

<div dir="ltr">

```bash
npm run typecheck && npm test && npx eslint src
cargo test --release --manifest-path engine/Cargo.toml
```

</div>

## انتشار نسخهٔ تازه

1. نسخه را در `app.json` (همراه با `versionCode`) و `package.json` بالا ببرید.
2. تغییرهای تازه را در [RELEASE_NOTES.md](RELEASE_NOTES.md) بنویسید.
3. یک tag با همان نسخه بفرستید، مثل `v0.5.1`.

بعد GitHub Actions نسخه را می‌سازد، آزمایش و امضا می‌کند و منتشر می‌کند، و اپ‌های نصب‌شده آن را به‌عنوان به‌روزرسانی پیشنهاد می‌دهند. کلید امضا در این مخزن نیست و از دو Secret به نام `NUTQO_KEY_BASE64` و `NUTQO_KEY_PASSWORD` خوانده می‌شود. اگر کلید گم شود، دیگر نمی‌شود اپ‌های نصب‌شده را به‌روز کرد.

## لایسنس

این پروژه با لایسنس [GPL-3.0-or-later](LICENSE) منتشر می‌شود، مثل خود [TinyASR](https://github.com/dkaraush/tinyasr) و [مدل‌هایش](https://huggingface.co/TelegramMessenger/TinyASR). این‌ها هم در اپ هستند: [Silero VAD](https://github.com/snakers4/silero-vad) (MIT)، فونت [وزیرمتن](https://github.com/rastikerdar/vazirmatn) (OFL 1.1) و [Material Symbols](https://github.com/google/material-design-icons) (Apache 2.0). آزمون‌ها و تصویرها از جمله‌های [FLEURS](https://huggingface.co/datasets/google/fleurs) (CC BY 4.0) استفاده می‌کنند.

</div>
