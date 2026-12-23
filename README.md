# ضرب نار

لعبة حرب بالواقع المعزز بتتلعب من المتصفح: الموبايل هو السلاح، واللعب مع صحابك من رابط.
اسم وشكل وكود وأصوات اللعبة أصليين. الاسم مبدئي.

## الأطوار
- **العب مع صحابك:** من 2 لـ 4، غرفة برقم أو رابط. 3 دقايق أو أول واحد يوصل 10 قتلات.
- **فرق:** برتقالي ضد أزرق، أول فريق يوصل 15. زميلك مابيتضربش.
- **تدريب لوحدك:** موجات طيارات مسيّرة حواليك، وزعيم كل 5 موجات.
- **اختبار الكشف:** بيوريك اللعبة شايفة مين، فين، وعلى بعد كام متر.

## الملفات
| الملف | شغلته |
|---|---|
| `js/weapons.js` | كل أرقام الأسلحة والتوازن |
| `js/gun.js` | السلاح في الإيد: ارتداد، نار، فوارغ |
| `js/audio.js` | الأصوات، متولّدة بالكود |
| `js/detect.js` | مين تحت العلامة، ومعانا ولا غريب، وتعويض حركة الإيد |
| `js/eye-core.js` و`js/eye-worker.js` | كشف الأشخاص وبصمة اللبس، في worker منفصل عن الرسم |
| `js/look.js` | بصمة اللبس والحسم: لاعب ولا غريب ولا مراية |
| `js/camera.js` | اختيار العدسة، والرجوع بعد مكالمة أو خروج |
| `js/motion.js` | إذن الحركة ولفّة الموبايل |
| `js/net.js` | الغرف، وموبايل صاحب الغرفة هو الحَكَم |
| `js/hands.js` | الإيدين اللي ماسكة السلاح، هندسة بالكود |
| `js/gear.js` | أرقام القنابل والدخان والفرق |
| `js/fx/` | كل المؤثرات ومعرضها |
| `js/anchors.js` | نقط منعّمة على جسم اللاعب للرسم بس |
| `js/rules/` | قواعد الحَكَم وفحص الرسايل |
| `js/viewmodel/` | السلاح والإيدين وحركاتهم |
| `js/ui/` | الشاشة والزراير والشكر ورقم النسخة |
| `js/platform.js` | الفرق بين الرابط والتطبيق |
| `js/drones.js` | طور التدريب |
| `js/main.js` | الشاشات وربط كل حاجة |

## التشغيل
محلي: `python3 tools/serve.py 8080`. على الإنترنت: GitHub Pages من فرع `main`. الكاميرا محتاجة HTTPS.

للتجربة من الرابط: `?debug` و`?eye=main|cpu|gpu`.

## الاختبارات
`cd tests && PLAYWRIGHT_BROWSERS_PATH=0 npm i && PLAYWRIGHT_BROWSERS_PATH=0 npx playwright install chromium webkit`، وبعدها `node live.mjs` و`node eye.mjs` و`node duel.mjs` و`node perf.mjs <رابط> <رابط>`. وقبل أي نشر `node pages.mjs`: بيشغّل المتسجّل في git زي GitHub Pages. كلها محاكاة على الكمبيوتر بصوت مكتوم.

## الخصوصية
صور الكاميرا مابتطلعش من الموبايل. اللي بيوصل للغرفة: الاسم، وأرقام توزيع ألوان اللبس، وأحداث الماتش.

