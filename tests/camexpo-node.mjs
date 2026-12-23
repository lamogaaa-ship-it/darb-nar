// حلقة CAM2.expo (js/cine/expo.js) في node من غير متصفح: CamTune وهمي، والسطوع = التعريض × ISO. node tests/camexpo-node.mjs
const { Expo, EXPO } = await import(new URL('../js/cine/expo.js', import.meta.url));
const lin = y => Math.pow(y / 255, 2.2), srgb = l => 255 * Math.pow(Math.min(1, l), 1 / 2.2); let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', n, JSON.stringify(v)); };
function sim(o, steps = 30, onStep) { const auto = o.auto || (() => null);
  const st = { exposureMode: 'continuous', exposureTime: o.t0, iso: o.i0, frameRate: o.fps || 30 }, adv = [];
  const caps = o.ios ? { width: {}, height: {} } : { exposureMode: ['continuous', 'manual'], exposureTime: { min: 1, max: 1250, step: 1 }, iso: { min: 50, max: 6400, step: 1 }, focusMode: ['continuous'] };
  const t = { readyState: 'live', getSettings: () => { const r = { ...st }; if (o.blind) { delete r.exposureTime; delete r.iso; } return r; } };
  const K = { t, caps, busy: false, calm: 0, applied: { fps: o.fps || 30 }, light: null, note() { }, async apply(c) { for (const a of c.advanced || []) { adv.push(a); Object.assign(st, a); } return true; } };
  K.scene = 1; const meas = () => { const l = lin(o.L) * (st.exposureMode === 'manual' ? st.exposureTime * st.iso / (o.t0 * o.i0) * K.scene : 1); K.light = { mean: Math.round(srgb(l)), burn: 0 }; };
  const x = new Expo(K); let now = 1000, flips = 0, was = false; return (async () => { for (let i = 0; i < steps; i++) { const a = auto(i); if (a && st.exposureMode === 'continuous') { st.exposureTime = a[0]; st.iso = a[1]; o.t0 = a[0]; o.i0 = a[1]; } meas(); await x.step(now, true); if (x.on !== was) { flips++; was = x.on; } now += 520; onStep?.(i, K); } meas(); return { x, K, st, adv, flips }; })();
}
let r = await sim({ L: 120, t0: 100, i0: 100 }); ok('bright: 4 مللي والسطوع زي ما هو', r.x.on && r.x.t === 40 && Math.abs(r.K.light.mean - 120) <= 6, { t: r.x.t, iso: r.x.iso, mean: r.K.light.mean });
r = await sim({ L: 110, t0: 160, i0: 400 }); ok('mid: 4 مللي وISO 1600', r.x.on && r.x.t === 40 && r.x.iso === 1600 && Math.abs(r.K.light.mean - 110) <= 6, { t: r.x.t, iso: r.x.iso, mean: r.K.light.mean });
r = await sim({ L: 100, t0: 250, i0: 800 }); ok('أوضة عادية: أقصر من الأوتوماتيك بس مش 4 (السقف)', r.x.on && r.x.t > 40 && r.x.t < 250 && Math.abs(r.K.light.mean - 100) <= 6, { t: r.x.t, iso: r.x.iso, mean: r.K.light.mean });
r = await sim({ L: 70, t0: 330, i0: 1600 }); ok('dim: أوتوماتيك', !r.x.on && r.x.why === 'dark' && !r.adv.length, { why: r.x.why });
r = await sim({ L: 115, t0: 120, i0: 200, blind: true }); ok('blind: الحلقة توصل ±6', r.x.on && Math.abs(r.K.light.mean - 115) <= 7 && r.x.t === 40, { t: r.x.t, iso: r.x.iso, mean: r.K.light.mean });
r = await sim({ L: 115, t0: 100, i0: 100, ios: true }); ok('ios: ولا constraint', !r.x.on && !r.adv.length && r.x.why === 'none', {});
r = await sim({ L: 120, t0: 100, i0: 100 }, 30, (i, K) => { if (i === 12) K.scene = 2.2; }); ok('turn: نور ×2.2 والسطوع يرجع', Math.abs(r.K.light.mean - 120) <= 7, { mean: r.K.light.mean, iso: r.x.iso });
r = await sim({ L: 120, t0: 100, i0: 100 }, 30, (i, K) => { if (i === 12) K.scene = .3; }); ok('turn dark: نور ×0.3 والسطوع يرجع أو يسيب للأوتوماتيك', Math.abs(r.K.light.mean - 120) <= 7 || !r.x.on, { mean: r.K.light.mean, iso: r.x.iso, t: r.x.t, on: r.x.on });
// النور على الحد (مراجعة الكود): الأوتوماتيك عنده ISO ‏400 و16 مللي، فـmanual بيطلب 4 مللي وISO ‏1600 بالظبط، وفي manual المشهد بيطلع أغمق بكتير (نور بيرعش أو حساس مش خطي)، فالحلقة بتطوّل التعريض لحد الأوتوماتيك وترجع «ضلمة»، والأوتوماتيك يرجع لنفس الأرقام. من غير هسترة: manual/continuous كل ثانية
r = await sim({ L: 110, t0: 160, i0: 400, auto: () => [160, 400] }, 40, (i, K) => { K.scene = .25; }); ok('edge: النور على الحد = مفيش تأرجح (≤ 2 قلبة في 20 ثانية)', r.flips <= 2, { flips: r.flips, on: r.x.on, why: r.x.why });
// العين (camExpo ← ms): رقم بس لو on ومتأكد. من غير تأكيد (النهارده دايمًا)، وبعد off، وgetSettings بيقول 4 مللي = null
r = await sim({ L: 110, t0: 160, i0: 400 }); ok('ms(): شغّال من غير تأكيد = null (مش المطلوب)', r.x.on && r.x.ms() === null, { on: r.x.on, ms: r.x.ms() });
await r.x.off('test'); ok('ms(): بعد off وgetSettings = آخر طلب يدوي = null', r.x.ms() === null && +r.K.t.getSettings().exposureTime === r.x.t, { ms: r.x.ms(), snap: r.K.t.getSettings().exposureTime });
r.x.on = true; r.x.sure = true; ok('ms(): on ومتأكد = التعريض بالمللي', r.x.ms() === r.x.t / 10);
globalThis.document = { getElementById: () => ({ srcObject: { getVideoTracks: () => [{ getSettings: () => ({ exposureTime: 40 }) }] } }) };
const CM = await import(new URL('../js/camera.js', import.meta.url)); ok('camExpo(): المفتاح مقفول وgetSettings فيه 4 مللي = null (المقفول = المنشور: العين على PIX.expo)', CM.camExpo() === null && CM.CAM2.expo === false);
console.log(bad ? "FAIL " + bad : "ALL OK"); process.exit(bad ? 1 : 0);
