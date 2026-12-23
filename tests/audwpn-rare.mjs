// audwpn: أخد السلاح النادر (js/viewmodel/rare.js، اللي main.js takeRare بيستخدمه): المحاولة، وتايمر الإعادة اليتيم. node بس، من غير متصفح.
import { gate, until } from '../js/viewmodel/rare.js';
const bad = [], check = (n, ok, v) => { if (!ok) bad.push(n); console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
// نوم يدوي: بنقرّر إمتى التايمر يصحى
const clock = () => { const q = []; return { sleep: ms => new Promise(r => q.push({ ms, r })), wake: async () => { const t = q.shift(); t?.r(); await new Promise(r => setImmediate(r)); return t?.ms; }, get n() { return q.length; } }; };
const tick = () => new Promise(r => setImmediate(r));
// 1) فشل كل المحاولات: 3 محاولات (0، 8ث، 22ث) ثم fail
{ const c = clock(), live = gate()(() => true); let n = 0, warns = 0; const p = until(async () => (n++, false), live, c.sleep, () => warns++); await tick(); const a = await c.wake(); const b = await c.wake(); const r = await p;
  check('فشل كل المحاولات: fail بعد 3 محاولات وانتظار 8 ثم 22 ثانية', r === 'fail' && n === 3 && a === 8000 && b === 22000 && warns === 2, { r, n, a, b, warns }); }
// 2) نجحت في المحاولة التانية
{ const c = clock(), live = gate()(() => true); let n = 0; const p = until(async () => ++n >= 2, live, c.sleep, () => { }); await tick(); await c.wake(); const r = await p; check('نجحت في التانية: ok من غير انتظار تالت', r === 'ok' && n === 2 && c.n === 0, { r, n }); }
// 3) جاهز من أول مرة
{ const c = clock(), live = gate()(() => true); const r = await until(async () => true, live, c.sleep, () => { }); check('جاهز من أول مرة: ok من غير انتظار', r === 'ok' && c.n === 0, r); }
// 4) الماتش خلص أثناء الانتظار: gone ومن غير محاولة تانية
{ const c = clock(); let alive = true, n = 0; const live = gate()(() => alive); const p = until(async () => (n++, false), live, c.sleep, () => { }); await tick(); alive = false; await c.wake(); const r = await p; check('الماتش خلص/اللاعب وقع أثناء الانتظار: gone ومن غير محاولة تانية', r === 'gone' && n === 1, { r, n }); }
// 5) التايمر اليتيم: نفس السلاح اتاخد تاني في الماتش اللي بعده خلال 30ث (الشروط كلها متحققة للتايمر القديم)
{ const c = clock(), g = gate(), S = { rare: 'm4', mode: 'duel', alive: true }; let n1 = 0, n2 = 0, equips = 0;
  const live1 = g(() => S.rare === 'm4' && S.mode === 'duel' && S.alive); const p1 = until(async () => (n1++, false), live1, c.sleep, () => { }); await tick();
  S.rare = null; S.mode = ''; S.rare = null; S.mode = 'duel'; S.alive = true; S.rare = 'm4'; // ماتش جديد، وأخد نفس السلاح
  const live2 = g(() => S.rare === 'm4' && S.mode === 'duel' && S.alive); const p2 = until(async () => (n2++, true), live2, c.sleep, () => { });
  const r2 = await p2; if (r2 === 'ok') equips++; await c.wake(); const r1 = await p1; if (r1 === 'ok') equips++;
  check('تايمر قديم + أخد جديد لنفس السلاح: القديم gone ومايحاولش تاني', r1 === 'gone' && n1 === 1, { r1, n1 }); check('الجديد بيركّب مرة واحدة بس', r2 === 'ok' && equips === 1, { r2, n2, equips }); }
// 6) gate: استدعاءان، الأول بيبطل
{ const g = gate(), a = g(() => true), b = g(() => true); check('gate: الأحدث بس هو الـlive', !a() && b()); }
console.log(bad.length ? 'FAIL ' + bad.length : 'PASS audwpn-rare'); process.exit(bad.length ? 1 : 0);