## الرخص
| الحاجة | المصدر | الرخصة |
|---|---|---|
| أصوات الضرب (اتعدّلت: قطع ونغمة وفلاتر وطبقات) | [Vincent Sevedge](https://opengameart.org/content/gunshot-sounds) | CC BY 3.0 |
| أصوات التعمير، وطقّة المعدن في أصوات الإصابة (اتعدّلت) | SpringySpringo وzer0_sol | CC0 |
| ACR وإيدين كل الأسلحة (اتعدّلوا) | ["Animated FPS hands (rifle animation pack)" by Cransh](https://sketchfab.com/3d-models/animated-fps-hands-rifle-animation-pack-5f2d0ed780a94724b36ab505f7564057)، السلاح doomsentinel والإيدين bumstrum/DJMaesen | CC BY 4.0 |
| SMG (اتعدّل) | ["smg animated" by DJMaesen](https://sketchfab.com/3d-models/smg-animated-d5309f6b1e364ff7a7dd2e266756e722) | CC BY 4.0 |
| Pump Shotgun (اتعدّل) | ["shotgun animated" by DJMaesen](https://sketchfab.com/3d-models/shotgun-animated-c3d3cf425869463a84d650c15e3af0d2) | CC BY 4.0 |
| Bolt-Action (اتعدّل) | ["FPS animations sniper rifle" by Cransh](https://sketchfab.com/3d-models/fps-animations-sniper-rifle-c15ae8393d824f5b929e3f69691cdd31)، السلاح Oleg Anufriev والإيدين DJMaesen | CC BY 4.0 |
| LMG (اتعدّل) | ["LMG animated" by DJMaesen](https://sketchfab.com/3d-models/lmg-animated-50d67a9e586148a49c086fe3127e7abb) | CC BY 4.0 |
| XD Mod.2 (اتعدّل) | ["FPS pistol animations" by Cransh](https://sketchfab.com/3d-models/fps-pistol-animations-0d7a343dcb6f401197a73c91aee93f6d)، السلاح raimeiyonke والإيدين bumstrum/DJMaesen | CC BY 4.0 |
| M4 (اتعدّل، سلاح نادر من اللوت) | ["M4 - FPS Weapon Animations Pack (v.1)" by BarcodeGames](https://sketchfab.com/3d-models/m4-fps-weapon-animations-pack-v1-662fc74dda2646cfb48fc610705768ef) | CC BY 4.0 |
| AK-74M (اتعدّل، سلاح نادر من اللوت) | ["AK-74M Animations (BLENDER)" by LokitoBlu](https://sketchfab.com/3d-models/ak-74m-animations-blender-effd52406532433eaac9454740572c57)، السلاح FJH | CC BY 4.0 |
| القنبلة M67 (اتعدّلت) | ["M67" by Firewarden](https://sketchfab.com/3d-models/m67-52dc34ff97984927b0322326e3171467) | CC BY 4.0 |
| ملحقات الأسلحة، في التطبيق بس (اتعدّلت، وملفاتها مش في المستودع ولا الرابط) | [CuiGames](https://cuigames.itch.io/accessory-kit) | رخصة الصانع: للاستخدام جوه الألعاب، ومن غير إعادة نشر |
| مسكة الصوابع على القنبلة (اتعدّلت) | ["Fps Arms throwing" by DJMaesen](https://sketchfab.com/3d-models/fps-arms-throwing-99ff0b0e5b144cbfbf67cb34f8ce83bb) | CC BY 4.0 |
| موديلات الأسلحة الاحتياطي (لو التحميل فشل) | Quaternius، Ultimate Guns Pack | CC0 1.0 |
| جسم منظور الكتف (`assets/weapons/v2/body.glb`) | معمول للعبة: متولّد بالكود من `tools/assets/body.mjs`، من غير أصل خارجي | بتاعنا |
| سترة وخوذة الخصم (`assets/weapons/v2/armor.glb`) | معمول للعبة: متولّد بالكود من `tools/assets/armor.mjs`، من غير أصل خارجي | بتاعنا |
| meshoptimizer 1.3.0 (فك ضغط الموديلات) | Arseny Kapoulkine | MIT |
| صور المؤثرات: نار ودخان وشرر (اتعدّلت) | [Brackeys VFX Bundle](https://brackeysgames.itch.io/brackeys-vfx-bundle): Picster, Kenney, Thomas Iche, CodeManu | CC0 1.0 |
| صور الأماكن في اختبار الصورة ولقطاته بس (مش في اللعبة ولا في المستودع) | Poly Haven: [Urban Street 04](https://polyhaven.com/a/urban_street_04) (Andreas Mischok)، [Lebombo](https://polyhaven.com/a/lebombo) و[Lythwood Lounge](https://polyhaven.com/a/lythwood_lounge) و[Rooitou Park](https://polyhaven.com/a/rooitou_park) (Greg Zaal) | CC0 1.0 |
| خلفيات القوايم `assets/ui/home.webp` و`loadout.webp` و`lobby.webp` (اتعدّلت: مقاس وضغط، والرئيسية اتكبّرت محليًا بـReal-ESRGAN وهو BSD-3 ومش في اللعبة) | من إسلام، صاحب اللعبة | بتاعنا |
| صور الأسلحة والمعدّة والسترات المصغّرة (`assets/ui/gun-*`, `kit-*`, `vest-*`) | متصوّرة من موديلات اللعبة نفسها بـ`tools/ui/thumbs.mjs` | رخصة كل موديل فوق |
| أشكال الألوان الخمسة وحبيبات الفيلم (`js/cine/`) | متولّدين بالكود من أرقام اللعبة، من غير أي LUT خارجي | بتاعنا |
| three.js 0.170 | three.js authors | MIT |
| Capacitor 9 وإضافاته: app وhaptics وshare وscreen-orientation (في التطبيق بس) | Ionic | MIT |
| keep-awake 9.0.0 (في التطبيق بس) | Capacitor Community | MIT |
| إضافة `darb-native` 1.0.0 (في التطبيق بس، `app/plugins/darb-native`): «احفظ في الصور» وزراير الصوت على أندرويد. مكتوبة للعبة بـKotlin وSwift، من غير أي مكتبة برّه Capacitor. اتراجع `@capacitor-community/media` 9.1.0 و`@capacitor-community/volume-buttons` 8.0.1 (الاتنين MIT) ومااتاخدوش (الأسباب في APP.md القسم 9) | معمولة للعبة | بتاعنا |
| إضافة `darb-space` 0.1.0 (في التطبيق بس، `app/plugins/darb-space`): معمل المكان `space.html`. مكتوبة للعبة بـKotlin وSwift. على آيفون بتستخدم ARKit اللي جوه iOS نفسه | معمولة للعبة | بتاعنا |
| ARCore SDK لأندرويد 1.58.0 (`com.google.ar:core`، في تطبيق أندرويد بس، ومعمل المكان `space.html` بس اللي بيستخدمه، واللعبة مابتندهوش). This application runs on Google Play Services for AR (ARCore), which is provided by Google and governed by the Google Privacy Policy. واستخدامه خاضع لـ[شروط Google](https://policies.google.com/terms) و[سياسة خصوصيتها](https://policies.google.com/privacy) | Google | [ARCore Additional Terms of Service](https://developers.google.com/ar/develop/terms)، مجاني وتجاري. مش Apache 2.0: Apache لكود الـSDK والأمثلة بس، والـ`.aar` تحت الشروط دي (`licenses/arcore.txt`) |
| PeerJS 1.5.4 | PeerJS | MIT |
| qrcode-generator 1.4.4 | Kazuhiko Arase | MIT |
| MediaPipe Tasks Vision 0.10.21 وموديل Pose Landmarker Lite | Google | Apache 2.0 |
| موديلات الحكم الدقيق في اللعب (مفتاح `pixel` في `js/eye/flags.js`) وصفحة قياس الزمن `models.html` (في `assets/models/`، والرئيسية مابتحمّلهاش): `efficientdet_lite0.tflite` (float16)، `selfie_segmenter.tflite`، `selfie_multiclass_256x256.tflite` | Google MediaPipe، من [EfficientDet-Lite0](https://huggingface.co/litert-community/MediaPipe-ObjectDetector-EfficientDet-Lite0) و[Selfie Segmenter](https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Square) و[Selfie Multiclass](https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Multiclass) | Apache 2.0 (مكتوبة في صفحة كل موديل، وبايتات الملفات زي ملفات Google الرسمية بالـSHA-256) |
| خط Lalezar وخط Readex Pro | Google Fonts | OFL 1.1 |

النصوص في `licenses/`. كل الموديلات اتعدلت: الألوان والكاتم والإيدين الموحّدة معمولين للعبة، وأي كتابة أو رقم أو لوجو على الأصل اتشال. أمر التجهيز: `node tools/assets/clean.mjs` وبعده `node tools/assets/build.mjs`.
