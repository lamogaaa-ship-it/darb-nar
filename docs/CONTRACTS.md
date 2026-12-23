# العقود بين الموديولات

المرجع لأي حاجة بتعدّي من ملف لملف. التغيير هنا من المدير بس. لو محتاج تعديل، اكتبه في تقريرك وكمّل بأقرب شكل موافق.

## 0. قواعد عامة
- ES modules من غير bundler، مسارات نسبية (الموقع تحت `/darb-nar/`). مفيش CDN، كل مكتبة في `vendor/`.
- **إحداثيات الشاشة:** CSS px، الأصل فوق شمال، شاملة الزووم وقص الفيديو (`object-fit: cover`).
- **إحداثيات العالم:** متر، `-z` قدام، `+y` فوق، الأصل عند الموبايل، ثابت مع لفّة الموبايل. `main.js: aimCam(cam)` و`worldAt(t)`.
- **الوقت:** `performance.now()` على الجهاز. مفيش وقت جهاز بيتبعت على الشبكة غير كمدة.
- يمين وشمال الشخص = يمينه وشماله هو، مش على الشاشة.
- كل موديول جديد بيتعمله `import` من `main.js` (المدير). العامل بيكتب في تقريره سطور الربط المطلوبة بالظبط.
- الجودة: `body.dataset.q` = `2` عالي، `1` متوسط، `0` خفيف. «وميض أقل»: `body.classList.contains('calm')`، وبيتفعّل كمان مع `prefers-reduced-motion`.

## 1. الملكية
| ملفات | صاحبها |
|---|---|
| js/detect.js, eye-core.js, eye-worker.js, lens.js, look.js, camera.js, motion.js, heading.js, js/eye/ | eye-engineer لوحده. طلبات أي حد تاني من الكاميرا أو الكشف تتكتب في تقريره |
| js/cine/, assets/cine/ | cine-engineer |
| js/gun.js, js/hands.js, js/viewmodel/, assets/weapons/, tools/assets/ | weapons-engineer |
| js/fx.js (يتنقل لـjs/fx/), js/fx/, assets/fx/, js/drones.js | fx-artist |
| index.html, css/, js/ui/ | ui-engineer |
| js/net.js, js/rules/ | net-engineer |
| js/audio.js, assets/audio/, tools/audio/ | audio-engineer |
| tests/ | qa-tester (العامل ممكن يضيف ملف اختبار جديد باسم مجاله لو اتكتب في تكليفه) |
| js/main.js, js/anchors.js, js/platform.js, js/weapons.js, js/gear.js, docs/, STATE.md, README.md, vendor/ | المدير |

## 2. العين (`eye`) ونقط التثبيت
**قرار إسلام (2026-12-20، بعد تجربة الموبايل):** تأجيل دقة الضرب اتلغى. حساب الإصابة والهوية هما أعلى أولوية، وملفات العين مفتوحة لـeye-engineer بس.

حدود ثابتة: مفيش تعرّف على الوش، ولا embedding أو re-ID، ولا تعرّف من المشية. كل الحساب على الموبايل، واللي بيتبعت أرقام. بصمة اللبس بتتمسح مع نهاية الماتش.

الموجود: `load(force)`, `step(now)`, `check()`, `onresult`, `people`, `roster=[{id,name,sig,ally}]` (الأحياء بس)، `me={sig}`, `zoom`, `drift`, `ms`, `fps`, `info`, `spot(o)`, `identify(o)`.

```js
eye.mode = 'duel' | 'ffa' | 'teams' | 'lab'   // main.js بيحطها. duel = لاعبين بس في الغرفة. قواعد الهوية حسبها
eye.room = () => ({ place, down:[{id,sig}] }) | null   // main.js: نوع المكان والواقعين، في الماتش بس. من غيرها أو 'public' = قواعد 0.8
eye.tilt = t => درجات | null                    // ميل الموبايل وقت اللقطة، سالب لتحت. null من غير إذن حركة (حراسة «رجلي أنا» بتقف)
eye.close()                                     // الغرفة لو المفتاح مفتوح والمكان 'private'، وإلا null
EYE2 = { cue, beam, sense, place }              // js/eye/flags.js. cue: false | 'duel' (مكان خاص وخصم واحد بس) | true (كل الأوضاع)
eye.aim   // { state:'none'|'person'|'locked', who, ally, status, zone, part, dist, conf, why, o }، بيتحدّث مع كل كشف. state للعلامة
eye.shoot(w, spread, { first, ads, at })      // بترجع دايمًا object، وعمرها ما بترمي error
// → { result:'hit'|'near'|'miss', who, ally, status, zone:'head'|'body'|'limb', part, hits, dist, miss, side, why }
//   part: 'head'|'chest'|'belly'|'arm'|'leg'|'phone'|null       miss: درجات، side: -1|1 (لـ«قريبة» بس)
//   why (لما مفيش ضرر): 'none'|'lost'|'far'|'dark'|'ally'|'stranger'|'mirror'|'unsure'|'blind'
```
- **الضرر بيتبعت بس لما `result === 'hit'` و`who` موجود.** `near` بتتبعت رسالة صفير من غير ضرر.
- أرقام المغناطيس في `js/weapons.js`: `magnet` و`magnetAds` بالدرجات (نصف قطر الطلقة).
- `js/eye/report.js` (eye-engineer): `report.add(shotResult)`, `report.clear()`, `report.summary()` → `{ shots, hits, head, body, limb, phone, near, why:{ none:n, far:n, ... }, text:[سطور بكلام عادي] }`. الشاشة بيرسمها ui-engineer.
- «الدرع» اسم محجوز للـ`sh`. الموبايل والكفوف اسمهم «منطقة الموبايل» (`part:'phone'`).
- الـmask (المرحلة ج) للحكم لحظة الضغط بس. `visible.mask` يفضل `null` والرسم مايعتمدش عليه.

### `js/anchors.js` (المدير): للرسم بس
بياخد نقط الجسم اللي الكشف بيطلّعها أصلًا، ينعّمها (One Euro) ويتوقّعها بين الكشفين. `main.js` بينده `anchors.visible(...)` مرة كل فريم وبيدّي الناتج `visible` للكل:
```js
[{ id, key,          // رقم اللاعب في الغرفة. في «اختبار الكشف»: 'lab' للشخص الأقرب للنص
   status,           // 'enemy' | 'ally'. اللي مش في الغرفة مابيظهرش هنا خالص
   conf, dist,       // 0..1، متر
   age, lost,        // مللي من آخر كشف، وlost=true يعني ده «آخر مكان» (بيفضل ثانيتين)
   fade,             // 0..1 اضربه في الشفافية
   pts: { head:{x,y,r,v}, shL, shR, elL, elR, wrL, wrR, hipL, hipR, knL, knR, anL, anR }, // {x,y,v} شاشة، v وضوح النقطة
   chest: {x,y,r},   // نقطة تثبيت مؤثرات الإصابة والموت
   box: {x,y,w,h},
   mask: null }]     // دايمًا null
```
مرتّبة من الأقرب، والكائنات بيتعاد استخدامها فماتخزّنش reference.
- **كارت الخصم** فوق `pts.head`. **سلاح الخصم** على `wrL/wrR` (ولو `v` قليل: على `chest`). **مؤثرات الإصابة والقتل والشبح** على `shL/shR/chest`.
- النقط تقريبية: الرسم عليها مسموح، وأي قرار ضرب أو ضرر منها ممنوع.
- جاي (AVATAR 1، مرحلة هـ4): إطارات ثلاثية الأبعاد `frames: { head, chest, armL, armR }` كل واحد `{ p:[x,y,z], q:[x,y,z,w], v }` في العالم الثابت، و`facing` (1 وشه ليك، -1 ضهره).

