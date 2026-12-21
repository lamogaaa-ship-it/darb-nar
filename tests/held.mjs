// سلاح الخصم في إيده + منظور الكتف + السكوب. محاكاة في Chromium بلاعبين مصنوعين وبكشف حقيقي على لاعب مرسوم. مش موبايل حقيقي.
// شكل الخصم رقمي (js/viewmodel/look.js): ماتش وكشف حقيقي من غير أي بكسل ولا أمر رسم عليه، وبعدها المفتاح بيتفتح وكل اللي كان بيتختبر لسه بيتختبر.
// node tests/held.mjs [url]   (OUT=فولدر الصور، WK=1 على WebKit). جزء اللعبة الكاملة محتاج ربط main.js (docs/patches/weapons-w3.patch)
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PeerServer } from 'peer';
import { open, lab, foe, onBody, BODYFILES } from './lib.mjs';
const url = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), out = process.env.OUT, bad = [], info = {}, fig = fileURLToPath(new URL('./figure.js', import.meta.url)); if (out) mkdirSync(out, { recursive: true });
const kind = process.env.WK ? 'webkit' : 'chromium', ok = (v, m) => { if (!v) bad.push(m); };

async function unit() {
  const { b, c } = await open(kind, { w: 844, h: 390 }); try {
    const p = await c.newPage(); p.on('pageerror', e => bad.push('unit page: ' + e.message)); await p.goto(`${url}/?debug`); await p.waitForFunction(() => window.__dn?.gun.gun);
    const r = await p.evaluate(async () => {
      const { Held } = await import('/js/viewmodel/held.js'), { GUNS } = await import('/js/viewmodel/manifest.js'), T = __dn.THREE, e = [], say = (v, t) => v || e.push(t), W = 844, H = 390, cam = new T.PerspectiveCamera(50, W / H, .1, 100), F = H / 2 / Math.tan(25 * Math.PI / 180);
      const held = new Held(__dn.gun.r, __dn.gun.scene.environment), dt = 1 / 60, info = {}; held.resize(W, H);
      // لاعب بالمتر حوالين صدره: x يمين الشاشة، y فوق
      const man = (id, { x = W / 2, y = H / 2, d = 3, v = 1, jig = 0, hands = [[-.09, -.16], [.09, -.16]], fade = 1, lost = false, zoom = 1 } = {}) => { const k = F * zoom / d, j = () => (Math.random() - .5) * jig, pt = (a, b, s = 1) => ({ x: x + a * k + j(), y: y - b * k + j(), v: s }); return { id, dist: d, fade, lost, conf: 1, chest: { x, y, r: .2 * k }, box: { x: 0, y: 0, w: 0, h: 0 }, pts: { head: { ...pt(0, .4), r: .1 * k }, shR: pt(-.18, .14), shL: pt(.18, .14), elR: pt(-.27, -.1), elL: pt(.27, -.1), wrR: pt(...hands[0], v), wrL: pt(...hands[1], v) } }; };
      let guns = { a: 'kaser', b: 'hoga' }; const gunOf = id => guns[id], run = (n, f) => { for (let i = 0; i < n; i++) held.update(f(i), gunOf, dt, cam); }, ready = async f => { for (let i = 0; i < 300; i++) { run(1, () => f()); if (held.slots.filter(s => s.id !== null).every(s => s.gun === guns[s.id] && s.sw === 1)) return; await new Promise(r => setTimeout(r, 10)); } e.push('الموديل ماوصلش'); };
      const at = (id = 'a') => { const s = held.slot(id), q = s.g.position.clone().project(held.cam); return [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H]; };
      // كل سلاح: المقاس بالمسافة، وقريب من الإيد، وdraw calls
      for (const g of Object.keys(GUNS)) { guns = { a: g }; held.clear(); await ready(() => [man('a')]); run(60, () => [man('a')]); const s = held.slot('a'), q = at(), k = F / 3; say(Math.hypot(q[0] - W / 2, q[1] - (H / 2 + .13 * k)) < .1 * k, g + ': بعيد عن الإيد ' + q.map(Math.round)); say(s.a > .95, g + ': مش باين');
        const len = d => { run(90, () => [man('a', { d })]); const a = held.point('a', 'muzzle'); const s = held.slot('a'); const b = s.in.localToWorld(new T.Vector3(0, 0, GUNS[g].back)).project(held.cam); return Math.hypot(a.x - (b.x + 1) / 2 * W, a.y - (1 - b.y) / 2 * H); }, l3 = len(3), l6 = len(6); say(l3 / l6 > 1.7 && l3 / l6 < 2.6, `${g}: المقاس مش ماشي مع المسافة ${l3 | 0}/${l6 | 0}`); info[g] = `${l3 | 0}px@3m ${l6 | 0}px@6m`;
        held.r.info.reset(); held.render(); info[g] += ` ${held.r.info.render.calls} calls ${held.r.info.render.triangles} tris`; say(held.r.info.render.calls <= 2, g + ': draw calls ' + held.r.info.render.calls); }
      // رعشة 6px: السلاح أهدى بكتير. وحركة حقيقية: مايتأخرش
      guns = { a: 'kaser', b: 'hoga' }; held.clear(); await ready(() => [man('a')]); run(60, () => [man('a')]); let m = 0, turn = 0, last = null, lq = null; run(120, () => { if (held.slot('a').gun) { const q = at(), s = held.slot('a'); if (last) { m = Math.max(m, Math.hypot(q[0] - last[0], q[1] - last[1])); turn = Math.max(turn, s.q.angleTo(lq)); } last = q; lq = s.q.clone(); } return [man('a', { jig: 6 })]; }); say(m < 5 && turn < .1, `بيترعش ${m.toFixed(1)}px ${turn.toFixed(2)}rad`); info.jitter = `${m.toFixed(1)}px ${turn.toFixed(2)}rad`;
      let x = W / 2; run(60, () => [man('a', { x: x += 4 })]); say(Math.abs(at()[0] - x) < 25, 'بيتأخر عن اللاعب ' + (at()[0] - x | 0)); info.lag = `${at()[0] - x | 0}px`;
      // المعصمين مستخبيين: قدام الصدر ومن غير نطة
      held.clear(); await ready(() => [man('a')]); run(60, () => [man('a')]); last = at(); m = 0; run(90, () => { const q = at(); m = Math.max(m, Math.hypot(q[0] - last[0], q[1] - last[1])); last = q; return [man('a', { v: 0, hands: [[-.5, .4], [.5, -.6]] })]; }); say(m < 9, 'نط لما الإيد استخبت ' + m.toFixed(1)); { const q = at(); say(Math.hypot(q[0] - W / 2, q[1] - H / 2) < .16 * F / 3, 'معصم مستخبي: مش قدام الصدر'); }
      // اختفاء: بيبهت بالتدريج ويرجع، ولو خرج من القايمة السلاح يروح
      run(20, i => [man('a', { fade: 1 - i / 19, lost: i > 10 })]); let g0 = held.slot('a').a; say(g0 < .6, 'مابهتش ' + g0); run(30, () => [man('a', { fade: 0, lost: true })]); say(!held.point('a'), 'لسه باين بعد ما اختفى'); run(60, () => [man('a')]); say(held.slot('a').a > .95, 'مارجعش'); held.update([], gunOf, dt, cam); const a1 = held.slot('a')?.a ?? 0; say(a1 > .5, 'اختفى مرة واحدة'); run(30, () => []); say(!held.busy && !held.slot('a'), 'فضل بعد ما خرج');
      // لاعبين اتنين بسلاحين، وبعدين تبديل سلاح
      const two = () => [man('a', { x: 240 }), man('b', { x: 600, d: 4 })]; await ready(two); run(60, two); say(held.slot('a').gun === 'kaser' && held.slot('b').gun === 'hoga' && Math.abs(at('a')[0] - 240) < 20 && Math.abs(at('b')[0] - 600) < 20, 'لاعبين اتنين'); const pa = held.point('a'), pb = held.point('b'); say(pa && pb && pb.dist > pa.dist, 'نقط الماسورة');
      guns.a = 'gabbar'; run(1, two); say(held.slot('a').gun === 'kaser', 'التبديل فجأة'); await ready(two); say(held.slot('a').gun === 'gabbar' && held.slot('b').gun === 'hoga', 'التبديل'); say(held.slot('a').in.children.filter(o => o.isMesh).length === 2, 'القديم لسه موجود');
      held.fire('a'); run(1, two); say(held.slot('a').fire.visible && !held.slot('b').fire.visible, 'نار الماسورة'); let k = 0; run(20, () => { k = Math.max(k, held.slot('a').kick); return two(); }); say(k > .05 && !held.slot('a').fire.visible, 'الارتداد'); held.fire('مفيش'); say(held.point('مفيش') === null, 'لاعب مش موجود');
      // من غير سلاح (الواقع) والجودة الخفيفة
      guns.a = null; run(40, two); say(!held.point('a') && held.point('b'), 'الواقع لسه ماسك سلاح'); document.body.dataset.q = 0; const many = () => 'abcd'.split('').map((id, i) => man(id, { x: 150 + i * 160 })); guns = { a: 'kaser', b: 'hoga', c: 'saqr', d: 'ladgha' }; held.clear(); run(5, many); say(held.slots.filter(s => s.id !== null).length === 2, 'حد اللاعبين في الجودة الخفيفة'); document.body.dataset.q = 2; held.clear(); return { e, info };
    }); bad.push(...r.e.map(x => 'unit: ' + x)); Object.assign(info, r.info);
  } catch (e) { bad.push('unit: ' + e.message); } finally { await b.close(); }
}

