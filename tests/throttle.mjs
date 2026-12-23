// الأداء تحت خنق المعالج (SHIP 1 و3.9). ماتش محاكاة: خصم مرسوم في الكاميرا، ضرب مستمر، وانفجار كل ثانية ونص. محاكاة على الماك مش موبايل.
//   البوابة (الافتراضي): node tests/throttle.mjs http://127.0.0.1:8092
//     ×1 الدرجة مابتنزلش. ×6: المنظّم بينزل، وp95 على أقل درجة تحت 40، والكشف مابيقلّش. ×4: من غير تأرجح. ×1 تاني: بيرجع لفوق. وفي الآخر الماتش بيخلص على ×6 من غير خطأ
//   الجدول: MODE=measure node tests/throttle.mjs <قبل> <بعد>   (بالتبادل، LAPS=2 لفات، RATES=1,4,6، QS=2,1,0، SECS=5، وصف «تلقائي» بموبايل 2x)
// شغّله لوحده: python3 .claude/slot.py timing ...
import { open, foe, settled } from './lib.mjs'; import { PeerServer } from 'peer'; import { inflateSync } from 'node:zlib';
const urls = process.argv.slice(2), PORT = +(process.env.PORT || 9261), MODE = process.env.MODE || 'gate', secs = +(process.env.SECS || 5);
PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }); let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const pct = (a, k) => a.length ? +a[Math.min(a.length - 1, Math.floor(a.length * k))].toFixed(1) : null;
const sum = (g, det) => { g = [...g].sort((a, b) => a - b); return { n: g.length, p50: pct(g, .5), p95: pct(g, .95), p99: pct(g, .99), over33: g.filter(x => x > 33.4).length, over50: g.filter(x => x > 50).length, det: +det.toFixed(1) }; };

// PNG من غير مكتبات (نفس cine.mjs): بكسلات اللقطة زي ما المتصفح ركّبها
function png(b) {
  let p = 8, w, h, ch, z = []; while (p < b.length) { const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ch = d[9] === 6 ? 4 : 3; } if (t === 'IDAT') z.push(d); p += 12 + n; }
  const r = inflateSync(Buffer.concat(z)), s = w * ch, o = Buffer.alloc(s * h); for (let y = 0; y < h; y++) { const f = r[y * (s + 1)]; for (let x = 0; x < s; x++) { const a = x >= ch ? o[y * s + x - ch] : 0, u = y ? o[(y - 1) * s + x] : 0, c = x >= ch && y ? o[(y - 1) * s + x - ch] : 0, q = a + u - c, A = Math.abs(q - a), B = Math.abs(q - u), C = Math.abs(q - c); o[y * s + x] = r[y * (s + 1) + 1 + x] + [0, a, u, (a + u) >> 1, A <= B && A <= C ? a : B <= C ? u : c][f]; } } return { w, h, ch, d: o };
}
// ماتش لحد ما الخصم يبان، وبعدين الضرب والمؤثرات شغالين لوحدهم. الماتش مابيخلصش لوحده (هدف 9999 ووقت طويل)
async function game(url, dpr) {
  const { b, c } = await open('chromium', { w: 915, h: 412, ui: 'clean', dpr }); await c.addInitScript(() => localStorage.setItem('dn-nick', 'سلمى'));
  const p = await c.newPage(); p.setDefaultTimeout(90000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/favicon|ERR_|peer|TensorFlow Lite|XNNPACK/i.test(m.text()) && p.errs.push(m.text().slice(0, 200)));
  await p.goto(`${url}/?debug&ps=127.0.0.1:${PORT}`); await p.waitForFunction(() => window.__dn); await p.evaluate(() => { __dn.pc.off = false; }); await foe(p); await settled(p).catch(() => { }); // المنظّم بيبدأ واقف تحت Playwright. والحكم بالبكسل يخلص تركيب قبل القياس
  await p.evaluate(() => { const D = __dn, r = D.room; r.goal = 9999; r.t1 = Date.now() + 3600e3; let k = 0; window.__fx = setInterval(() => { const { S, fx, THREE } = D; if (S.screen !== 'hud' || window.__calm) return; S.ammo[S.cur] = 999; S.hold = true; if (++k % 3 === 0) fx.explosion({ pos: new THREE.Vector3(Math.sin(k) * 1.5, -1, -5).applyQuaternion(fx.cam.quaternion) }); }, 500); });
  const s = await c.newCDPSession(p); p.rate = r => s.send('Emulation.setCPUThrottlingRate', { rate: r });
  // إحماء: أول نص دقيقة في الماتش العين بتسخّن على الصفحة نفسها (eye.step والحكم بالبكسل: long tasks حوالي 150 مللي في الثانية على ×4)، في القديم والجديد زي بعض.
  // القياس بيبدأ لما 5 ثواني تعدّي من غير long tasks تقريبًا (أقل من 100 مللي)، وبحد 90 ثانية
  p.calm = await p.evaluate(() => new Promise(ok => { let sum = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) sum += e.duration; }).observe({ type: 'longtask' }); const t0 = performance.now(); let at = t0; const id = setInterval(() => { const now = performance.now(); if (now - at >= 5000) { if (sum < 100 || now - t0 > 90000) { clearInterval(id); ok(Math.round((now - t0) / 1000)); } sum = 0; at = now; } }, 250); }));
  return { b, p };
}
// فريمات ثواني: الفاصل بين كل فريم والتاني، وعدد مرات الكشف في الثانية، والدرجة في الآخر
const sample = (p, s) => p.evaluate(secs => new Promise(ok => { const g = []; let last = performance.now(), n = 0, at = __dn.eye.at; const t0 = last; requestAnimationFrame(function f() { const now = performance.now(); g.push(now - last); last = now; if (__dn.eye.at !== at) { at = __dn.eye.at; n++; } now - t0 < secs * 1000 ? requestAnimationFrame(f) : ok({ g: g.slice(1), det: n / secs, q: +document.body.dataset.q }); }); }), s);
const pinQ = (p, q) => p.evaluate(q => { const { pc, gun, size } = __dn; pc.off = true; document.body.dataset.q = q; gun.r.setPixelRatio([1, 1.6, 2][q]); size(); }, q); // نفس كثافة الرسم اللي cine.mjs ‏perf بيقيس بيها (موبايل 2x)

