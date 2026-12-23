// نسب السلاح والإيدين في المنظور الأول (SHIP 3.2، بطاقة docs/standards/fpv.md): Chromium بكاميرا وهمية، محاكاة مش موبايل.
// بيرسم مشهد السلاح لوحده (js/gun.js نفسه) على خلفية شفافة ويعدّ البكسلات. لكل سلاح × (ورك، تصويب، ضرب، تعمير، سحب) × مقاسات tests/layout.mjs × (يمين، شمال).
// node tests/fpv.mjs [url]     ONLY=kaser,saqr  SIZES=844x390,667x375  HANDS=right  OUT=فولدر (لقطات 844 + fpv.json)  WK=1 (WebKit كمان، مقاس واحد)
import { mkdirSync, writeFileSync } from 'node:fs';
import { open } from './lib.mjs';
const url = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), out = process.env.OUT; if (out) mkdirSync(out, { recursive: true });
const ALL = [[568, 320], [640, 360], [667, 375], [740, 360], [812, 375], [844, 390], [896, 414], [915, 412], [932, 430]];
const SIZES = process.env.SIZES ? process.env.SIZES.split(',').map(s => s.split('x').map(Number)) : ALL, HANDS = (process.env.HANDS || 'right,left').split(',');
// البوابات (البطاقة F3–F9 وF13، وقرار المدير على أعلى نقطة 52–60%)
// المساحة: البطاقة 9–14% بدقة ±3% (مقاسة على بنادق)، فالبوابة 6–15% والجدول بيقول مين تحت 9
const GATE = { adsRing: .1, top: [52, 60], muzzle: [50, 66], left: 40, area: [6, 15], ring: .12, sight: 1, cover: 200, ads: .2 };
const bad = [], fail = m => bad.push(m);