// منظور الكتف والسكوب بكل الأسلحة
async function views() {
  const { b, c } = await open(kind, { w: 844, h: 390 }); try {
    const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', e => bad.push('view page: ' + e.message)); await p.goto(`${url}/?debug`); await p.waitForFunction(() => window.__dn?.gun.gun); await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live);
    const r = await p.evaluate(async () => {
      const { byId } = await import('/js/weapons.js'), { GUNS } = await import('/js/viewmodel/manifest.js'), T = __dn.THREE, g = __dn.gun, up = Object.getPrototypeOf(g).update, e = [], say = (v, t) => v || e.push(t), info = {}; g.update = () => { }; const step = n => { for (let i = 0; i < n; i++) up.call(g, 1 / 60); };
      const pos = n => g.gun.getObjectByName(n).getWorldPosition(new T.Vector3());
      // أي بكسل متلوّن حوالين نص الشاشة؟
      const clear = r => { const gl = g.r.getContext(), k = g.r.getPixelRatio(), n = Math.round(r * 2 * k), B = new Uint8Array(n * n * 4), [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight]; g.r.clear(); g.render(); gl.readPixels(w / 2 - n / 2 | 0, h / 2 - n / 2 | 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, B); let c = 0; for (let i = 3; i < B.length; i += 4) c += B[i] > 8; return c; };
      for (const id of Object.keys(GUNS)) {
        g.view = 'first'; g.adsTo = g.ads = 0; await g.set(byId[id]); step(120); const q0 = g.gun.getObjectByName('L_arm').position.clone(); say(clear(16) === 0, id + ': العلامة متغطية في المنظور الأول');
        await g.back.use(true); step(120); say(g.view === 'shoulder' && g.back.g.visible, id + ': الجسم مش باين'); const S = s => g.back.g.localToWorld(new T.Vector3(s === 'L' ? -.178 : .178, -.072, 0)), gun = g.gun.userData.joint, grip = gun.localToWorld(new T.Vector3(...GUNS[id].gripR));
        for (const s of ['L', 'R']) say(pos(s + '_arm').distanceTo(S(s)) < .01, `${id}: دراع ${s} مش في الكتف`); say(pos('R_wrist').distanceTo(grip) < .16, id + ': الإيد سابت المسكة'); say(clear(16) === 0, id + ': العلامة متغطية ورا الكتف'); const m = g.point(); say(m.x > 300 && m.x < 560 && m.y < 390, `${id}: الماسورة ورا الكتف ${m.x | 0},${m.y | 0}`);
        for (const [k, n] of [['fire', 4], ['reload', 25], ['reloadFull', 40]]) { k === 'fire' ? g.fire() : g.reload(1, k === 'reloadFull'); step(n); say([...'LR'].every(s => ['arm', 'elbow', 'wrist'].every(b => pos(s + '_' + b).toArray().every(Number.isFinite))), `${id}: IK باظ في ${k}`); step(120); }
        g.adsTo = 1; step(90); if (byId[id].scope) { say(!g.back.g.visible && g.lens && g.scope.on && g.hold.visible, id + ': السكوب من ورا الكتف'); } else say(clear(16) === 0, id + ': العلامة متغطية في تصويب الكتف'); g.adsTo = 0; step(90);
        g.r.info.reset(); g.render(); info[id] = `${g.r.info.render.calls} calls ${g.r.info.render.triangles} tris`; await g.back.use(false); step(150); say(!g.back.g.visible && g.gun.getObjectByName('L_arm').position.distanceTo(q0) < .03, id + ': مارجعش للمنظور الأول');
      }
      // الشبكة ثابتة على النص مهما الحافة اتهزت، والجودة الخفيفة بتشيل الخرايط وترجّعها
      await g.set(byId.saqr); step(60); g.adsTo = g.ads = 1; step(60); const red = () => { const gl = g.r.getContext(), B = new Uint8Array(4), k = g.r.getPixelRatio(); g.r.clear(); g.render(); gl.readPixels(gl.drawingBufferWidth / 2 + 3 * k | 0, gl.drawingBufferHeight / 2 | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, B); return B[0] > 150 && B[1] < 120; }; const glass = () => { const gl = g.r.getContext(), B = new Uint8Array(4), k = g.r.getPixelRatio(), h = gl.drawingBufferHeight; let m = 0; g.r.clear(); g.render(); for (const [x, y] of [[.12, -.12], [-.12, -.12], [.12, .12], [.07, -.2]]) { gl.readPixels(gl.drawingBufferWidth / 2 + x * h | 0, h / 2 + y * h | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, B); m = Math.max(m, B[3]); } return m; }; say(glass() < 60, 'السلاح داخل جوه العدسة ' + glass()); let R = 0, sx = []; for (let i = 0; i < 12; i++) { step(17); R += red(); sx.push(g.scope.sway.x); } say(R === 12, 'الشبكة سابت نص الشاشة ' + R); say(Math.max(...sx) - Math.min(...sx) > .008, 'النفَس مش شغال');
      g.adsTo = 0; step(60); const mt = []; g.gun.traverse(o => o.isSkinnedMesh && mt.push(o.material)); document.body.dataset.q = 0; step(2); await 0; await new Promise(r => setTimeout(r, 30)); say(mt.every(m => !m.normalMap), 'الجودة الخفيفة'); document.body.dataset.q = 2; step(2); await new Promise(r => setTimeout(r, 30)); say(mt.some(m => m.normalMap), 'رجوع الجودة'); return { e, info };
    }); bad.push(...r.e.map(x => 'view: ' + x)); info.views = r.info;
  } catch (e) { bad.push('views: ' + e.message); } finally { await b.close(); }
}

