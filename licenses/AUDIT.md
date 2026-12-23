# جرد الرخص: «ضرب نار» (22 ديسمبر 2026)

اتعمل من: README.md وSTATE وسجل git (`git log`) وملفات `SOURCES.md` وmanifest الصوت وAPP.md وتقرير الصوت s11، **وكل رخصة اتراجعت من صفحة المصدر الرسمية يوم 22 ديسمبر 2026** (الرابط جنب كل سطر). مفيش أصل اتنزّل: القراية من الصفحات بس، ومن ملفات المشروع المحلية. اللي مكتوب «من نص البحث» معناه إن الصفحة نفسها رفضت القراية الآلية (403) وخدت نصها من نتيجة بحث.

## ⚠️ أولًا: اللي مش مؤكد، وقرار المدير عليه

| # | الأصل | الملفات | المشكلة | التوصية |
|---|---|---|---|---|
| 1 | **أصوات الضرب والذيول** (Vincent Sevedge، CC BY 3.0) | 40 ملف: `assets/audio/weapons/*_shot*.mp3` (32) و`*_tail.mp3` (8) | **تضارب في الصاحب والرخصة.** الملف الأصلي جواه: «Copyright 2009 Vincent Sevedge، CC BY 3.0». صفحة OpenGameArt (من نص البحث): الصاحب **Tabasco** والرخصة **CC0**. مالقيتش أي أثر لاسم Vincent Sevedge على النت. مقدرتش أعرف مين صاحب التسجيل فعلًا | **يطلع من النسخة ويتبدّل بأصوات متولّدة بالكود** لو القرار «مفيش حاجة مش مؤكدة». لو هتفضل: الذكر الحالي في شاشة الشكر بيغطي الحالتين (CC BY أحوط من CC0)، لكنه مايحلش سؤال الملكية. التفاصيل: `sounds-sevedge-CC-BY-3.0.md` |
| 2 | **أصوات التعمير وطقّة الإصابة** (SpringySpringo + zer0_sol، CC0) | 33 ملف: 23 من SpringySpringo و10 من zer0_sol (القايمة بالاسم في ملفيهم) | الصفحتين لقيتهم، والرخصة CC0 في الاتنين (من نص البحث، مش قراية مباشرة). حجم ملفين من SpringySpringo بيطابق **بالبايت** (278572 و274476). zer0_sol: أسماء الملفات جوه الزيب مش ظاهرة، والنسبة بالحجم (331,000 بايت قصاد «324KB» في الصفحة) | **أرجّح يفضلوا** (CC0، تطابق الأحجام)، **بشرط** إن إنسان يفتح الصفحتين دقيقتين ويتأكد (وزيب zer0_sol يتفتح في فولدر لوحده). لو مش هيتأكد: يطلعوا ويتبدّلوا بالتوليد. الصفحتين في `sounds-springyspringo-CC0.md` و`sounds-zer0sol-CC0.md` |
| 3 | **ملحقات الأسلحة (مناظير وليزر)**، CuiGames، تطبيق بس | ملفات GLB في فولدر خاص برّه git، بتدخل بناء التطبيق بس | الصفحة بتقول: مجاني وتجاري ومسموح التعديل، **«No reselling or redistributing the raw files»**. الموديلات اتعدّلت وهتبقى جوه APK/IPA، وأي حد يفكّ التطبيق يقدر يطلعها. هل ده «redistribution» بالمعنى ده؟ مش واضح من الصفحة | سؤال لصاحب المشروع أو لمستشار قانوني، أو سؤال الصانع (@GodTrigger0). لو ماتحلش: الملحقات تطلع من نسخة المتجر وتفضل في التجارب بس |
| 4 | **خلفيات القوايم** `assets/ui/home.webp` و`loadout.webp` و`lobby.webp` | 3 | README بيقول «من إسلام، بتاعنا»، ومفيش في git ولا الوثايق **أصل الصورة** (برنامج، توليد صور، مصدر). الرئيسية اتكبّرت بـReal-ESRGAN (BSD-3، أداة بس، مش في اللعبة) | إسلام يأكد مين عمل الصور وبإيه. لو اتولّدت بأداة ذكاء اصطناعي: لازم يراجع شروط الأداة للاستخدام التجاري **وإفصاح المتجرين عن المحتوى المولّد** |
| 5 | **أصل الأصل في موديلات Sketchfab المركّبة** | ACR، XD Mod.2، Bolt-Action، AK-74M (الإيدين والسلاح من ناس غير صاحب الصفحة) | صفحة الصانع (Cransh/LokitoBlu) مكتوب عليها CC BY 4.0 وبتنسب الموديلات الأصلية لأصحابها (doomsentinel، bumstrum، raimeiyonke، Oleg Anufriev، FJH). **رخصة الموديلات الأصلية دي ماراجعتهاش** (الصانع بيقول «Big thanks» بس من غير ذكر رخصة) | مقبول عادة عند CC BY، لكن مش متأكد منه. التفاصيل في قسم الموديلات. الأصحاب كلهم مذكورين في README وشاشة الشكر (اتأكدت من `credits.js`) |
| 6 | **أسماء ACR وXD Mod.2** | اسمين في `js/weapons.js` | صفحة Cransh نفسها بتكتب «Springfield Armory XD Mod.2 Sub-Compact» (اسم منتج). قرار الاسم لإسلام (التفاصيل في `app/store/names-alt.md`) | بند 7 في التكليف |

