# Scribely

اپ اندروید برای تبدیل گفتار به متن، به‌صورت آفلاین. با React Native (Expo) ساخته شده و از موتور و مدل‌های متن‌باز [TinyASR](https://github.com/dkaraush/tinyasr) استفاده می‌کند.

- **مدل‌ها:** هر ۳۸ مدل TinyASR، از جمله فارسی (حدود ۳۶ مگابایت) و عربی (حدود ۳۱ مگابایت)، از تنظیمات دانلود و حذف می‌شوند. دانلودی که قطع شود از همان‌جا ادامه پیدا می‌کند.
- **زبان برنامه:** فارسی، عربی و انگلیسی. در اولین اجرا پرسیده می‌شود و از تنظیمات عوض می‌شود.
- **گفتار زنده:** متن هم‌زمان با حرف زدن روی صفحه می‌آید.
- **فایل صوتی:** هر فایل صوتی یا ویدیویی که خود گوشی بتواند پخش کند.
- **گفتگوها:** متن هر ضبط و هر فایل در یک گفتگو روی گوشی ذخیره می‌شود. خود صدا ذخیره نمی‌شود. زیر متن هر فایل، طول صدا و زمان تبدیل آن نوشته می‌شود.
- **به‌روزرسانی:** اپ روزی یک بار آخرین نسخهٔ GitHub Releases را می‌بیند. کاربر دانلود و نصب را تأیید می‌کند و مدل‌ها و گفتگوها می‌مانند.
- **آفلاین:** بعد از دانلود مدل، اینترنت لازم نیست و صدا از گوشی بیرون نمی‌رود.

## نصب روی گوشی

فایل نصبی را از صفحهٔ [آخرین نسخه](../../releases/latest) بردار:

- `Scribely-…-arm64.apk` برای تقریباً همهٔ گوشی‌های چند سال اخیر
- `Scribely-…-arm32.apk` برای گوشی‌های قدیمی ۳۲ بیتی

اندروید ۷ یا بالاتر لازم است. فایل‌های آزمایشی هر تغییر، در صفحهٔ [Actions](../../actions/workflows/ci.yml) و بخش Artifacts هر اجرا هستند (باید وارد GitHub شده باشی).

نسخه‌های آزمایشی تا ۰٫۴٫۰ نام دیگری داشتند (Nutqo) و اندروید این اپ را جدا از آن‌ها نصب می‌کند.

## کلید امضا و انتشار

کلید در مخزن نیست. GitHub آن را از دو Secret به نام `NUTQO_KEY_BASE64` و `NUTQO_KEY_PASSWORD` می‌گیرد و فقط در کار `sign` باز می‌کند. با گم شدن کلید، دیگر نمی‌شود برای نسخه‌های نصب‌شده به‌روزرسانی داد.

برای انتشار، نسخه را در `app.json` و `package.json` بالا ببر (`versionCode` را هم)، متن [RELEASE_NOTES.md](RELEASE_NOTES.md) را بنویس و یک tag مثل `v0.5.1` بفرست. اگر همهٔ آزمون‌ها بگذرند، GitHub خودش نسخه را منتشر می‌کند و اپ‌ها آن را خبر می‌دهند.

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
| `src/conversations/` | ذخیرهٔ گفتگوها در SQLite |
| `src/updates/` | خبر نسخهٔ تازه و نصب آن از GitHub Releases |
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