async function run(kind, sizes) {
  const { b, c } = await open(kind, { w: sizes[0][0], h: sizes[0][1] }), res = {};
  try {
    const p = await c.newPage(); p.setDefaultTimeout(120000); p.on('pageerror', e => fail(`${kind} page: ${e.message}`)); p.on('console', m => m.type() === 'error' && fail(`${kind} console: ${m.text()}`));
    await p.goto(`${url}/?debug`); await p.waitForFunction(() => window.__dn?.gun.gun); await p.tap('#go-solo'); if (await p.evaluate(() => document.body.dataset.screen === 'warn')) await p.tap('#okwarn'); await p.waitForFunction(() => __dn.S.live);
    const ids = await p.evaluate(async only => {
      const { WEAPONS, LOOT_GUNS, byId } = await import('/js/weapons.js'), { AXIS } = await import('/js/viewmodel/scope.js'), g = __dn.gun, S = __dn.S, T = __dn.THREE, up = Object.getPrototypeOf(g).update;
      g.update = () => up.call(g, 0); g.motion = () => { }; g.sway = 'off'; g.view = 'first'; setInterval(() => { S.hp = 100; S.alive = true; }, 50);
      const R = g.r, gl = R.getContext(), v = new T.Vector3(), step = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) up.call(g, dt); };
      let buf = null;
      // صورة واحدة: كل اللي اترسم من مشهد السلاح (من غير نار الماسورة والفوارغ، دول مؤثرات)
      const look = () => {
        const W = innerWidth, H = innerHeight, bw = gl.drawingBufferWidth, bh = gl.drawingBufferHeight, k = bw / W, cx = bw / 2, cy = bh / 2, r2 = (H * k * .12) ** 2, mir = document.body.dataset.hand === 'left';
        g.flash.visible = false; const sh = g.shells.map(s => s.visible); g.shells.forEach(s => { s.visible = false; }); R.clear(); g.render(); g.shells.forEach((s, i) => { s.visible = sh[i]; });
        if (!buf || buf.length !== bw * bh * 4) buf = new Uint8Array(bw * bh * 4); gl.readPixels(0, 0, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        let n = 0, ring = 0, top = bh, x0 = bw, x1 = -1, b0 = bw, b1 = -1;
        for (let y = 0; y < bh; y++) { const sy = bh - 1 - y, dy = (sy + .5 - cy) ** 2; for (let x = 0; x < bw; x++) if (buf[(y * bw + x) * 4 + 3] > 40) { n++; if (sy < top) top = sy; if (x < x0) x0 = x; if (x > x1) x1 = x; if ((x + .5 - cx) ** 2 + dy < r2) ring++; if (sy === bh - 1) { if (x < b0) b0 = x; if (x > b1) b1 = x; } } }
        // الشمال مراية: الأرقام بتتقاس من الناحية التانية عشان نفس البوابات تمشي
        const L = mir ? (bw - 1 - x1) : x0, B = mir ? (b1 < 0 ? bw : bw - 1 - b1) : b0, m = g.point('muzzle'), mx = m ? (mir ? W - m.x : m.x) / W * 100 : null;
        return { area: +(n / bw / bh * 100).toFixed(2), top: n ? +(top / bh * 100).toFixed(1) : 100, left: n ? +(L / bw * 100).toFixed(1) : 100, enter: b1 < 0 ? null : +(B / bw * 100).toFixed(1), muzzle: mx === null ? null : +mx.toFixed(1), ring, mirror: !!m && m.x < W / 2 }; // mirror: الفوهة فعلًا في النص الشمال من الشاشة
      };
      // نقطة المنظار على الشاشة: محور المنظار للقناصة أو الهولو، والشعيرة (sight) لغيرهم. البُعد عن النص بنسبة من الارتفاع
      const sight = () => { const u = g.gun.userData, a = u.axis || (u.w.scope ? AXIS : u.sight.toArray()); g.hold.updateWorldMatrix(true, true); v.fromArray(a).applyMatrix4(u.joint.matrixWorld).project(g.cam); return +(Math.hypot(v.x * innerWidth / 2, v.y * innerHeight / 2) / innerHeight * 100).toFixed(2); };
      const timeline = (start, sec, dt = 1 / 30) => { start(); let cover = 0, most = 0, top = 100; for (let t = 0; t < sec + .3; t += dt) { step(1, dt); const o = look(); if (o.ring) cover += dt * 1000; most = Math.max(most, o.ring); top = Math.min(top, o.top); } step(60); return { cover: Math.round(cover), ring: most, top }; };
      window.fpv = {
        set: async id => { S.cur = id; S.ammo[id] ??= byId[id].mag; S.ads = false; g.adsTo = g.ads = 0; await g.set(byId[id]); step(120); return !!g.gun.userData.act; },
        hand: h => { document.body.dataset.hand = h; step(30); },
        state: async () => {
          const w = g.gun.userData.w, o = { hip: look() };
          // التصويب: الزمن لحد 90%، ومحاذاة النقطة بعد ما يستقر
          g.ads = 0; g.adsTo = 1; S.ads = true; let t = 0; while (g.ads < .9 && t < 2) { step(1); t += 1 / 60; } o.adsMs = Math.round(t * 1000); o.want = w.adsMs; step(90); o.ads = { ...look(), sight: sight() }; g.adsTo = 0; S.ads = false; step(90);
          // الضرب: رشّة 10 طلقات (أو طلقة للنصف آلي) بسرعة السلاح، وطلقة واحدة لشكل الارتداد
          const shots = w.auto ? 10 : 3; let ring = 0, top = 100, next = 0; for (let i = 0, n = 0; i < 120; i++) { if (n < shots && i / 60 >= next) { g.fire(); n++; next += 60 / w.rpm; } step(1); const q = look(); ring = Math.max(ring, q.ring); top = Math.min(top, q.top); } step(120); o.fire = { ring, top };
          // رشّة وهو مصوّب (F7: الدايرة فاضية في التصويب كمان، مراجعة SHIP): نفس الرشّة بس والسلاح على المنظار
          { g.ads = 1; g.adsTo = 1; S.ads = true; step(90); let ring = 0, next = 0; for (let i = 0, n = 0; i < 120; i++) { if (n < shots && i / 60 >= next) { g.fire(); n++; next += 60 / w.rpm; } step(1); ring = Math.max(ring, look().ring); } o.fireAds = { ring }; g.adsTo = 0; S.ads = false; step(120); }
          // الارتداد (البطاقة F12): نابض الرفعة نفسه (js/viewmodel/recoil.js) بالدرجة، وحركة الماسورة على الشاشة بالبكسل. حركة الموديل نفسه (الأجزاء والسكون) مش ارتداد
          { const y0 = g.point('muzzle').y; g.fire(); let pk = 0, at = 0, low = 0, px = 0, back = 0; const L = []; for (let i = 0; i < 90; i++) { step(1); const u = g.recoil.up; L.push(u); if (u > pk) { pk = u; at = i; } px = Math.max(px, y0 - g.point('muzzle').y); } for (let i = at; i < L.length; i++) low = Math.min(low, L[i]); for (let i = L.length - 1; i > at; i--) if (Math.abs(L[i]) > pk * .1) { back = (i + 1) / 60 * 1000; break; } o.kick = { deg: +(pk * 57.3).toFixed(1), px: +px.toFixed(1), over: +(-low / Math.max(pk, 1e-6) * 100).toFixed(1), back: Math.round(back) }; step(60); }
          o.reload = timeline(() => g.reload(w.reload, false), w.reload); o.reloadFull = timeline(() => g.reload(w.reloadFull, true), w.reloadFull); o.draw = timeline(() => g.mount(g.gun, false), .75);
          return o;
        },
        // لقطات البوابة: دايرة العلامة وخطوط 52 و60%
        mark: on => { let d = document.getElementById('fpvmark'); if (!on) return d?.remove(); if (d) return; d = document.createElement('div'); d.id = 'fpvmark'; const H = innerHeight; d.innerHTML = `<i style="position:fixed;left:50%;top:50%;width:${H * .24}px;height:${H * .24}px;margin:${-H * .12}px;border:1px solid #f0f;border-radius:50%"></i><i style="position:fixed;left:0;right:0;top:52%;border-top:1px dashed #0ff"></i><i style="position:fixed;left:0;right:0;top:60%;border-top:1px dashed #0ff"></i><i style="position:fixed;top:0;bottom:0;left:40%;border-left:1px dashed #ff0"></i>`; d.style.cssText = 'position:fixed;inset:0;z-index:99999;pointer-events:none'; document.body.append(d); },
        pose: k => { const w = g.gun.userData.w; if (k === 'ads') { g.ads = g.adsTo = 1; S.ads = true; step(60); } else if (k === 'reload') { g.reload(w.reload, false); step(Math.round(w.reload * 60 * .45)); } else { g.ads = g.adsTo = 0; S.ads = false; step(60); } },
      };
      return [...WEAPONS, ...LOOT_GUNS].map(w => w.id).filter(id => !only || only.includes(id));
    }, process.env.ONLY ? process.env.ONLY.split(',') : null);
    for (const [W, H] of sizes) {
      await p.setViewportSize({ width: W, height: H }); await p.evaluate(() => { __dn.size(); }); await p.waitForTimeout(150);
      for (const h of HANDS) for (const id of ids) {
        if (!await p.evaluate(id => fpv.set(id), id)) { fail(`${kind} ${id}: الموديل الجديد ماوصلش`); continue; }
        await p.evaluate(h => fpv.hand(h), h); const o = await p.evaluate(() => fpv.state()); (res[id] ||= {})[`${W}x${H} ${h}`] = o;
        if (out && W === 844 && kind === 'chromium') for (const k of ['hip', 'ads', 'reload']) { await p.evaluate(k => { fpv.pose(k); fpv.mark(true); }, k); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await p.screenshot({ path: `${out}/${id}_${k}${h === 'left' ? '_L' : ''}.png` }); await p.evaluate(() => { fpv.mark(false); fpv.pose('hip'); }); }
      }
      await p.evaluate(() => fpv.hand('right'));
    }
  } catch (e) { fail(`${kind} test: ${e.message}`); } finally { await b.close(); }
  return res;
}

