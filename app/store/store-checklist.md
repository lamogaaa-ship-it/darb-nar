# المقاسات والحدود الرسمية، وخطة اللقطات والفيديو (22 ديسمبر 2026)

كل رقم من صفحة المتجر الرسمية المكتوبة جنبه يوم 22 ديسمبر 2026. اللي مش مكتوب في الصفحة: مكتوب إنه مش موجود.

## الحدود
| الحقل | الحد | المصدر |
|---|---|---|
| App Store: اسم التطبيق | 2 إلى 30 حرف | [App information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information) |
| App Store: Subtitle | 30 حرف | نفس الصفحة |
| App Store: Promotional Text | 170 حرف | [Platform version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information) |
| App Store: Description | 4000 حرف، نص عادي من غير HTML | نفس الصفحة |
| App Store: Keywords | 100 **بايت** (الكلمة أكتر من حرفين) | نفس الصفحة |
| App Store: What's New | 4000 حرف، مطلوب من النسخة التانية | نفس الصفحة |
| App Store: Privacy Policy URL | مطلوب لـiOS | App information |
| Google Play: اسم التطبيق | 30 حرف | [Store listing](https://support.google.com/googleplay/android-developer/answer/9859152) |
| Google Play: وصف قصير | 80 حرف | نفس الصفحة |
| Google Play: وصف كامل | 4000 حرف | نفس الصفحة |

## الأصول
| | App Store | Google Play |
|---|---|---|
| لقطات | 1 لـ10 لكل مقاس، JPEG/JPG/PNG، **من غير alpha**. مقاس مطلوب لـ«iPhone with Dynamic Island»: **1179×2556 أو 2556×1179 أو 1206×2622 أو 2622×1206**. iPad مطلوب **لو التطبيق بيشتغل على iPad** (مشروعنا `TARGETED_DEVICE_FAMILY = 1` يعني iPhone بس: مش مطلوب) ([الصفحة](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications)) | لقطات موبايل من 2 لـ8، PNG أو JPEG بحد 8MB، كل ضلع بين 320 و3840، **الضلع الطويل مايزيدش عن 2.3 ضعف القصير**، JPEG أو PNG 24-bit من غير alpha ([الصفحة](https://support.google.com/googleplay/android-developer/answer/1078870)) |
| فيديو | App preview: حتى 3 لكل مقاس ولغة، **15 لـ30 ثانية**، حد أقصى 500MB، H.264 (.mov/.m4v/.mp4)، حد أقصى 30fps، 10-12Mbps، صوت ستيريو AAC 256kbps، بالعرض أو الطول على iOS. مقاس iPhone 6.9/6.5/6.3/6.1/5.8 بوصة: **886×1920 طول أو 1920×886 عرض** ([الصفحة](https://developer.apple.com/help/app-store-connect/reference/app-information/app-preview-specifications)) | رابط YouTube (مش playlist ولا channel، من غير timecode)، عام أو unlisted، من غير إعلانات (monetization off) ومش مقيّد بالعمر ويتضمّن. الصفحة **مابتحددش طول**؛ بتقول أول 30 ثانية بس هي اللي بتشتغل تلقائيًا |
| أيقونة | 1024×1024 بدون alpha (موجودة، `tools/app/icons.mjs`) | **512×512، PNG 32-bit مع alpha، حد 1024KB.** ✅ اتصلّح 22 ديسمبر: `play-icon-512.png` بقى RGBA (نوع لون 6) بخلفية معتمة، من `icons.mjs`. المصدر: صفحة Google الرسمية (answer/9866151) «32-bit PNG (with alpha)، 512×512، لحد 1024KB» |
| صورة مميزة | — | **1024×500، JPEG أو PNG 24-bit من غير alpha** (السكربت `feature-graphic.mjs`، الناتج `feature-graphic-1024x500.jpg`) |

**لعبتنا بالعرض فقط** (`APP.md`): كل اللقطات والفيديو **بالعرض**. Apple: 2622×1206 (أو 2556×1179). Play: نفس اللقطات تتقبل (النسبة 2.17 < 2.3).

## خطة 6 لقطات (بالعرض، 2622×1206، عروسة مرسومة بس، مفيش ناس حقيقيين)
| # | الشاشة | اللي في الكادر | عنوان على اللقطة (اختياري) |
|---|---|---|---|
| 1 | الرئيسية | القاعة بالسلاح ثلاثي الأبعاد وزرار «العب» وصف الأوضاع | «الموبايل سلاحك» |
| 2 | التدريب | طيارات حواليك، الهدف مصوّب عليه، عدّاد الذخيرة ورقم الضرر | «تدريب لوحدك» |
| 3 | لحظة إصابة | رقم الضرر وعلامة الإصابة على العروسة، من غير أي أثر على جسمها | «كل طلقة بتحسّها» |
| 4 | اختيار السلاح والمعدّة | القوايم: سلاح وسترة وقنبلة | «اختار معدّتك» |
| 5 | غرفة الماتش (اللوبي) | كروت اللاعبين وفريقين ورقم الغرفة وQR | «العب مع صحابك من رابط» |
| 6 | نتيجة الماتش | تقرير النهاية والميداليات | «مين كسب؟» |
مفيش لقطة فيها الكاميرا الحقيقية. الكاميرا في الكادر هي العروسة المرسومة (`fakeCam` في `tests/lib.mjs`).

## فيديو 30 ثانية (App preview: 15–30 ث، 1920×886 بالعرض، 30fps)
| ث | الكادر |
|---|---|
| 0–3 | الرئيسية، لمسة على «العب» |
| 3–9 | تدريب: طيارات، تصويب، 3 إصابات بأرقام، تعمير |
| 9–15 | اختيار سلاح وقنبلة |
| 15–23 | ماتش: غرفة، لاعبين، إصابة، فريقين |
| 23–28 | نتيجة الماتش |
| 28–30 | الاسم والشعار |
اللقطة بتتسجّل من المحاكاة (كل الكادرات من `tests/lib.mjs` والعروسة)، مش من موبايل حقيقي، والفيديو **بعد تجميد الواجهة**.

## السكربتات
- `app/store/feature-graphic.mjs`: صورة Play المميزة 1024×500. ناتجها: `feature-graphic-1024x500.jpg`. محتاج متصفح: `python3 /Users/mac/Projects/darb-nar/.claude/slot.py heavy node app/store/feature-graphic.mjs`.
- `app/store/shots.mjs`: اللقطات من المحاكاة بالعروسة. **جاهز للتشغيل بعد تجميد الواجهة** (المدير هيقول). `node app/store/shots.mjs <رابط السيرفر المحلي> <فولدر الناتج>`.
- `app/store/build-privacy.py`: صفحة `privacy.html` من الملفين.
