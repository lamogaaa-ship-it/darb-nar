// العلامة والسكوب (SHIP 3.3، بطاقة docs/standards/reticle-scope.md R1–R15): Chromium بكاميرا وهمية في التدريب، محاكاة مش موبايل.
// أ) فتحة علامة الورك = مساحة الضرب الحقيقية: الطلقة بتتمسك من drones.shoot نفسه (الانتشار اللي اللعبة بعتته فعلًا)، و500 رشّة ببذرة بتوزيع eye/pixel.js rays
//    على البُعد البؤري بتاع كاميرا العالم، وسماح الحكم بيتقاس من drones.shoot بالتجربة (مش من رقم في الكود). لكل سلاح × (ثابت، بعد رشّة، ماشي، تصويب) × مقاسات layout.mjs.
// ب) السكوب بالبكسل من لقطة الشاشة: العدسة، الضلمة برّاها، الشبكة، المركز، النقط بالمل، رقم التكبير والمسافة، الخروج، النفَس. وعلامة الإصابة X، وAPI شكل العلامة.
// node tests/reticle.mjs [url]     ONLY=kaser,saqr  SIZES=844x390  OUT=فولدر (لقطات 667 و844 و915 + reticle.json)
import { mkdirSync, writeFileSync } from 'node:fs';
import { open } from './lib.mjs';
import { byId as w8 } from '../js/weapons.js';
const url = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), out = process.env.OUT; if (out) mkdirSync(out, { recursive: true });
const ALL = [[568, 320], [640, 360], [667, 375], [740, 360], [812, 375], [844, 390], [896, 414], [915, 412], [932, 430]], SHOTS = [667, 844, 915];
const SIZES = process.env.SIZES ? process.env.SIZES.split(',').map(s => s.split('x').map(Number)) : ALL;
// البوابات: البطاقة R1–R15 وبنود الـbrief (100% جوه، والفتحة مش أوسع من أبعد طلقة بأكتر من 15%)
const HOLD = 180;   // BLOOM.holdMs للوضع (ب)
const GATE = { tight: 1.15, px: .6, open: 50, close: [200, 800], ads: .45, lens: [.95, 1.0], alpha: .95, thin: .25, post: [.7, 1.4], center: .5, dots: .05, dotMin: 3, breath: 1, out: 250, enter: [300, 450], ring: .12, mark: [80, 200] };
const bad = [], fail = m => bad.push(m), res = {};

