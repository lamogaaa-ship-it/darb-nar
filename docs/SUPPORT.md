# الأجهزة المدعومة (SHIP 3.9)

آخر مراجعة: 22 ديسمبر 2026. التطبيق على Capacitor ‏9.2.0 (`app/package.json`). الأرقام دي من التوثيق الرسمي وجداول التوافق، ومش من تجربة على الأجهزة دي.

## الخلاصة
| | أقل نسخة | السبب |
|---|---|---|
| أندرويد (التطبيق) | أندرويد 8.0 (API 26)، وWebView ‏100 | Capacitor 9 بيدعم API 26 وأعلى، و`minWebViewVersion: 100` في `app/capacitor.config.json` |
| iOS (التطبيق) | **iOS 16.4** | Capacitor 9 بيقبل iOS 16.0، بس اللعبة محتاجة importmap، وده في Safari من 16.4 بس (تحت) |
| الرابط (متصفح) | Chrome/WebView ‏93، وSafari ‏16.4 | نفس اللي فوق: importmap، وworker بنوع module، وWebGL2 |

## المصادر
- Capacitor 9 وiOS: "Capacitor 9 requires iOS 16.0 or greater" ‏(https://capacitorjs.com/docs/updating/9-0). وصفحة iOS: "iOS 16+ is supported. Xcode 27.0+ is required" ‏(https://capacitorjs.com/docs/ios). وجدول الدعم: Minimum iOS 16.0، وMinimum Xcode 27.0، وMinimum Android 8.0 (API 26) ‏(https://capacitorjs.com/docs/main/reference/support-policy).
- Capacitor 9 وأندرويد: "API 26+ (Android 8 or later) is supported"، و"Capacitor requires an Android WebView with Chrome version 60 or later" ‏(https://capacitorjs.com/docs/android). الحد بتاعنا (100) أعلى من حد Capacitor ‏(60)، وهو اللي بيحكم.
- نسخ المتصفحات من MDN browser-compat-data ‏(https://github.com/mdn/browser-compat-data، الملفات `api/*.json` و`css/*.json` و`javascript/builtins/*.json` و`html/elements/script.json`، اتقرت 22 ديسمبر 2026):

| اللي اللعبة بتستعمله | Chrome / WebView | Safari / iOS | فين |
|---|---|---|---|
| WebGL2 | 56 (أندرويد 58) | 15 | الرسم كله، و`js/cine` |
| `<script type="importmap">` | 89 | **16.4** | `index.html`: كل الملفات بتستورد `three` باسمه |
| `new Worker(url, { type: 'module' })` | 80 | 15 | العين (`js/detect.js`) |
| OffscreenCanvas (2D) | 69 | 16.4 | العين في الـworker |
| WebGL على OffscreenCanvas | 69 | **17** | موديلات العين في الـworker. أقل من كده: الـworker بيفشل والعين بترجع للصفحة لوحدها (`detect.js` ‏open)، أبطأ بس شغالة |
| getUserMedia | 53 | 11 | الكاميرا |
| MediaRecorder | 47 | 14.1 | الكليبات (ورا مفتاح CLIP، مقفول) |
| requestVideoFrameCallback | 83 | 15.4 | |
| `Array.prototype.at` | 92 | 15.4 | `eye-core.js`، `hands.js`، `toss.js` |
| `Object.hasOwn` | 93 | 15.4 | `net.js` وغيره |
| CSS `:has()` | 105 | 15.4 | `css/combat.css`، `css/lobby.css` |
| CSS `@container` | 105 | 16 | `css/lobby.css` |
| CSS `color-mix()` | 111 | 16.2 | `css/lobby.css` |

## اللي يتعمل
1. **iOS ‏16.0 لـ16.3: اللعبة مش هتفتح.** من غير importmap، أول `import 'three'` بيقع، والصفحة بتفضل على شاشة التحميل. فيه حلّين، والقرار لصاحب `app/`:
   - (الأسهل) `IPHONEOS_DEPLOYMENT_TARGET = 16.4` في `app/ios/App/App.xcodeproj/project.pbxproj` (دلوقتي 16.0)، فالمتجر مايسطّبهاش على الأقدم.
   - أو مكتبة shim للـimportmap في `vendor/` برخصة MIT، بعد قياس أثرها على أول فتحة.
2. **WebView ‏100 لـ110 (أندرويد قديم مش متحدّث):** الكود بيشتغل (أعلى حاجة في JS هي `Object.hasOwn`، 93). الـCSS اللي محتاج 105 و111 بيتجاهل لوحده من غير خطأ: شكل كروت اللوبي على الشاشات الضيقة (`@container`) وحافة كارتي (`color-mix`) وبانر الإحماء (`:has`) بيبقوا أبسط. **ده من الجدول، ومحدش شافه على WebView ‏100 بعينه.**
3. iOS ‏16.4 لـ16.x: العين بتشتغل في الصفحة بدل الـworker (WebGL على OffscreenCanvas من 17). أبطأ، والمنظّم بينزّل الرسم عشان يسيب لها مكان.

## اللي ماتقاسش ولسه ناقص
- مفيش محاكي أندرويد 8 على الجهاز: الموجود في `/Users/mac/tools/android/system-images` هو android-35 بس. المطلوب: `system-images;android-26;google_apis;arm64-v8a` من `sdkmanager` الرسمي (Google)، حجمه حوالي 1 جيجا. ماتسطّبش من غير قرار.
- WebView ‏100: صورة android-35 جواها WebView أحدث، ومفيش طريقة رسمية تنزّل نسخته من غير APK قديم من مصدر رسمي. وPlaywright هنا Chromium ‏1260 بس (مفيش نسخة 100 أو أقل). الفحص اللي اتعمل بدل ده هو الجدول اللي فوق: بحث في الكود عن كل حاجة أحدث من 100.
- iOS: مفيش تجربة على iOS ‏16. Xcode ‏27 مطلوب لـCapacitor 9.
