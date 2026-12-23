// مسار (د): التصوير في اللوبي من أوله لآخره في المتصفح، على عرايس مرسومة بس (mannequin بألوان معروفة). محاكاة على الماك، مش موبايل.
//   python3 tools/serve.py 8093 &   ثم   python3 .claude/slot.py heavy node tests/wear/scan.mjs http://127.0.0.1:8093 [OUT=فولدر]
// لكل عروسة: «اختبار الكشف» ← «صوّر لبسه» بـEYE2.wear، والكشف والماسكات الحقيقية (who.js grab) ← كارت «تمام / صوّر تاني» ← المربعات.
// بيقيس ΔE OKLab بين أول مربعين ولون القميص والبنطلون المرسومين، وقصاد البصمة القديمة (oklab(up) وoklab(low)) على نفس العروسة. ولقطة للكارت على 568×320 و932×430.
// محتاج main.js بسطور .claude/run/eye/wear/main.patch (من غيرها wear مابيتنادّاش من scanStep). «قبل» = الصف اللي في الكارت نفسه (مربعين 0.9.2 من نفس اللقطات).
import { open, lab, expectFail } from '../lib.mjs';
import { writeFileSync } from 'node:fs';
const url = process.argv[2] || 'http://127.0.0.1:8093', OUT = process.env.OUT, KIND = process.env.KIND || 'chromium', ONLY = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null;   // KIND=webkit، ONLY=8,9 (أرقام العرايس)
const LIN = v => Math.pow(v / 255, 2.2), cbrt = Math.cbrt, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const ok = ([r, g, b]) => { r = LIN(r); g = LIN(g); b = LIN(b); const l = cbrt(.4122 * r + .5363 * g + .0815 * b), m = cbrt(.2119 * r + .6807 * g + .1074 * b), s = cbrt(.0883 * r + .2817 * g + .63 * b); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s]; };
const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// مصفوفة اللبس (المدير، بعد duel@d5d79b0): لكل لبسة التصوير يخلص في ≤ 8 ث من غير «كمّل كده»، ومفيش «ابعد/قرّب» والجسم كله جوه الكادر
const DOLLS = [['#c0282a', '#2b2f3a', 'أحمر وكحلي غامق'], ['#f0efe8', '#1c1c20', 'قميص أبيض'], ['#1d2a5a', '#7fa9de', 'كحلي وجينز فاتح'], ['#e8c22e', '#3a5a8c', 'أصفر وجينز'], ['#2f7a3a', '#8a6a48', 'أخضر وبني'], ['#5a2a7a', '#d8d4cc', 'بنفسجي وبنطلون فاتح'],
  ['#c22f2f', '#d8d2c4', 'أحمر وبيج فاتح (duel)'], ['#151517', '#151517', 'أسود كله'], ['#caa07a', '#2b2f3a', 'بيج قريب من الجلد'], ['#2f7a3a', '#c99270', 'شورت (رجلين جلد)']];
