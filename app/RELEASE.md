# قايمة النشر: خطوة خطوة لإسلام

كل اللي هنا **اتحضّر ماتنفّذش**. مفيش مفتاح توقيع اتعمل، ولا حساب اتفتح، ولا حاجة اتبعتت لأي متجر. الخطوات بالترتيب، وكل خطوة ليها أمرها الجاهز. اللي مكتوب «إسلام» محتاج حسابك أو باسوردك أو فلوسك.

**القواعد اللي ماتتغيّرش:**
- معرّف التطبيق `com.darbnar.game` (وهو نفسه Bundle ID على آيفون). **ماتغيّروش بعد أول رفع**: المتجر هيعتبره تطبيق تاني.
- مفتاح التوقيع واحد على العمر كله. لو اتضاع: ماتقدرش تحدّث التطبيق. خزّنه في 3 أماكن (مدير باسوردات + فلاشة + نسخة مشفّرة) **برّه المستودع**. الملفات `*.jks` و`*.keystore` و`keystore.properties` ممنوع تتعمل لها commit (متضافة في `.gitignore`).
- رقم النسخة في مكان واحد: `js/ui/version.js`. أندرويد بيحسب `versionCode` منه لوحده (0.9.3 ← 903، و1.2 ← 10200). كل رفع للمتجر لازم رقمه أكبر من اللي قبله، فماتنزلش برقم.

---

## قبل النشر: قايمة إسلام (خطوة بخطوة، بالترتيب)

مفيش خطوة هنا بتتنفّذ من غيرك. لكل خطوة: اللي تعمله، وإزاي تعرف إنها تمّت. اللي بيطلب حسابك أو فلوسك أو مفتاحك متعلّم **(إسلام)**.

**أ. قراراتك (دقايق، من غير أوامر)**
1. **(إسلام)** افتح صفحات OpenGameArt التلاتة وأكّد الرخصة: صفحة Vincent Sevedge «Gunshot Sounds» (الملف جواه CC BY 3.0 والبحث قال «Tabasco, CC0»؛ الشكر الحالي في شاشة الشكر يغطي الأشد)، وصفحة SpringySpringo، وصفحة zer0_sol (CC0 للتلاتة المتوقّع). تمّت لما تكتب جنب كل صفحة الرخصة اللي شفتها. لو واحدة طلعت غير كده: قولّي واحنا نغيّر الشكر أو الملفات. مرجع: `licenses/AUDIT.md` و`assets/audio/SOURCES.md`.
2. **(إسلام)** خلفيات القوائم `assets/ui/{home,loadout,lobby}.webp`: أنت اللي عملتها. الأسئلة: اتعملت بأداة ذكاء اصطناعي ولا يدويًا؟ لو بأداة: Google Play بيسأل عن الإفصاح عن المحتوى المولَّد بالـAI وApple فيها سؤال شبهه، ولازم تراجع شروط الأداة. اكتب الإجابة في `licenses/AUDIT.md` (بند 4).
3. **(إسلام)** ملحقات CuiGames: قرارك إنها تدخل التطبيق (22 ديسمبر). الافتراضي في كل بناء: داخلة. مفيش حاجة تعملها غير إنك ماتحطّش الملفات الخام في أي مكان عام (`assets-private/` برّه git، والاختبار `tests/pages.mjs` بيفشل لو اتسرّبت). تمّت لما `node tests/pages.mjs` أخضر.
4. **(إسلام)** أسئلة الخصوصية في `app/store/ratings.md` («الأسئلة اللي ماقدرتش أحسمها»): احتفاظ PeerJS بالـIP، الاسم وأرقام الماتش (Collect/Share)، Loot Boxes عند Apple، عمر الجمهور المستهدف.
5. **(إسلام)** رقم النسخة في رأس السياسة («نسخة اللعبة 0.9.2» في أول `privacy-ar.md` و`privacy-en.md`) لازم يتحدّث مع `js/ui/version.js` قبل النشر، وبعدها شغّل `python3 app/store/build-privacy.py`.
5ب. **(إسلام)** املا الخانات الفاضية في `app/store/privacy-ar.md` و`privacy-en.md`: اسم المطوّر، البريد، العمر. بعدها `python3 app/store/build-privacy.py` بيطلّع `privacy.html`. تمّت لما ماتلاقيش أي `[` فاضية في الصفحة (`grep -n "\[" app/store/privacy.html`).