## 3. السلاح
### `js/viewmodel/manifest.js` (بيتولّد من الـpipeline)
```js
export const GUNS = { kaser: {
  url, low,                         // glb عالي، وخفيف لسلاح الخصم (السلاح نفسه ≤4000 مثلث، والجوانتي فوقه حوالي 1500)
  len,                              // متر
  muzzle:[x,y,z], port:[x,y,z], sight:[x,y,z], gripR:[x,y,z], gripL:[x,y,z],   // في مساحة السلاح الموحّدة
  clips: { idle, fire, reload, reloadFull, draw, hide },   // ثواني: [بداية, نهاية] أو اسم clip
  cues: { reload:{ magOut, magIn, bolt }, reloadFull:{...} } // كسر 0..1 من طول التعمير
} }
```
**مساحة السلاح الموحّدة:** متر، الماسورة `-z`، فوق `+y`، الأصل عند مسكة الزناد.
### `GunView`
الموجود يفضل: `set(w, showcase)`, `fire()`, `reload(sec)`, `throwing(sec)`, `adsTo`, `ads`, `resize`, `update(dt)`, `render()`.
يتضاف: `view: 'shoulder'|'first'`، `point('muzzle'|'port')` → `{ x, y, world:[x,y,z] }`، `oncue(name)` بيتنده وقت `magOut/magIn/bolt/pump`.
**السلاح النادر من اللوت (ARSENAL ت6):** أرقامه في `LOOT_GUNS` في weapons.js (`rare: true`، في `byId` ومش في `WEAPONS` ولا التجهيز)، وموديله في `js/viewmodel/manifest-rare.js` بنفس شكل `GUNS`. مفيش ولا ملف منه في أول فتحة: `warmRare()` من gun.js بتنزّل الـmanifest وملفات النادرين في كاش المتصفح لما صندوق ممكن يطلّعه ينزل (من غير فك ولا ذاكرة رسم)، و`gun.ready(w)` بتفك الموديل وترفع صوره على الكارت قبل التبديل (→ true لو جاهز). `loadGun(w)` بتحمّل الـmanifest لوحدها لو ناقص، ولو الموديل ماوصلش بيترسم بالقديم بتاع `w.old`. سلاح لوت جديد = سطر في `LOOT_GUNS` + الـid في `RARE` في rules/slots.js + `RARE` في tools/assets/config.mjs (`node tools/assets/build.mjs rare`) + `RECOIL[id]` (و`VIEW[id]` لو محتاج).
### التمايل والارتداد
```js
gun.sway = 'off' | 'light' | 'normal'   // من الإعدادات. «وميض أقل» = light بالكتير
gun.motion({ q, dt, walk })              // كل فريم قبل update(). q لفّة الموبايل من motion.js، وwalk من 0 لـ1 لو الحساس متاح
```
```js
gun.heat                                 // 0..1، بتسخن مع الرش وبتبرد لوحدها
RECOIL[id] = { mass, back, up, roll, side, spring, damp, clip, ads, scope, heat, cam: { x, y, roll, zoom, ms }, buzz }  // js/viewmodel/recoil.js، الوحدات مكتوبة فوق الجدول
```
شكل بس: العلامة والضرب والعين مابيتأثروش. من غير إذن حركة (`q: null`): تنفّس هادي من غير قفزات. `cam` هي المصدر الوحيد لهزّة الصورة: `cine.kick(id)` بتقراها مع كل طلقة (القمة بالبكسل مظبوطة، و`ms` تقريبي لأن الزنبرك واحد في `js/fx/lens.js`)، و`buzz` لـ`buzz()`. الأرقام كلها: `node tests/feel.mjs table`.
### القنابل في الإيد
`gun.throwing(sec, kind)` حيث kind = `'frag'|'smoke'|'flash'`: لحظة رفع الصباع (القنبلة نفسها بيطلّعها `fx.toss` في نفس اللحظة). `gun.hand()` → مكان القنبلة اللي في إيده على الشاشة `{x,y}`، أو null لو مش في إيده.
`gun.thrower = nades` (الـ`Throw`): الإيد الشمال بتطلع بالقنبلة لوحدها طول ما `nades.a.shown`، وأي إلغاء بيرجّعها. `gun.onnade(name, kind)`: `pin` الحلقة اتشدّت، `throw` الرمية، `lever` الذراع طار. كل واحد مرة واحدة لكل رمية، والإلغاء بعد الحلقة مالوش `throw`. `gun.onmodels = make => fx.setNade(make)`: موديلات الطيران وإيد الخصم (`loadNadeLow` في `js/viewmodel/rig.js`). `gun.stow()`: مات أو خرج من اللعب (كل فريم من غير `update`).
**ملحقات التطبيق** (`js/viewmodel/kit.js`): `mods.slots(id)`, `mods.list(id, slot)`, `mods.get(id)`, `mods.set(id, slot, name|null)`, `mods.on(fn)`. الخانات `sight, muzzle, side, charm`. شكل بس، من غير أي أثر في الأرقام. `gun.quiet` = على السلاح كاتم منهم.
ملفاتها للتطبيق بس: `tools/assets/kit.mjs` بيطلّعها في `assets-private/kit` (متجاهل من git)، و`tools/app/sync.mjs` وحده بيحطها في `app/www`. في المستودع والرابط `manifest-kit.js` فيه `KIT = null`، فمفيش طلب ليها ولا لوحتها (`kit-ui.js`). ممنوع أي ملف أو صورة منها في commit.
`gun.kit({ ads = 1, sway = 1 })` من السترة: `ads` مضروب في وقت رفع التصويب و`sway` في قوة التمايل. `gun.adsRate` سرعة الرفع، عشان تكبير الكاميرا يمشي معاها.
### شكل الخصم رقمي: `js/viewmodel/look.js` (0.8.2، HIT_PLAN 1)
`LOOK = { held, armor, shield }` وكله `false`: مفيش أي حاجة بتترسم على جسم الخصم. `held`: سلاحه و`fx.arming`. `armor`: الخوذة والسترة. `shield`: حافة الفريق ودرع الطاقة على الجسم. وهو مقفول مفيش تحميل ولا شغل كل فريم، و`held`/`armor`/`closet` في `main.js` بـ`null` لحد ما «هيئة الخصم» تتفتح (`dress()`، بـ`import()`)، فأي نداء جديد ليهم لازم يبقى `held?.` أو ورا `worn('held')`.
### سلاح الخصم: `js/viewmodel/held.js`
`held.update(visible, gunOf, dt, cam, armor)` حيث `gunOf(id)` → معرّف السلاح، `held.fire(id)`, `held.point(id,'muzzle')` → شاشة أو null، `held.render()`.

`held.aim(id, {pitch, roll, yaw})` بالراديان و`held.act(id, 'reload'|'swap'|'ads', v)`: main.js بيناديهم من حدث `sway`. `held.arm(id, fx.arming(id, kind, on))`: ماسك قنبلة بإيد والسلاح في التانية، من حدث `arm`، وبيتجدد مع كل `sway` عشان الخانة بتتفضّى لما الخصم يستخبى.
### هيئة الخصم: `js/viewmodel/armor.js` و`frames.js`
`armor.update(visible, kitOf, dt, cam)` حيث `kitOf(id)` → `{ vest: 0..3, helmet, face?, color }` أو null، و`armor.hit(id, part)`, `armor.drop(id, 'helmet')`, `armor.clear(id?)`. رسم بس، مالهاش دعوة بالحكم. لحد ما `kit` يوصل من الشبكة: الكل سترة متوسطة وخوذة.
**ترتيب الرسم:** `armor.render()` ← القنابل الطايرة ← `fx.back()` ← `held.render(armor.busy)` (عمق مشترك).
`visible[i].frames` (اختياري من العين): `{ head, chest, armL, armR }` كل واحدة `{ p, q, v }` بالمتر في العالم الثابت، وشه -z. من غيرها `Frames` بيستنتجها من النقط.

### أرقام السلاح (`js/weapons.js`، المدير)
```js
damage(w, zone, dist, pellets = 1)   // ضرر الطلقة قبل الدرع. zone: head|body|limb
falloff(w, dist)                     // 1 لحد fall[0]، وبينزل لحد fall[2] عند fall[1]
bars(w)                              // 6 شرايط 5..100 بترتيب BARS: ضرر، سرعة، مدى، دقة، تحكم، خفّة
absorb(q, dmg, k = 1)                // js/rules/referee.js: الدرع بياخد dmg×k (shieldK)، والباقي على الدم من غير k
helmet(q, zone)                      // → { zone, popped }: أول ضربة راس بتتحسب جسم والخوذة بتطير
```
أي اختبار محتاج رقم ضرر يجيبه من `damage()`، مايكتبوش بالإيد. `VESTS` في js/gear.js.