## 1. أصوات (73 ملف في `assets/audio/`)

| الأصل | عدد | المصدر | الرخصة | تجاري؟ | الشكر مكتوب في شاشة الشكر؟ | ملف الرخصة |
|---|---|---|---|---|---|---|
| طلقات وذيول | 40 | https://opengameart.org/content/gunshot-sounds | CC BY 3.0 (حسب الملف) / CC0 (حسب الصفحة): **مش مؤكد، بند 1** | آه بشرط الذكر | آه: الاسم والعنوان والرابط ورابط الرخصة و«اتعدّل» | `sounds-sevedge-CC-BY-3.0.md` |
| تعمير وسحب أجزاء وطقّة إصابة (SpringySpringo) | 23 | https://opengameart.org/content/gun-reload-sounds | CC0 1.0 (بند 2) | آه | مش مطلوب، لكن مذكور (الرابط فيه عام `opengameart.org`: يتغيّر للصفحتين) | `sounds-springyspringo-CC0.md` |
| تعمير وسحب أجزاء وطقّة إصابة (zer0_sol) | 10 | https://opengameart.org/content/shotgun-reload-sound-effects | CC0 1.0 (بند 2) | آه | نفس اللي فوق | `sounds-zer0sol-CC0.md` |
| (من الـ33 فوق: 9 ملفات hits اتخلطت بنغمات مولّدة بالكود) | | | | | | |
| أصوات الكود (انفجار، فلاش، صفير، نبض، واجهة، الخ) | — | `js/audio.js`، متولّدة، من غير ملف | بتاعنا | آه | مش مطلوب | — |

شرط CC BY 3.0 اللي ممكن يتنسي: **إشارة التعديل**. شاشة الشكر بتكتب «اتعدّل في اللعبة» لكل سطر `changed:true`، وملحوظة `NOTE` في آخرها: «اتقصّت واتقسّمت واتلوّنت واتجمّعت». مراجعة `js/ui/credits.js` يوم 22 ديسمبر: **كل شروط CC BY 3.0 مكتوبة** (الاسم، العنوان، الرابط، رابط الرخصة، التعديل). مفيش حاجة تتعدّل في الكود من ناحية الصوت إلا تحسين رابط سطر SpringySpringo وzer0_sol (اختياري).

## 2. موديلات ثلاثية الأبعاد (`assets/weapons/v2/`، الأسلحة وإيديها)