for (const [W, H] of SIZES) {
  const key = `${W}x${H}`, { b, c } = await open('chromium', { w: W, h: H }); res[key] = {};
  try {
    const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', e => fail(`${key} page: ${e.message}`));
    await p.goto(`${url}/?debug`); await p.waitForFunction(() => window.__dn?.gun.gun); await p.tap('#go-solo'); if (await p.evaluate(() => document.body.dataset.screen === 'warn')) await p.tap('#okwarn'); await p.waitForFunction(() => __dn.S.live);
    const ids = await p.evaluate(async only => {
      const { WEAPONS, LOOT_GUNS, byId } = await import('/js/weapons.js'), { rays } = await import('/js/eye/pixel.js'), S = __dn.S, g = __dn.gun, D = __dn.drones, T = __dn.THREE;
      setInterval(() => { S.hp = 100; S.alive = true; S.reloading = 0; if (S.cur) S.ammo[S.cur] = 99; }, 30);
      const raf = () => new Promise(r => requestAnimationFrame(r)), frames = async n => { for (let i = 0; i < n; i++) await raf(); }, wait = ms => new Promise(r => setTimeout(r, ms));
      const cross = document.getElementById('cross'), gap = () => parseFloat(cross.style.getPropertyValue('--g')) || parseFloat(getComputedStyle(cross).getPropertyValue('--g')) || 0;
      const F = () => innerHeight / 2 / Math.tan(D.cam.fov * Math.PI / 360) * (D.cam.zoom || 1);   // بُعد كاميرا العالم البؤري ببكسل الشاشة (الطلقة بتتحسب بيها في drones.shoot)
      const key = (code, up) => dispatchEvent(new KeyboardEvent(up ? 'keyup' : 'keydown', { code })), fire = () => { key('Space'); key('Space', true); };
      // سماح الحكم في التدريب: هدف صغير قدام الكاميرا على بُعد L، ونقرّبه من خط الطلقة لحد ما تتحسب (الطلقة من غير انتشار)
      const slack = (() => {
        const real = D.shoot.bind(D), q = D.cam.quaternion.clone(), list = D.list, shots = D.shots, L = 10, o = { g: new T.Object3D(), k: { size: .001, dmg: 0, pts: 0 }, hp: 1e9, kind: 'probe' }; let lo = 0, hi = 2;
        D.list = [o]; D.shots = []; D.cam.quaternion.identity();
        for (let i = 0; i < 30; i++) { const x = (lo + hi) / 2; o.g.position.set(x, 0, -L); o.hp = 1e9; if (real(byId.kaser, 0)) lo = x; else hi = x; }
        D.list = list; D.shots = shots; D.cam.quaternion.copy(q); return (lo - .001 * .78) / L;
      })();
      const log = []; D.shoot = (w, s) => { log.push({ s, g: gap(), F: F(), z: S.zoom, t: performance.now() }); return null; };
      let seed = 1; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      // 500 رشّة ببذرة على الطلقة دي: أبعد مكان ممكن يتصاب = أبعد رشّة + سماح الحكم
      const judge = (w, h, n = 500) => { seed = 1234 + w.id.length; let far = 0; for (let i = 0; i < Math.ceil(n / (w.pellets || 1)); i++) for (const r of rays(w, h.s, h.F, rnd)) far = Math.max(far, Math.hypot(r.x, r.y)); const reach = far + slack * h.F; return { g: +h.g.toFixed(2), reach: +reach.toFixed(2), inside: reach <= h.g + .6, tight: h.g <= 1.15 * reach, ang: +(h.g / h.F - slack).toFixed(5) }; };
      const ads = async on => { if (S.ads !== on) key('KeyF'); const w = byId[S.cur], t0 = performance.now(); while (performance.now() - t0 < 2500) { await raf(); if (Math.abs(S.zoom - (on ? w.zoom : 1)) < .01 && Math.abs(g.ads - (on ? 1 : 0)) < .02) break; } await frames(4); };
      const calm = async () => { S.bloom = 0; S.next = 0; S.hold = false; await frames(4); };
      const spray = async (w, move) => {
        await calm(); const n0 = log.length, every = 60000 / w.rpm + 25, hud = document.getElementById('hud'); let x = innerWidth * .3; if (move) hud.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, clientX: x, clientY: innerHeight * .5, bubbles: true }));
        const t0 = performance.now(); let last = 0; if (w.auto) S.hold = true;
        while (performance.now() - t0 < (w.auto ? 1000 : Math.min(1700, every * 3))) { await raf(); if (!w.auto && performance.now() - last > every) { fire(); last = performance.now(); } if (move) { x += 6; dispatchEvent(new PointerEvent('pointermove', { pointerId: 7, clientX: x, clientY: innerHeight * .5 + Math.sin(x / 30) * 20 })); } }
        S.hold = false; if (move) dispatchEvent(new PointerEvent('pointerup', { pointerId: 7 }));
        return log.slice(n0);
      };
      window.R8 = {
        slack,
        set: async id => { await ads(false); S.cur = id; S.ammo[id] = 99; await g.set(byId[id]); await calm(); await frames(10); },
        // ثابت: طلقة واحدة، وبعدها الفتحة بتفتح إمتى (مللي)
        still: async id => { const w = byId[id]; await calm(); const g0 = gap(); fire(); const h = log.at(-1), t0 = performance.now(); let open = null; while (performance.now() - t0 < 300) { await raf(); if (gap() > g0 + .5) { open = Math.round(performance.now() - t0); break; } } return { ...judge(w, h), open, g0 }; },
        // بعد رشّة: كل الطلقات، وبعد ما تسيب الضرب الفتحة بتقفل في قد إيه
        spray: async (id, move = false) => {
          const w = byId[id], hs = await spray(w, move), J = hs.map(h => judge(w, h)), top = gap(), t0 = performance.now(); let close = null;
          let fall = null; if (!move) { while (performance.now() - t0 < 2500) { await raf(); const v = gap(); if (fall === null && v < top - .3) fall = performance.now(); if (v <= (R8.base[id] || 0) + .5) { close = Math.round(performance.now() - (fall ?? t0)); break; } } }
          return { grow: +(Math.max(0, ...hs.map(h => h.s)) / w.spread).toFixed(3), n: J.length, inside: J.every(j => j.inside), tight: J.every(j => j.tight), total: close === null ? null : Math.round(performance.now() - t0), worst: J.reduce((a, j) => j.g / j.reach > a.g / a.reach ? j : a, J[0] || { g: 0, reach: 1 }), miss: J.filter(j => !j.inside).length, top: +top.toFixed(1), close };
        },
        ads: async id => { const w = byId[id]; await ads(true); await calm(); fire(); const h = log.at(-1), r = judge(w, h); await ads(false); return { ...r, z: +h.z.toFixed(2) }; },
        base: {},
        // BLOOM.holdMs (weapons.js): 0 الافتراضي، وأكبر = الـbloom بيتراكم في الرشّة
        hold: async ms => { const m = await import('/js/weapons.js'); if (m.BLOOM) m.BLOOM.holdMs = ms; await calm(); },
        log,
      };
      const all = [...WEAPONS, ...LOOT_GUNS].map(w => w.id); return only ? all.filter(i => only.split(',').includes(i)) : all;
    }, process.env.ONLY || '');
    const slack = await p.evaluate(() => R8.slack); res[key].slack = +slack.toFixed(5);
    for (const id of ids) {
      const r = res[key][id] = {}; await p.evaluate(id => R8.set(id), id);
      r.still = await p.evaluate(id => R8.still(id), id); await p.evaluate(([id, g]) => { R8.base[id] = g; }, [id, r.still.g0]);
      if (out && SHOTS.includes(W) && id === 'kaser') { await p.evaluate(() => { __dn.S.bloom = 0; }); await p.waitForTimeout(120); await p.screenshot({ path: `${out}/${W}_hip_still.png` }); }
      if (out && SHOTS.includes(W) && id === 'kaser') { await p.evaluate(() => { __dn.S.hold = true; }); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${W}_hip_spray.png` }); await p.evaluate(() => { __dn.S.hold = false; }); await p.waitForTimeout(900); }
      r.spray = await p.evaluate(id => R8.spray(id), id);
      r.move = await p.evaluate(id => R8.spray(id, true), id);
      // الوضع (ب): المفتاح مفتوح 180 مللي. الفتحة لازم تكبر مع الرشّة وتقفل في 200–800 مللي، وبرضه 100% جوّاها
      await p.evaluate(h => R8.hold(h), HOLD); r.heldOpen = (await p.evaluate(id => R8.still(id), id)).open; r.held = await p.evaluate(id => R8.spray(id), id); await p.evaluate(() => R8.hold(0));
      r.ads = await p.evaluate(id => R8.ads(id), id);
      const say = (ok, m) => { if (!ok) fail(`${key} ${id}: ${m}`); };
      say(r.still.inside, `ثابت: أبعد مكان بيتصاب ${r.still.reach} بكسل برّه الفتحة ${r.still.g}`); say(r.still.tight, `ثابت: الفتحة ${r.still.g} أوسع من أبعد إصابة ${r.still.reach} بأكتر من 15%`);
      for (const k of ['spray', 'move']) { const s = r[k], n = k === 'spray' ? 'بعد رشّة' : 'ماشي'; say(s.n > 0, `${n}: مفيش طلقات`); say(s.inside, `${n}: ${s.miss} من ${s.n} طلقة برّه الفتحة (${s.worst.reach} > ${s.worst.g})`); say(s.tight, `${n}: الفتحة ${s.worst.g} أوسع من أبعد إصابة ${s.worst.reach} بأكتر من 15%`); }
      say(r.ads.inside, `تصويب: أبعد إصابة ${r.ads.reach} برّه ${r.ads.g}`); say(r.ads.tight, `تصويب: الفتحة ${r.ads.g} أوسع من ${r.ads.reach} بأكتر من 15%`);
      // R10 بيتقاس بس لو الـbloom بيتراكم فعلًا في الطلقات (الانتشار اللي اتبعت أكبر من الأصلي). بأرقام التوازن الحالية بيرجع صفر قبل الطلقة اللي بعدها، فالعلامة صح لما تفضل ثابتة
      { const h = r.held, n = `مفتاح الـbloom ${HOLD}`; say(h.inside, `${n}: ${h.miss} من ${h.n} طلقة برّه الفتحة`); say(h.tight, `${n}: الفتحة ${h.worst.g} أوسع من أبعد إصابة ${h.worst.reach} بأكتر من 15%`); if (w8[id].auto) { say(h.grow > 1.3, `${n}: الانتشار ماكبرش في الرشّة (×${h.grow})`); say(r.heldOpen !== null && r.heldOpen <= GATE.open, `${n}: الفتحة بتفتح بعد ${r.heldOpen} مللي (≤${GATE.open})`); say(h.close !== null && h.close >= GATE.close[0] && h.close <= GATE.close[1], `${n}: الفتحة بتقفل في ${h.close} مللي (${GATE.close.join('–')})`); } }
      say(r.spray.grow <= 1.01, `الوضع الافتراضي: الانتشار كبر في الرشّة ×${r.spray.grow} (المفروض ثابت)`); say(r.spray.top <= r.still.g0 * 1.03 + .6, `الوضع الافتراضي: العلامة كبرت في الرشّة (فريم سماح 3% بالكتير) ${r.spray.top} > ${r.still.g0}`);
      r.grows = r.spray.grow > 1.01; if (r.grows) { say(r.still.open !== null && r.still.open <= GATE.open, `الفتحة بتفتح بعد ${r.still.open} مللي (≤${GATE.open})`); say(r.spray.close !== null && r.spray.close >= GATE.close[0] && r.spray.close <= GATE.close[1], `الفتحة بتقفل في ${r.spray.close} مللي (${GATE.close.join('–')})`); }
      r.adsK = +(r.ads.ang / r.still.ang).toFixed(3); say(r.adsK <= GATE.ads + .02, `التصويب بيضيّق الانتشار لـ${r.adsK} بالزاوية (≤${GATE.ads})`);
    }
    // علامة الإصابة X: في النص، والمدة لكل نوع، ولون الراس والقتل غير الجسم
    if (!process.env.ONLY || process.env.ONLY.includes('kaser')) {
      const mk = await p.evaluate(async () => {
        const fx = __dn.fx, raf = () => new Promise(r => requestAnimationFrame(r)), o = {};
        for (const t of ['body', 'head', 'kill']) { await new Promise(r => setTimeout(r, 700)); fx.stamp(t, [1, 1, 1]); const t0 = performance.now(); let prev = 0; while (fx.mark.t < 9 && performance.now() - t0 < 2000) { prev = fx.mark.t; await raf(); } o[t] = Math.round(prev * 1000); }   // بساعة المؤثرات نفسها (مجموع dt)، مش ساعة الحيطة
        return o;
      });
      res[key].mark = mk; for (const t of ['body', 'head']) if (mk[t] < GATE.mark[0] || mk[t] > GATE.mark[1] + 40) fail(`${key} علامة الإصابة ${t}: ${mk[t]} مللي (${GATE.mark.join('–')})`);
    }
    // السكوب: القناصة في التصويب
    if (!process.env.ONLY || process.env.ONLY.includes('saqr')) {
      await p.evaluate(() => R8.set('saqr'));
      const enter = await p.evaluate(async () => { const S = __dn.S, g = __dn.gun; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' })); const t0 = performance.now(); let t9 = null; while (performance.now() - t0 < 2500) { await new Promise(r => requestAnimationFrame(r)); if (t9 === null && g.ads >= .9) t9 = performance.now() - t0; if (g.ads > .99 && Math.abs(S.zoom - 4) < .01) break; } return Math.round(t9); });
      // النفَس: أقصى إزاحة لحافة العدسة في 3 ثواني، بنسبة من الارتفاع
      const breath = await p.evaluate(async () => { const s = __dn.gun.scope, t0 = performance.now(); let m = 0; while (performance.now() - t0 < 3000) { await new Promise(r => requestAnimationFrame(r)); m = Math.max(m, Math.abs(s.sway.x), Math.abs(s.sway.y)); } return +(m * Math.min(innerWidth, innerHeight) / 2 / innerHeight * 100).toFixed(2); });
      await p.evaluate(() => document.body.classList.add('calm')); await p.waitForTimeout(400);
      if (out && SHOTS.includes(W)) await p.screenshot({ path: `${out}/${W}_scope.png` });
      const sc = await p.evaluate(async () => {
        // طبقة السكوب لوحدها (scope.js نفسه) على خلفية شفافة: الألفا واللون بالبكسل، من غير ما الدنيا ورا تلخبط القياس
        const g = __dn.gun, s = g.scope, Rr = g.r, gl = Rr.getContext(), Wd = gl.drawingBufferWidth, Hd = gl.drawingBufferHeight, k = Wd / innerWidth, cx = Wd / 2, cy = Hd / 2, buf = new Uint8Array(Wd * Hd * 4);
        const c0 = Rr.getClearColor(new __dn.THREE.Color()), a0 = Rr.getClearAlpha(); Rr.setClearColor(0, 0); Rr.clear(); s.render(Rr, g.cam); gl.readPixels(0, 0, Wd, Hd, gl.RGBA, gl.UNSIGNED_BYTE, buf); Rr.setClearColor(c0, a0);
        const at = (X, Y) => { X = Math.round(X); Y = Math.round(Hd - 1 - Y); const i = (Y * Wd + X) * 4; return [buf[i], buf[i + 1], buf[i + 2], buf[i + 3] / 255]; }, A = (X, Y) => at(X, Y)[3], o = {};
        // العدسة: الزجاج اللي باين (ألفا أقل من النص) على عمود جنب النص بـ3% من الارتفاع
        const col = cx + .03 * Hd, edge = dir => { for (let y = cy + dir * .05 * Hd; y > 0 && y < Hd - 1; y += dir) { let on = true; for (let j = 0; j < 3 && on; j++) on = A(col, y + dir * j) > .5; if (on) return y; } return dir < 0 ? 0 : Hd - 1; }, top = edge(-1), bot = edge(1);
        o.lens = +(Math.sqrt(((bot - top) / 2) ** 2 + (.03 * Hd) ** 2) * 2 / Hd).toFixed(3); const R = o.lens / 2 * Hd;
        // برّه العدسة: الألفا جنبها بـ4% من الارتفاع، وفي الركن
        o.alpha = +Math.min(A(cx - R - .04 * Hd, cy + .03 * Hd), A(2, 2), A(Wd - 3, Hd - 3)).toFixed(3);
        // عرض الخط (ألفا > نص) حوالين نقطة، أفقي أو رأسي، بالبكسل CSS
        const width = (X, Y, vert) => { let w = 0; for (let d = -Math.round(.04 * Hd); d <= .04 * Hd; d++) if ((vert ? A(X + d, Y) : A(X, Y + d)) > .5) w++; return w / k; };
        o.thin = +(Math.min(...[.07, .13, .19, .26].map(f => width(cx, cy - f * Hd, true))) / innerHeight * 100).toFixed(3);
        o.post = +(width(cx - .9 * R, cy, false) / innerHeight * 100).toFixed(2); o.postIn = +(width(cx - .62 * R, cy, false) / innerHeight * 100).toFixed(2);
        // المركز: البكسلات الحمرا
        let rx = 0, ry = 0, rn = 0; for (let y = cy - .05 * Hd; y < cy + .05 * Hd; y++) for (let X = cx - .05 * Hd; X < cx + .05 * Hd; X++) { const [r, gg, b, a] = at(X, y); if (a > .5 && r > 170 && gg < 120 && b < 90) { rx += X; ry += y; rn++; } }
        o.center = rn ? +(Math.hypot(rx / rn - cx, ry / rn - cy) / Hd * 100).toFixed(2) : null;
        // نقط المل: الشُرط اللي بتعدّي الخط الأفقي، فوقه بـ2 بكسل (برّه الخط وجوه الشُرطة)، من بعد الفتحة لحد نص العدسة
        const ry0 = cy - 2 * k, xs = []; let inRun = false, s0 = 0; for (let X = cx + .02 * Hd; X < cx + R * .5; X++) { const d = A(X, ry0) > .5; if (d && !inRun) { inRun = true; s0 = X; } if (!d && inRun) { inRun = false; xs.push((s0 + X) / 2); } }
        const gaps = xs.slice(1).map((v, i) => v - xs[i]).sort((a, b) => a - b); o.dot = gaps.length ? +(gaps[gaps.length >> 1] / k).toFixed(2) : null; o.dots = xs.length;
        const D = __dn.drones, F = innerHeight / 2 / Math.tan(D.cam.fov * Math.PI / 360) * (D.cam.zoom || 1); o.F = +F.toFixed(1); o.mil = s.mil ?? null; o.zoom = +(D.cam.zoom || 1).toFixed(2);
        o.dotMil = o.dot && o.mil ? +(o.dot / (o.mil * .001 * F)).toFixed(3) : null;
        // الأرقام جنب الشبكة
        const lab = document.getElementById('scopenum'), Rc = R / k; o.label = lab && lab.offsetParent !== null ? lab.textContent : null; if (lab) { const r = lab.getBoundingClientRect(), d = Math.hypot(r.x + r.width / 2 - innerWidth / 2, r.y + r.height / 2 - innerHeight / 2); o.labelAt = +(d / innerHeight * 100).toFixed(1); o.labelIn = d + Math.hypot(r.width, r.height) / 2 < Rc; }
        if (s.read) { s.read(F, D.cam.zoom, 23.6); o.label2 = lab?.textContent ?? null; s.read(F, D.cam.zoom, null); }
        return o;
      });
      await p.evaluate(() => document.body.classList.remove('calm'));
      const exit = await p.evaluate(async () => { const g = __dn.gun; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' })); const t0 = performance.now(); while (performance.now() - t0 < 1500) { await new Promise(r => requestAnimationFrame(r)); if (g.ads <= .1) return Math.round(performance.now() - t0); } return null; });
      sc.gone = await p.evaluate(async () => { await new Promise(r => setTimeout(r, 300)); const e = document.getElementById('scopenum'); return !e || e.offsetParent === null; });
      Object.assign(sc, { enter, exit, breath }); res[key].scope = sc;
      const say = (ok, m) => { if (!ok) fail(`${key} سكوب: ${m}`); };
      say(sc.lens >= GATE.lens[0] && sc.lens <= GATE.lens[1] + .01, `العدسة ${sc.lens} من الارتفاع (${GATE.lens.join('–')})`);
      say(sc.alpha === null || sc.alpha >= GATE.alpha, `برّه العدسة ألفا ${sc.alpha} (≥${GATE.alpha})`);
      say(sc.thin <= Math.max(GATE.thin, 100 / H) + 120 / H && sc.thin > 0, `الخط الرفيع ${sc.thin}% (≤${GATE.thin}% أو 1 بكسل)`);
      say(sc.post >= GATE.post[0] && sc.post <= GATE.post[1], `العمود التخين ${sc.post}% (${GATE.post.join('–')})`); say(sc.postIn < sc.post, `العمود مش بيدق ناحية النص (${sc.postIn} جوه، ${sc.post} برّه)`);
      say(sc.center !== null && sc.center <= GATE.center, `مركز الشبكة بعيد عن مكان الضربة ${sc.center}%`);
      say(sc.mil !== null && sc.dotMil !== null && Math.abs(sc.dotMil - 1) <= GATE.dots, `النقط: ${sc.dot} بكسل والمعلن ${sc.mil} مل = ${sc.mil ? (sc.mil * .001 * sc.F).toFixed(2) : '?'} بكسل`);
      say(sc.dot !== null && sc.dot / H * 100 >= GATE.dotMin, `النقط أقرب من ${GATE.dotMin}% من الارتفاع (${sc.dot})`);
      say(sc.label !== null && sc.label.includes('×' + +sc.zoom.toFixed(1)) && sc.label.includes('—'), `رقم التكبير والمسافة: «${sc.label}» والتكبير الفعلي ×${sc.zoom}`);
      say(sc.label2 && sc.label2.includes('24م'), `المسافة مش مكتوبة: «${sc.label2}»`); say(sc.labelAt >= GATE.ring * 100 && sc.labelIn, `مكان الأرقام ${sc.labelAt}% من النص (برّه ${GATE.ring * 100}% وجوه العدسة)`);
      say(sc.enter >= GATE.enter[0] && sc.enter <= GATE.enter[1], `الدخول ${sc.enter} مللي (${GATE.enter.join('–')})`); say(sc.exit !== null && sc.exit <= GATE.out, `الخروج ${sc.exit} مللي (≤${GATE.out})`);
      say(sc.breath <= GATE.breath, `النفَس ${sc.breath}% (≤${GATE.breath})`); say(sc.gone, 'الأرقام لسه باينة بعد الخروج من السكوب');
    }
    // شكل العلامة (API من غير واجهة): بيتطبّق ويتحفظ، والقيمة البايظة في التخزين مابتوقّعش حاجة
    if (SIZES[0] === SIZES.find(s => s === SIZES[0]) && W === SIZES[0][0]) {
      const st = await p.evaluate(async () => {
        const m = await import('/js/ui/reticle.js'), r = m.reticle, o = { api: typeof r.setStyle === 'function' && typeof r.getStyle === 'function' }; if (!o.api) return o;
        const c = document.getElementById('cross'), two = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))), G = () => parseFloat(c.style.getPropertyValue('--g')); __dn.S.bloom = 0; let g0 = G(); for (let i = 0, same = 0; i < 200 && same < 10; i++) { await two(); const v = G(); same = v === g0 ? same + 1 : 0; g0 = v; } r.setStyle({ color: '#3cff9a', thick: 3.5, extra: 4, dot: false }); await two();
        const i = c.querySelector('i'), u = c.querySelector('u'); o.thick = parseFloat(i.style.width); o.dot = getComputedStyle(u).display; o.extra = +(G() - g0).toFixed(1); o.color = getComputedStyle(i).backgroundColor; o.saved = localStorage.getItem(m.STYLE_KEY);
        localStorage.setItem(m.STYLE_KEY, '{بايظ'); let threw = false; try { r.load(); } catch { threw = true; } o.junk = { threw, style: r.getStyle() }; localStorage.setItem(m.STYLE_KEY, JSON.stringify({ thick: 'x', extra: 1e9, color: 'javascript:1', dot: 3 })); r.load(); o.clamp = r.getStyle(); r.setStyle(m.STYLE0); return o;
      });
      res.style = st; if (!st.api) fail('العلامة: مفيش setStyle/getStyle');
      else {
        if (st.thick !== 3.5 || st.dot !== 'none' || Math.abs(st.extra - 4) > .6 || !/60, 255, 154/.test(st.color) || !st.saved) fail(`العلامة: الشكل ماتطبّقش أو ماتحفظش ${JSON.stringify(st)}`);
        if (st.junk.threw || st.clamp.extra > 30 || typeof st.clamp.thick !== 'number' || !/^#[0-9a-f]{6}$/i.test(st.clamp.color)) fail(`العلامة: قيمة بايظة في التخزين ${JSON.stringify(st.junk)} ${JSON.stringify(st.clamp)}`);
      }
    }
    await p.close();
  } catch (e) { fail(`${key}: وقف ${e.message.split('\n')[0]}`); } finally { await b.close(); }
}
// الجدول: أسوأ رقم على المقاسات
const rows = {}; for (const [k, R] of Object.entries(res)) for (const [id, r] of Object.entries(R)) { if (!r?.still) continue; const o = rows[id] ||= { 'bloom بيتراكم': [], [`مفتاح ${HOLD}: انتشار×`]: [], [`مفتاح ${HOLD}: تقفل ms`]: [], [`مفتاح ${HOLD}: تفتح ms`]: [], 'فتحة/إصابة ثابت': [], 'رشّة': [], 'ماشي': [], 'تصويب': [], 'تصويب بالزاوية': [], 'تفتح ms': [], 'تقفل ms': [] }; o['bloom بيتراكم'].push(r.spray.grow); o[`مفتاح ${HOLD}: انتشار×`].push(r.held.grow); o[`مفتاح ${HOLD}: تقفل ms`].push(r.held.close ?? NaN); o[`مفتاح ${HOLD}: تفتح ms`].push(r.heldOpen ?? NaN); o['فتحة/إصابة ثابت'].push(r.still.g / r.still.reach); o['رشّة'].push(r.spray.worst.g / r.spray.worst.reach); o['ماشي'].push(r.move.worst.g / r.move.worst.reach); o['تصويب'].push(r.ads.g / r.ads.reach); o['تصويب بالزاوية'].push(r.adsK); o['تفتح ms'].push(r.still.open ?? 999); o['تقفل ms'].push(r.spray.close ?? 9999); }
const rng = a => { const v = a.filter(x => isFinite(x)); return v.length ? `${+Math.min(...v).toFixed(2)}–${+Math.max(...v).toFixed(2)}` : '-'; };
console.table(Object.fromEntries(Object.entries(rows).map(([id, o]) => [id, Object.fromEntries(Object.entries(o).map(([k, v]) => [k, rng(v)]))])));
const scs = Object.entries(res).filter(([, R]) => R.scope).map(([k, R]) => [k, R.scope]); if (scs.length) console.table(Object.fromEntries(scs.map(([k, s]) => [k, { عدسة: s.lens, ألفا: s.alpha, رفيع: s.thin, عمود: `${s.postIn}/${s.post}`, مركز: s.center, نقطة: s.dot, مل: s.mil, 'نقطة/مل': s.dotMil, رقم: s.label, دخول: s.enter, خروج: s.exit, نفس: s.breath }])));
console.log('سماح الحكم المقاس:', Object.entries(res).filter(([k]) => k !== 'style').map(([k, R]) => `${k} ${R.slack}`).join('، '), '| علامة الإصابة:', JSON.stringify(Object.values(res).find(R => R.mark)?.mark));
if (out) writeFileSync(`${out}/reticle.json`, JSON.stringify({ gate: GATE, res, bad }, null, 1));
const uniq = [...new Set(bad)]; console.log(uniq.length ? `FAIL ${bad.length} (${uniq.length} مختلفين)\n` + uniq.slice(0, 80).join('\n') : 'PASS reticle'); process.exit(uniq.length ? 1 : 0);