## 4. المؤثرات (`fx`)
ترتيب الرسم: كاميرا ← `fx.back()` ← سلاح الخصم والقطع ← السلاح ← `fx.front()` ← التلوين (cine). لحد CINE س2 الكاميرا لسه `<video>` تحت `#gl`. بعدها ممنوع أي CSS على `#cam`.
الموجود يفضل لحد بديله: `resize, busy, clear, toss, explode, cloud, uncloud, place, update(dt), render()`.
```js
fx.frame({ now, dt, visible, w, h, cam, playerOf })  // مرة كل فريم قبل الرسم. playerOf(id) → { sh, ally, down }
                                                // null = مستخبي (دخان): من غير حافة، وقنبلته تستخبى وترجع. undefined = خرج، وdown = وقع: قنبلته تتشال
fx.back() / fx.front()                          // قبل السلاح / بعد السلاح
fx.muzzle({ x, y, w, own })                     // شاشة
fx.tracer({ from, to, w })                      // شاشة
fx.hitAt(point, who)                            // مكان الإصابة، الباب الوحيد: الرقم والشرر بياخدوا منه. point على الشاشة أو null (= صدره)، who = id لاعب أو حاجة ليها position (طيارة). ض3 بيبعت نقطته هنا وبس
fx.hit({ zone, at, key, w, dmg, sdmg, slot, foe })  // at من hitAt. dmg من الدم وsdmg من الدرع. slot: خانة من fx.hits.fire. الكود بينادي feel مش دي
fx.cover(at, key)                               // «ساتر» رمادي مكان الطلقة، مرة كل 3 ثواني. جاهز ومستني ض4 (HIT_PLAN 3.2)
fx.shieldBreak({ key, at })
fx.kill({ weapon, key, dir:{x,y} })             // بياخد الكتاف والصدر من visible بالـkey
fx.ghost(id, on) ; fx.respawn(id)
fx.hurt({ dir, zone, low })                     // dir: زاوية على الشاشة بالراديان أو null. low: 0..1
fx.death(on) ; fx.smoke({ id|pos, ms }) ; fx.explosion({ pos, near }) ; fx.flash(power, ms, go) ← go: الصوت والاهتزاز، بيتنده مع النور نفسه ; fx.nearMiss(dir)
// نور الشاشة كلها (فلاش + انفجار) حد واحد مشترك: 3 في الثانية بالكتير. أي مؤثر جديد بينوّر الشاشة كلها لازم يعدّي عليه
fx.arming(id, kind, on = true)                  // قنبلة في إيد الخصم. kind: frag|smoke|flash، والغلط يتتجاهل. التكرار بيمدّ 9 ثواني ومابيرجّعش النبض، وon=false بينهيها. بترجّع `{ side, on }` لـheld.arm
fx.toss(to, kind, onland, from)                 // from: نقطة في العالم، أو id لاعب = من كفّه
fx.colors = 'normal' | 'redgreen' | 'blueyellow'   // store: palette. بيكتب --foe --mate --shield. اللون علاقة (خصم/زميل) مش اسم الفريق
```

**الإصابة عند اللي ضرب** (`js/fx/feel.js` بيجمع الرقم والعلامة والصوت والاهتزاز، و`js/fx/hits.js` الحسبة pure):
`feel.fire(foe, shot, at)` قبل `room.send(shot)`: الرقم من نفس `damage/helmet/absorb` بتوع الحَكَم فورًا. `feel.judge(m, at)` رسالة `hp` من ضربي: بيعدّل الرقم بهدوء، وكسر الدرع من هنا. `feel.land(o)` من غير حَكَم (تدريب). القتل من رسالة `kill` بس.
الرد من غير رقم للطلقة، فالمطابقة بـ`w + dist + part + hd` وبالترتيب: رد على طلقة بعدها = اللي قبلها اترفضت. `fire(.., soft = true)` للضربة المعلّقة (`beam`): رقم باهت لحد التأكيد.
### مؤثرات اللوت: `js/fx/loot.js` (fx-artist)، ورا `rules.loot`
```js
fx.loot.bind(loot)        // loot = new Loot(...) من js/loot/drop.js. مرة واحدة لما rules.loot يبقى true. بيسمع drop/step/here/run/open/taken، وبيقرا loot.view() جوه fx.frame كل فريم
fx.loot.bind(null)        // من غير لوت: مفيش رسم. bind تاني بيبدّل المصدر والقديم بيتسكت (المعرض بيستخدم LootDemo ويرجّع اللي كان)
fx.loot.view(v)           // بديل bind: الحالة بإيدك كل فريم ({ id, tier, left, state, open, run, dir } زي loot.view())، والأحداث بإيدك: fx.loot.drop(e)/step(e)/here(e)/run(e)/open(e)/taken(e)
TIERS                     // export: { common|rare|epic: { name, col, hot, bands, w } }. والألوان نفسها في CSS ‏--loot-common/--loot-rare/--loot-epic للواجهة
```
صندوق مشربية بنور جوه وعمود نور فوقه، في العالم في اتجاه `dir` من اتجاه الكاميرا (ومن غير بوصلة: قدامك وقت ما نزل). المسافة على قد `left` (0.7 متر للخطوة، من 1.45 لـ10.5)، فبيكبر مع كل خطوة. الفتح بيملى الشبابيك من تحت لفوق مع `open`، والضربة (`why: hit|shot`) بتقفله بسرعة. `taken` mine: النور بيتفرط (الوهج بإذن `lens.light()`)، غيرك: بيتسحب للسما. الندرة: اللون وعدد حلقات العمود (0، 2، 3).
السلامة: الصندوق ≤ 22% من طول الشاشة، ولو نزل في النص اللي تحت بيبهت. 3 draw calls في مشهد القنابل (`fx.busy` بيبقى true طول ما فيه صندوق) والباقي جسيمات fx. رسم بس، مالوش دعوة بالحكم ولا بالضرب.

### الرمي بالسحب: `js/fx/throw.js` (fx-artist)
```js
const t = new Throw(fx, { cam, hand })                  // بيترسم مساره مع fx.front()
t.bind(button, kind, { can, throw })                    // لمس الزرار والسحب منه = تصويب بمسار، رفع الصباع = throw({ kind, to:Vector3, power })، لمسة سريعة = رمية قدام
t.cancel()                                              // موت، خروج، لف الشاشة، أو الرجوع للزرار
```
`fx.toss(to, kind, onland)`، `fx.explode(pos)`، `fx.smoke({ id|pos, ms })`، `fx.flash(power)`.
أرقام القنابل كلها في `js/gear.js` (FRAG, SMOKE, FLASH, blast, dazzle).

مفيش مؤثر بيقرا بكسلات الكاميرا بـ`getImageData`، ولا بيأخّر حساب الضرب.

## 5. الصوت (`sfx` من js/audio.js)
الأسامي الموجودة تفضل (`shot, dry, magOut, magIn, bolt, swap, hit, head, kill, hurt, dead, heal, wave, charge, bolt2, boom, beep, pin, blast, hiss`)، و`unlock()`, `buzz()`.
```js
sfx.load()                                      // تحميل متأخر بعد أول لمسة. لو الملف ماوصلش: الصوت المتولّد بالكود
sfx.gun(id, { own=true, dist=0, pan=0 })        // طلقة: قريب + ذيل + ميكانيكا. غيرك: مسافة واتجاه وكتم
sfx.cue(id, 'magOut'|'magIn'|'bolt'|'pump')     // تعمير متزامن
sfx.hit(limb), sfx.head(), sfx.shield(mine), sfx.crack()  // تأكيد إصابتي (assets/audio/hits)، بعد الطلقة بـ45 مللي. mine: درعي أنا اتضرب
sfx.killShot(w), sfx.respawn(), sfx.whizz(pan), sfx.flashbang(), sfx.heart(on), sfx.muffle(0..1)
```
الحجم الكلي لـ`assets/audio` ≤ 1.5MB.

