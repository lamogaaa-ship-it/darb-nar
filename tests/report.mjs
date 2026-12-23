// تقرير الضرب (js/eye/report.js): العدّ والأسباب ومطابقة مفاتيح الواجهة. من غير متصفح، أرقام بس.
import { readFileSync } from 'node:fs';
import { Report, KNOWN } from '../js/eye/report.js';
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', m); };
const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

// 1. مفاتيح الأسباب هي نفسها WHY في shotreport.js بالظبط
const ui = /const WHY = \{([^}]*)\}/.exec(src('js/ui/shotreport.js'))[1].match(/(\w+):/g).map(k => k.slice(0, -1));
ok(JSON.stringify([...ui].sort()) === JSON.stringify([...KNOWN].sort()), `مفاتيح الأسباب = WHY في الواجهة (${ui.join(' ')})`);

// 2. العدّ: ماتش صغير بكل الحالات اللي main.js بيبعتها
const foe = { id: 'b' }, r = new Report({ debug: true }), t = 1000;
const shots = [
  [{ who: foe, zone: 'head', hits: 1, dist: 3.21, status: 'enemy', lock: 'look' }, null],
  [{ who: foe, zone: 'body', hits: 1, dist: 4, status: 'enemy', lock: 'place' }, null],
  [{ who: foe, zone: 'body', hits: 3, dist: 4, status: 'enemy', cue: true }, null],
  [{ who: foe, zone: 'limb', hits: 1, dist: 5, status: 'enemy' }, null],
  [{ who: foe, zone: 'head', part: 'phone', hits: 1, dist: 2, status: 'enemy' }, null],
  [null, 'near'], [null, 'near'],
  [null, 'none'], [null, 'blind'], [null, 'blind'],
  [{ status: 'ally', zone: 'body', hits: 1, dist: 3 }, 'ally'],
  [{ status: 'stranger', zone: 'body', hits: 1, dist: 3 }, 'stranger'],
  [{ status: 'mirror', zone: 'body', hits: 1, dist: 3 }, 'mirror'],
  [{ status: 'unsure', zone: 'head', hits: 1, dist: 3 }, 'unsure'],
  [{ who: foe, zone: 'body', hits: 1, dist: 3, status: 'enemy' }, 'smoke'],
  [{ who: foe, zone: 'body', hits: 1, dist: 3, status: 'enemy' }, 'away'],
  [{ status: 'none', zone: 'body', hits: 1, dist: 3 }, 'unscanned'],
  [{ status: 'down', zone: 'body', hits: 1, dist: 3 }, 'down'],
  [null, 'ghost'],
  [{ who: foe, zone: 'body', hits: 1, dist: 3, status: 'enemy' }, 'safe'],   // محمي بعد الرجوع: الـhit بتتبعت والحَكَم بيرفضها
  [null, undefined],   // مفيش سبب ومفيش حد: محسوبة «مفيش حد»
];
shots.forEach(([h, why], i) => r.add(h, why, 'ak', t + i * 100));
const s = r.summary();
ok(s.shots === 21, `الطلقات 21 (${s.shots})`);
ok(s.hits === 5 && s.head === 2 && s.body === 2 && s.limb === 1 && s.phone === 1, `اتحسبت 5: راس 2 (منهم موبايل 1)، جسم 2، أطراف 1 (${s.hits} ${s.head} ${s.body} ${s.limb} ${s.phone})`);
ok(s.near === 2, `قريبة 2 (${s.near})`);
ok(JSON.stringify(s.why) === JSON.stringify({ none: 2, blind: 2, ally: 1, stranger: 1, mirror: 1, unsure: 1, smoke: 1, away: 1, unscanned: 1, down: 1, ghost: 1, safe: 1 }), 'الأسباب المعروفة: ' + JSON.stringify(s.why));
{ const R = new Report({ debug: false }); R.add(null, 'zzz'); R.add(null, 'ghost'); const t = R.summary(); ok(JSON.stringify(s.other) === '{}' && JSON.stringify(t.other) === JSON.stringify({ zzz: 1 }) && JSON.stringify(t.why) === JSON.stringify({ ghost: 1 }), 'سبب مالوش كلام في الواجهة بيروح other بس: ' + JSON.stringify([s.other, t.other, t.why])); }
ok(Object.keys(s.why).every(k => KNOWN.includes(k)), 'why مافيهاش غير مفاتيح الواجهة');
const sum = s.hits + s.near + Object.values(s.why).reduce((a, b) => a + b, 0) + Object.values(s.other).reduce((a, b) => a + b, 0);
ok(sum === s.shots, `كل طلقة اتعدّت مرة واحدة (${sum} = ${s.shots})`);
ok(s.lock.look === 1 && s.lock.place === 1, 'نوع القفل: ' + JSON.stringify(s.lock));
ok(s.text[0] === 'ضربت 21 طلقة، اتحسب منهم 5 (24%)' && s.text.length === 3, 'السطور: ' + s.text.join(' | '));