const res = await run('chromium', SIZES); if (process.env.WK) { const r = await run('webkit', [[844, 390]]); for (const id in r) for (const k in r[id]) (res[id] ||= {})['WK ' + k] = r[id][k]; }
// الحكم: كل سلاح، كل مقاس، كل إيد
const rng = (v, [a, b]) => v >= a && v <= b, rows = {};
for (const id in res) {
  const L = Object.entries(res[id]), all = k => L.map(([, o]) => k(o)), span = k => { const v = all(k).filter(x => x !== null); return v.length ? `${Math.min(...v)}–${Math.max(...v)}` : '-'; };
  for (const [s, o] of L) {
    const tag = `${id} ${s}`, h = o.hip;
    if (!rng(h.top, GATE.top)) fail(`${tag}: أعلى نقطة في الورك ${h.top}% (المطلوب ${GATE.top.join('–')}%)`);
    if (h.muzzle === null || !rng(h.muzzle, GATE.muzzle)) fail(`${tag}: الفوهة عند ${h.muzzle}% من العرض (المطلوب ${GATE.muzzle.join('–')}%)`);
    if (h.left < GATE.left) fail(`${tag}: فيه بكسل عند ${h.left}% من العرض (لازم ≥${GATE.left}%)`);
    if (!rng(h.area, GATE.area)) fail(`${tag}: المساحة ${h.area}% (المطلوب ${GATE.area.join('–')}%)`);
    if (h.ring) fail(`${tag}: ${h.ring} بكسل في دايرة العلامة في الورك`);
    if (o.fire.ring) fail(`${tag}: ${o.fire.ring} بكسل في دايرة العلامة وهو بيضرب`);
    // وهو مصوّب السلاح في النص بالتصميم (الشعيرة على العلامة)، فالدايرة مش فاضية: الحد هنا إن الرشّة ماتزوّدش اللي في الدايرة عن التصويب الساكن بأكتر من 10% (الارتداد بيحرّك الموديل شوية: المقاس 61 لـ69 بكسل على 1200 لـ2100 يعني 3 لـ6%)، والرقم نفسه بيتطبع
    if (o.fireAds.ring > o.ads.ring * (1 + GATE.adsRing)) fail(`${tag}: الرشّة وهو مصوّب زوّدت ${o.fireAds.ring - o.ads.ring} بكسل (الحد ${GATE.adsRing * 100}%) في دايرة العلامة (الساكن ${o.ads.ring})`);
    if (o.ads.sight > GATE.sight) fail(`${tag}: نقطة المنظار بعيدة عن مكان الضربة ${o.ads.sight}% من الارتفاع`);
    if (Math.abs(o.adsMs - o.want) > o.want * GATE.ads) fail(`${tag}: التصويب بياخد ${o.adsMs} مللي والجدول ${o.want}`);
    for (const k of ['reload', 'reloadFull', 'draw']) if (o[k].cover > GATE.cover) fail(`${tag}: ${k} جوه دايرة العلامة ${o[k].cover} مللي`);
    if (o.kick.over > 2) fail(`${tag}: الارتداد بيعدّي مكانه ${o.kick.over}% وهو راجع`); if (o.kick.back < 150 || o.kick.back > 450) fail(`${tag}: الارتداد بيرجع في ${o.kick.back} مللي (150–400)`);
    if (o.hip.mirror !== s.endsWith('left')) fail(`${tag}: ${s.endsWith('left') ? 'الضرب بالشمال والسلاح لسه يمين' : 'السلاح في الشمال'}`);
  }
  rows[id] = { 'أعلى %': span(o => o.hip.top), 'فوهة %': span(o => o.hip.muzzle), 'أقصى شمال %': span(o => o.hip.left), 'دخول الدراع %': span(o => o.hip.enter), 'مساحة %': span(o => o.hip.area), 'دايرة ورك': span(o => o.hip.ring), 'دايرة ضرب': span(o => o.fire.ring), 'منظار %H': span(o => o.ads.sight), 'تصويب ms': span(o => o.adsMs), 'جدول ms': L[0][1].want, 'تعمير ms': span(o => Math.max(o.reload.cover, o.reloadFull.cover)), 'سحب ms': span(o => o.draw.cover), 'ارتداد °': span(o => o.kick.deg), 'ارتداد px': span(o => o.kick.px), 'تعدّي %': span(o => o.kick.over), 'رجوع ms': span(o => o.kick.back) };
}
console.table(rows); if (out) writeFileSync(`${out}/fpv.json`, JSON.stringify({ res, rows, bad }, null, 1));
const uniq = [...new Set(bad.map(x => x.replace(/^(\S+) \d+x\d+ (\w+)/, '$1 $2')))];
console.log(bad.length ? `FAIL ${bad.length} (${uniq.length} مختلفين)\n` + uniq.slice(0, 80).join('\n') : 'PASS fpv'); process.exit(bad.length ? 1 : 0);