## 6. الواجهة (`js/ui/`)
```js
// screen.js
enterPlay()        // جوه اللمسة: ملء شاشة + قفل بالعرض لو متاح. مابترميش error أبدًا
leavePlay()
isPortrait(), onturn(fn)          // شاشة «لف الموبايل» بتظهر لوحدها في اللعب لو بالطول
// controls.js
bindControls({ fire:{down,up}, aim(on), reload, swap, frag, smoke, med, look })   // في «نضيف»: نص الشاشة ضرب والنص التاني تصويب. look() → true لو مفيش إذن حركة
// الطلقة بتطلع مع أول لمسة. السحبة السريعة المستقيمة (SWIPE) بتعمّر أو تبدّل، وبتكلّف الطلقة دي
// settings.js : settings.v / set(k,v) / on(k,fn) / open() / close()     محفوظة في dn-ui. level: clean|full|cine
// hud.js : hud.score({rows}) / note(t) / ads(on) / onpause     wheel.js : wheel.bind({use,can,pick,thrower}) / counts({...})
// reticle.js : reticle.aim(eye.aim, {live,note}) / mark('phone'|'near', side) / why(code) / mag(0..1, reloading)
// shotreport.js : shotReport.show(report.summary(), {mode,info})     hints.js : hints.start() / stop()
// credits.js : CREDITS = [{ what, by, url, license, changed }]
// home.js : menu.ready() / play(on) / invite(code) / ended({title,big,won}) / best(n) / tilt {x,y} / onopen     محفوظ في dn-nick, dn-mark, dn-best, dn-won, dn-last
// loadout.js : loadout.v {main,side,kit,vest,helmet} / set(k,v) / on(fn) / open(slot) / close() / onshow(id) / arrived(id) / spot() → {x,y,w,h} | null
//              killShots(w, 'body'|'head', sh=50) → كام طلقة بتخلّص، بنفس حسبة الحكم. محفوظ في dn-gun وdn-wear، والمعدّة في الإعدادات
// loading.js : loading.show(t) / title(t) / hide() / run(title, fn) → bool / eye({camera,load}) → 'ok'|'camera'|'back'|'broken'
// eyefiles.js : eyeFiles.auto() / warm() / hold(on) / need() / pct / done / await idle     ملفات العين (8.8MB): auto = WiFi مؤكدة بس، warm = بعد لمسة «العب» أو الكشف أو رابط دعوة، والتدريب بيوقفها
```
**شاشات `data-screen`:** `home`, `loadout`, `lobby`, `warn`, `credits`, `hud`, `done`.
**القاعة** (0.9): `hall` خلفية الرئيسية واختيار السلاح. `hall.js`: `spotOf(room, W, H)` المكان الوحيد للسلاح والدايرة والقاعدة من إحداثيات الصورة. `armory.js`: السلاح 3D في القوايم (`show(w)`, `due(now)`, `frame(dt, now, {room, gun})`, `rest()`). `gunstats.js`: `stats(w)`, `kill(...)`, `best(w)`, `line(w)` من weapons.js. `loadout.stage()` بدل `spot()`. صور السلاح والمعدّة من `tools/ui/thumbs.mjs`: موديل اتغيّر = شغّلها تاني (`tests/stats.mjs` بينبّه).
**ids الرئيسية:** `me-card` (`me-badge, me-name, me-best`)، `go-set`، `show` (السلاح: لمسة بتفتح التجهيز، وسحب بيلفّه)، الأوضاع `go-duel, go-teams, go-ffa` (بتفتح الورقة) و`go-solo` (بيبدأ على طول)، `go` الزرار الكبير بيكرر آخر وضع (`dn-mode`) وعليه `go-inv`، `last` (`last-n, last-t, last-at`)، `reels`، `strip` (السلاح الأساسي بس). **ورقة «العب»** `play`: `play-t, play-x, nick, mk, jf, rc`. **ورقة الكارت** `me-sheet`: `me-form, me-x, me-in, me-marks`.
**التجهيز** `loadout`: `ld-ok, ld-back, ld-prev, ld-next, ld-tabs, ld-stage, ld-big, ld-pick, ld-card`، والكروت بـ`data-slot` (main, vest, kit)، والمسدس (side) بيتفتح من صف الأسلحة.  **اللوبي** `lobby` و`room`، والشكل في `data-v` (teams, duel, ffa): الكروت `plist` > `tm0, tm1` وكل لاعب `li.lp[data-pid]` ثابت بالـid، والخانة الفاضية `.slot`. `copy, code, share, qr, mode, place, len, goal, start, start-n, ready, ready-n, lb-host (lb-move, lb-lock), lb-kit, tip, place-n`، وورقة الاختيار `lb-pop > lb-opts`. القطع: `cut (cut-s, cut-x)` فوق اللوبي والتجهيز والتصوير. `js/ui/lobby.js`: `lobby.bind / link / draw(room) / hide()`. **الإعدادات** `st-more`: `go-lab, go-credits, ver`. **التحميل** `load`: `lo-t, lo-pct, lo-bar, lo-note, lo-again, lo-back`. **لو main.js ماوصلش:** `noboot`.
**اتشالت في 0.8:** `pick, prev, next, card, wname, wkind, bars, enter`. `go-lab` و`go-credits` بقوا جوه الإعدادات: الاختبار يدوس `go-set` الأول.
الـids الموجودة في `index.html` بيستخدمها `main.js` والاختبارات: ماتتغيّرش من غير ما تتكتب في التقرير.
**«زجاج»**: لغة شكل واحدة لكل الواجهة، صاحبها ui-engineer. متغيّراتها في `css/glass.css` (`--glass-bg, --glass-edge, --glass-blur, --glass-r, --accent, --foe, --mate`)، وعلى `q = 0` من غير تمويه.
أي id يتغيّر: يتحدّث معاه `main.js` و`cards.js` و`tests/layout.mjs` والقسم ده في نفس المهمة.

ids «نضيف» الجديدة: `dres ed-ok ed-reset editbar gear go-set hint lock mag magarc mark pause pill pts rep resume ring-a ring-f set settings sh-n sh-t sheet st-close tl wheel why`. `mid` اتشال، `view` بقى صف في الإعدادات، و`quit` جوه ورقة الإيقاف.

بطاقة الخصم: `cards.update(visible, playerOf, now, { aim, ppd, muzzle })` (aim: الـid اللي العلامة عليه، فالشارة تفتح. ppd: بكسل لكل درجة. muzzle(id): مكان ماسورة سلاحه عشان الشارة ماتركبش عليه) حيث `playerOf(id)` → `{ name, hp, sh, gun, ally, down, back, vest, helm }`. `vest`: درجة السترة 1..3 أو 0 مش معروفة. `helm`: true عليه، false طارت، null مش معروفة (بروتوكول 5): من غير علامة. `cards.fire(id)`: ضرب طلقة. `warm`: true في الإحماء لحد ما الهوية تتقفل عندي (class `wm`: النقطة والمعيّن رمادي `#8d949e`، وبعدها لون علاقته خصم/زميل بتدرّج .35 ثانية، وفي «وميض أقل» فوري). الإحماء عند اللاعب (main.js): `warmIn(start)` → المدة (0 من صاحب غرفة قديم)، و`new Known()` بتعدّ الهوية لما `eye.aim.who/ally` تثبت 300 مللي على نفس الشخص (الإشارة الموجودة، من غير تغيير في js/eye)، والبانر `#banner.warm` سطرين «إحماء: بص حواليك · 14» و«اتعرّف على 3 من 7» في مكان رسايل البداية. محلي تمامًا: مفيش حاجة بتتبعت على الشبكة. `__dn.warm` للاختبار.
اللاعب نفسه: `combat.vitals({ sh, vest, helm })` بنفس المعنى، وعلاماته في `#wear` جوه `#vit`.

