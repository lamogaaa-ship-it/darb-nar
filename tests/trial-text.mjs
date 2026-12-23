// نص «انسخ» ولوحة التجربة من غير متصفح: الخصوصية (مفيش اسم لاعب في النص ولا في التحميل من التخزين)، والنتيجة صح/غلط لكل حالة حسب المفروض.   node tests/trial-text.mjs
const mem = {}; globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const { load, buildText, grade, mistakes, pending, minWrong, safeLine, keyNames, mayOn, cameraLine, camReadText, CASES, TOTAL } = await import('../js/ui/trial.js');
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', m); };
const r = (o = {}) => ({ n: 10, ok: 0, no: 10, why: { none: 10 }, who: {}, ds: 0, dn: 0, last: '', m: 'duel/private', runs: 1, ans: null, wrong: 0, at: 1, ...o });
// تخزين فيه أسماء لاعبين حقيقية (من نسخة قديمة أو اتعدّل بإيد): load() لازم يشيلها
mem['dn.next.trial'] = JSON.stringify({ v: 1, cur: { id: 'face', n: 3, ok: 2, no: 1, why: {}, who: { 'سلمى': 2, 'كريم الأسطى': 1 }, last: 'اتحسبت على سلمى' }, cases: { face: r({ ok: 9, no: 1, who: { 'سلمى': 6, 'لاعب أ': 3, 'الراس': 1 }, last: 'اتحسبت على كريم' }) } });
const D = load(); const t = buildText(D, { version: '0.9.3', at: 'x' });
ok(!/سلمى|كريم|الأسطى/.test(JSON.stringify(D)) && !/سلمى|كريم|الأسطى/.test(t), 'أسماء اللاعبين الحقيقية اتشالت من التخزين والنص');
D.cur = null; const t1 = buildText(D, {}); ok(/اتحسبت على: .*لاعب أ 3/.test(t1) && /الراس 1/.test(t1), 'التسميات المحلية «لاعب أ» والأجزاء فضلت');
// النتيجة حسب المفروض
const C = Object.fromEntries(CASES.map(c => [c.id, c]));
ok(grade(C.idle, r({ ok: 7, no: 3 })) === 'غلط 7 (اتحسبت على حد مش بيلعب) · صح 3' && mistakes(C.idle, r({ ok: 7 })) === 7, 'idle: أي طلقة اتحسبت = غلط، من غير سؤال');
ok(mistakes(C.idle, r({ ok: 0 })) === 0 && !C.idle.ask, 'idle من غير سؤال وصفر غلط لما ماتحسبش حاجة');
ok(/على الباين اتحسبت 3، على الساتر 2 \(المفروض صفر\)/.test(grade(C.half, r({ ok: 5, ans: 'set', wrong: 2 }))) && grade(C.half, r({ ok: 5 })) === 'مستنية إجابة', 'half: الباين والساتر منفصلين');
ok(grade(C.twin, r({ ok: 8, ans: 'bad', wrong: 2 })) === 'غلط 2 من 8 اتحسبوا' && grade(C.twin, r({ ok: 8, ans: 'ok' })) === 'غلط 0 من 8 اتحسبوا', 'twin: غلط على التاني مش «اتحسبت»');
const D2 = { cur: null, cases: { idle: r({ ok: 7, no: 3 }), twin: r({ ok: 4, ans: 'bad', wrong: 1 }), half: r({ ok: 6, ans: 'set', wrong: 0 }), face: r({ ok: 9, no: 1 }) } };
const t2 = buildText(D2, {}); ok(/الخلاصة: 4 من 8 حالات خلصت، فيها غلط في 2 حالة/.test(t2) && !/اتحسبت من \d+ طلقة/.test(t2), 'الخلاصة: عدد الحالات اللي فيها غلط، من غير رقم إجمالي بيخلط الحالات');
ok(/6 حد مش بيلعب.*النتيجة: غلط 7/.test(t2) && /5 اتنين لابسين.*النتيجة: غلط 1 من 4 اتحسبوا/.test(t2) && /4 واقف ورا.*على الساتر 0/.test(t2) && /1 وش بس ✓.*النتيجة: صح 9 من 10/.test(t2), 'سطر كل حالة فيه «النتيجة»');
ok(t2.split('\n').length === 5 + 8 + 1 && !/<|data:|blob:/.test(t2), 'النص مضغوط وأرقام ونص بس');
// سطر الحدّة بعد العين، والحَكَم في الآخر، وقراية الكاميرا
{ const L = buildText({ v: 1, cur: null, cases: {} }, { sharptest: 'الحدّة: ثابت 0.0123', referee: 'خانة 1: 3\nخانة 2: 4' }).split('\n'); ok(L[5] === 'الحدّة: ثابت 0.0123' && L.at(-3) === 'الحَكَم:' && L.at(-1) === 'خانة 2: 4', 'سطر الحدّة بعد العين وسطور الحَكَم في الآخر'); }
ok(camReadText(() => ({ expo: 8.3, ageMs: 120, fps: { avg: 58 } })) === 'expo 8.3، ageMs 120، fps avg 58' && camReadText(() => 'تعريض 8 مللي') === 'تعريض 8 مللي' && camReadText(() => { throw new Error('x'); }) === '' && camReadText(undefined) === '', 'camReadText: كائن، نص، رمي، وغيابها');
{ const fake = { cam: { v: { videoWidth: 1920, videoHeight: 1080, srcObject: { getVideoTracks: () => [{ getSettings: () => ({ width: 1920, height: 1080, frameRate: 60, exposureTime: 83.3, iso: 400 }) }] } } } }, line = cameraLine(fake, { n: 5, avg: 58.2, min: 41 });
  ok(/1920x1080، 58 فريم\/ث فعلي \(أقل 41\)، المتصفح قال 60، تعريض خام 83\.3 \(لقطة من فتح الكاميرا\)، iso 400 \(لقطة من فتح الكاميرا\)/.test(line), 'سطر الكاميرا: تعريض getSettings موصوف «لقطة من فتح الكاميرا» (' + line + ')'); }
