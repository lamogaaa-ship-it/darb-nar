// هـ10 (js/eye/tex.js): خامة ونقشة اللبس على قماش مرسوم بالحساب (مفيش صور ناس). node tests/tex.mjs
// بيثبت: سادة / مخطط رأسي / مخطط أفقي / كاروهات / منقوش بيطلعوا مختلفين، ونفس القماش تحت نور تاني (×0.5، ×0.25، دافي) قريب من نفسه، والمسافة بتختار الصح، والدليل بيدخل في القرار بس لما EYE2.tex مفتوح وبين شبيهين.
import { sample, pick, palette } from '../js/eye/who.js';
import { texPal, texDist, desc, kind, lookAlike, validTex } from '../js/eye/tex.js';
import { EYE2 } from '../js/eye/flags.js';
import { Belief } from '../js/eye/belief.js';
let bad = 0, n = 0; const ok = (name, c, v = '') => { n++; console.log(c ? 'OK  ' : 'FAIL', name, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
const S = 256, LIN = v => Math.pow(v / 255, 2.2), GAM = v => Math.round(Math.pow(Math.min(1, v), 1 / 2.2) * 255);
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// قماش: لونين (rgb) ونقشة: plain | vstripe | hstripe | check | print. gain: ضرب النور (خطي)، tint لكل قناة
function cloth(kind, A, B, { gain = 1, tint = [1, 1, 1], period = 12, seed = 1, noise = 0 } = {}) {
  const px = new Uint8ClampedArray(S * S * 4), r = mulberry(seed), blobs = Array.from({ length: 60 }, () => [r() * S, r() * S, 3 + r() * 6]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const v = kind === 'plain' ? 0 : kind === 'vstripe' ? (Math.floor(x / (period / 2)) % 2) : kind === 'hstripe' ? (Math.floor(y / (period / 2)) % 2) : kind === 'check' ? ((Math.floor(x / (period / 2)) + Math.floor(y / (period / 2))) % 2) : blobs.some(([bx, by, br]) => (x - bx) ** 2 + (y - by) ** 2 < br * br) ? 1 : 0;
    const c = v ? B : A, k = (y * S + x) * 4; for (let i = 0; i < 3; i++) px[k + i] = GAM(LIN(c[i]) * gain * tint[i]) + (noise ? (r() + r() + r() - 1.5) * 2 * noise : 0); px[k + 3] = 255;
  }
  return px;
}
const mask = (() => { const m = new Uint8Array(S * S); for (let y = 40; y < 230; y++) for (let x = 70; x < 186; x++) m[y * S + x] = 255; return m; })();
const view = px => pick(sample(px, S, S, mask, 'sel'), { sx: 0, sy: 0, k: 1 }, { x0: 0, y0: 0, x1: S, y1: S }, {});
const navy = [30, 40, 80], light = [60, 70, 120], black = [20, 20, 22], grey = [70, 70, 72];
const K = { plain: view(cloth('plain', navy, navy)), vstripe: view(cloth('vstripe', navy, light)), hstripe: view(cloth('hstripe', navy, light)), check: view(cloth('check', navy, light)), print: view(cloth('print', navy, light, { seed: 3 })) };
const D = Object.fromEntries(Object.entries(K).map(([k, v]) => [k, desc(v.w, Array.from(v.idx))]));
for (const [k, d] of Object.entries(D)) console.log('    ', k.padEnd(8), JSON.stringify(d.slice(0, 4)), kind(d));
ok('سادة = plain', kind(D.plain) === 'plain', D.plain);
ok('مخطط رأسي = stripe واتجاهه رأسي (o > 0.8)', kind(D.vstripe) === 'stripe' && D.vstripe[3] > .8, D.vstripe);
ok('مخطط أفقي = stripe واتجاهه أفقي (o < −0.8)', kind(D.hstripe) === 'stripe' && D.hstripe[3] < -.8, D.hstripe);
ok('كاروهات = check (خطوط في الاتجاهين)', kind(D.check) === 'check', D.check);
ok('منقوش = print', kind(D.print) === 'print', D.print);
// النور: نفس القماش بنور تاني قريب من نفسه (المسافة لنفسه أقل من المسافة لأي نقشة تانية)
const pals = Object.fromEntries(Object.entries(K).map(([k, v]) => { const pal = palette([v]); pal.tx = texPal([v], pal); return [k, pal]; }));
for (const [name, o] of [['×0.5', { gain: .5 }], ['×0.25 وضوضاء', { gain: .25, noise: 4 }], ['دافي', { tint: [1.25, 1, .72] }], ['ضوضاء 17', { noise: 17 }]]) {
  let right = 0, tot = 0;
  for (const k of Object.keys(K)) { const v = view(cloth(k, navy, light, { seed: k === 'print' ? 3 : 1, ...o })); const d = Object.fromEntries(Object.keys(K).map(q => [q, texDist(v, pals[q])?.d ?? 99])); const best = Object.keys(d).sort((a, b) => d[a] - d[b])[0]; tot++; if (best === k) right++; else console.log('      ', name, k, '←', best, JSON.stringify(d)); }
  ok(`نور ${name}: المسافة بتختار نفس النقشة (${right}/${tot})`, right >= tot - (/ضوضاء/.test(name) ? 1 : 0));   // حد معروف: سادة ومنقوش بنقط صغيرة بيتلخبطوا تحت ضوضاء عالية
}
// الشكل اللي بيتبعت
ok('validTex على tx سليم', validTex(pals.check.tx, pals.check)); ok('validTex بيرفض الغلط', !validTex({ v: 1, a: [1, 2], c: [] }) && !validTex({ v: 1, a: [0, 0, 0, NaN], c: [] }) && !validTex(null));
// «لبسكم شبه بعض»: نفس اللون، سادة قصاد سادة = شبه، سادة قصاد كاروهات = الخامة بتفرّق
const pp = (px) => { const v = view(px), pal = palette([v]); pal.tx = texPal([v], pal); return pal; };
const a1 = pp(cloth('plain', black, black)), a2 = pp(cloth('plain', black, black, { seed: 9 })), a3 = pp(cloth('check', black, grey));
ok('lookAlike: أسود سادة وأسود سادة = شبه بعض', lookAlike(a1, a2).alike === true, lookAlike(a1, a2)); ok('lookAlike: الحكم بالون بس (mutual ≥ 0.6)، والخامة للمعلومة (مابتشيلش التحذير، زي twinsOf)', [[a1, a2], [a1, a3]].every(([x, y]) => { const r = lookAlike(x, y); return r.alike === (r.mutual >= .6); }) && lookAlike(a1, { ...a2, tx: a3.tx }).alike === lookAlike(a1, a2).alike, lookAlike(a1, a3));
// الدليل في القرار: شبيهين، الخامة بتقول A
const col = c => ({ k: { v: 'quiet' }, d: { n: 3000, t: 0, c } }), R = { A: {}, B: {}, C: {} };
const J = () => { const q = col([{ id: 'A', e: [.82], l: [-1.0], tx: .3 }, { id: 'B', e: [.80], l: [-1.2], tx: 2.2 }, { id: 'C', e: [.1], l: [-5], tx: 4 }]); return new Belief().judge({ tid: null, d: q.d, k: q.k, old: null, R, place: 'private', now: 0, pan: () => null, f: 1000, pos: null }); };
EYE2.alike = true; EYE2.tex = false; let v = J(); ok('alike من غير tex: شبيهين = معلّقة', v.status === 'pend', v.status);
EYE2.tex = true; v = J(); ok('alike + tex: الخامة بتفرّق (0.3 قصاد 2.2) = A', v.status === 'enemy' && v.id === 'A', v.status + ':' + v.id);
EYE2.alike = false; EYE2.tex = false;
// من غير وش ولا جلد (مراجعة الكود 4ب): بكسل لبس جنبه بكسل برّه v.ok (وش) = الفرق مابيستخدمهوش
{
  const { mark, grads } = await import('../js/eye/tex.js'), w = { n: 3, s: 2, W: 6, H: 2, xy: [0, 0, 2, 0, 4, 0], f: [.3, 0, 0, .3, 0, 0, .9, 0, 0] };
  const g0 = grads({ ...w }, [1]), v = { w: { ...w }, ok: Uint8Array.from([1, 1, 0]) }; mark(v); const g1 = grads(v.w, [1]);
  ok('بكسل لبس جنب وش: من غير ok الفرق بيشوف الوش، ومعاه بيشوف اللبس بس', Math.abs(g0.gx[1]) > .5 && Math.abs(g1.gx[1]) < 1e-9, [g0.gx[1], g1.gx[1]]);
}
// الزمن: 2000 بكسل (WHO.cap) × 4 لاعبين
const t0 = performance.now(); for (let i = 0; i < 50; i++) for (const k of Object.keys(pals).slice(0, 4)) texDist(K.check, pals[k]); const ms = (performance.now() - t0) / 50;
ok(`الزمن: مسافة خامة لـ4 لاعبين ${ms.toFixed(2)}ms (الحد 1.25ms على الماك = 5ms مع SLOW=4)`, ms < 1.25);
console.log(`\n${n - bad}/${n}`); process.exit(bad ? 1 : 0);