### إضافات التسليم (22 ديسمبر، SHIP 3.2 لـ3.5)
- **الأزرار (s6، `js/ui/settings.js` و`controls.js`):** مقاس وشفافية لكل زرار (`btn.{full,clean}.{id}.{s,a}` بقيم 0/1/2) و3 قوالب. ids المحرّر: `ed-tpl` `ed-one` `ed-msg` `ed-name`، وكلاس `hb` على كل زرار HUD. `--bs` و`--fs` بقوا **نسبة من ارتفاع الشاشة** (كانوا بكسل)، و`--gap` اتشال. القاعدة: مفيش عنصر جوه دايرة العلامة، والسلاح تحت الأزرار عمدًا (`tests/layout.mjs`).
- **العلامة (s8، `js/ui/reticle.js`):** `reticle.setStyle({ color, thick, extra, dot })` و`getStyle()`، محفوظين في localStorage. فتحة العلامة = `coneR` من `js/cone.js` (نفس مخروط الطلقة + قرص تسامح الحَكَم). `#scopenum` أرقام السكوب (×التكبير والمسافة).
- **`js/cone.js` (السلاح):** المصدر الوحيد لانتشار الطلقة: `spreadOf`، `bloomFrame`، `coneR`. `BLOOM.holdMs = 0` (مقفول: الحكم متطابق مع 0.9.2). أي تعديل في الانتشار يتعمل هنا بس ويعدّي `tests/bloom.mjs` و`tests/reticle.mjs`.
- **بداية الماتش (s9، `js/ui/start.js`):** `startSeq.run({ wait, mode, warm, live, onTick, onGo, onLost })` و`stop()`. الضرب مقفول (`S.live=false`) لحد `onGo`. عناصر `#go-card` و`#go-count`. التوقيت من `m.wait` بتاع رسالة `start` (مفيش ساعة تانية).
- **إحساس القوايم (s9، `js/ui/feel.js`):** listener واحد على مستوى الموديول: ضغطة وهزّة وصوت لكل زرار قوايم. بيحترم `body[data-buzz]`.
- **اللوبي:** `lobby.closeQR()` (main.js بينادي عليها عند `start`)، وشريحة النت `net(kind)`.

## 7. الشبكة
كل الرسائل أرقام ونصوص قصيرة. ممنوع أي صورة أو جزء من كادر الكاميرا. الحَكَم = موبايل صاحب الغرفة، وبيفحص النوع والمدى والمعدّل والحالة قبل أي حاجة. أرقام القواعد في `js/rules/` بس.

**النسخة:** `PROTO` دلوقتي 6 (js/rules/proto.js)، ويزيد مع أي تغيير بيكسر التوافق. المختلف يترفض بـ`full {why:'version', v}`، وخطأ `join` عليه `v` عشان الرسالة تقول مين يحدّث.

**PROTO 7 (هـ4 وهـ8، `js/rules/two.js`، نسخة التجربة `/next/` بس):** بيتفتح لما `EYE2.sense` أو `EYE2.two` يتفتح (`net7` في net.js، و`proto()` بيرجّع الرقم).
- **المفاتيح مقفولة = PROTO 6 بالبايت.** `tests/net7.mjs` بيقارن السلك بكود p8/int وبلقطة `tests/net7/p6.json`. `two.js` بيتحمّل بـ`import()` ورا المفتاح بس، فقايمة التحميل الأول مابتتغيّرش.
- **6 و7 مايدخلوش غرفة واحدة، ولا 7 و7 بقواعد مختلفة.** `hello` فيه `rv` (رقم قواعد `SEE`)، والرفض `full {why:'version', v, rv}` في الاتجاهين.
- **التسليم الأول وضع تسجيل بس (`SEE.accept = false`)**: الحَكَم بيحسب الحكم ويكتبه، ومابيغيّرش أي ضرر. ومفيش `eyes` للعملا.
- **الشهادة:** العين بتنده `room.sight({ a, l:[{ id, el, az, d, ms }] })`، وnet.js بيبعت آخر قيمة 5 مرات في الثانية: `view {a?: slot, l:[[slot, el, az|null, d, ms]]}`، لحد 7 سطور.
  - المعاني: `el` ميل نقطة وش/موبايل اللاعب بالجاذبية، و`az` بوصلة لو سليمة، و`d` بالمتر، و`ms` عمر الملاحظة.
  - اللي مش متأكد منه مايتبعتش. الميت الواقف بيبعت كمان.
  - الحَكَم بيحفظ تاريخ ثانيتين لكل لاعب.
- **الضربة:** `hit` بيزيد مفتاح واحد `two:{ pt, px, pm, nc, k, age, dq, alt }`. ضربة بشكل main.js الكامل بتبقى 12 مفتاح، و`sane` حده 16.
  - `pt`: ميل العلامة.
  - `px`: كام ماسك (0..2).
  - `pm`: أعلى قيمة ماسك (0..100).
  - `nc`: كام شخص مش متعرّف عليه في كادر الضارب على نفس البُعد. «نفس البُعد» عند العين = max(1.6م، 60%).
  - `k`: رقم الضربة. التكرار بيتعرف بيه (`dup`).
  - `age`: عمر الضربة المعلّقة، لحد 1500.
  - `dq: 1`: صندوق الهدف ناقص، فبُعد الضارب مايتحسبش.
  - `alt`: خانات اللي لونهم مايتفرّقش عن الهدف.
  - `lock` بيزيد `'see'` و`'mem'`.
  - كل ضربة فيها `two` بيتسجّل حكمها كأنها `'see'`.
- **`probe {target, lock:'see'|'mem', dist, hd, two}`:** ضربة كانت العين مش متأكدة فيها مين. ليها حد معدّل لوحدها، ومابتلمسش `fireGate` ولا الضرر. الرد `nope`، و`why = 'rec'` معناها «كان هيتقبل».
- **الحكم (`judge`، المكان الخاص بس):** المضروب لازم يكون شاف الضارب في ±450ms من الطلقة، وده لوحده مش كفاية. الشروط:
  - الميل جوه جسمه.
  - البُعدين فرقهم ≤ max(0.8م، 30%).
  - فيه اتجاه: المضروب بينشّن على الضارب، أو البوصلتين عكس ±35°. ده مش لازم في الدويل، يعني لاعبين اتنين من غير المصوّرين.
  - `px ≥ 2`، أو `px = 1` و`pm ≥ 50`.
  - `nc = 1`.
  - مفيش منافس. المنافس هو أي سطر تاني مش «مخالف بوضوح»، يعني نسبة البُعدين ≤ 2 وفرق البوصلتين ≤ 70°، حتى لو وقع من الحد الضيّق. وكمان أي حد في `alt` مالوش سطر أو سطره مش مخالف بوضوح، والميت الواقف منافس كمان.
  - اللي في `view` الضارب نفسه و`a` مش عليه بيتشالوا خالص: لا هدف (`known`) ولا منافس.
  - `'mem'`: المكان الخاص، والضارب شاف المضروب في آخر 3 ثواني، و`alt` فاضية.
- **«انسخ النتيجة»:** `room.twoText()` عند الحَكَم بيرجّع سطر لكل حكم في الماتش، أرقام وخانات بس، لحد 300 سطر. بيتمسح مع `begin`، ومش مع `end`.
- **الرفض:** `nope {k, target, why, lock}` بيروح للضارب بس. `why` من: `nosee late pitch dist hd px twin crowd known pub old data dup rec`.
- **ألوان الضيف:** `room.guest(g, pal)`، و`g` من 0 لـ3، و`pal` بشكل `validPal` مع `tx` اختياري لحد 5×4 أرقام.
  - بتطلع `guest {by, g, pal}` للكل، لوحدها برّه `up`. `room.guests = {by: {g: pal}}`.
  - الحَكَم بيرفض: المكان العام، والتالت من نفس اللاعب، والخامس في الغرفة، و`by` مش لاعب، وأكبر من 1100 حرف، وألوان شبه لاعب متصوّر (`alike` ≥ 0.6). المفاتيح المسموحة بس، والأرقام مقرّبة 3 علامات. والمرفوض بيتمسح أول الماتش.
  - أرقام بس، وكل قارئ بيفحصها بـ`validPal` وبيسيب الغلط.
  - بتتمسح مع `end` ومع `close()` ومع `left` لصاحبها، ومابتتحفظش.
  - اللي بيدخل متأخر بياخدها مع البصمات.
  - `sig.pal` بيتفحص بـ`validPal`.
- **حد معروف:** الحَكَم مابيقدرش يتحقق من `px` و`pm` و`pt` و`nc` و`alt`، دول كلام الضارب. ده صح للعميل الأمين بس، مش أمان.