**ب. من الماك (أوامر جاهزة، مفيهاش توقيع ولا نشر)**
6. على فرع نضيف: `node tools/preload.mjs` وبعدها `node tests/pages.mjs` و`node tests/appfiles.mjs` و`node tests/flags.mjs` و`node tests/releasev.mjs`، وكلهم لازم يخلصوا من غير FAIL. وبعدين `zsh .claude/ci.sh` لازم يقول «CI خضرا».
7. غيّر الرقم في `js/ui/version.js` لو نسخة جديدة (القسم 1)، وجهّز نسخة الرجوع: `node tools/release-v.mjs <الرقم>`. مابيعملش commit ولا push.
8. ابنِ التطبيق: `OUT_DIR=$PWD/builds node tools/app/android.mjs release` (الملحقات داخلة تلقائيًا). تمّت لما يطلع 3 ملفات (AAB وAPK وTESTONLY) والبناء بيقول EXIT=0.
9. **(إسلام)** جرّب ملف التجربة `darb-nar-<رقم>-release-TESTONLY-debugsigned.apk` على موبايلك (القسم 2): ماتش تدريب، وغرفة بموبايلين، وإذن الكاميرا. ده لسه **ماتجرّبش على موبايل حقيقي** (المحاكي بس).
10. آيفون: ابنِ على Simulator الأول (القسم 5). مفيش تجربة على آيفون حقيقي قبل حساب Apple Developer.

**ج. النشر (كله إسلام، وكله بحسابك)**
11. **(إسلام)** النشر على الرابط (commit وpush لـ`main`: GitHub Pages)، وبعده افتح الرابط وجرّب تدريب. لو باظ: `flags.json` ثم `v/<الرقم>/` (القسم 6 والرجوع لنسخة قديمة).
12. **(إسلام)** مفتاح التوقيع (القسم 3.1): مرة واحدة، 3 نسخ برّه المستودع. ماحدّش غيرك يعمله.
13. **(إسلام)** Google Play (القسم 4) وApp Store (القسم 5): الحساب والرسوم والمراجعة. إجابات Data safety وApp Privacy المقترحة في `app/store/ratings.md`، وبتطابق السياسة بالحرف (§4 فيها معرّف الكاميرا، جودة الرسم، الشكل المحفوظ، نتايج المعامل، كاش العين، `flags.json`).

---

## 0. قبل أي حاجة (على الماك، مرة واحدة)

```
cd app && npm ci            # الحزم موجودة في package-lock.json
node ../tools/app/sync.mjs  # بيجهّز app/www وبيفحص إن مفيش كود بيتحمّل من النت
```
محتاج: Node 24+، وJDK 21، وAndroid SDK (الأدوات اللي في `.toolchain/` أو Android Studio)، وXcode 27.

## 1. كل نسخة جديدة (الترتيب ده)

1. غيّر الرقم في `js/ui/version.js` (مثلًا `'0.9.3'`)، وبعدها:
   ```
   node tools/preload.mjs
   ```
2. شغّل البوابة (`.claude/run/gate9.sh all` أو اللي بتستعمله) وتأكد إنها أخضر.
3. **نسخة احتياطية على الرابط** (عشان لو الجديدة باظت نرجع بسرعة):
   ```
   node tools/release-v.mjs <الرقم> --dry   # بيقول الحجم (≈ 59MB للنسخة) ومايكتبش
   node tools/release-v.mjs <الرقم>         # بيجهّز v/<الرقم>/ (اللعبة بس) ويفحصها ويسيب آخر 3 نسخ، ويرفض يكتب فوق نسخة موجودة. بيجهّز بس: مفيش commit ولا push
   ```
   ده بيعمل فولدر `v/` بس. **مابينشرش**. بعد النشر النسخة القديمة بتفضل شغّالة على `https://lamogaaa-ship-it.github.io/darb-nar/v/<الرقم>/`.
4. اعمل commit وpush للرابط (ده النشر نفسه: GitHub Pages). بعدها افتح الرابط وجرّب ماتش تدريب.
5. `flags.json` في جذر المستودع بيتغيّر من غير نسخة جديدة (القسم 6).

## 2. أندرويد: البناء

```
OUT_DIR=$PWD/builds node tools/app/android.mjs release
```
بيطلّع 3 ملفات في `builds/`:

| الملف | إيه ده | يتعمل بيه إيه |
|---|---|---|
| `darb-nar-<رقم>-release-UNSIGNED.aab` | الحزمة اللي Google Play بيقبلها | توقّعها بمفتاحك (القسم 3) وترفعها |
| `darb-nar-<رقم>-release-UNSIGNED.apk` | APK من غير توقيع | توقّعه لو هتوزّعه برّه Play |
| `darb-nar-<رقم>-release-TESTONLY-debugsigned.apk` | **ملف التجربة**: نفس كود الإصدار (R8) بس موقّع بمفتاح debug التلقائي بتاع الـSDK. بيتسطّب على موبايلك وموبايلات الاختبار (والمحاكي) | **ماتترفعش على Play ولا تتوزّع للناس** |
| `darb-nar-<رقم>-debug.apk` (من `node tools/app/android.mjs`) | بناء مطوّرين (من غير تصغير، debuggable). للتحقيق في خطأ بس | مش للتجربة العادية ولا للتوزيع |

**ملف تجربة إسلام على موبايله = `darb-nar-<رقم>-release-TESTONLY-debugsigned.apk`** (مش الـdebug)، لأنه الكود اللي هيتنشر بالظبط. التسطيب: ابعته للموبايل بكابل أو واتساب كمستند، افتحه واسمح بالتثبيت من المصدر ده. لو كانت نسخة Play أو نسخة بتوقيع تاني متسطّبة امسحها الأول (التوقيع مختلف فأندرويد بيرفض التحديث فوقها). من الكمبيوتر: `adb install -r <الملف>`.

وملف `app/android/app/build/outputs/mapping/release/mapping.txt` (R8 بيصغّر الكود): ارفعه مع الـAAB في Play Console (Deobfuscation file) عشان تقارير الانهيار تتقري.

