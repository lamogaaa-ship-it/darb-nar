// الصندوق في اللعبة الحقيقية (solo، ?debug) بحساس متولّد: البُعد المترسوم عمره ما يزيد وانت ماشي، والعدّاد جنبه، والفتح من غير بوصلة. محاكاة على الماك، مش موبايل.
//   node tests/lootview.mjs http://127.0.0.1:8341      OUT=مجلد لقطات
// المقياس: «أقصى زيادة في البُعد المترسوم وانت ماشي» (متر) = 0 في كل الحالات. البُعد هو d.dist في fx.loot كل فريم.
import { open } from './lib.mjs'; import { signal } from './sig.mjs'; import { mkdirSync } from 'node:fs';
const base = process.argv[2] || 'http://127.0.0.1:8341', out = process.env.OUT; let bad = 0; if (out) mkdirSync(out, { recursive: true });
const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
const still = s => ({ kind: 'still', s });
const SC = {
  'مشي عادي 8 خطوات': { parts: [still(.5), { kind: 'walk', f: 1.8, A: 2.2, n: 8 }, still(1.5)], steps: 8, seed: 31, want: 'here' },
  'مشي بطيء بإيقاع متلخبط': { parts: [still(.5), { kind: 'walk', f: 1.0, A: 1.0, n: 10, jit: .4 }, still(1.5)], steps: 8, seed: 32, want: 'here' },
  'مشي ضعيف مابيتعدش': { parts: [still(.5), { kind: 'walk', f: 1.5, A: .15, n: 8 }, still(1)], steps: 8, seed: 33, want: 'walk' },
  'هزّ وجري ووقوف': { parts: [still(.5), { kind: 'shake', f: 4, S: 15, s: 3 }, { kind: 'run', f: 2.8, A: 8, n: 6 }, still(2)], steps: 8, seed: 34, want: 'walk' },
};
const { b, c } = await open('chromium', { w: 568, h: 320, ui: 'clean' }), p = await c.newPage(); p.on('pageerror', e => { console.log('FAIL pageerror', e.message); bad++; });
await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun); await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live);
await p.evaluate(async () => {
  __dn.drones.run = false; await __dn.fx.lootFX(); const { Loot } = await import('/js/loot/drop.js'), { lootUI } = await import('/js/ui/loot.js'); window.sent = [];
  const L = window.L = new Loot({ send: m => sent.push(m), me: () => 'me', heading: () => ({ ok: false, deg: 0 }), mark: () => __dn.fx.loot.onMark?.() ?? null }); lootUI.bind(L, { feed() { }, toast() { }, name: () => '', can: () => true, aim: 20, cone: 35, spot: () => __dn.fx.loot.spot }); window.LU = lootUI; __dn.fx.loot.bind(L);
  await new Promise(r => { const l = document.querySelector('link[href*="loot.css"]'); if (!l || l.sheet) r(); else l.onload = r; });
  // الحساس المتولّد بيتغذّى بنفس سرعة الفريمات (ساعة الإشارة = الوقت الحقيقي). trace: كل فريم [الوقت، البُعد، near، left، العلامة، الحالة]
  window.drive = (samples, steps, id, shot) => new Promise(res => {
    L.hear({ t: 'start' }); L.hear({ t: 'drop', id, hd: 0, steps, tier: 'epic' }); sent.length = 0; let i = 0, simT = samples[0][0], last = performance.now(), tail = 0; const trace = [], snaps = {};
    const frame = () => {
      const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now; simT += dt * 1000;
      while (i < samples.length && samples[i][0] <= simT) { const [t, x, y, z, r] = samples[i++]; L.motion(t, { x, y, z }, r); }
      LU.frame(now); const f = __dn.fx.loot, v = L.view(), tg = document.getElementById('lt-tag'), r = tg?.getBoundingClientRect();
      trace.push([Math.round(simT), f.d ? +f.d.dist.toFixed(3) : null, v && +v.near.toFixed(2), v?.left, f.onMark?.() ?? null, v?.state, tg?.classList.contains('on') ? [tg.textContent, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), parseFloat(getComputedStyle(tg.firstChild).fontSize)] : null]);
      if (shot && !snaps.mid && v?.left <= Math.ceil(steps / 2) && v.state === 'walk') snaps.mid = trace.length; if (shot && !snaps.here && v?.state === 'here' && tail > 25) snaps.here = trace.length;
      if (i >= samples.length) tail++; if (tail > 90) res({ trace, snaps }); else requestAnimationFrame(frame);
    }; requestAnimationFrame(frame);
  });
});
const sample = (parts, seed) => { const s = signal(parts, { seed, hz: 60 }); return s.samples.map(([t, x, y, z, r]) => [t + 1000, x, y, z, r]); };
for (const [w, h] of [[568, 320], [844, 390]]) {
  await p.setViewportSize({ width: w, height: h }); await p.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, [w, h]); await p.evaluate(() => __dn.size()); await p.waitForTimeout(300);
  for (const [name, sc] of Object.entries(SC)) {
    const samples = sample(sc.parts, sc.seed), shotAt = name === 'مشي عادي 8 خطوات';
    const run = p.evaluate(([s, n, id]) => drive(s, n, id, true), [samples, sc.steps, `${w}-${name}`]);
    if (shotAt && out) { await p.waitForFunction(() => L.view()?.state === 'walk' && L.view().left <= 5 && document.getElementById('lt-tag')?.classList.contains('on'), null, { timeout: 30000 }); await p.screenshot({ path: `${out}/box-${w}x${h}-mid.png` }); await p.waitForFunction(() => L.view()?.state === 'here', null, { timeout: 30000 }); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/box-${w}x${h}-here.png` }); }
    const { trace } = await run; const dist = trace.map(t => t[1]).filter(v => v !== null); let grow = 0; for (let i = 1; i < dist.length; i++) grow = Math.max(grow, dist[i] - dist[i - 1]);
    const st = trace.at(-1), first = trace.find(t => t[1] !== null)?.[1], last = dist.at(-1), sent = await p.evaluate(() => sent.map(m => JSON.stringify(m)));
    ok(`${w}×${h} · ${name}: أقصى زيادة في البُعد المترسوم وانت ماشي = 0`, grow <= 1e-6, { grow: +grow.toFixed(4), من: first, إلى: last });
    ok(`${w}×${h} · ${name}: الحالة النهائية ${sc.want}`, st[5] === sc.want, { state: st[5], left: st[3] });
    if (sc.want === 'here') { ok(`${w}×${h} · ${name}: وصل (البُعد على أقرب نقطة)، والفتح اتبعت من غير بوصلة (العلامة على الصندوق من الشاشة)`, last <= 1.5 && sent.some(m => m.includes('"on":true')) && st[4] === true, { last, sent: sent.length, marked: st[4] }); }
    else if (name.includes('ضعيف')) ok(`${w}×${h} · ${name}: قرّب شوية (≤ 0.8 خطوة = 0.56م) ومافيش خطوة اتبعتت`, first - last >= 0 && first - last <= .8 * .7 + .05 && !sent.length, { فرق: +(first - last).toFixed(3), sent: sent.length });
    else ok(`${w}×${h} · ${name}: البُعد ما اتحرّكش`, first - last < .4, +(first - last).toFixed(3));
    const tags = trace.map(t => t[6]).filter(Boolean); if (sc.want === 'here') { const T = tags.at(Math.floor(tags.length / 2)); ok(`${w}×${h}: العدّاد جنب الصندوق ظاهر، الرقم ≥ 28px، وجوه الشاشة`, tags.length > 20 && T[5] >= 28 && T[1] >= 0 && T[1] + T[3] <= w && T[2] >= 0 && T[2] + T[4] <= h, T); }
  }
  // رجوع بعد قطع: fx بيتمسح (bind(null)) ويرجع على نفس اللوت، فالصندوق بيترسم تاني من view(). لازم من near مش left، فمابيظهرش أبعد من آخر مرة ولا بيزيد بعدها
  {
    const samples = sample([still(.5), { kind: 'walk', f: 1.8, A: 2.2, n: 3 }, { kind: 'walk', f: 1.5, A: .15, n: 3 }, still(.6)], 35);
    await p.evaluate(([s, id]) => drive(s, 8, id), [samples, `${w}-رجوع`]);
    const r = await p.evaluate(() => new Promise(res => {
      const f = __dn.fx.loot, v = L.view(), was = f.d.dist; f.bind(null); f.bind(L); const ds = []; let n = 0;
      const go = () => { if (f.d) ds.push(f.d.dist); if (++n < 40) requestAnimationFrame(go); else { let grow = 0; for (let i = 1; i < ds.length; i++) grow = Math.max(grow, ds[i] - ds[i - 1]); res({ was: +was.toFixed(3), back: +(ds[0] ?? -1).toFixed(3), grow: +grow.toFixed(4), near: +v.near.toFixed(2), left: v.left, state: v.state }); } }; requestAnimationFrame(go);
    }));
    ok(`${w}×${h} · رجوع بعد قطع: الصندوق بيرجع على نفس البُعد أو أقرب (من near)، ومابيزيدش بعدها`, r.state === 'walk' && r.back > 0 && r.back <= r.was + 1e-3 && r.grow <= 1e-6, r);
  }
  // شخص (صندوق شخص وهمي في fx.visible) واقف على مكان الصندوق من الأول لآخر مرحلة: ولا بكسل من اللوت جوه صندوقه (الصندوق والعمود والعلامة والنور والحلقة والغبار والهدية والدخان).
  // من غير شخص في نفس المراحل لازم يبقى فيه بكسلات في نفس المكان، عشان الاختبار مايعدّيش وهو مش بيقيس حاجة. البكسل = فرق عن فريم من غير لوت > 2 في أي قناة
  {
    const r = await p.evaluate(async () => {
      const fx = __dn.fx, f = fx.loot, { LootDemo } = await import('/js/fx/loot.js'), gl = __dn.gun.r.getContext(), k = __dn.gun.r.getPixelRatio(), orig = fx.frame; let fake = null;
      fx.frame = o => orig.call(fx, fake ? { ...o, visible: [fake] } : o);
      const raf = () => new Promise(r => requestAnimationFrame(r)), wait = async (c, ms = 9000) => { const t = performance.now(); while (!c() && performance.now() - t < ms) await raf(); return c(); }, sleep = async ms => { const t = performance.now(); while (performance.now() - t < ms) await raf(); };
      const grab = b => { window.__hold = true; const C = __dn.cine, draw = __dn.gun.render; if (C) C.begin = C.end = () => { }; __dn.gun.render = () => { }; __dn.frame(performance.now()); const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, x = Math.max(0, b.x * k | 0), y0 = Math.max(0, b.y * k | 0), w = Math.min(W, (b.x + b.w) * k | 0) - x, y1 = Math.min(H, (b.y + b.h) * k | 0), d = new Uint8Array(w * (y1 - y0) * 4); gl.readPixels(x, H - y1, w, y1 - y0, gl.RGBA, gl.UNSIGNED_BYTE, d); __dn.gun.render = draw; if (C) { delete C.begin; delete C.end; } window.__hold = false; requestAnimationFrame(__dn.frame); return d; };
      const diff = (a, z) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - z[i]) > 2 || Math.abs(a[i + 1] - z[i + 1]) > 2 || Math.abs(a[i + 2] - z[i + 2]) > 2 || Math.abs(a[i + 3] - z[i + 3]) > 2) n++; return n; };
      // مكان الهبطة من صندوق تجريبي من غير شخص. الشخص ورا الصندوق: أعرض منه شوية، وطوله 4.6 مرة طول الصندوق، وراسه فوق
      let D = new LootDemo(); f.bind(D); D.drop('epic', 4); await wait(() => f.d?.landed && f.d.lt > .3); const at = { x: f.d.px, y: f.d.py, s: f.d.size }; D.end(); f.bind(null); fx.P.clear(); await sleep(150);
      const box = { x: at.x - at.s * .6, y: at.y - at.s * 3.6, w: at.s * 1.2, h: at.s * 4.6 }; fake = { id: 'fake', key: 'fake', box: { x: 0, y: 0, w: 0, h: 0 }, fade: 1, lost: false };
      const run = async withMan => {
        fake.box = withMan ? box : { x: -999, y: -999, w: 1, h: 1 }; f.bind(null); fx.P.clear(); await sleep(120); const zero = grab(box), out = {}, m = name => { out[name] = diff(grab(box), zero); };
        D = new LootDemo(); f.bind(D); D.drop('epic', 4); await wait(() => f.d?.tl > .9); m('نازل');
        await wait(() => f.d?.landed && f.d.lt > .12); m('وقع وغبار'); await sleep(300); m('واقف');
        D.step(); D.step(); D.step(); await sleep(400); m('قرّب'); D.here(); await sleep(600); m('وصل');
        D.open(performance.now()); await sleep(500); D.cut('hit'); await sleep(120); m('اتضرب وهو بيتفتح'); await sleep(500);
        D.open(performance.now()); await sleep(900); m('بيتفتح'); await wait(() => f.d?.end === 'mine' && f.d.et > .3); m('خدته'); await wait(() => f.d?.end === 'mine' && f.d.et > .9); m('الهدية');
        await wait(() => !f.d); D.end(); D.drop('rare', 3); await wait(() => f.d?.landed && f.d.lt > .4); D.other(true); await sleep(700); m('حد تاني بيفتح'); D.take(false); await wait(() => f.d?.end === 'other' && f.d.et > .25); m('حد تاني خده');
        await wait(() => !f.d); D.end(); fake.box = { x: -999, y: -999, w: 1, h: 1 }; return out;
      };
      // شخص بيدخل على الصندوق وهو ظاهر وواقف ومفتوح: أول فريم بعد دخوله مايبقاش فيه ولا بكسل من اللوت (الإخفاء فوري مش تنعيم 0.25 ثانية)
      const enter = async () => {
        const away = { x: -999, y: -999, w: 1, h: 1 }, res = {}; fake.box = box; f.bind(null); fx.P.clear(); await sleep(120); const zero = grab(box); fake.box = away;
        D = new LootDemo(); f.bind(D); D.drop('epic', 4); await wait(() => f.d?.landed && f.d.lt > .4); D.step(); D.step(); D.step(); await sleep(400); D.here(); await sleep(700); D.open(performance.now()); await sleep(900);
        for (let i = 0; i < 3; i++) await raf(); res.قبل = diff(grab(box), zero); fake.box = box; res.أول_فريم = diff(grab(box), zero); await sleep(600); res.بعد = diff(grab(box), zero); fake.box = away;
        await sleep(500); D.take(true); await wait(() => f.d?.end === 'mine' && f.d.et > .5); fake.box = box; res.هدية_أول_فريم = diff(grab(box), zero); await wait(() => !f.d); D.end(); fake.box = away; return res;
      };
      const man = await run(true), none = await run(false), ent = await enter(); fx.frame = orig; fake = null; f.bind(null); f.bind(L); return { box: Object.values(box).map(Math.round), man, none, ent };
    });
    const bad1 = Object.entries(r.man).filter(([, n]) => n > 0), thin = Object.entries(r.none).filter(([n, v]) => ['واقف', 'وصل', 'بيتفتح', 'خدته'].includes(n) && !(v > 50));
    ok(`${w}×${h} · شخص واقف على الصندوق: ولا بكسل من اللوت جوه صندوقه في كل المراحل`, !bad1.length, r.man);
    ok(`${w}×${h} · شخص بيدخل على صندوق ظاهر: ولا بكسل من اللوت في أول فريم (والصندوق كان ظاهر قبله)`, r.ent.أول_فريم === 0 && r.ent.بعد === 0 && r.ent.هدية_أول_فريم === 0 && r.ent.قبل > 50, r.ent);
    ok(`${w}×${h} · نفس المراحل من غير شخص: اللوت بيترسم في نفس المكان (الاختبار بيقيس)`, !thin.length, r.none);
  }
}
await b.close(); console.log(bad ? 'فشل ' + bad : 'كله عدّى'); process.exit(bad ? 1 : 0);