**النبضة (js/rules/pulse.js):** الرسايل بتتجمّع. من الحَكَم لكل لاعب `pulse {m:[...]}` كل 100 مللي، أو بعد 50 لو فيها حاجة تخصه (ضربة عليه أو منه، قتلة، رجوع). من اللاعب للحَكَم `up {m:[...]}` لحد 16 رسالة و4000 حرف. `room.on` والواجهة بيشوفوا الرسايل مفكوكة زي ما هي. لحد 8 لاعبين و2 مصوّرين.

**البصمة عمرها ماتش واحد:** مع `end` بتتمسح من `p.sigs` و`room.book` و`room.list` عند الكل، و`forget()` في main.js بتفضّي العين. اللي كان مقطوع بتتمسح أول ما يرجع، وقفل الغرفة بيمسحها. الريماتش بيبدأ من التصوير.

**الوقت:** مفيش ساعة جهاز على الشبكة. كل المواعيد مدد باقية بالمللي (`wait`, `shield`, `smoke`).

**الرجوع بعد القطع (js/rules/link.js):** `welcome` فيها `key` سري لصاحبه بس. سكوت 4 ثواني = `away`: مابيضربش ومابيتضربش، ومكانه محفوظ بفريقه وسلاحه 20 ثانية في الماتش (60 بالكتير في الماتش كله) و65 في اللوبي. العميل بيحاول لوحده بـ`hello {back:{id,key}}`: في الماتش 19 ثانية كل 0.7، وفي اللوبي 60 ثانية والمحاولات بتباعد (0.7، 1.4، 2.8، وبعدها كل 5). وقت نوم الموبايل مابيتحسبش، والباقي في `room.left = {ms, at}` للعدّاد (null لما يرجع). لو مكانه في اللوبي راح بيدخل من الأول بنفس تجهيزه، وبعد الرجوع ياخد البصمات كلها ثم `sync`، وحماية 1.5 ثانية. عند الضيف أحداث محلية: `cut {left}` (قطع)، `sync` (رجع)، `again` (دخل من الأول)، `lost {why}` (خلاص). `why` كود من `WHY` في link.js وبس: `bye` صاحب الغرفة خرج، `away` مابيردّش، `gone`، `full`، `playing`، `version`. الشاشة هي اللي بتكتب الكلام. صاحب الغرفة نفسه لو قفل، الغرفة بتقفل.

**حماية الرجوع (js/rules/link.js `backGrant`):** مرة كل `BACK_GAP`=10 ثواني بالكتير ولحد `BACK_MAX`=6 مرات في الماتش لكل لاعب (بتتصفّر في begin). الرجوع بعدها من غير حماية. **الخارج بعيد لحد end:** في ماتش فرق، اللي بيخرج (bye أو انتهت مهلته) وعليه قتلات بيفضل في القوايم `away:true` من غير `left`، عشان مجموع فريقه والهدف وشاشة النتيجة ما يتغيّروش (حتى عند 0.9.2). مكانه ما بيرجعش (welcomeBack بترفضه `gone`). `end` بيشيله وبعدها `lobby` من غيره، والراجع بعد كده لاعب جديد من صفر.

| من اللاعب للحَكَم | الحقول |
|---|---|
| hello | `{ name, v, role?:'cam', back?:{id,key}, mark?, tag?, rare?:1 }`. `rare: 1` (من 0.9.2، اختياري وPROTO زي ما هو): العميل ده يعرف يمسك السلاح النادر من اللوت. من غيره (0.9.1) الحَكَم بيدّيه `double` بدل النادر من نفس الصندوق. الاسم بيعدّي على `nameOf` (limits.js): 16 حرف كامل و128 بايت بالكتير. `mark` علامة اللاعب `[a-z]{1,8}`، وأي حاجة تانية = من غير علامة. `tag` 24 رقم hex سري لكل دخول: لو الرد الأول تاه ودخل تاني، بياخد نفس مكانه |
| ping / start / heal / smoke / unsmoke / bye | من غير حقول. `bye` خروج بقصد: المكان بيفضى على طول |
| sig | `{ target, sig }` |
| kit | `{ main, side, kit, vest, helmet }` زي `loadout.v`. أي خانة غلط = كله مرفوض. في الماتش بيتلبس مع الرجوع الجاي |
| ready | `{ on }` في اللوبي بس. للعرض: صاحب الغرفة يقدر يبدأ من غيره |
| mode / team | `{ mode:'ffa'\|'teams'\|'duel' }` صاحب الغرفة بس. `duel` = `ffa` ومعاها `duel:true` للعرض · `{ target? }` صاحب الغرفة بينقل أي حد، والضيف بينقل نفسه لو `rules.swap`. 5 في الفريق بالكتير |
| kick | `{ target }` صاحب الغرفة بس، وفي اللوبي، وعلى لاعب `away` بس: الخانة بتفضى على طول، ولو رجع بيدخل من الأول |
| rules | `{ swap, heal, near, revenge, streaks, medals, revive, sway, compass, glint, loot, warm: bool, area? }` أي جزء منهم. صاحب الغرفة وفي اللوبي بس. `loot` مقفول افتراضيًا (زرار «من غير لوت» = `loot:false`). `warm` (الإحماء، PLAY 4) المفتاح العاشر بعد `loot`: مقفول افتراضيًا، وبيتفتح لوحده لما اللاعبين 6 أو أكتر ويتقفل لما ينزلوا عن كده (لحد ما صاحب الغرفة يغيّره بنفسه: بعدها اختياره ثابت). بلاعبين اتنين وهو مفتوح: إحماء عادي (للتجربة). نسخة قديمة مابتبعتوش: `rules.warm` غير موجود = مقفول. `warmPick` (عند الحَكَم) بيفضل ثابت طول عمر الغرفة بعد أول اختيار من صاحبها: التلقائي مابيرجعش، حتى لو اللاعبين زادوا أو نقصوا. `area: 'room'\|'flat'\|'open'` مقاس المكان للإنزال (أوضة 4، شقة 8، مفتوح 15 خطوة بالكتير)، والافتراضي `room` |
| gun | `{ w }` من التجهيز، أو السلاح النادر اللي الحَكَم ادّاهوله |
| shot | `{ w, hd, n }` |
| hit | `{ target, w, zone, part, n, dist, hd, last, ads }`. ومع النور: `lock:'beam', slot, age`. ومع المكان: `lock:'place'` لما اللاعب اتعرف من المكان الخاص بس (مرفوضة في `public`)، و`lock:'track'` محجوزة لض6، وأي قيمة تانية مرفوضة. المباشرة والمعلّقة (`age`) بيتحسبوا من نفس معدّل ضرب السلاح |
| near | `{ target, miss, hd, side }` |
| see | `{ ids }` لحد 7، لما القايمة تتغير |
| arm | `{ kind:'frag'|'flash'|'smoke', on }` القنبلة في الإيد قبل الرمي. الدخان أو الفلاش: اللي في `kit.kit` بتاع الحياة دي بس، وكذلك `smoke` و`toss` |
| toss | `{ kind:'frag'|'flash', hd, d }` مكان الوقوع من الرامي: بوصلة (أو null) ومتر (0..40) |
| boom | `{ kind, at:{hd,d}, hits:[{target,d}] }` بعد 0.6 لـ5 ثواني من الرمية. الهدف بيتقبل بس لو الرامي أو زميله كان في `see` بتاعته في آخر ثانيتين، وغير كده بيتشال من `ids` كمان |
| revive | `{ target }` كل 500 مللي طول ما العلامة على زميل واقع. 3 ثواني = يقوم |
| sway | `{ hd, pt, rl, a, s }` بوصلة أو null، ميل لفوق ولفّة بالدرجات، طاقة الحركة 0..99، `s`: 1 مصوّب + 2 بيعمّر. تتنده كل فريم، وnet.js بيبعت آخر قيمة 10 في الثانية |
| rec / mark | `{ on }` بيسجّل · `{ hd, kind }` علامة للزمايل |
| open | `{ id, steps, on }` ورا `rules.loot`. `on:true`: وصلت وعلامتي على الصندوق، و`steps` اللي مشيته (0..60). `on:false`: سبته. **حد معروف في التصميم:** الحَكَم مابيقدرش يتأكد إن الضيف مشى فعلًا، لأن مفيش مكان ولا حساس بيوصله. `steps` رقم من اللاعب، والحَكَم بيقيّده بالوقت بس. الحَكَم بيرفض لو الخطوات أقل من المطلوب (`far`)، أو أسرع من 3 خطوات في الثانية من ساعة ما نزل أو عدد مايتمشيش في الوقت ده (`fast`)، أو الصندوق مش موجود (`gone`). 3 في الثانية |
| view / guest / probe | PROTO 7 بس (فوق): `{ a?, l }` · `{ g, pal }` · `{ target, lock, dist, hd, two }` |
| call / ask / saw | خانات النور، مقفولة ورا `EYE2.beam`: `{}` · `{ hd }` · `{ slot, ok, dx, dy, k, dt }` |

