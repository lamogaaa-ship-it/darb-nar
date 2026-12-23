// اختبار صغير: لخبطة الروستر في whostatic (tests/who/mix.js). الهدف مش دايمًا الأول، والترتيب ثابت لنفس الطلقة، ومفيش حد بيضيع.
import { mixIds } from './who/mix.js';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const ids = ['P', 'a', 'b', 'c'], first = {}, N = 400;
for (let i = 0; i < N; i++) { const L = mixIds(ids, 'P', 'f' + i, 'full', 'same', 4, 'private'); first[L[0]] = (first[L[0]] || 0) + 1; if ([...L].sort().join() !== [...ids].sort().join()) ok(false, 'ضاع حد'); }
ok(first.P < N * .4 && first.P > N * .1, `الهدف أول واحد في ${first.P} من ${N} (متوقع حوالي ${N / 4})`);
ok(Object.keys(first).length === 4, 'كل واحد بيطلع أول واحد مرة على الأقل');
ok(mixIds(ids, 'P', 'f1', 'full', 'same', 4, 'private').join() === mixIds(ids, 'P', 'f1', 'full', 'same', 4, 'private').join(), 'نفس الطلقة نفس الترتيب');
ok(ids.join() === 'P,a,b,c', 'المدخل ماتغيّرش');
console.log(bad ? `فشل ${bad}` : 'خلص'); process.exit(bad ? 1 : 0);