متطلبات Google Play متحقّقة: `targetSdk 36` (المطلوب من 31 أغسطس 2026 للتطبيقات الجديدة: [developer.android.com/google/play/requirements/target-sdk](https://developer.android.com/google/play/requirements/target-sdk))، و`minSdk 26` (أندرويد 8)، وAAB. الفحص: `node tests/appfiles.mjs`.

## 3. أندرويد: التوقيع (إسلام)

### 3.1 مفتاح الرفع (مرة واحدة في العمر)
```
keytool -genkeypair -v -keystore ~/darb-nar-upload.jks -alias upload \
  -keyalg RSA -keysize 4096 -validity 10000
```
هيسألك على باسورد وبياناتك. **الباسورد والملف مكانهم برّه المستودع.** (Google بتطلب الصلاحية تعدّي 22 أكتوبر 2033، و10000 يوم ≈ 27 سنة.)

### 3.2 توقيع الـAAB (للرفع على Play)
```
jarsigner -keystore ~/darb-nar-upload.jks -sigalg SHA256withRSA -digestalg SHA-256 \
  builds/darb-nar-<رقم>-release-UNSIGNED.aab upload
mv builds/darb-nar-<رقم>-release-UNSIGNED.aab builds/darb-nar-<رقم>-release.aab
```
أول مرة ترفع، في Play Console اقبل **Play App Signing** (Google بتخزّن مفتاح التوقيع النهائي وإنت بتحتفظ بمفتاح الرفع بس). المصدر: [developer.android.com/studio/publish/app-signing](https://developer.android.com/studio/publish/app-signing).

### 3.3 توقيع APK (لو هتوزّعه برّه Play، أو لتجربته على موبايل)
```
BT=$(ls -d .toolchain/sdk/build-tools/* | tail -1)
$BT/zipalign -f -p 4 builds/darb-nar-<رقم>-release-UNSIGNED.apk /tmp/aligned.apk
$BT/apksigner sign --ks ~/darb-nar-upload.jks --ks-key-alias upload \
  --out builds/darb-nar-<رقم>-release.apk /tmp/aligned.apk
$BT/apksigner verify --print-certs builds/darb-nar-<رقم>-release.apk
```
(بيسألك على الباسورد. ماتكتبهوش في الأمر.)

## 4. Google Play (إسلام)

1. حساب مطوّر: [play.google.com/console](https://play.google.com/console) (رسوم تسجيل مرة واحدة، شوف المبلغ في صفحة التسجيل). حسابك لو شخصي اتفتح بعد 13 نوفمبر 2023: **لازم اختبار مغلق فيه 12 مختبِر على الأقل مشتركين 14 يوم ورا بعض** قبل ما تطلب الإنتاج ([المصدر](https://support.google.com/googleplay/android-developer/answer/14151465)). ابدأ بدري، ده بيأخّر أول نشر أسبوعين.
2. أنشئ التطبيق: الاسم، اللغة العربية، «لعبة»، ببلاش ولا بفلوس (القرار ده مش بيتغيّر بعد كده من ببلاش لمدفوع).
3. **سياسة الخصوصية** (رابط لازم): لازم تقول إن الكاميرا بتتستعمل جوه الجهاز بس والصور ماتتبعتش، وإن اسم اللاعب ورقم الغرفة بيعدّوا على سيرفر التوصيل. المسودة جاهزة: `app/store/privacy-ar.md` و`privacy-en.md`، والصفحة `app/store/privacy.html` (من `python3 app/store/build-privacy.py`). **لسه ما اتنشرتش على رابط**: بعد ما تملا الخانات الفاضية (قايمة «قبل النشر» خطوة 5) انشرها وحط رابطها في Play Console.
4. **Data safety**: الكاميرا بتتعالج على الجهاز ومش بتتجمّع. اسم اللاعب وكود الغرفة بيتبعتوا لسيرفر PeerJS للتوصيل ومابيتخزّنوش عندنا. مفيش إعلانات ولا تحليلات ولا حسابات.
5. **تصنيف المحتوى** (استبيان IARC): لعبة ضرب بمحاكاة (من غير دم حسب قواعد المشروع).
6. **صور المتجر**: أيقونة 512 (`app/store/play-icon-512.png` جاهزة)، وصورة مميزة 1024×500 (السكربت `app/store/feature-graphic.mjs` مكتوب بس ماتشغّلش)، ولقطات شاشة بالعرض (2 على الأقل من موبايل).
7. ارفع الـAAB الموقّع (القسم 3.2) والـmapping.txt على مسار **Internal testing** الأول، جرّبه على موبايل حقيقي، وبعدين Closed (12 مختبِر)، وبعدين Production.

## 5. آيفون (إسلام)

1. اشترك في **Apple Developer Program** ([developer.apple.com/programs](https://developer.apple.com/programs/)، اشتراك سنوي). من غيره مافيش TestFlight ولا App Store، وماتقدرش توقّع لموبايل غير 7 أيام.
2. في Xcode ← Settings ← Accounts: ضيف حسابك. افتح المشروع:
   ```
   cd app && npm ci && node ../tools/app/sync.mjs ios && open ios/App/App.xcodeproj
   ```
   من **App** ← **Signing & Capabilities** اختار **Team** بتاعك (ده الحاجة الوحيدة اللي بتتغيّر في المشروع). Bundle Identifier يفضل `com.darbnar.game`.
3. من App Store Connect ([appstoreconnect.apple.com](https://appstoreconnect.apple.com)) اعمل تطبيق جديد بنفس الـBundle ID.
4. Archive ورفع (بالأمر، من فولدر `app`):
   ```
   xcodebuild archive -project ios/App/App.xcodeproj -scheme App \
     -destination 'generic/platform=iOS' -archivePath builds/DarbNar.xcarchive \
     -allowProvisioningUpdates DEVELOPMENT_TEAM=<Team ID بتاعك>
   ```
   وملف `ExportOptions.plist`:
   ```
   <?xml version="1.0" encoding="UTF-8"?>
   <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
   <plist version="1.0"><dict>
     <key>method</key><string>app-store-connect</string>
     <key>destination</key><string>upload</string>
     <key>teamID</key><string>TEAMID</string>
     <key>signingStyle</key><string>automatic</string>
   </dict></plist>
   ```
   ```
   xcodebuild -exportArchive -archivePath builds/DarbNar.xcarchive \
     -exportOptionsPlist ExportOptions.plist -exportPath builds/ios-export -allowProvisioningUpdates
   ```
   (أو من Xcode: Product ← Archive ← Distribute App ← App Store Connect.) راجع الأعلام من `xcodebuild -help` لو Xcode اتحدّث.
5. في App Store Connect: **TestFlight** الأول (مختبرين داخليين من غير مراجعة)، وبعدين **App Review**.
6. المطلوب منك في الصفحة: سياسة الخصوصية (نفس رابط أندرويد)، و**App Privacy** (نفس إجابات Data safety)، وتصنيف العمر، ولقطات شاشة آيفون بالمقاسات اللي بيطلبها App Store Connect، ووصف عربي. **ITSAppUsesNonExemptEncryption = false** متحط في Info.plist (التشفير الوحيد هو HTTPS وWebRTC القياسي).
7. نقطة مراجعة محتملة: Apple بتسأل «ليه الكاميرا؟». الإجابة مكتوبة في Info.plist بالعربي، وزوّد في ملاحظات المراجعة: «اللعبة بتستعمل الكاميرا الخلفية عشان اللاعب يصوّب على صاحبه الحقيقي، والصور ما بتتبعتش ولا بتتخزّن».

## 6. `flags.json`: قفل ميزة باظت من غير نسخة جديدة

الملف في جذر المستودع (`https://lamogaaa-ship-it.github.io/darb-nar/flags.json`). اللعبة بتجيبه مرة واحدة عند الفتح بمهلة 2.5 ثانية، وفشل الجلب = القيم المدمجة. **بيانات بس**: مفيش كود بيتنفّذ منه.
```
{ "v": 1, "min": "0.9.3", "off": ["eye.fast", "cam.hd"], "note": "", "servers": [] }
```
- `off`: أسماء بتتقفل (الميزات المسموحة بالاسم في `js/flags.js` ← `NAMES`). الملف يقدر **يقفل** بس، مايفتحش.
- `min`: أقل نسخة. أي نسخة أقدم بتشوف شاشة «حدّث اللعبة»، **بس لو النسخة المنشورة فعلًا على نفس الرابط (`js/ui/version.js`) >= `min`**. `min` أعلى من المنشور، أو مانقدرش نتأكد (النت واقع)، بيتهمل: ملف غلط مايقفلش اللعبة على الكل. على الويب محاولة تحميل واحدة بس وبعدها اللعب يكمّل (مفيش حلقة).
- `?flags=0` في الرابط: يتجاهل الملف والنسخة المحفوظة (مفتاح هروب لو ملف باظ).
- `servers`: قايمة سيرفرات التوصيل لما تشغّل واحد خاص (`app/server/README.md`)، والشكل `{ "host", "port", "path", "secure" }`، ولازم مفتاح `SERVERS.on` يتفتح. **`secure` دايمًا true** (`secure:false` = السيرفر بيتشال)، والنطاق لازم يكون في `ALLOWED_HOSTS` جوه `js/flags.js` (فاضية دلوقتي: الملف مايقدرش يضيف أي سيرفر). لما تقرر السيرفر الخاص ضيف نطاقه هناك بنسخة جديدة من اللعبة.
- ملف باظ أو ناقص أو بقيمة بنوع غلط: بيتهمل الحقل اللي باظ لوحده والباقي بيشتغل. اتجرّب: `node tests/flags.mjs` و`node tests/crash.mjs`.

## 7. بعد النشر

- افتح الرابط وجرّب ماتش تدريب وغرفة بموبايلين.
- لو حاجة باظت: حط الاسم في `off` في `flags.json` وانشر (دقيقتين)، أو ارجع للنسخة اللي قبلها على `v/<الرقم>/`.
- سجل آخر 50 خطأ بيتحفظ على موبايل اللاعب (من غير صور ولا أسماء) ومابيتبعتش لوحده. زرار «انسخ تقرير الأخطاء» (`#st-rep`) اتوصّل في الإعدادات (s25)، والسياسة (§4) بتقول إنه موجود.

## اللي اتجرّب واللي لسه

اتجرّب على المحاكيات بس (أندرويد 36 كامل 63/63، وأندرويد 26 وقت s13، وآيفون في Simulator)، **ماتجرّبش على موبايل حقيقي**. تفاصيل الأرقام واللقطات في `.claude/run/ship/s13-app.md`.

## لقطة iOS الأولى لازم تتاخد بعد ما الرئيسية تكمّل
أول تشغيل بارد على المحاكي والجهاز مضغوط ممكن ياخد 20 ثانية قبل ما سلاح الـ3D والأيقونات يظهروا؛ لقطة بدري بتطلع سودا. خد اللقطة بعد 20 ثانية (xcrun simctl io <udid> screenshot).

## قرارات قبل الرفع (لصاحب المشروع)

1. **ملحقات الأسلحة (مناظير وليزر وفوهات وكشاف، CuiGames).** ملحقات CuiGames: قرار إسلام 22 ديسمبر 2026: تدخل التطبيق. ملفاتها (12 موديل، حوالي 0.85MB خام و0.6MB مضغوطة جوه الـAAB) في `assets-private/` برّه git، وبتدخل بناء التطبيق بس (مش الرابط). رخصتها فيها «No reselling or redistributing the raw files»، فالملفات مابتتنشرش ولا بتتسجّل في git (`tests/pages.mjs` بيفحص ده).
   - **الافتراضي بالملحقات**: `node tools/app/sync.mjs` وكل `tools/app/android.mjs` وبناء iOS (`sync.mjs ios` وبعدها `xcodebuild`).
   - اختيار من غيرها: `--no-attachments` (مثلًا `node tools/app/android.mjs release --no-attachments`) أو `DN_ATTACHMENTS=0`. بيرجّع التطبيق لشكل الرابط (`KIT = null`) من غير أي خطأ.
   - اتجرّب: `node tests/appfiles.mjs` (الحالات الخمس)، وعلى المتصفح `node tests/mods.mjs` (من غيرها: مفيش طلب ليها ولا خطأ، وبيها: بتظهر)، وعلى المحاكي Android 36: البناء من غيرها `shots/android36c` (63/63).
2. **مفتاح التوقيع ورفع المتجر:** القسم 3 و4 و5 (خطوات إسلام).
3. **سيرفر التوصيل الخاص:** `ALLOWED_HOSTS` فاضية. لحد ما تقرر، `flags.json` مايقدرش يضيف سيرفر.

## الرجوع لنسخة قديمة

**ليه النسخ الكاملة على `v/<رقم>/` مش بدايل تانية** (اتقاس على الماك، ملفات اللعبة اللي بتتحمّل بس: index وcss وjs وassets وvendor وlicenses):
- نسخة كاملة = **59.4MB** في الموقع المنشور (الموديلات 28MB وmediapipe 19MB والباقي 12MB). آخر 3 نسخ = ≈ 178MB من حد Pages (1GB)، يعني 18%.
- المستودع نفسه ما بيكبرش بالحجم ده: git بيخزّن الملف اللي ماتغيّرش مرة واحدة. الفرق بين 0.9.1 و0.9.2 كان 33 ملف و0.54MB خام بس، وده اللي بيتضاف فعلًا لكل نسخة.
- البديل «tag لكل نسخة ورجوع بإعادة النشر» حجمه صفر لكن الرجوع محتاج commit ونشر ودقايق، واللاعب مش هيقدر يفتح القديمة برابط. البديل «أرشيف للأصول المتغيّرة بس» بيكسر النسخة القديمة لما ملف مشترك (موديل أو vendor) يتغيّر بعدها. فاخترنا النسخة الكاملة على `v/`: رابط ثابت يشتغل في ثواني، وبتكلّف قرص مش مستودع.

**الويب، لو النسخة الجديدة باظت:**
1. ابعت اللاعبين لـ`https://lamogaaa-ship-it.github.io/darb-nar/v/<الرقم القديم>/` (شغّال فورًا، نفس الملفات النسبية، ومشترك localStorage مع الرابط الأصلي فمفيش بيانات بتضيع).
2. لو الميزة اللي باظت واحدة معروفة: ضيف اسمها في `off` في `flags.json` (القسم 6). **بيتقري من جذر الموقع** (مش من فولدر النسخة)، فبيقفل الميزة على الجديدة والقديمة من غير نشر لعبة.
3. للرجوع الكامل على الرابط الأصلي: `git revert <commit النسخة الجديدة>` على `main` وبعدها push (نفس نشر Pages).
4. ماتمسحش `v/` بإيدك: `tools/release-v.mjs` هو اللي بيمسح الأقدم من آخر 3.

**التطبيق:** الملفات جوه الـAAB/APK، فالرابط مابيغيّرش اللي اتسطّب.
- ميزة باظت: `off` في `flags.json` (التطبيق بيجيبه من العنوان المنشور، مرة عند الفتح). ده بيشتغل على النسخ المسطّبة من غير تحديث.
- باظ حاجة أكبر: وقّف التدريج (staged rollout) في Play Console، وارفع بناء من آخر نسخة كويسة برقم بناء `versionCode` أعلى (Play مابيقبلش رقم أقل). ماتعتمدش على `min` للرجوع: هو بيطلب تحديث، مش بيرجّع.