| من الحَكَم | الحقول |
|---|---|
| welcome / full | `{ id, v, key }` · `{ why:'version'|'full'|'playing'|'gone', v }` |
| sig | `{ of, by, sig }`. البصمات بتروح لوحدها مرة واحدة، مش جوه القوايم. اللي بيدخل أو بيرجع ياخدها كلها قبل أول `lobby` أو `sync` |
| lobby | `{ phase, mode, duel, rules, players, cams }`. في كل لاعب `mark` (نص فاضي لو مفيش). `duel` كمان في `sync` و`end`. كل الحقول الجديدة دي اختيارية: اللي مايعرفهاش بيتجاهلها، والـPROTO زي ما هو |   
| mid (أي lobby وsync وstart) | `mid` رقم صحيح اختياري: رقم الماتش عند الحَكَم (بيزيد في begin، وبيتبعت حتى لو 0). العميل بيحتفظ بآخر `mid` وصله من `start` أو `sync` (من `lobby` لو لسه مش عارف). `sync` بـmid غير اللي يعرفه = ماتش فاتني وهو قاطع: بتتحوّل عند العميل لـ`start` (لو phase play) أو `end` (لو خلص، kills وdeaths في القايمة هي النتيجة)، وفي الاتنين `rejoin:true` (حقل بيتولّد عند العميل في js/net.js apply، مش على السلك). main.js في start بـrejoin بيكمّل بـresync للدم والمدد. حَكَم 0.9.2 مابيبعتش mid فمفيش أثر، وعميل 0.9.2 بيتجاهله، PROTO 6 زي ما هو |
| start | `{ wait, warm?, len, mode, rules, goal, players }`. `warm` (ms) من غير rules.warm مابيتبعتش، والماتش زي 0.9.1 بالحرف (wait 4000). معاه: الضرب مقفول `warm` الأول وبعدها العدّ المعتاد 4 ثواني، فـ`wait = warm + 4000`، والنسخة القديمة اللي مابتعرفش warm بتستنى wait وخلاص. الحَكَم بيرفض أي `hit` طول `warm` بسبب `safe` (ومعاها أي toss وboom، من غير رسالة)، والعدّ بعدها «برّه الماتش» (`off`)، والدرع (`shield`) بيبدأ بعد الإحماء: `warm + 5000` في أول لحظة، والموبايل مايقصّوش على 20 ثانية (حد 40 ثانية). الهوية بتتقفل عند كل موبايل لوحده (`eye.aim.who/ally`، 300 مللي ثبات)، ومفيش حاجة على الشبكة بتخصها. goal: لوحده 10/12/15، وفرق 15/20/25 (لحد 4/6/8 لاعبين). في كل لاعب `shield` اختياري: الحماية الباقية بالمللي (زي `sync`)، والموبايل بيحط منه `safeUntil`. لو مش موجود (صاحب غرفة قديم) = `wait + 1000` |
| sync | `{ phase, mode, rules, goal, wait, warm?, len, players, cams, rare? }`، وفي كل لاعب `wait/shield/smoke` الباقي. `warm`: باقي الإحماء بالمللي وهو شغّال بس. `rare` (من 0.9.2): السلاح النادر اللي الحَكَم شايله للي رجع ده بس، والعميل بيلبسه أو بيرجع للأساسي لو مش موجود. نسخة قديمة بتتجاهله |
| place | `{ place:'private'\|'public' }` من صاحب الغرفة في اللوبي بس. بيرجع في `place` جوه `lobby` و`start` و`sync` و`end`، وبيثبت من «ابدأ». من غير اختيار: لاعبين اتنين أو أقل = `private`، أكتر = `public` |
| end | زي `lobby` + `st:{ shots, hits, heads, dmg, far, best, revenge, revives, deny }` لكل لاعب. `deny` اختياري: عدّ أسباب رفض الحَكَم (`safe` بتغطي كمان الإحماء، من غير سبب جديد: js/eye/report.js بيتجاهل أي مفتاح مش في DENIED) `{ down, safe, fast, smoke, away, gun, shape, lock, mate, dead, who, off, flood }` (الصفر مابيتبعتش)، للتقرير بس، و`judged()` في js/rules/extras.js بتنضّفه هو و`hits` |   
| end.abort | `abort:'left'` اختياري في `end`: لاعب خرج قبل ما العدّ التنازلي يخلص وفضل أقل من اللازم، فالماتش مابدأش (كل النتايج صفر). العميل الجديد بيرجع الغرفة برسالة من غير شاشة نتيجة، وعميل 0.9.2 بيشوف `end` عادية |
| left / away | `{ id }` · `{ id, on, shield }` |
| kit / ready / gun / rec | `{ id, kit }` · `{ id, on }` · `{ id, w }` · `{ id, on }` |
| hp | `{ id, hp, sh, from, dmg, sdmg, zone, part, w, hd, dist, pop, heal, regen, via }`. pop: الخوذة امتصّت ضربة راس وطارت. dmg من الدم وsdmg من الدرع. via: `'raid'` |
| shot / near | نفس الحقول + `id` (near للمستهدف بس) |
| seen | `{ id, n }` كام خصم شايفه، ليه هو بس |
| arm / toss / boom | `{ id, kind, on }` · `{ id, kind, hd, d }` · `{ id, kind, hd, d, ids }` (ids: اللي اتأذى) |
| flash | `{ id, from, power, ms }` للي اتعمى وللي رماه. أقصى حاجة 2 في 3 ثواني على نفس اللاعب |
| smoke / spawn | زي الموجود، و`spawn` فيها `kit` و`shield` |
| kill | `{ from, to, w, zone, part, dist, hd, left, kills, streak, medals, wait, hits:[{part,dmg}], via }`. wait في الفرق مع الإنعاش: 5 ثواني لحد 2 ضد 2، و7 لو فريق فيه 3 أو أكتر. غير كده 4 |
| revived | `{ id, by, hp, sh, shield }` |
| streak | `{ id, kind:'scout'|'armor'|'raid', ms, target }` عند 3 و5 و7. الكشّاف 5 ثواني، الدرع بيتملي لحد سترته، الغارة بعد 2.5 ثانية والدخان بيمنعها |
| radar | `{ l:[[id, deg]] }` لصاحب الكشّاف بس، وللي بوصلته شغّالة بس |
| sway | `{ l:[[slot, hd, pt, rl, a, s]] }`. الواجهة تقرا `room.aim(id)` → `{ hd, pt, rl, a, ads, reload }` أو null |
| mark | `{ id, hd, kind }` للزمايل بس |
| drop | `{ id, hd, steps, tier }` ورا `rules.loot`: صندوق نزل في اتجاه بوصلة `hd` وعلى بعد `steps` خطوة، ندرته `common\|rare\|epic`. أول واحد بعد 40 لـ55 ثانية وبعدها كل 60 لـ90، واحد في الوقت (الجديد بيشيل القديم). الخطوات بين نص مقاس المكان وآخره، والفريق المتأخر أقل بخطوتين (2 بالكتير). اللي جواه عند الحَكَم بس لحد `taken`. بيتبعت تاني للي رجع بعد قطع |
| open | `{ id, by, on, ms?, why? }` للكل: `by` بدأ يفتح (`ms` 2000) أو وقف. `why`: `stop` ساب، `hit` اتضرب، `shot` ضرب، `away` النت قطع أو خرج، `taken` حد سبقه، `gone` صندوق جديد نزل مكانه. والرفض (`far`, `fast`, `gone`) لصاحبه بس. الفتح بيكشف من الدخان |
| taken | `{ id, by, what }` أول واحد كمّل ثانيتين. `what` من `LOOT` في slots.js. الحَكَم بيدّي: `plate` درع +25 لحد 75 (ومعاها `hp`)، `med` إسعاف، `nades` قنبلة ومعدّة، `double` ضرر السلاح ×2 لـ15 ثانية، `scout` رادار 8 ثواني (`radar`)، `mask` 6 ثواني: رسم بس، والحَكَم مابيمسكش له حالة. `taken` نفسها بتوصل للكل، فكل شاشة بتخفي شارة اللي خده وحافته وسلاحه `POWERS.mask.ms` من وقت وصولها، وبيخلص بدري لو وقع (`kill`). اللي بيرجع بعد قطع في نص المدة مابيعرفش (مفيش حقل في القوايم)، `sahm` (M4) و`zelzal` (AK-74M) السلاح النادر (`LOOT_GUNS` في weapons.js، حوالي 2.5% من الصناديق لكل واحد): الحَكَم بيحطه في `p.rare` ومن ساعتها بيقبل `gun` بيه ويحسب الضرر بأرقامه. العميل بيبدّل سلاحه الأساسي بيه بخزنة مليانة أول ما الموديل يجهز، وبيبعت `gun`. لحد ما يقع (`kill`: `rare` بيتمسح و`gun` بيرجع أساسي التجهيز) أو الماتش يخلص. لاعب من غير `rare: 1` في hello بياخد `double` بداله، وصاحب غرفة 0.9.1 مابيطلّعهوش خالص، و`ammo` الخزنة عند اللاعب. الأرقام كلها في gear.js (`DROPS`, `BOXES`, `GIFTS`, `POWERS`) |
| beam | خانة مقفولة ورا `EYE2.beam` |
| nope / guest | PROTO 7 بس (فوق): `{ k, target, why, lock }` · `{ by, g, pal }` |