let bad = 0; const check = (n, c, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const rows = [];
for (const [w, h] of [[932, 430], [568, 320]]) {
  const { b, c } = await open(KIND, { w, h }), p = await lab(c, url);
  // «اختبار الكشف» مابيحمّلش الحكم بالبكسل (detect.js pix)، والتركيب برّه الماتش بيستنى العين تقف: نحمّله زي اللوبي (early) ونقول إننا في غرفة لحد ما الماسكين يتركّبوا
  const fit = await p.evaluate(async () => { const e = __dn.eye, was = e.room; e.room = () => ({ place: 'private', down: [] }); e.early(); const t = performance.now(); while (!(e.cue?.have?.sel && e.cue?.have?.mul) && performance.now() - t < 90000) await new Promise(r => setTimeout(r, 250)); e.room = was; return { sel: !!e.cue?.have?.sel, mul: !!e.cue?.have?.mul, tier: e.cue?.tier, ms: Math.round(performance.now() - t) }; });
  console.log('# الماسكات', JSON.stringify(fit)); check(`${w}×${h}: الماسكات اتركّبت`, fit.sel);
  for (const [i, [shirt, jean, nm]] of DOLLS.entries()) {
    if (w === 568 && i > 1) break;   // المقاس الصغير: الشكل بس
    if (ONLY && !ONLY.includes(i)) continue;
    await p.evaluate(([shirt, jean]) => import('/js/eye-core.js').then(({ mannequin }) => { window.__scene = (x, W, H) => { x.save(); x.fillStyle = '#b9c4c9'; x.fillRect(0, 0, W, H); x.translate(W * .12, H * .14); x.scale(.76, .76); mannequin(x, W, H, { shirt, jean }); x.restore(); }; }), [shirt, jean]);
    const res = await p.evaluate(async DBG => {
      const { EYE2 } = await import('/js/eye/flags.js'); EYE2.wear = true; const T0 = performance.now(); const sayLog = new Set(); if (DBG) globalThis.__wj = [];
      await new Promise(r => setTimeout(r, 1500));   // الكادر القديم (العروسة اللي فاتت) يخرج من الطابور قبل التصوير
      document.getElementById('labscan').click(); let keep = 0;
      const t = setInterval(() => { const s = document.getElementById('scsay')?.textContent; if (s) sayLog.add(s); const k = document.getElementById('sckeep'); if (k && !k.hidden) { k.click(); keep++; } }, 50);
      while (document.getElementById('scok')?.hidden !== false && performance.now() - T0 < 45000) await new Promise(r => setTimeout(r, 100)); clearInterval(t);
      const sw = [...document.querySelectorAll('#scok .sws i')].map(e => e.style.background.match(/\d+/g).map(Number));
      const sz = [...document.querySelectorAll('#scok button')].map(b => { const q = b.getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height)]; });
      return { ms: Math.round(performance.now() - T0), keep, sw, sz, say: [...sayLog], shown: document.getElementById('scok')?.hidden === false, wj: (globalThis.__wj || []).filter((o, i, a) => i < 3 || o.why || o.pre && i % 8 === 0).slice(0, 8).map(o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(3) : v]))) };
    }, !!process.env.DBG);
    if (process.env.DBG) console.log('DBG', nm, JSON.stringify(res.sw), JSON.stringify(res.wj));
    if (OUT && i < 2) await p.screenshot({ path: `${OUT}/wear_${w}x${h}_${i}.png` });
    // «تمام» بيرجّع البصمة: والقديم (oklab(up)/oklab(low)) من نفس اللقطات
    const sig = await p.evaluate(async () => { document.getElementById('scok-y')?.click(); await new Promise(r => setTimeout(r, 300)); const s = window.__dn.eye.roster?.[0]?.sig; return s ? { up: s.up?.slice(0, 3), low: s.low?.slice(0, 3), rgb: s.pal?.rgb } : null; });
    const want = [ok(hex(shirt)), ok(hex(jean))], got = res.sw.map(ok);
    const best = q => got.length ? Math.min(...got.map(g => dE(g, q))) : 9, old = sig?.up ? [sig.up, sig.low || sig.up] : null;
    const r = { w, shirt, jean, ms: res.ms, keep: res.keep, n: res.sw.length, shirtE: +best(want[0]).toFixed(3), jeanE: +best(want[1]).toFixed(3), firstE: got.length ? +Math.min(dE(got[0], want[0]), dE(got[0], want[1])).toFixed(3) : 9, oldShirtE: old ? +dE(old[0], want[0]).toFixed(3) : null, oldJeanE: old ? +dE(old[1], want[1]).toFixed(3) : null, say: res.say, sw: res.sw };
    rows.push(r); console.log(JSON.stringify(r));
    check(`${w}×${h} عروسة ${i}: الكارت ظهر بالمربعات`, res.shown && res.sw.length >= 1 && res.sw.length <= 4, res.sw.length);
    check(`${w}×${h} عروسة ${i}: أزرار الكارت ≥ 44px`, res.sz.length === 2 && res.sz.every(([a, b]) => a >= 44 && b >= 44), res.sz);
    check(`${w}×${h} ${nm}: التصوير خلص في ≤ 8 ث من غير «كمّل كده»`, res.shown && res.ms <= 8000 && !res.keep, [res.ms, res.keep, res.say]);
    check(`${w}×${h} ${nm}: مفيش «ابعد/قرّب» والجسم كله جوه الكادر`, !res.say.some(t => /ابعد|قرّب/.test(t)), res.say);
    if (w === 932) { check(`${nm}: أول مربع = القميص أو البنطلون (ΔE ≤ 0.10)`, r.firstE <= .1, [r.firstE, r.oldShirtE, r.oldJeanE]);
      if (!(r.shirtE <= .1 && r.jeanE <= .1)) console.log('WARN', `${nm}: القميص والبنطلون مش الاتنين ليهم مربع (بند مفتوح: رجلين العرايس)`, JSON.stringify([r.shirtE, r.jeanE])); }
  }
  await b.close();
}
// مراجعة الكود بند 2: wearscan.js مش بيحمّل (أوفلاين/404) = التصوير القديم بيخلص زي 0.9.2، ومابيقفش
{ const { b, c } = await open('chromium', { w: 932, h: 430 }); await c.route('**/js/ui/wearscan.js*', r => r.abort()); expectFail(c, /js\/ui\/wearscan\.js/);   // الخطأ المقصود ده بس، في السياق ده بس
  let failed = false; c.on('requestfailed', q => { if (/js\/ui\/wearscan\.js/.test(q.url())) failed = true; });
  const p = await lab(c, url);
  await p.evaluate(([shirt, jean]) => import('/js/eye-core.js').then(({ mannequin }) => { window.__scene = (x, W, H) => { x.save(); x.fillStyle = '#b9c4c9'; x.fillRect(0, 0, W, H); x.translate(W * .12, H * .14); x.scale(.76, .76); mannequin(x, W, H, { shirt, jean }); x.restore(); }; }), DOLLS[0]);
  const r = await p.evaluate(async () => { const { EYE2 } = await import('/js/eye/flags.js'); EYE2.wear = true; const T0 = performance.now(); document.getElementById('labscan').click();
    while (!window.__dn.eye.roster?.[0]?.sig && performance.now() - T0 < 45000) await new Promise(r => setTimeout(r, 100));
    return { ms: Math.round(performance.now() - T0), sig: !!window.__dn.eye.roster?.[0]?.sig, card: document.getElementById('scok') !== null }; });
  check('wearscan.js مش بيحمّل (الطلب وقع فعلًا): التصوير القديم خلص (من غير كارت جديد)', failed && r.sig && !r.card, { failed, ...r }); await b.close(); }
if (OUT) writeFileSync(`${OUT}/wear_scan.json`, JSON.stringify(rows, null, 1));
console.log(bad ? `\n${bad} وقعوا` : '\nكله تمام'); process.exit(bad ? 1 : 0);
