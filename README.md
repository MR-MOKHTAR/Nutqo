# Nutqo

اپ اندروید برای تبدیل گفتار به متن، به‌صورت آفلاین. با React Native (Expo) ساخته شده و از موتور و مدل‌های متن‌باز [TinyASR](https://github.com/dkaraush/tinyasr) استفاده می‌کند.

- **مدل‌ها:** هر ۳۸ مدل TinyASR، از جمله فارسی (حدود ۳۶ مگابایت) و عربی (حدود ۳۱ مگابایت)، از تنظیمات دانلود و حذف می‌شوند. دانلودی که قطع شود از همان‌جا ادامه پیدا می‌کند.
- **زبان برنامه:** فارسی، عربی و انگلیسی. در اولین اجرا پرسیده می‌شود و از تنظیمات عوض می‌شود.
- **گفتار زنده:** متن هم‌زمان با حرف زدن روی صفحه می‌آید.
- **فایل صوتی:** هر فایل صوتی یا ویدیویی که خود گوشی بتواند پخش کند.
- **آفلاین:** بعد از دانلود مدل، اینترنت لازم نیست و صدا از گوشی بیرون نمی‌رود.

## نصب روی گوشی

هر بار که کدی به مخزن می‌رسد، GitHub فایل نصبی را می‌سازد. در صفحهٔ [Actions](../../actions/workflows/ci.yml) آخرین اجرای سبز را باز کن و از پایین صفحه، بخش Artifacts، فایل را بردار (باید وارد GitHub شده باشی):

- `Nutqo-…-arm64.apk` برای تقریباً همهٔ گوشی‌های چند سال اخیر
- `Nutqo-…-arm32.apk` برای گوشی‌های قدیمی ۳۲ بیتی

اندروید ۷ یا بالاتر لازم است. این فایل‌ها با کلید آزمایشی عمومی Expo امضا شده‌اند و برای امتحان هستند، نه برای انتشار. نسخه‌ای که بعداً با کلید خودت امضا کنی روی آن‌ها نصب نمی‌شود و باید اول این یکی را حذف کنی.

## اجرا روی کامپیوتر خودت

پیش‌نیازها: Node 22، Rust (با rustup)، JDK 17 و Android SDK همراه با NDK.

```bash
npm install
npm run engine          # موتور را برای arm64 می‌سازد
npx expo run:android    # اپ را می‌سازد و روی گوشی یا شبیه‌ساز باز می‌کند
```

برای شبیه‌ساز، موتور را با `npm run engine -- x86_64` بساز. اپ کد نیتیو خودش را دارد، پس در Expo Go اجرا نمی‌شود.

```bash
npm run typecheck && npm test && npx eslint src
cargo test --release --manifest-path engine/Cargo.toml
```

## ساختار کد

| مسیر | چیست |
| --- | --- |
| `src/` | خود اپ: صفحه‌ها، دانلود مدل‌ها و وضعیت تبدیل |
| `src/i18n/` | متن‌های برنامه به فارسی، عربی و انگلیسی |
| `src/theme/` | رنگ‌ها، اندازه‌ها و فاصله‌ها |
| `src/models/catalog.json` | فهرست مدل‌ها با نشانی دانلود، حجم و SHA-256 |
| `modules/tinyasr/` | ماژول Expo به زبان Kotlin: دانلود، میکروفون، خواندن فایل صوتی |
| `engine/nutqo/` | لایهٔ Rust بین اپ و موتور، و ابزار خط فرمان برای آزمایش |
| `engine/tinyasr/` | نسخهٔ بدون تغییر کد TinyASR |
| `scripts/` | ساخت موتور و آزمایش‌ها |

فهرست مدل‌ها را `scripts/make-catalog.py` می‌سازد. نام زبان‌ها در `src/i18n/language-names.json` است.

## لایسنس

این پروژه تحت لایسنس [GNU GPL نسخهٔ ۳ یا بالاتر](LICENSE) منتشر می‌شود. اجزای دیگران:

- [TinyASR](https://github.com/dkaraush/tinyasr) و [مدل‌هایش](https://huggingface.co/TelegramMessenger/TinyASR): GPL-3.0-or-later
- [Silero VAD](https://github.com/snakers4/silero-vad)، تشخیص گفتار از سکوت: MIT
- فونت [وزیرمتن](https://github.com/rastikerdar/vazirmatn): SIL OFL 1.1
- آیکون‌های [Material Symbols](https://github.com/google/material-design-icons): Apache-2.0

آزمایش‌ها چند جمله از [FLEURS](https://huggingface.co/datasets/google/fleurs) (CC BY 4.0) را دانلود می‌کنند. این جمله‌ها داخل مخزن یا اپ نیستند.