if (MODE === 'measure') {
  const laps = +(process.env.LAPS || 2), rates = (process.env.RATES || '1,4,6').split(',').map(Number), qs = (process.env.QS || '2,1,0').split(',').map(Number), res = {}, add = (k, m) => { const e = res[k] ||= { g: [], det: [], q: [] }; e.g.push(...m.g); e.det.push(m.det); e.q.push(m.q); };
  const tag = i => urls.length > 1 ? ['قبل', 'بعد'][i] ?? urls[i] : 'دي';
  for (let lap = 0; lap < laps; lap++) for (const i of lap % 2 ? [...urls.keys()].reverse() : urls.keys()) {
    const { b, p } = await game(urls[i]), R = lap % 2 ? [...rates].reverse() : rates, Q = lap % 2 ? [...qs].reverse() : qs;
    for (const r of R) { await p.rate(r); for (const q of Q) { await pinQ(p, q); await p.waitForTimeout(1500); add(`×${r} q${q} ${tag(i)}`, await sample(p, secs)); } await p.rate(1); }
    console.log(`# ${tag(i)} لفة ${lap + 1}: العين هديت بعد ${p.calm} ثانية`);
    if (p.errs.length) check(`من غير errors ${tag(i)}`, false, p.errs.slice(0, 3)); await b.close();
  }
  // تلقائي: موبايل 2x من غير تثبيت. القديم: pace، والجديد: المنظّم. 20 ثانية تحت الخنق وبعدين القياس
  for (const r of rates) for (const i of urls.keys()) { const { b, p } = await game(urls[i], 2); await p.rate(r); await p.waitForTimeout(20000); add(`×${r} تلقائي ${tag(i)}`, await sample(p, secs)); if (p.errs.length) check(`من غير errors تلقائي ${tag(i)}`, false, p.errs.slice(0, 3)); await b.close(); }
  for (const k of Object.keys(res)) { const e = res[k], d = e.det.reduce((a, b) => a + b, 0) / e.det.length; console.log(JSON.stringify({ k, ...sum(e.g, d), q_end: e.q.join('') })); }
} else {
  // الماك ده قوي: ×6 ساعات مابيتقّلش الفريم أصلًا، والمنظّم صح إنه مابينزلش. مسار النزول نفسه بيتجرّب بخنق أعلى (HEAVY) لحد ما الفريم يتقل بجد
  const url = urls[0], heavy = (process.env.HEAVY || '12,20,30').split(',').map(Number), { b, p } = await game(url, 2), log = () => p.evaluate(() => __dn.pc.log.map(e => `${e.from}→${e.to} ${e.why} ${e.mean}/${e.p95}`));
  const reset = () => p.evaluate(() => { __dn.pc.pin(2); __dn.pc.pin(null); }), moves = since => p.evaluate(t => __dn.pc.log.filter(e => e.why !== 'pin' && e.t >= t).length, since), now = () => p.evaluate(() => performance.now());
  try {
    let m = await sample(p, secs); const det1 = m.det; check('×1: الدرجة فضلت 2', m.q === 2 && (await log()).length === 0, { ...sum(m.g, m.det), log: await log() });
    // من غير قفزة: السطوع المتوسط للصورة كلها (الفيديو والكانفاس) على كل درجة، والمؤثرات واقفة. الوميض وقت التبديل نفسه في cine.mjs ‏ONLY=flash («تبديل جودة»)
    await p.evaluate(() => { window.__calm = true; __dn.S.hold = false; __dn.fx.clear(); }); await p.waitForTimeout(1500);
    const lum = async () => { let s = 0, n = 0; for (let k = 0; k < 3; k++) { const { d, ch } = png(await p.screenshot({ type: 'png' })); for (let i = 0; i < d.length; i += ch * 7) { s += .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]; n++; } await p.waitForTimeout(150); } return +(s / n).toFixed(1); };
    const L = {}; for (const q of [2, 1, 0]) { await p.evaluate(q => __dn.pc.pin(q), q); await p.waitForTimeout(1200); L[q] = await lum(); } L['2 تاني'] = (await p.evaluate(() => __dn.pc.pin(2)), await p.waitForTimeout(1200), await lum()); await p.evaluate(() => { __dn.pc.pin(null); window.__calm = false; });
    check('الدرجات شبه بعض في السطوع (فرق أقل من 10%)', Math.max(...Object.values(L)) / Math.min(...Object.values(L)) < 1.1, L);
    // ×6: البوابة (SHIP 1). المنظّم ينزل لو الفريم تقيل بس، وعلى أقل درجة p95 تحت 40
    await p.rate(6); let t = await now(); await p.waitForTimeout(25000); m = await sample(p, secs); const s6 = sum(m.g, m.det);
    check('×6 تلقائي: p95 تحت 40، والمنظّم نزل بس لو كان تقيل', s6.p95 < 40 && (s6.p95 < 30 || m.q < 2), { ...s6, q: m.q, تغييرات: await moves(t), log: await log() });
    await p.evaluate(() => __dn.pc.pin(0)); await p.waitForTimeout(1500); m = await sample(p, secs); await reset(); check('×6 على أقل درجة (مثبّتة على 0 من الإعدادات): p95 تحت 40', m.q === 0 && sum(m.g, m.det).p95 < 40, sum(m.g, m.det));
    // ×4 نص دقيقة: تغيير واحد بالكتير
    await p.rate(4); t = await now(); await p.waitForTimeout(30000); m = await sample(p, secs); const n4 = await moves(t);
    check('×4 نص دقيقة: تغيير واحد بالكتير، والفريم معقول', n4 <= 1 && sum(m.g, m.det).p95 < 40, { تغييرات: n4, ...sum(m.g, m.det), q: m.q });
    // تقيل بجد: الخنق بيزيد لحد ما المنظّم ينزل لـ0. الكشف بعد التنزيل مايقلّش عن الكشف وهو تقيل
    await reset(); let hot = null, rate = 0; t = await now();
    for (const r of heavy) { rate = r; await p.rate(r); await p.waitForTimeout(2000); hot = await sample(p, 3); if (await p.waitForFunction(() => __dn.pc.level === 0, null, { timeout: 30000 }).then(() => true, () => false)) break; }
    await p.waitForTimeout(3000); m = await sample(p, secs); const sh = sum(m.g, m.det);
    check(`×${rate}: المنظّم نزل لأقل درجة لوحده`, m.q === 0, { قبل_ما_ينزل: sum(hot.g, hot.det), log: await log() });
    check(`×${rate}: الفريم مابقاش أوحش بعد التنزيل (خنق المعالج مابيوريش توفير كارت الشاشة)`, sh.p50 <= sum(hot.g, hot.det).p50 * 1.15, { قبل: sum(hot.g, hot.det), بعد: sh });
    check(`×${rate}: الكشف مابيقلّش بعد التنزيل`, m.det >= hot.det * .9, { قبل: hot.det, بعد: m.det });
    // الحمل راح: بيرجع لـ2، ومن غير تأرجح
    await p.rate(1); await p.waitForFunction(() => __dn.pc.level === 2, null, { timeout: 120000 }).catch(() => { }); m = await sample(p, secs);
    const T = await p.evaluate(t => __dn.pc.log.filter(e => e.why !== 'pin' && e.t >= t).map(e => e.t), t); let most = 0; for (const a of T) most = Math.max(most, T.filter(b => b >= a && b < a + 60000).length);
    check('×1 تاني: رجع لـ2، و3 تغييرات في الدقيقة بالكتير', m.q === 2 && most <= 3, { log: await log(), أكتر_دقيقة: most });
    check('×1 تاني: الكشف رجع زي الأول', m.det >= det1 * .85, { أول: det1, دلوقتي: m.det });
    // الماتش بيخلص تحت ×6
    await p.rate(6); await p.waitForTimeout(4000); await p.evaluate(() => { __dn.room.t1 = Date.now() + 3000; }); const end = await p.waitForFunction(() => __dn.S.screen === 'done', null, { timeout: 60000 }).then(() => true, () => false);
    await p.rate(1); check('×6: الماتش خلص لآخره (شاشة النتيجة)', end, await p.evaluate(() => __dn.S.screen)); check('من غير errors', !p.errs.length, p.errs.slice(0, 5));
  } catch (e) { bad++; console.log('FAIL', e.stack?.split('\n').slice(0, 3).join(' ')); }
  await b.close();
}
console.log(bad ? `فشل ${bad}` : 'كله نجح'); process.exit(bad ? 1 : 0);