// ---------- فلتر النص الخارجي (safeLine) بنصوص عدائية ----------
const HEX = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';
const HOST = [`FaceTime HD Camera (Built-in) تعريض 8.3`, `Back Camera fps 58`, `deviceId ${HEX} fps 30`, `<script>alert(1)</script> حدّة 0.02`, `اسم اللاعب سلمى عبدالله حدّة 0.02`, `id=${Buffer.from('player-1234567890-abcdef').toString('base64')} حدّة 0.02`, 'x'.repeat(40) + ' ok 5', 'سطر ' + 'ي'.repeat(500)];
const BAN = ['سلمى عبدالله'];
for (const h of HOST) { const o = safeLine(h, BAN); ok(o.length <= 320 && !/camera|Camera|FaceTime|script|alert|[0-9a-f]{16,}|سلمى|Zm9|player-1234/.test(o) && /^[\u0600-\u06FFA-Za-z0-9 .,:/×%°()+\-=|·\n]*$/.test(o), 'safeLine: ' + JSON.stringify(h.slice(0, 40)) + ' ← ' + JSON.stringify(o.slice(0, 50))); }
ok(safeLine('exp 8 fps 58 ' + HEX + ' Back Camera') === 'exp 8 fps 58', 'safeLine: اسم الكاميرا والمعرّف بيتشالوا والأرقام اللي جنبهم لأ');
ok(safeLine('الحدّة: ثابت 0.0123 × 5% (20°)') === 'الحدّة: ثابت 0.0123 × 5% (20°)', 'safeLine: النص السليم (عربي وأرقام ورموز مسموحة) مابيتغيّرش');
// camRead ككائن: اسم الكاميرا وdeviceId والنص الطويل بيتساب، والأرقام بتفضل
{ const o = camReadText(() => ({ label: 'FaceTime HD Camera (Built-in)', deviceId: HEX, exp: 8.3, mode: 'manual', who: 'سلمى عبدالله وصحابها', fps: { avg: 58, min: 41 } }), BAN);
  ok(/exp 8\.3/.test(o) && /mode manual/.test(o) && /avg/.test(o) && !/FaceTime|[0-9a-f]{16,}|سلمى|label|deviceId/.test(o), 'camReadText: كائن فيه اسم كاميرا وdeviceId واسم لاعب: الأرقام بس (' + o + ')'); }
