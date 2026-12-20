# أسامي الأسلحة: كل اسم جاي منين

الاسم اللي اللاعب بيشوفه في `js/weapons.js` (`name` و`RARE_NAMES`)، والقنبلة في `js/gear.js` (`FRAG.name`). تغيير أي اسم سطر واحد. الـ`id` ثابت عشان البروتوكول والحفظ. اسم الشركة المصنّعة مابيتكتبش في اللعبة.

درجة الثقة:
- **مؤكد:** صفحة المصدر نفسها كاتبة اسم الموديل.
- **تصميم عام، مؤكد:** صاحب الموديل نفسه قال إنه خيالي أو concept، فمفيش اسم حقيقي يتكتب. الاسم هو النوع.
- **تصميم عام، مش مؤكد:** المصدر ماسمّاش موديل ومانفاش. الاسم هو النوع اللي في عنوان المصدر، من غير تخمين.

| `id` | الاسم | الثقة | الدليل | نوع الاسم |
|---|---|---|---|---|
| kaser | ACR | مؤكد | وصف Cransh: «Rifle - Adaptive Combat Rifle by @doomsentinel»، و[صفحة doomsentinel](https://sketchfab.com/3d-models/none-a18a8008a299430caa5f1fe05563c949) بنفس الاسم، والـmesh اسمه `ACRRifle` | ⚠️ اسم منتج شركة |
| ladgha | XD Mod.2 | مؤكد | وصف Cransh بيسمّي المسدس «XD Mod.2 Sub-Compact» (ومعاه اسم الشركة، اتشال)، والـmesh اسمه `xd_frame` | ⚠️ اسم منتج شركة |
| saqr | Bolt-Action | تصميم عام، مؤكد | الموديل الأصلي عند Oleg Anufriev اسمه [«Bolt-action rifle concept FREE»](https://sketchfab.com/3d-models/none-940d1e0607db4365883682e104ebb2ae) وعليه علامة `concept-model`. اتطابق بالشكل (العلبة الزرقا وراس الحيوان على الكعب) | اسم نوع |
| hoga | Pump Shotgun | تصميم عام، مؤكد | في تعليقات صفحته حد سأل DJMaesen لو ده موديل معيّن، ورد: «its a fictional shotgun». جزء السحب في الـmesh اسمه `pump` | اسم نوع |
| dabbour | SMG | تصميم عام، مش مؤكد | العنوان «smg animated» والوصف «animated submachinegun». الـmesh `base_smg`، والخامات من غير أي كتابة | اسم نوع |
| gabbar | LMG | تصميم عام، مش مؤكد | العنوان «LMG animated» والوصف «animated light machinegun». حد سأل عن اسمه في التعليقات ومحدش رد. الخامات من غير اسم موديل | اسم نوع |
| sahm (لوت) | M4 | مؤكد | العنوان «M4 - FPS Weapon Animations Pack (v.1)» والـmesh `Main_M4_D` | تسمية عسكرية |
| zelzal (لوت) | AK-74M | مؤكد | العنوان «AK-74M Animations (BLENDER)» والـmesh `AK-74M_59` | تسمية عسكرية |
| frag | M67 | مؤكد | العنوان «M67» والـmesh `m67_base` | تسمية عسكرية |

روابط المصادر الكاملة في `README.md` وشاشة الشكر. اتقرت يوم 20 ديسمبر 2026.

## ⚠️ قرار قبل المتاجر
ACR وXD Mod.2 أسامي منتجات، وممكن تبقى علامات تجارية مسجّلة. دي ملاحظة حذر مش رأي قانوني. إسلام يقرر قبل النشر: يفضلوا، أو يبقوا اسم نوع (مثلًا Assault Rifle وPistol) بتعديل سطرين في `js/weapons.js`.