// الماتش: خصم وزميل، بدرع ومن غيره، وبعد ما يتضرب ويضرب: مفيش بكسل ولا أمر رسم ولا ملف. الحَكَم الحقيقي، والخصم مضاف للغرفة من غير شبكة
async function digital() {
  const port = 9700 + Math.floor(Math.random() * 250), sv = PeerServer({ port, path: '/', host: '127.0.0.1' }), { b, c } = await open(kind, { w: 844, h: 390 }), files = []; try {
    await c.addInitScript({ path: fig }); await c.addInitScript(() => { localStorage.setItem('dn-nick', 'سلمى'); window.__fig = [{ pose: 'two' }]; }); const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', e => bad.push('digital page: ' + e.message)); p.on('request', r => BODYFILES.test(r.url()) && files.push(r.url()));
    await p.goto(`${url}/?debug&ps=127.0.0.1:${port}`); await p.waitForFunction(() => window.__dn?.gun.gun); ok(await p.evaluate(() => !__dn.LOOK.held && !__dn.LOOK.armor && !__dn.LOOK.shield), 'رقمي: مفاتيح LOOK لازم تنزل مقفولة');
    await foe(p); await p.waitForFunction(() => !__dn.fx.active);
    const see = async n => { const r = await onBody(p); ok(r.px === 0 && r.calls === 0, `رقمي ${n}: بكسل ${r.px} وأوامر رسم ${r.calls}`); return `${r.px}/${r.calls}`; }, quiet = () => p.waitForFunction(() => !__dn.fx.active && __dn.seenNow[0]?.fade > .9), set = o => p.evaluate(o => { const r = __dn.room; Object.assign(r.players.p1, o); r.cast({ t: 'hp', id: 'p1', hp: r.players.p1.hp, sh: r.players.p1.sh, heal: true, regen: true }); }, o), got = {};
    got['بدرع'] = await see('خصم بدرع كامل'); await set({ sh: 12 }); got['درع مشروخ'] = await see('درع مشروخ'); await set({ sh: 100 }); got['درع زيادة'] = await see('درع زيادة'); await set({ sh: 0 }); got['من غير درع'] = await see('من غير درع'); await set({ sh: 50 });
    // ضرب طلقة: صوت ونفضة على الشارة بس. وقنبلة بتتجهّز: مفيش حاجة في إيده
    await p.evaluate(() => { __dn.fx.arming('p1', 'frag'); __dn.room.cast({ t: 'shot', id: 'p1', w: 'kaser' }); }); got['بيضرب وبيجهّز قنبلة'] = await see('بيضرب وبيجهّز قنبلة');
    // اتضرب: المؤثر بيبان وبعدها الجسم يرجع نضيف. والشارة هي اللي بتقول الدرع راح
    const hit = d => p.evaluate(d => { const P = __dn.room.players; P.p1.safe = 0; __dn.room.hurt(P.host, P.p1, d, 'kaser', 'body', Date.now(), { part: 'chest', dist: 4 }); }, d); await hit(19); await p.waitForFunction(() => __dn.fx.active); await quiet(); got['بعد إصابة'] = await see('بعد إصابة بثانية');
    ok(await p.evaluate(() => !!document.querySelector('#cards .vs.on')), 'رقمي: علامة الدرع على الشارة'); await hit(31); await p.waitForFunction(() => !document.querySelector('#cards .vs.on')); ok(await p.evaluate(() => document.querySelector('#cards .vs').getAnimations({ subtree: true }).length === 3), 'رقمي: علامة الدرع بتتكسر'); await quiet(); got['بعد كسر الدرع'] = await see('بعد كسر الدرع');
    await hit(500); await p.waitForFunction(() => !__dn.room.players.p1.alive); await p.waitForFunction(() => __dn.room.players.p1.alive && __dn.seenNow[0]); await quiet(); got['بعد الرجوع'] = await see('بعد ما رجع');
    ok(await p.evaluate(() => !__dn.held && !__dn.armor && !__dn.closet), 'رقمي: كود الرسم على الجسم اتحمّل في الماتش'); ok(!files.length, 'رقمي: ملفات اتطلبت ' + files); if (out) await p.screenshot({ path: `${out}/held_digital.png` }); info.digital = got;
  } catch (e) { bad.push('digital: ' + e.message); } finally { await b.close(); sv.close?.(); }
}

