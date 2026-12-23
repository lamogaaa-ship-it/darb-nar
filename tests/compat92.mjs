// توافق الاتجاهين مع 0.9.2 (2a7ff72) بالكود الحقيقي من git: حَكَم جديد وضيف قديم، وحَكَم قديم وضيف جديد. PROTO ثابت 6، والحقول الجديدة (mid وغيرها) اختيارية.
// من غير git أو من غير الـcommit: SKIP. node tests/compat92.mjs
import { Room, PROTO } from '../js/net.js';
import { install, wait, until } from './netmock.mjs';
install();
let bad = 0; const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const OLD = '2a7ff72'; let dir = null;
try { const { execSync } = await import('node:child_process'), { mkdtempSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path'); dir = mkdtempSync(join(tmpdir(), 'dn092-')); execSync(`git archive ${OLD} js vendor | tar x -C ${dir}`, { cwd: new URL('..', import.meta.url).pathname, stdio: 'pipe' }); } catch { dir = null; }
if (!dir) { console.log('SKIP 0.9.2 من git: مش متاح هنا'); process.exit(0); }
const O = await import(dir + '/js/net.js'); check('نفس PROTO', O.PROTO === PROTO && PROTO === 6, [O.PROTO, PROTO]);
const mk = (C, ev) => { const r = new C.Room(m => ev.push(m)); r.ev = ev; return r; }, has = (ev, t) => ev.filter(m => m.t === t), live = [];
const blockDial = g => { let block = true; const od = g.dial.bind(g); g.dial = (hi, ms) => block ? new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 200)) : od(hi, ms); return () => { block = false; }; };
const down = () => { for (const r of live.splice(0)) try { r.close(); } catch { } };
const play = async (h, gs) => { h.begin(); await until(() => gs.every(g => g.phase === 'play'), 5000); };

// 1) حَكَم جديد + ضيف 0.9.2 + ضيف جديد: ماتش كامل، قطع ورجوع لماتش تاني. الضيف القديم بيتجاهل mid وrejoin: مفيش رسالة اتشالت ولا lost
{ const hev = [], h = mk({ Room }, hev), code = await h.host('حكم'); const oev = [], nev = [], og = mk(O, oev), ng = mk({ Room }, nev); live.push(h, og, ng);
  await og.join(code, 'قديم'); await ng.join(code, 'جديد'); await until(() => og.list?.length === 3 && ng.list?.length === 3, 5000);
  check('لوبي: الجديد عارف mid، والقديم دخل ومفيش رسالة اتشالت', ng.mid === 0 && og.bad === undefined && og.list.length === 3, [ng.mid, og.bad]);
  await play(h, [og, ng]); check('start بـmid: الاتنين في play، القديم bad=0', ng.mid === 1 && og.bad === undefined && has(oev, 'start').length === 1 && has(nev, 'start').length === 1, [ng.mid, og.bad]);
  const go = blockDial(og), goN = blockDial(ng); og.up.close(); ng.up.close(); await wait(1500); h.end(); await wait(100); h.begin(); await wait(100); go(); goN();
  await until(() => has(oev, 'sync').length === 1 && has(nev, 'start').length === 2, 15000);
  const so = has(oev, 'sync')[0], sn = has(nev, 'start')[1];
  check('القديم رجع لماتش تاني: sync عادية (phase play)، bad=0، مفيش lost', so?.phase === 'play' && og.bad === undefined && !has(oev, 'lost').length && og.phase === 'play', [so?.phase, og.bad]);
  check('الجديد في نفس الظرف: start بـrejoin والماتش 2', sn?.rejoin === true && ng.mid === 2 && has(nev, 'sync').length === 0, [ng.mid, sn?.rejoin]);
  h.end(); await wait(300); check('end الأخيرة وصلت للاتنين (الأولى فاتتهم وهما قاطعين)', has(oev, 'end').length === 1 && has(nev, 'end').length === 1 && !h.bad, [has(oev, 'end').length, has(nev, 'end').length]); down(); }