كلهم CC BY 4.0 على صفحة Sketchfab: https://creativecommons.org/licenses/by/4.0/ . تجاري مسموح بالذكر وإشارة التعديل. اتراجعوا يوم 22 ديسمبر من الصفحات نفسها (قراية مباشرة):

| الملف في النسخة | الصفحة | الصانع على الصفحة | الرخصة على الصفحة | في شاشة الشكر |
|---|---|---|---|---|
| `kaser*.glb` + إيدين `hands.glb` (ACR) | [Animated FPS hands (rifle animation pack)](https://sketchfab.com/3d-models/animated-fps-hands-rifle-animation-pack-5f2d0ed780a94724b36ab505f7564057) | Cransh. السلاح doomsentinel، الإيدين bumstrum | CC BY 4.0 | آه |
| `saqr*.glb` (Bolt-Action) | [FPS animations sniper rifle](https://sketchfab.com/3d-models/fps-animations-sniper-rifle-c15ae8393d824f5b929e3f69691cdd31) | Cransh. السلاح Oleg Anufriev، الإيدين DJMaesen/bumstrum | CC BY 4.0 | آه |
| `ladgha*.glb` (XD Mod.2) | [FPS pistol animations](https://sketchfab.com/3d-models/fps-pistol-animations-0d7a343dcb6f401197a73c91aee93f6d) | Cransh. المسدس raimeiyonke، الإيدين bumstrum | CC BY 4.0 | آه |
| `dabbour*.glb` (SMG) | [smg animated](https://sketchfab.com/3d-models/smg-animated-d5309f6b1e364ff7a7dd2e266756e722) | DJMaesen (@bumstrum) | CC BY 4.0 | آه |
| `hoga*.glb` (Pump Shotgun) | [shotgun animated](https://sketchfab.com/3d-models/shotgun-animated-c3d3cf425869463a84d650c15e3af0d2) | DJMaesen | CC BY 4.0 | آه |
| `gabbar*.glb` (LMG) | [LMG animated](https://sketchfab.com/3d-models/lmg-animated-50d67a9e586148a49c086fe3127e7abb) | DJMaesen | CC BY 4.0 | آه |
| `sahm*.glb` (M4، نادر) | [M4 - FPS Weapon Animations Pack (v.1)](https://sketchfab.com/3d-models/m4-fps-weapon-animations-pack-v1-662fc74dda2646cfb48fc610705768ef) | BarcodeGames | CC BY 4.0 | آه |
| `zelzal*.glb` (AK-74M، نادر) | [AK-74M Animations (BLENDER)](https://sketchfab.com/3d-models/ak-74m-animations-blender-effd52406532433eaac9454740572c57) | LokitoBlu. الوصف: «The creator of the weapon mesh is @FJH» | CC BY 4.0 | آه |
| `grenade*.glb` (M67) | [M67](https://sketchfab.com/3d-models/m67-52dc34ff97984927b0322326e3171467) | Firewarden3D (@Firewarden) | CC BY 4.0 | آه (مكتوب «Firewarden»، الصفحة «Firewarden3D»: اختلاف بسيط) |
| `throw.glb` (مسكة الصوابع) | [Fps Arms throwing](https://sketchfab.com/3d-models/fps-arms-throwing-99ff0b0e5b144cbfbf67cb34f8ce83bb) | DJMaesen | CC BY 4.0 | آه |

ملاحظات الذكر: (أ) الصفحات بتنسب الأجزاء الأصلية لأصحابها، وشاشة الشكر بتذكر bumstrum وdoomsentinel وDJMaesen وOleg وraimeiyonke وFJH **جوه سطور** Cransh وLokitoBlu: كويس. (ب) كل ما سبق «اتعدّل» ومكتوب. (ج) مفيش صفحة منهم بتقول حاجة عن استخدام تجاري بخلاف CC BY 4.0، ولا بتمنعه.
- `*-low.glb`: نسخ مبسّطة من نفس الموديلات (نفس الرخصة).
- `body.glb` و`armor.glb`: متولّدة بالكود (`tools/assets/body.mjs`، `armor.mjs`): بتاعنا.
- `assets/weapons/*.glb` (6، فوق v2): الموديلات الاحتياطي. README بيقول Quaternius، «Ultimate Guns Pack»، CC0: https://quaternius.itch.io/50-lowpoly-guns و https://opengameart.org/content/low-poly-guns-pack (من نص البحث: الاتنين CC0). **مش قدرت أطابق الملفات بالبايت**، وجاية من أول commit (`994b39c`). ملف الرخصة `weapons-CC0.txt`. مؤكد كمصدر، مش مؤكد إن الملفات الستة هي نفسها.
- **ما دخلش النسخة (اتأكدت بـgrep في `js/` و`tools/`):** AR-15 من TheParaziT (`rifle_ar15_theparazit_DO_NOT_SHIP.glb`): الإيدين عروسة Unreal فمنوع. موجود في فولدر الأصول الخام برّه المستودع.

## 3. ملحقات الأسلحة، CuiGames (تطبيق بس)

https://cuigames.itch.io/accessory-kit . الصفحة: «Free to use and modify in personal and commercial games, videos and demos»، «No reselling or redistributing the raw files»، «Credit appreciated: Accessory Kit by CuiGames (@GodTrigger0)». ملفاتها برّه git والرابط. مش مؤكد عند التوزيع في المتجر: **بند 3 فوق**. الذكر مكتوب (`KIT.credit` في التطبيق).

## 4. صور ومؤثرات

| الأصل | المصدر | الرخصة | تجاري؟ | شكر |
|---|---|---|---|---|
| `assets/fx/fx.webp` (نار ودخان وشرر وفلاش، اتعدّلت) | https://brackeysgames.itch.io/brackeys-vfx-bundle (صفحة Brackeys: Picster وKenney: الجسيمات؛ Thomas Iché: الـflipbooks؛ CodeManu: الـspritesheets) | CC0 1.0 (الصفحة: «Attribution is not required»، وبتشجّع الذكر) | آه | مذكور |
| `assets/ui/gun-*.webp` و`kit-*` و`vest-*` | متصوّرة من موديلات اللعبة (`tools/ui/thumbs.mjs`) | رخصة كل موديل (بند 2) | آه بالذكر | مغطاة بذكر الموديلات |
| `assets/ui/home|loadout|lobby.webp` | من إسلام | **مش مؤكد، بند 4** | ؟ | — |
| أيقونة التطبيق والـsplash وصورة Play 512 | متولّدة بالكود (`tools/app/icons.mjs`) | بتاعنا | آه | — |
| صور Poly Haven للاختبار (Urban Street 04، Lebombo، Lythwood Lounge، Rooitou Park) | https://polyhaven.com | CC0 حسب README | — | **مش في اللعبة ولا المستودع** (للاختبار بس) |

الشكل السينمائي (ألوان، حبيبات) متولّد بالكود (`js/cine/`): بتاعنا.

## 5. خطوط (`assets/fonts/`)

| الخط | الملفات | المصدر | الرخصة | ملف الرخصة |
|---|---|---|---|---|
| Lalezar | `lalezar-arabic-400`، `lalezar-latin-400` | https://github.com/BornaIz/Lalezar (الصفحة: OFL-1.1؛ `OFL.txt`: «Copyright 2015 The Lalezar Project Authors»، مفيش Reserved Font Name) | OFL 1.1: تجاري مسموح، من غير بيع الخط لوحده، ونص الرخصة مرفق | `lalezar-OFL.txt` |
| Readex Pro | `readex-pro-arabic-400/600`، `readex-pro-latin-400/600` | https://github.com/ThomasJockin/readexpro (الصفحة: OFL-1.1) | OFL 1.1 | `readex-pro-OFL.txt` |

## 6. مكتبات في النسخة (`vendor/` والتطبيق)

| المكتبة | المصدر | الرخصة (من الصفحة) | تجاري؟ | ملف الرخصة | في شاشة الشكر |
|---|---|---|---|---|---|
| three.js 0.170 (+ `GLTFLoader.js` و`BufferGeometryUtils.js` و`RoomEnvironment.js`) | https://github.com/mrdoob/three.js/blob/dev/LICENSE | MIT، «Copyright © 2010-2026 three.js authors» | آه | `three.txt` | آه |
| meshoptimizer 1.3 | https://github.com/zeux/meshoptimizer/blob/master/LICENSE.md | MIT، «Copyright (c) 2016-2026 Arseny Kapoulkine» | آه | `meshoptimizer.txt` | آه |
| PeerJS 1.5.4 | https://github.com/peers/peerjs/blob/master/LICENSE | MIT، «Copyright (c) 2015 Michelle Bu and Eric Zhang» | آه | `peerjs.txt` | آه |
| qrcode-generator 1.4.4 | https://github.com/kazuhikoarase/qrcode-generator/blob/master/LICENSE | MIT، «Copyright (c) 2009 Kazuhiko Arase» | آه | `qrcode-generator.txt` | آه |
| MediaPipe Tasks Vision 0.10.21 (`vendor/mediapipe/*`: js وwasm) | https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE | Apache 2.0 | آه | `mediapipe-Apache-2.0.txt` | آه |
| Capacitor 9.2 (core، android، ios، app، haptics، share، screen-orientation) | https://github.com/ionic-team/capacitor/blob/main/LICENSE | MIT، «Copyright (c) 2017-present Drifty Co.» | آه | `capacitor.txt` | مش في شاشة الشكر (MIT بيطلب ملف الرخصة مع النسخة: موجود في `licenses/`. **المتجر الأحوط يحط سطر في الشكر**) |
| @capacitor-community/keep-awake 9.0.0 | https://github.com/capacitor-community/keep-awake (الصفحة: MIT؛ ملف LICENSE نفسه ماقدرتش أفتحه، 404) | MIT (من الصفحة) | آه | **مفيش ملف في `licenses/`** | مش مكتوب |
| إضافتي `darb-native` و`darb-space` (Kotlin وSwift، التطبيق بس) | `app/plugins/` | بتاعنا | آه | — | — |
| ARCore SDK 1.58.0 (`com.google.ar:core`، أندرويد بس، `space.html` بس) | https://developers.google.com/ar/develop/terms | شروط ARCore الإضافية (مش Apache للـ`.aar`) | آه (الصفحة ماتتكلمش عن التجاري صراحة: ماتمنعوش) | `arcore.txt` | آه، على أندرويد بس، بالنص الإنجليزي. **الشروط بتطلب كمان ذكره في «شروط التطبيق»**، وسياسة الخصوصية (`app/store/`) فيها جملته، و«ARCore Cloud Anchors» مش مستخدم |
| androidx (appcompat، coordinatorlayout، core-splashscreen) | من Gradle | Apache 2.0 | آه | ماتراجعتش في الجرد ده | مش مكتوب |

**ناقص صغير:** (أ) ملف `licenses/` لـkeep-awake. (ب) سطر لـCapacitor وandroidx في شاشة الشكر. ملفات الواجهة (`js/ui/credits.js`) مش من حدود ملفاتي: بسلّمها لمهندس الواجهة (انظر التقرير).

## 7. موديلات الكشف (`assets/models/`، بتتحمّل عند الحاجة)

| الملف | المصدر | الرخصة | تحقق |
|---|---|---|---|
| `pose_landmarker_lite.task` | https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite | Apache 2.0 | **SHA-256 مطابق** (`59929e1d…690d574a`، 5,777,746 بايت) لـ«byte-identical» لملف Google الرسمي |
| `efficientdet_lite0.tflite` (float16) | https://huggingface.co/litert-community/MediaPipe-ObjectDetector-EfficientDet-Lite0 | Apache 2.0 | SHA-256 مطابق (`4b591000…780993`، 7,254,339 بايت) |
| `selfie_segmenter.tflite` | https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Square | Apache 2.0 | SHA-256 مطابق (`191ac952…26658b`) |
| `selfie_multiclass_256x256.tflite` | https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Multiclass | Apache 2.0 | SHA-256 مطابق (`c6748b12…07e0e0`) |
| `blaze_face_short_range.tflite` (float16، المسار أ `EYE2.face`: **كشف وش بس، مفيش تعرّف**) | https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite (Google الرسمي، 23 ديسمبر 2026) | Apache 2.0 | SHA-256 `b4578f35…a0152f` (`b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f`)، 229,746 بايت. النسخة: `x-goog-generation 1682480001393569` (رابط `latest` بيتغيّر لو جوجل حدّث) |
| `hand_landmarker.task` (float16، المسار أ `EYE2.hand`) | https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task (Google الرسمي) | Apache 2.0 | SHA-256 `fbc2a300…7cde1` (`fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1`)، 7,819,105 بايت. النسخة: `x-goog-generation 1682480005356399` (رابط `latest` بيتغيّر لو جوجل حدّث) |
| `efficientdet_lite2.tflite` (int8، المسار أ `EYE2.big`) | https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite2/int8/latest/efficientdet_lite2.tflite (Google الرسمي) | Apache 2.0 | SHA-256 `b3f50554…fa896` (`b3f50554cb0ea559e90328845f7d9ba4d13c8bff372914d24e06bc8bb72fa896`)، 7,515,971 بايت. بتتحمّل بس لو مفتاحها مفتوح، وبعد الأساسيين. النسخة: `x-goog-generation 1682636020984971` (رابط `latest` بيتغيّر لو جوجل حدّث) |
| `deeplab_v3.tflite` (float32، المسار أ `EYE2.tri` «الصوت التالت»: قناة person بس) | https://storage.googleapis.com/mediapipe-models/image_segmenter/deeplab_v3/float32/latest/deeplab_v3.tflite (Google الرسمي)، والبطاقة https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-DeepLab-V3 (صفحة MediaPipe Image Segmenter الرسمية بتحوّل عليها) | Apache 2.0 | SHA-256 `ff36e24d…1b3` (`ff36e24d40547fe9e645e2f4e8745d1876d6e38b332d39a82f0bf0f5d1d561b3`)، 2,780,176 بايت، md5 `icv1hSeLriDOdgbAfXBx3Q==`. النسخة: `x-goog-generation 1682480021097695` (رابط `latest` بيتغيّر لو جوجل حدّث). اتأكدنا 2026-12-23. متدرّب على PASCAL VOC 2012 (21 فئة، person = 15). بيتحمّل بس لو مفتاحه مفتوح، ودرجة full بس، وبعد الأساسيين. ملف بيانات بس، مفيش تنزيل ولا سكربت (منسوخ من النسخة المحلية المطابقة) |

مفيش ملاحظة عن رخصة بيانات التدريب (COCO وغيرها): الصفحات بتقول إن الرخصة Apache 2.0 على الملفات، ومفيش أكتر من كده في المصدر.

## 8. اللي ماتراجعش
- `sounds_source.zip` الخام (برّه المستودع)، ومفيش أصل خام تاني بيدخل النسخة غير اللي فوق.
- ARCore: أقدر أقول إنه مش في الرابط، وفي أندرويد بس، ولسه محتاج تجربة على موبايل. رخصته مش «Apache» زي ما README بيوضّح.
- الرابط **https://lamogaaa-ship-it.github.io/darb-nar/** الظاهر في الكود: ده عنوان المشروع الحالي، مش أصل.
