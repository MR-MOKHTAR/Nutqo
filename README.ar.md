<div dir="rtl">

<img src="assets/icon.png" width="88" alt="أيقونة Scribely">

# Scribely

[English](README.md) | [فارسی](README.fa.md) | **العربية**

تطبيق أندرويد يحوّل الكلام إلى نص على الهاتف نفسه. بُني باستخدام React Native (Expo) ويعمل بمحرّك [TinyASR](https://github.com/dkaraush/tinyasr) ونماذجه المفتوحة المصدر.

<p align="center">
  <img src="docs/screenshots/ar-recording.png" width="250" alt="تسجيل الكلام مع ظهور النص في الوقت نفسه">
  <img src="docs/screenshots/ar-text.png" width="250" alt="محادثة مكتملة فيها ملف وتسجيل">
  <img src="docs/screenshots/ar-models.png" width="250" alt="قائمة النماذج المتاحة للتنزيل">
</p>

## المزايا

- **دون إنترنت:** بعد تنزيل النموذج لا حاجة إلى الإنترنت، ولا يخرج الصوت من الهاتف.
- **38 نموذجًا:** أكثر من 70 لغة، منها الفارسية والعربية والإنجليزية. حجم كل نموذج نحو 30 إلى 40 ميغابايت.
- **كلام مباشر أو ملف:** تحدّث إلى الميكروفون أو افتح ملفًا صوتيًا أو مرئيًا.
- **المحادثات:** يُحفظ كل نص على الهاتف، ويمكنك نسخه أو مشاركته. أما الصوت فلا يُحفظ.
- **التحديثات:** يبحث التطبيق عن إصدار جديد مرة في اليوم، ولا يثبّته إلا بموافقتك.
- **الواجهة:** الفارسية والعربية والإنجليزية.

## التثبيت

نزّل الملف المناسب لهاتفك من [أحدث إصدار](https://github.com/MR-MOKHTAR/scribely-android/releases/latest). يلزم أندرويد 7 أو أحدث.

- الملف `Scribely-…-arm64.apk` لمعظم الهواتف
- الملف `Scribely-…-arm32.apk` للهواتف القديمة ذات 32 بت

## البناء من المصدر

تحتاج إلى Node 22 وRust (عبر rustup) وJDK 17 وAndroid SDK مع NDK. يحتوي التطبيق على شيفرة أصلية خاصة به، لذلك لا يعمل في Expo Go.

<div dir="ltr">

```bash
npm install
npm run engine            # for an emulator: npm run engine -- x86_64
npx expo run:android
```

</div>

لتشغيل الاختبارات:

<div dir="ltr">

```bash
npm run typecheck && npm test && npx eslint src
cargo test --release --manifest-path engine/Cargo.toml
```

</div>

## نشر إصدار جديد

1. ارفع رقم الإصدار في `app.json` (مع `versionCode`) وفي `package.json`.
2. اكتب الجديد في [RELEASE_NOTES.md](RELEASE_NOTES.md).
3. ادفع وسمًا (tag) بالإصدار نفسه، مثل `v0.5.1`.

بعد ذلك يبني GitHub Actions الإصدار ويختبره ويوقّعه وينشره، وتعرضه التطبيقات المثبّتة كتحديث. مفتاح التوقيع ليس في هذا المستودع، بل يُقرأ من السرّين `NUTQO_KEY_BASE64` و`NUTQO_KEY_PASSWORD`. وإذا ضاع المفتاح فلن يمكن تحديث التطبيقات المثبّتة.

## الترخيص

يُنشر هذا المشروع بترخيص [GPL-3.0-or-later](LICENSE)، مثل [TinyASR](https://github.com/dkaraush/tinyasr) و[نماذجه](https://huggingface.co/TelegramMessenger/TinyASR). ويتضمن التطبيق أيضًا [Silero VAD](https://github.com/snakers4/silero-vad) (MIT) وخط [Vazirmatn](https://github.com/rastikerdar/vazirmatn) (OFL 1.1) و[Material Symbols](https://github.com/google/material-design-icons) (Apache 2.0). تستخدم الاختبارات والصور مقاطع من [FLEURS](https://huggingface.co/datasets/google/fleurs) (CC BY 4.0).

</div>