ok(!/FaceTime|[0-9a-f]{16,}/.test(camReadText(() => `Back Camera ${HEX} exp 8`)) && camReadText(() => 'exp 8') === 'exp 8', 'camReadText: نص جاهز بيتفلتر');
// buildText بيفلتر سطر الحدّة والحَكَم، والسطور ماتتجاوزش 8
{ const T = buildText({ v: 1, cur: null, cases: {} }, { sharptest: HOST[0] + ' ' + HOST[3], referee: HOST.join('\n'), ban: BAN }); ok(!/Camera|FaceTime|script|[0-9a-f]{16,}|سلمى/.test(T) && /الحَكَم:/.test(T), 'buildText: سطر الحدّة والحَكَم من غير الحساس'); }
// load(): اسم قديم + سطر حدّة عدائي في التخزين = اتشال (والتخزين بيتنضّف في mountTrial: اختبار المتصفح)
// الحالات: لاعب أ + لاعب ب في twin = غلط بالحد الأدنى حتى لو «كله صح»؛ cover/off؛ المستنية
ok(minWrong(r({ ok: 8, who: { 'لاعب أ': 6, 'لاعب ب': 2 } })) === 2 && minWrong(r({ ok: 8, who: { 'لاعب أ': 8 } })) === 0 && minWrong(r({ ok: 8, who: { 'الراس': 8 } })) === 0, 'minWrong: كل اللي برّه أكبر مجموعة لاعب');
ok(/غلط 2 من 8/.test(grade(C.twin, r({ ok: 8, ans: 'ok', who: { 'لاعب أ': 6, 'لاعب ب': 2 } }))) && mistakes(C.twin, r({ ok: 8, ans: 'ok', who: { 'لاعب أ': 6, 'لاعب ب': 2 } })) === 2, 'twin: «كله صح» مع لاعبين اتحسبت عليهم = غلط 2 على الأقل تلقائي');
ok(pending(C.twin, r({ ok: 8 })) && !pending(C.twin, r({ ok: 8, who: { 'لاعب أ': 5, 'لاعب ب': 3 } })) && !pending(C.twin, r({ ok: 8, ans: 'ok' })) && pending(C.half, r({ ok: 5 })) && pending(C.spin, r({ ok: 5 })) && !pending(C.face, r({ ok: 5 })), 'pending: بتتعدّ بس الحالات المستنية إجابة فعلًا');
{ const T = buildText({ cur: null, cases: { half: r({ ok: 5 }), spin: r({ ok: 4 }), twin: r({ ok: 8, ans: 'ok', who: { 'لاعب أ': 6, 'لاعب ب': 2 } }) } }, {}); ok(/فيها غلط في 1 حالة، ومستنية إجابة 2/.test(T), 'الخلاصة: «مستنية إجابة 2» مش «0 غلط»'); }
ok(/على جسمه 3، اتحسبت وهي مش عليه 2 \(المفروض صفر\)/.test(grade(C.spin, r({ ok: 5, ans: 'set', wrong: 2 }))) && C.spin.ask === 'off' && /واللي جنبه لأ/.test(C.spin.how) && !/لو العلامة/.test(C.spin.how), 'الحالة 7: «اللي على جسمه تتحسب واللي جنبه لأ» وسؤال «وهي مش عليه»');
{ const { NEXT_EYE, NEXT_CAM } = await import('../js/next.js'), { EYE_TRY } = await import('../js/eye/flags.js'), names = keyNames(), allowE = new Set([...NEXT_EYE, ...EYE_TRY]), allowC = new Set(NEXT_CAM);
  ok(names.every(n => n.startsWith('eye.') ? allowE.has(n.slice(4)) : allowC.has(n.slice(4))) && !names.some(n => /\.(face|hand|big|tri|tex|two|cover|lum|beam|sense|place|pixel|expo)$/.test(n)), 'المفاتيح المعروضة من NEXT_EYE ∪ EYE_TRY وNEXT_CAM بس (' + names.length + ')');
  ok(EYE_TRY.every(k => names.includes('eye.' + k)) && NEXT_CAM.every(k => names.includes('cam.' + k)), 'وكلهم موجودين: أي مفتاح NEXT يدخله بيظهر لوحده');
  ok(mayOn('eye.who', false) === false && mayOn('eye.alike', false) === false && mayOn('eye.wear', false) === false && mayOn('eye.who', true) === true && mayOn('eye.aim', false) === true, 'who وalike وwear: مايتفتحوش من اللوحة لو مش مفتوحين في الكود'); }
console.log(bad ? 'FAIL ' + bad : 'OK   trial-text'); process.exit(bad ? 1 : 0);
