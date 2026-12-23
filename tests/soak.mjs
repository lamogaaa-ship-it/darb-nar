// تحمّل (SHIP 3.8): N ماتش محاكاة كاملين ورا بعض في نفس الصفحة (دويل، كل ضد الكل، فرق، من 2 لـ8 لاعبين)، بلاعبين وهميين عند صاحب الغرفة الحقيقي (نفس net.js والحَكَم).
//   node tests/soak.mjs [url]     N=30 (عدد الماتشات)   GOAL=2 (قتلات تنهي الماتش)   PORT=9411   OUT=ملف json بالقياسات
// النجاح: من غير خطأ كونسول (lib.mjs)، والقواعد الثابتة (invariants.mjs) ماتتكسرش، ومفيش زيادة مستمرة بعد أول 5 ماتشات في: JS heap وخامات وgeometries الرسم وعناصر الـDOM والمستمعين.
// «زيادة مستمرة» = ميل خط المربعات الصغرى على الماتشات 6..N، مقاسًا بنسبة من المتوسط في الماتش الواحد، فوق الحد (LIM). محاكاة على الماك: مش دليل على موبايل حقيقي (ذاكرة iOS غير)
import { open } from './lib.mjs'; import { install, report, final } from './invariants.mjs'; import { PeerServer } from 'peer'; import { writeFileSync } from 'node:fs';
const base = process.argv[2] || 'http://127.0.0.1:8080', N = +(process.env.N || 30), GOAL = +(process.env.GOAL || 2), PORT = +(process.env.PORT || 9411), out = process.env.OUT;
const LIM = { heap: .01, textures: .0, geometries: .0, dom: .005, listeners: .01 };   // حد الميل لكل ماتش كنسبة من المتوسط. خامات وgeometries: صفر (عدد صحيح بيتثبّت)
const PLAN = [['duel', 2], ['ffa', 4], ['teams', 4], ['ffa', 8], ['teams', 6], ['ffa', 3], ['teams', 8], ['ffa', 6], ['duel', 2], ['teams', 5]];
let bad = 0; const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
const sv = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }), { b, c } = await open('chromium', { w: 844, h: 390 }), p = (await c.addInitScript("localStorage.setItem('dn-nick', 'سلمى')"), await c.newPage()); p.setDefaultTimeout(60000);
const cdp = await c.newCDPSession(p); await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable');
const errs = []; p.on('pageerror', e => errs.push(e.message));
try {
  await p.goto(`${base}/?debug&ps=127.0.0.1:${PORT}`); await p.waitForFunction(() => window.__dn?.gun.gun); await p.tap('#go-duel'); await p.tap('#mk'); await p.waitForFunction(() => __dn.room?.code); await install(p);
  const measure = async () => { await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage'); const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value])), d = await cdp.send('Memory.getDOMCounters').catch(() => ({}));
    const g = await p.evaluate(() => { const i = x => x?.info?.memory || {}, a = i(__dn.gun?.r), f = i(__dn.fx?.r); return { textures: (a.textures || 0) + (f.textures || 0), geometries: (a.geometries || 0) + (f.geometries || 0), dom: document.getElementsByTagName('*').length }; });
    return { heap: m.JSHeapUsedSize, listeners: d.jsEventListeners ?? m.JSEventListeners, nodes: d.nodes ?? m.Nodes, ...g }; };
  const rows = [], t00 = Date.now();
  for (let i = 0; i < N; i++) {
    const [mode, n] = PLAN[i % PLAN.length], t0 = Date.now();
    const res = await p.evaluate(async ([mode, n, GOAL]) => {
      const r = __dn.room, wait = (f, ms) => new Promise((ok, no) => { const t = Date.now(), id = setInterval(() => { if (f()) { clearInterval(id); ok(); } else if (Date.now() - t > ms) { clearInterval(id); no(new Error('timeout ' + f)); } }, 100); });
      for (const id of Object.keys(r.players)) if (id !== r.id) r.drop(id);
      r.handle('host', { t: 'mode', mode }); r.warmPick = true; r.rules = { ...r.rules, warm: false };
      for (let k = 1; k < n; k++) { r.add('f' + k, 'لاعب' + k); r.players['f' + k].team = mode === 'teams' ? k % 2 : 0; } if (mode === 'teams') r.players[r.id].team = 0;
      r.handle('host', { t: 'start' }); if (r.phase !== 'play') throw new Error('الماتش ماابتداش ' + mode + n); r.goal = GOAL;
      const ids = Object.keys(r.players), loop = setInterval(() => { if (r.phase !== 'play') return; const L = Object.values(r.players).filter(p => p.alive);
        for (const a of L) { if (a.id === r.id || Math.random() > .5) continue; const f = L.filter(q => q !== a && !r.mates(a, q)); if (!f.length) continue; const q = f[Math.floor(Math.random() * f.length)]; r.handle(a.id, { t: 'hit', target: q.id, w: a.kit.main, dist: 3, part: 'chest', hd: 1 }); } }, 130);
      try { await wait(() => r.phase === 'lobby', 150000); } finally { clearInterval(loop); }
      return { ids: ids.length, kills: Object.values(r.players).reduce((s, p) => s + p.kills, 0) };
    }, [mode, n, GOAL]);
    if (process.env.LEAK) await p.evaluate(() => { for (let k = 0; k < 40; k++) { const d = document.createElement('i'); d.addEventListener('click', () => { }); document.body.appendChild(d); (window.__leak ||= []).push(new Uint8Array(200000)); } });   // اختبار الاختبار: تسريب متعمّد لازم يتمسك (LEAK=1 لازم يفشل)
    const fin = await final(p); await p.waitForTimeout(400); const ag = await p.locator('#again').isVisible().catch(() => false); if (ag) await p.tap('#again'); await p.waitForTimeout(300);
    const m = await measure(); rows.push({ i: i + 1, mode, n, s: +((Date.now() - t0) / 1000).toFixed(1), kills: res.kills, ...m }); console.log('  ماتش', i + 1, mode, n, 'لاعبين،', rows.at(-1).s + 's، قتلات', res.kills, JSON.stringify(m));
  }
  const rep = await report(p); ok(`القواعد الثابتة: ${rep.checks} فحص و${rep.hits} إصابة، من غير عيوب`, rep.bad.length === 0 && rep.hits > 0, rep.bad.slice(0, 6));
  // الميل بعد أول 5
  const slope = k => { const R = rows.slice(5), xs = R.map((_, j) => j), ys = R.map(r => r[k]), mx = xs.reduce((a, x) => a + x, 0) / xs.length, my = ys.reduce((a, y) => a + y, 0) / ys.length, den = xs.reduce((a, x) => a + (x - mx) ** 2, 0) || 1; return { per: xs.reduce((a, x, j) => a + (x - mx) * (ys[j] - my), 0) / den, mean: my }; };
  const sl = {}; if (rows.length > 8) for (const k of ['heap', 'textures', 'geometries', 'dom', 'listeners']) { const s = slope(k), rel = s.mean ? s.per / s.mean : 0; sl[k] = { per: +s.per.toFixed(2), rel: +rel.toFixed(5), first: rows[5][k], last: rows.at(-1)[k] }; ok(`بعد أول 5: ${k} مفيهوش زيادة مستمرة (ميل ${s.per.toFixed(1)} للماتش، ${(rel * 100).toFixed(3)}% ، الحد ${LIM[k] * 100}%)`, k === 'textures' || k === 'geometries' ? rows.at(-1)[k] <= rows[5][k] + 2 : rel <= LIM[k], { من: rows[5][k], إلى: rows.at(-1)[k] }); }
  ok(`${N} ماتش خلصوا من غير pageerror`, !errs.length, errs.slice(0, 3)); console.log(`الوقت: ${((Date.now() - t00) / 60000).toFixed(1)} دقيقة`);
  if (out) writeFileSync(out, JSON.stringify({ rows, sl, inv: rep }, null, 1));
} catch (e) { bad++; console.log('FAIL', e.message.split('\n')[0], /soak\.mjs:\d+:\d+/.exec(e.stack)?.[0], errs.slice(0, 3)); try { console.log(await p.evaluate(() => JSON.stringify({ scr: __dn.S.screen, ph: __dn.room?.phase, pl: Object.values(__dn.room?.players || {}).map(x => [x.id, x.hp, x.alive, x.kills]) }))); } catch { } }
await b.close(); process.exit(bad ? 1 : 0);