// 3. الواجهة بتقرا الملخص زي ما هو (tidy من shotreport.js من غير متصفح)
try {
  globalThis.document ??= { getElementById: () => null, createElement: () => ({}) };
  const { tidy, asText } = await import('../js/ui/shotreport.js'), v = tidy(s);
  ok(v && v.shots === 21 && v.hits === 5 && v.pct === 24 && v.near === 2 && v.inside, 'tidy: 21 طلقة، 5 اتحسبت، 24%، الموبايل جوه الراس');
  const txt = asText(v); ok(!/\b(away|unscanned|down|ghost|null|undefined|NaN)\b/.test(txt), 'النص المنسوخ مافيهوش مفاتيح إنجليزي:\n' + txt);
} catch (e) { ok(false, 'tidy من shotreport.js: ' + e.message); }

// 4. المسجّل: أرقام بس، ومفيش غير في ?debug
const d = r.dump(), j = JSON.stringify(d);
ok(d.shots.length === 21 && d.shots[20].t - d.shots[0].t === 2000 && d.shots[0].dist === 3.2, `المسجّل: 21 طلقة بالوقت والمسافة (${d.shots.length})`);
ok(d.shots.every(x => Object.values(x).every(v => v === null || typeof v === 'number' || typeof v === 'string' && v.length < 16)), 'كل خانة رقم أو كلمة قصيرة: مفيش صور ولا بصمات');
ok(!/sig|bmp|data:|image|pixels|mask/.test(j), 'مفيش بصمة ولا صورة في الملف');
ok(d.shots[2].cue === 1 && d.shots[4].part === 'phone' && d.shots[8].why === 'blind', 'القصّة والموبايل و«العين مش شايفة» متسجّلين');
const plain = new Report(); plain.add(shots[0][0], null, 'ak', 0); ok(plain.log === null && plain.dump().shots.length === 0 && plain.button({}) === null, 'من غير ?debug: مفيش تسجيل لكل طلقة ولا زرار');

// 5. بيتمسح
r.clear(); const z = r.summary(); ok(z.shots === 0 && !Object.keys(z.why).length && r.log.length === 0, 'clear بيصفّر الأرقام والمسجّل');

// 6. التكلفة: عدّاد بس
{ const q = new Report(), h = shots[0][0], n = 200000, a = performance.now(); for (let i = 0; i < n; i++) q.add(h, i % 3 ? null : 'near'); const us = (performance.now() - a) / n * 1000; ok(us < 5, `add: ${us.toFixed(2)} ميكرو ثانية للطلقة من غير ?debug`); }
{ const q = new Report({ debug: true }), h = shots[0][0], n = 4000, a = performance.now(); for (let i = 0; i < n; i++) q.add(h, null, 'ak', i); const us = (performance.now() - a) / n * 1000; q.add(h, null); ok(q.log.length === 4000, `مع ?debug: ${us.toFixed(2)} ميكرو ثانية للطلقة، والمسجّل واقف عند 4000 (${(JSON.stringify(q.dump()).length / 1024).toFixed(0)}KB)`); }