// 2) حَكَم 0.9.2 + ضيف جديد: مفيش mid ولا rejoin، والـsync بتعدّي عادية
{ const hev = [], h = mk(O, hev), code = await h.host('حكم'); const nev = [], g2ev = [], ng = mk({ Room }, nev), g2 = mk({ Room }, g2ev); live.push(h, ng, g2);
  await ng.join(code, 'جديد'); await g2.join(code, 'تاني'); await until(() => ng.list?.length === 3, 5000);
  h.begin(); await until(() => ng.phase === 'play' && g2.phase === 'play', 5000);
  const go = blockDial(ng); ng.up.close(); await wait(1200); go(); await until(() => has(nev, 'sync').length === 1, 15000); const s = has(nev, 'sync')[0];
  check('حَكَم قديم: الضيف الجديد بيرجع بـsync عادية من غير mid ولا rejoin، ومفيش bad ولا lost', s?.phase === 'play' && s.mid === undefined && s.rejoin === undefined && ng.mid === undefined && !ng.bad && !has(nev, 'lost').length && !has(nev, 'start').slice(1).length, [s?.mid, ng.mid, ng.bad]);
  h.end(); await wait(300); check('end وصلت', has(nev, 'end').length === 1 && ng.phase === 'lobby'); down(); }
// 3) فرق: لاعب جديد خرج بـbye ومعاه قتلات: ضيف 0.9.2 مجموع الفريق عنده ثابت (الخارج فاضل في قايمته بنقطه) وشاشة النتيجة عنده فيها نقط الفريق كاملة
{ const hev = [], h = mk({ Room }, hev), code = await h.host('حكم'); const oev = [], xev = [], zev = [], og = mk(O, oev), xg = mk({ Room }, xev), zg = mk({ Room }, zev); live.push(h, og, xg, zg);
  await og.join(code, 'قديم'); await xg.join(code, 'خارج'); await zg.join(code, 'باقي'); await until(() => og.list?.length === 4, 5000);
  h.send({ t: 'mode', mode: 'teams' }); await wait(200); const L = Object.values(h.players); L.forEach((p, i) => { p.team = i % 2; }); await play(h, [og, xg, zg]);
  const X = h.players[xg.id], mate = L.find(p => p.team === X.team && p !== X), sum = (l, t) => l.filter(p => p.team === t).reduce((a, p) => a + p.kills, 0); X.kills = 4; mate.kills = 1; h.lobby(); await wait(150);
  const before = sum(og.list, X.team); xg.close(); await until(() => X.out, 3000); await wait(150);
  check('0.9.2 شايف مجموع الفريق ثابت بعد خروج زميل بنقط، من غير left ولا bad', before === 5 && sum(og.list, X.team) === 5 && !has(oev, 'left').some(m => m.id === xg.id) && !og.bad, [before, sum(og.list, X.team)]);
  h.end(); await wait(300); const e = has(oev, 'end')[0]; check('وشاشة نتيجته (end) فيها نقط الخارج، وبعدها لوبي من غيره', sum(e.players, X.team) === 5 && og.list.length === 3 && !og.bad && !has(oev, 'lost').length, [sum(e.players, X.team), og.list.length]); down(); }
// 4) خرج في العدّ وفضل فريق واحد (abort): ضيف 0.9.2 بيشوف end عادية (زي ما كان) من غير ما يقع، والجديد بيشوف abort
{ const hev = [], h = mk({ Room }, hev), code = await h.host('حكم'); const oev = [], xev = [], og = mk(O, oev), xg = mk({ Room }, xev); live.push(h, og, xg);
  await og.join(code, 'قديم'); await xg.join(code, 'خارج'); await until(() => og.list?.length === 3, 5000);
  h.send({ t: 'mode', mode: 'teams' }); await wait(200); Object.values(h.players).forEach(p => { p.team = p.id === xg.id ? 1 : 0; }); h.begin(); await until(() => og.phase === 'play' && xg.phase === 'play', 5000);
  xg.close(); await until(() => has(oev, 'end').length === 1, 3000); const e = has(oev, 'end')[0];
  check('0.9.2 عند abort: end عادية، في اللوبي، من غير bad ولا lost', !!e && og.phase === 'lobby' && !og.bad && !has(oev, 'lost').length && h.phase === 'lobby' && has(hev, 'end')[0]?.abort === 'left', [og.phase, e?.abort]); down(); }
console.log(bad ? `FAIL ${bad}` : 'كله تمام'); process.exit(bad ? 1 : 0);