// اللعبة كاملة: كشف حقيقي على لاعب مرسوم. الأول والمفتاح مقفول: ولا بكسل. وبعدها المفتاح مفتوح
async function real() {
  const { b, c } = await open(kind, { w: 844, h: 390 }); try {
    await c.addInitScript({ path: fig }); const files = []; c.on('request', r => BODYFILES.test(r.url()) && files.push(r.url())); const p = await lab(c, url);
    await p.waitForFunction(() => __dn.seenNow[0]?.fade > .9 && !__dn.fx.active); { const r = await onBody(p); ok(r.px === 0 && r.calls === 0, `اختبار الكشف: بكسل ${r.px} وأوامر رسم ${r.calls}`); ok(!files.length && await p.evaluate(() => !__dn.held), 'اختبار الكشف: ملفات اتطلبت ' + files); }
    await p.evaluate(async () => { __dn.LOOK.held = true; await __dn.dress(); }); await p.evaluate(() => { document.getElementById('labui').style.display = 'none'; document.getElementById('over').style.visibility = 'hidden'; });
    for (const [g, pose, s] of [['kaser', 'two', 1], ['kaser', 'high', 1], ['kaser', 'one', 1], ['kaser', 'down', 1], ['kaser', 'left', 1], ['dabbour', 'two', 1], ['hoga', 'two', 1], ['saqr', 'two', 1], ['gabbar', 'two', 1], ['ladgha', 'two', 1], ['ladgha', 'one', 1], ['kaser', 'two', .55]]) {
      await p.evaluate(([g, pose, s]) => { __dn.S.main = g; window.__fig = [{ pose, s }]; window.__at = performance.now(); }, [g, pose, s]);
      const done = await p.waitForFunction(g => { const s = __dn.held.slots[0], v = __dn.seenNow[0]; if (!s?.mesh || s.gun !== g || s.sw < 1 || s.a < .9 || !v || performance.now() - __at < 500) return false; const q = s.off.x + s.off.y, still = Math.abs(q - (window.__q ?? 9)) < 5e-4; window.__q = q; return still; }, g, { timeout: 15000, polling: 120 }).catch(() => null); ok(done, `لعبة: ${g} ${pose} مابانش`); if (out) await p.screenshot({ path: `${out}/held_${g}_${pose}_${Math.round(s * 100)}.png` });
    } { const r = await onBody(p); ok(r.px > 200 && r.calls > 0, 'القياس نفسه: السلاح مرسوم والعدّاد مش شايفه ' + JSON.stringify(r)); } ok(!p.errs.length, 'لعبة: ' + p.errs); info.real = 'اتجرّب بالكشف الحقيقي (محاكاة)';
  } catch (e) { bad.push('real: ' + e.message); } finally { await b.close(); }
}
const ONLY = process.env.ONLY; await Promise.all(Object.entries({ unit, views, digital, real }).map(([k, f]) => !ONLY || ONLY === k ? f() : null)); console.log(JSON.stringify({ info, bad }, null, 1)); process.exit(bad.length ? 1 : 0);
