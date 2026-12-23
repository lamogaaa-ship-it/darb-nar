// حد الـ4 WebGL contexts في الـworker: الهيكل والموديلات التلاتة شغّالين مع بعض، وبيتحمّلوا تاني 3 مرات ورا بعض، ومفيش context بيموت والعين لسه بتشوف.
// وبعدها بنموّت contexts بإيدينا: لازم يرجع لحكم 0.8 (أو خفيف) ويحمّل لوحده، والرسم مايقفش. محاكاة على الماك، مش موبايل.
//   node tests/ctx.mjs http://127.0.0.1:8191 [chromium|webkit]   LOAD_MS=مهلة تركيب الموديلات (90000: الماك المحمّل كان بياخد أكتر من 45 ث)
import { flagsRoute } from './flagsroute.mjs';
import { open, lab } from './lib.mjs';
const url = process.argv[2] || 'http://127.0.0.1:8080', kinds = process.argv[3] ? [process.argv[3]] : ['chromium', 'webkit']; let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'OK  ' : 'FAIL', n, typeof x === 'string' ? x : JSON.stringify(x)); };
const flags = flagsRoute({ cue: 'duel', beam: false, sense: false, place: true, pixel: true });   // من الملف الحقيقي + override (tests/flagsroute.mjs)
for (const k of kinds) {
  const { b, c } = await open(k), t0 = Date.now(), con = []; try {
    await c.route('**/js/eye/flags.js*', flags); c.on('page', p => p.on('console', m => m.type() === 'warning' && con.push(m.text().slice(0, 140)))); const p = await lab(c, url); let w = p.workers()[0]; p.on('worker', q => { w = q; });
    const full = () => p.waitForFunction(() => { const e = __dn.eye, c = e.cue; return e.w && c.src === e.w && !e.busy && !e.checking && c.have.sel && c.have.det && c.have.mul && !Object.keys(c.got).length; }, null, { timeout: +(process.env.LOAD_MS || 90000), polling: 50 }).catch(async e => { console.log('    full:', JSON.stringify(await p.evaluate(() => { const E = __dn.eye, c = E.cue; return { w: !!E.w, src: c.src === E.w, busy: E.busy, checking: E.checking, have: Object.keys(c.have), got: Object.keys(c.got), loading: [...(c.loading || [])], fitting: c.fitting, idle: Math.round(performance.now() - E.last), room: !!E.room?.() }; }))); throw e; });
    const sees = async () => { const t = await p.evaluate(() => performance.now()); return p.waitForFunction(t => __dn.eye.at > t && __dn.eye.people.length > 0, t, { timeout: 20000, polling: 50 }).then(() => true, () => false); };
    // حالة كل context، وبصمة أرقام من الموديلات الأربعة على نفس الصورة
    const state = () => w.evaluate(async () => { const { mannequin } = await import(self.location.href.replace('eye-worker.js', 'eye-core.js')), c = new OffscreenCanvas(720, 1280); mannequin(c.getContext('2d'), 720, 1280); const r = eyes.run({ bmp: c, vw: 720, vh: 1280, zoom: 1, pts: [{ x: 0, y: 0 }], r: 8, box: null, mul: true, pose: true }), sum = a => a ? a.reduce((s, v) => s + v, 0) : 0; return { lost: eyes.lost(), n: Object.keys(eyes.gl).length + 1, out: [sum(r.sel), sum(r.mul), sum(r.hair), r.people?.length, r.box && Math.round(r.box.y1 - r.box.y0)] }; });
    const fire = () => p.evaluate(() => new Promise(ok => { const t = performance.now(); __dn.eye.cue.fire({ id: 't' }, .0003, h => ok([h?.status ?? null, h?.by ?? null, Math.round(performance.now() - t)])); }));
    // الحكم بالبكسل بيتحمّل بـeye.pix() (اللوبي أو أول ماتش، df08e8e)، مش مع فتح العين: في «اختبار الكشف» eye.cue بيفضل Cue لحد ما حد يطلبه
    // والتركيب برّه الماتش بيستنى العين تهدى 300 مللي (SHARP.idle، عشان التصوير في اللوبي ياخد دوره)، و«اختبار الكشف» شغّال على طول: فالاختبار بيعمل نفسه في ماتش (eye.room) زي ما الحد ده بيهمّ في الماتش
    const sharp = await p.evaluate(async () => { __dn.eye.room = () => ({ place: 'private', down: [] }); const s = await __dn.eye.pix(); s?.start(); return s?.constructor?.name === 'Sharp' && __dn.eye.cue === s; }); ok(`${k}: pix() رجّع Sharp وبقى eye.cue`, sharp); if (!sharp) throw new Error('مفيش Sharp'); await full(); const a = await state(); ok(`${k}: الأربعة شغّالين، 4 contexts ومفيش ميت`, a.n === 4 && !a.lost.length && a.out[3] === 1, a);
    for (let i = 1; i <= 3; i++) {
      await p.evaluate(() => { const c = __dn.eye.cue; c.src = null; c.start(); }); await full();
      await p.waitForFunction(() => !__dn.eye.busy && (__dn.eye.busy = true), null, { polling: 5 }); await w.evaluate(async i => { const old = core.lm; await core.load([, 'CPU', 'GPU', undefined][i]); old.close(); }, i); await p.evaluate(() => { __dn.eye.busy = false; });
      const s = await state(); ok(`${k}: إعادة تحميل ${i}${['', ' والهيكل معالج', ' والهيكل كارت', ' والهيكل بيختار'][i]}: مفيش ميت، والعين شايفة، وقريب من الأول`, s.n === 4 && !s.lost.length && await sees() && s.out[3] > 0 && s.out.slice(0, 3).every((v, j) => Math.abs(v - a.out[j]) <= a.out[j] * .02), s);
    }
    const h = await fire(); ok(`${k}: طلقة بعد الإعادات بالحكم الكامل`, h[0] && h[1] === 'full', h);
    // موت بالإيد. الفريمات بتتعدّ طول الوقت
    await p.evaluate(() => { let l = performance.now(); window.__gap = 0; const f = t => { window.__gap = Math.max(window.__gap, performance.now() - l); l = performance.now(); requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const kill = n => w.evaluate(n => { const g = (n === 'pose' ? core.gl : eyes.gl[n]).getContext('webgl2'); g.getExtension('WEBGL_lose_context').loseContext(); return g.isContextLost(); }, n);
    for (const n of (process.env.KILL || 'mul,det,pose').split(',')) {
      const dead = await kill(n), x = await fire(), tier = await p.evaluate(() => __dn.eye.cue.tier), see = n === 'pose' || await sees(); ok(`${k}: ${n} مات: الطلقة ردّت وفيه حكم تحته`, dead && x[0] && x[2] < 4500 && see, [x, tier]);
      const t = Date.now(); await p.waitForFunction(n => !__dn.eye.w || __dn.eye.cue.src !== __dn.eye.w || !__dn.eye.cue.have[n === 'pose' ? 'sel' : n], n, { timeout: 8000, polling: 10 }).catch(() => ok(`${k}: ${n}: الموت اتعرف`, false)); const back = await full().then(() => true, () => false), s = back && await state(); ok(`${k}: ${n}: رجع لوحده كامل`, back && !s.lost.length && await sees() && (await fire())[1] === 'full', [Date.now() - t, s]);
    }
    console.log('    ', k, 'أطول فجوة رسم', Math.round(await p.evaluate(() => window.__gap)), 'مللي (الجهاز مش فاضي)', 'الكل', Date.now() - t0); ok(`${k}: مفيش أخطاء صفحة`, !p.errs.length, p.errs);
  } catch (e) { ok(`${k}: ${e.message.slice(0, 300)}`, false); } finally { if (bad) console.log([...new Set(con)].slice(-10).join('\n')); await b.close(); }
}
console.log(bad ? 'FAIL ' + bad : 'كله تمام'); process.exit(+!!bad);