// 7. main.js: report متعرّف، وبيتمسح أول الماتش وآخره، والسبب واحد للعلامة والتقرير
const m = src('js/main.js');
ok(/import\('\.\/eye\/report\.js'\)/.test(m) && /report = r;/.test(m) && /\[a, t\] of early\.q\.splice\(0\)\) r\.add\(\.\.\.a, t\)/.test(m), 'main.js بيجيب report مع الغرفة (roomKit)، واللي اتضرب قبلها بيتعاد عليه');
ok(/m\.t === 'start'\) \{[^}]*report\.clear\(\)/.test(m) && /report\.button\([^;]*;\s*report\.clear\(\)/.test(m), 'بيتمسح أول الماتش وبعد ما التقرير يظهر');
ok(!/typeof report === 'undefined'/.test(m), 'مفيش typeof report تاني');
ok((m.match(/report\.add\(/g) || []).length === 1, 'report.add في مكان واحد (حكم الطلقة)');
ok(!/report\.[a-z]+\([^)]*\b(sig|bmp|people)\b/.test(m), 'main.js مابيبعتش بصمات ولا صور للتقرير');

// 8. الحَكَم قبل كام: st بتاعي من end (عرض بس، الدم والقتل عند الحَكَم)
{ const q = new Report({ debug: true }); for (let i = 0; i < 10; i++) q.add(i < 6 ? shots[0][0] : null, i < 6 ? null : 'ghost', 'ak', i);
  ok(q.summary().ref === null && !q.summary().text.some(t => t.startsWith('الحَكَم')), 'قبل end: مفيش سطر حَكَم');
  const J = q.judge({ shots: 9, hits: 4, heads: 1, dmg: 80 }), S = q.summary(), D = q.dump();
  ok(J.hits === 4 && J.shots === 9 && S.ref.hits === 4 && S.text.includes('الحَكَم قبل 4 من 10'), 'الحَكَم قبل 4 من 10: ' + S.text.join(' | '));
  ok(D.summary.ref.hits === 4 && D.summary.ref.shots === 9, 'في الـJSON: ' + JSON.stringify(D.summary.ref));
  ok(q.judge({ shots: 50, hits: 40 }).hits === 10, 'الحَكَم مايعدّيش طلقاتي (40 → 10)');
  ok([null, undefined, 7, 'x', [], { shots: 9 }, { shots: 9, hits: -1 }, { shots: 9, hits: 2.5 }, { shots: 9, hits: '4' }, { shots: 9, hits: 1e9 }].every(v => q.judge(v) === null && q.summary().ref === null), 'st باظ: مفيش ref');
  q.judge({ shots: 9, hits: 4 }); q.clear(); ok(q.summary().ref === null, 'clear بيمسح ref');
  try { const { tidy, asText } = await import('../js/ui/shotreport.js'); const v = tidy({ ...S, why: {} }), t = asText(v), u = tidy({ ...S, ref: { hits: 99 } }), z = tidy({ ...S, ref: { hits: -3 } });
    ok(v.ref === 4 && (t.match(/الحَكَم قبل 4 من 10/g) || []).length === 1, 'الواجهة: سطر الحَكَم مرة واحدة في المنسوخ:\n' + t);
    ok(u.ref === 10 && z.ref === null && tidy({ shots: 3, hits: 1 }).ref === null, 'tidy: ref بيتقص على الطلقات، والسالب والناقص null'); } catch (e) { ok(false, 'tidy مع ref: ' + e.message); }
  { const R = new Report(); for (let i = 0; i < 10; i++) R.add(shots[0][0], null); R.judge({ shots: 10, hits: 3, deny: { down: 4, safe: 2, fast: 1, zz: 5, gun: -1 } }); const S2 = R.summary(), D2 = R.dump(); const { tidy, asText } = await import('../js/ui/shotreport.js'), v = tidy({ ...S2, why: {} }), t = asText(v);
    ok(S2.text.includes('رفض: واقع 4، محمي 2، سريع 1') && S2.text.indexOf('رفض: واقع 4، محمي 2، سريع 1') === S2.text.indexOf('الحَكَم قبل 3 من 10') + 1, 'سطر الرفض تحت سطر الحَكَم: ' + S2.text.join(' | '));
    ok(JSON.stringify(D2.summary.ref.deny) === '{"down":4,"safe":2,"fast":1}', 'الرفض في الـJSON بالمفاتيح المعروفة بس: ' + JSON.stringify(D2.summary.ref.deny));
    ok(v.deny === 'رفض: واقع 4، محمي 2، سريع 1' && (t.match(/رفض:/g) || []).length === 1 && !/\b(down|safe|fast|zz)\b/.test(t), 'الواجهة: سطر الرفض مرة واحدة ومن غير مفاتيح إنجليزي:\n' + t);
    R.judge({ shots: 10, hits: 3 }); ok(!R.summary().text.some(x => x.startsWith('رفض:')), 'مفيش رفض: مفيش سطر'); }
  ok(/WHY = \{[^}]*safe: 'محمي'/.test(src('js/ui/reticle.js')) && /off === 'safe'\) reticle\.why\('safe'\)/.test(src('js/main.js')), 'العلامة: «محمي» من reticle.why بنفس مسار smoke وaway');
  ok(/report\.judge\(m\.players[^;]*\.st\);\s*shotReport\.show\(report\.summary\(\)/.test(src('js/main.js')), 'main.js: judge قبل ما التقرير يظهر'); }

console.log(bad ? `FAIL ${bad}` : 'OK   الكل'); process.exit(bad ? 1 : 0);