**`area`** في `lobby` و`start` و`sync` لما `rules.loot` بس. من غيره مفيش ولا حقل ولا رسالة لوت، والحَكَم مابيسحبش أي رقم عشوائي زيادة. نسخة 0.9 القديمة (نفس PROTO 6) بتتجاهل `drop/open/taken/area` ومابتشوفش الصناديق، والغرفة شغّالة عادي.

**اللوت عند اللاعب (js/loot/).** `steps.js`: `new Steps()`, `push(t, ax, ay, az, rot?)` → خطوات اتعدّت دلوقتي، و`state` (`still\|walk\|run\|shake\|spin`). `drop.js`: `new Loot({ send, me, heading, clock? })`، و`hear(m)` لكل رسالة من الغرفة، `listen()` بعد إذن الحركة (`askMotion()` جوه اللمسة على iPhone)، `hold(on)` لما العلامة تثبت على الصندوق أو تسيبه، `facing()` العلامة في حدود 20° من اتجاهه، `view()` كل فريم → `{ id, hd, tier, steps, left, walked, state:'walk'\|'here'\|'open'\|'taken', open:0..1, run, dir }` أو null. الخطوة بتتعد لو الموبايل في حدود 35° من الاتجاه (ومن غير بوصلة في أي اتجاه، `dir: null`)، والعدّاد واقف وهو بيجري.
الأحداث للمؤثرات والواجهة: `loot.on('drop' { id, hd, steps, tier, first })` (`first`: أول إنزال في الماتش، «بص حواليك»)، `'step' { id, left, walked, ok, off }`، `'here' { id }`، `'run' { on }` («امشي، ماتجريش»)، `'open' { id, by, on, mine, ms, why }`، `'taken' { id, by, what, mine, ms }` (ms مدة القوة أو 0). الاتجاه والخطوات تقريبيين، والحساب على إشارات متولّدة (tests/loot.mjs) لحد ما يتقاس على موبايل.
**واجهة الإنزال (js/ui/loot.js وcss/loot.css، ui-engineer).** بتتحمّل بـimport ديناميكي من main.js بس لما `rules.loot` شغّال في `start` أو `sync` (وcss/loot.css بـ`?v=VERSION` من نفس الملف). اللوت مقفول = ولا ملف منهم ولا `#lt` في الصفحة.
```
lootUI.bind(loot, io)     // loot = new Loot(...). io: { feed(t), toast(t, ms), name(id), can() → حي والماتش شغّال، aim: DROPS.aim، cone: DROPS.cone }. بيسمع drop/open/taken للأحداث والـtoast
lootUI.frame(now)         // كل فريم في الماتش: بيقرا loot.d وloot.running وloot.heading() من غير view() ومن غير objects جديدة. بيكتب transform/opacity، والكلام لما يتغيّر بس. وهو كمان اللي بينده loot.hold(on) من التثبيت بالعلامة
lootUI.duck(ms)           // البانر الكبير طالع: الكبسولة تستخبى المدة دي. Infinity = لحد duck(0). main.js بينده من banner()
lootUI.clear()            // آخر الماتش أو الخروج: كله بيختفي والحالة بتتصفّر
```
**ids:** `#lt` الكبسولة جوه `#top` تحت `#pill` (بدل `#sub`)، و`data-s` = `walk|here|open|end|pw`، و`data-t` الندرة. جواها `.lt-ar` السهم (بيلف بـ`dir`)، `.lt-n` الخطوات، `.lt-t`، `.lt-k`، و`.lt-bar` شريط الفتح أو القوة. `#lt-go` زرار «استمر هنا: افتح» (44px) بيظهر بدل الكلام لما مفيش بوصلة ووصلت: `pointerdown` = `hold(true)`، والرفع = `hold(false)`. الكلاسات: `show`، `duck`، `lost` (برّه 35°)، `nodir`، `btn`، `first`. **مش `on`**: بياخد لون `.glass.on`. شريط الزمايل (`#bear.on`) بيصغّرها لـ22px وبينزّلها تحته.
**اللوبي:** في ورقة القواعد، بعد مفاتيح `[data-r]` (وفيهم `data-r=loot` «الإنزال»، مقفول افتراضيًا)، فيه `.lb-area` (`role=radiogroup`) بـ3 زراير `[data-a=room|flat|open]` بتبعت `rules {area}`، والمختار من `room.area`. بيبان بس لما `rules.loot === true`.

**اللاعب في القوايم:** `{ id, slot, name, hp, sh, kills, deaths, alive, team, gun, kit, helm, ready, away, rec }`. عند العميل `room.list` بتزوّد `sigs` من اللي وصله.

**الدرع:** `sh` بيبدأ من `VESTS[kit.vest].sh` (25 أو 50 أو 75) مع كل رجوع، والضرر منه الأول. سلسلة 5 بتملاه للرقم ده من تاني. مفيش تجهيز من غير سترة.

**السترة والسلاح:** `suit()` في main.js بتلبّس اللي الحَكَم بعته مع البداية وكل رجوع: `gun.kit({ ads, sway })` بأرقام `VESTS`، والزوم بيمشي بـ`gun.adsRate`. التدريب والمعمل 1 و1.

## 8. الرابط والتطبيق: كود واحد
الأساس تطبيق موبايل للمتاجر (Capacitor)، ونفس ملفات الويب بالظبط بتشتغل من الرابط بنفس الجودة.
- **مفيش نسختين.** أي فرق بين المتصفح والتطبيق يعدّي من `js/platform.js` بس (ملف المدير). ممنوع `window.Capacitor` في أي ملف تاني.
- أي ميزة لازم تشتغل في الاتنين. حاجة في التطبيق بس = إضافة فوق الأساس، والرابط يفضل كامل من غيرها.
- التطبيق بيفتح الملفات من جوه الموبايل: كل حاجة جوه المستودع، مسارات نسبية، ومفيش اعتماد على `location.origin` ولا على سيرفر بتاعنا. روابط الدعوة تستخدم عنوان الموقع المنشور مش `location.href`.
- عناوين الصفحة جوه التطبيق: `https://localhost` على Android و`capacitor://localhost` على iPhone.
```js
import { platform } from './platform.js';
platform.app              // true جوه التطبيق
platform.os               // 'ios' | 'android' | 'web'
platform.lockLandscape()  // Promise<bool>
platform.unlockOrientation()
platform.buzz(ms | [ms, سكوت, ms])
platform.keepAwake(bool)
```
كلها مابترميش error، وبترجع `false` لو مش متاحة.
