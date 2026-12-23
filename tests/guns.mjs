// الأسلحة الستة بموديلاتها وحركاتها: صور واختبارات في Chromium بكاميرا وهمية. محاكاة، مش موبايل حقيقي.
// node tests/guns.mjs [url]   (OUT=فولدر الصور، ONLY=kaser,saqr، WK=1 يشغّل WebKit كمان)
import { mkdirSync } from 'node:fs';
import { open, expectFail } from './lib.mjs';
const url = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), out = process.env.OUT, bad = [], ids = (process.env.ONLY || 'kaser,dabbour,hoga,saqr,gabbar,ladgha').split(','); if (out) mkdirSync(out, { recursive: true });
const ok = (v, m) => { if (!v) bad.push(m); };
async function play(c, name) {
  const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', e => bad.push(`${name} page: ${e.message}`));
  await p.goto(`${url}/?debug`); await p.waitForFunction(() => window.__dn?.gun.gun); return p;
}
const start = async p => { await p.tap('#go-solo'); if (await p.evaluate(() => document.body.dataset.screen === 'warn')) await p.tap('#okwarn'); await p.waitForFunction(() => __dn.S.live); };
async function run(kind, name, w, h) {
  const { b, c } = await open(kind, { w, h }), info = {};
  try {
    const p = await play(c, name);
    ok(await p.evaluate(() => { const u = __dn.gun.gun.userData; return u.act && !u.hands.visible; }), name + ': شاشة العرض مش بالموديل الجديد أو الإيدين ظاهرة'); if (out) await p.screenshot({ path: `${out}/${name}_home.png` });
    await start(p);
    await p.evaluate(async () => {
      const { byId } = await import('/js/weapons.js'), { GUNS } = await import('/js/viewmodel/manifest.js'), g = __dn.gun, up = Object.getPrototypeOf(g).update, T = __dn.THREE; g.update = () => up.call(g, 0); setInterval(() => { __dn.S.hp = 100; __dn.S.alive = true; }, 50);
      const cap = () => { const m = g.gun.userData.hands, P = m.geometry.attributes.position, B = m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox); return P; };
      window.gx = {
        byId, GUNS, log: [], step: (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) up.call(g, dt); },
        set: async id => { const S = __dn.S; S.cur = id; S.ammo[id] ??= byId[id].mag; S.ads = false; g.adsTo = g.ads = 0; await g.set(byId[id]); gx.step(90); },
        ads: on => { __dn.S.ads = on; g.ads = g.adsTo = on ? 1 : 0; gx.step(40); },
        // رؤوس الإيدين والسلاح على الشاشة بعد الحركة
        pts: (m, k = 1) => { g.scene.updateMatrixWorld(true); m.skeleton.update(); const P = m.geometry.attributes.position, v = new T.Vector3(), o = []; for (let i = 0; i < P.count; i += k) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); o.push([v.x, v.y, v.z]); } return o; },
        ray: r => { g.scene.updateMatrixWorld(true); if (!g.hold.visible) return false; const R = new T.Raycaster(), L = []; g.gun.traverse(o => { if (o.isSkinnedMesh) { o.computeBoundingSphere(); o.computeBoundingBox(); L.push(o); } }); for (let i = 0; i < 9; i++) { const a = i * Math.PI / 4, k = i < 8 ? r : 0; R.setFromCamera(new T.Vector2(Math.cos(a) * k / innerWidth * 2, Math.sin(a) * k / innerHeight * 2), g.cam); if (R.intersectObjects(L, false).length) return true; } return false; },
        // آخر الكُم لازم مايبانش: أبعد رؤوس عن الكوع على كل دراع (وضع الربط)
        rim: () => { if (gx._rim) return gx._rim; const m = g.gun.userData.hands, P = m.geometry.attributes.position, J = m.geometry.attributes.skinIndex, W = m.geometry.attributes.skinWeight, N = m.skeleton.bones.map(b => b.name), pos = n => new T.Vector3().setFromMatrixPosition(m.skeleton.boneInverses[N.indexOf(n)].clone().invert()), o = [];
          for (const s of 'LR') { const e = pos(s + '_elbow'), d = pos(s + '_arm').sub(e).normalize(), v = new T.Vector3(), L = []; for (let i = 0; i < P.count; i++) { let k = 0; for (let c = 1; c < 4; c++) if (W.getComponent(i, c) > W.getComponent(i, k)) k = c; if (N[J.getComponent(i, k)][0] === s) L.push([v.fromBufferAttribute(P, i).sub(e).dot(d), i]); } const top = Math.max(...L.map(x => x[0])); o.push(...L.filter(x => x[0] > top - .012).map(x => x[1])); } return gx._rim = o; },
        // نور الماسورة: نسبة الشاشة اللي إضاءتها بتتغيّر (خلايا 19px وحد .1 زي قياس الوميض في tests/fx.mjs)، على خلفية غامقة
        glow: () => { const gl = g.r.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, C = 19 * w / innerWidth, nx = Math.floor(w / C), ny = Math.floor(h / C), d = new Uint8Array(w * h * 4), lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
          const read = () => { g.r.clear(); g.render(); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d); const L = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let t = 0; for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { const o = (Math.floor((j + y / 5) * C) * w + Math.floor((i + x / 5) * C)) * 4, a = (255 - d[o + 3]) * .16; t += .2126 * lin(Math.min(255, d[o] + a)) + .7152 * lin(Math.min(255, d[o + 1] + a)) + .0722 * lin(Math.min(255, d[o + 2] + a)); } L.push(t / 25); } return L; };
          const fl = g.flash.visible; g.flash.visible = false; g.hot = g.lit = 0; gx.step(1, 0); const A = read(); g.hot = g.lit = 1; gx.step(1, 0); const on = g.glow.intensity, B = read(); g.hot = g.lit = 0; gx.step(1, 0); g.flash.visible = fl; return [A.filter((v, i) => Math.abs(B[i] - v) >= .1 && Math.min(v, B[i]) < .8).length / A.length, on]; },
        // أقل نور بين الطلقات في ضرب متواصل بسرعة السلاح
        steady: rpm => { let lo = 1, next = 0; for (let i = 0; i < 90; i++) { if (i / 60 >= next) { g.fire(); next += 60 / rpm; } gx.step(1); if (i > 20) lo = Math.min(lo, g.lit); } gx.step(150); return lo; },
        // الجلد راكب على العضم فعلًا: أقرب رأس للرسغ وللمسكة
        near: (P, q) => Math.min(...P.map(v => Math.hypot(v[0] - q.x, v[1] - q.y, v[2] - q.z))),
      };
      g.oncue = k => gx.log.push(k);
    });
    const shot = async n => out && (await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))), await p.screenshot({ path: `${out}/${name}_${n}.png` }));
    for (const id of ids) {
      const r = await p.evaluate(async id => {
        await gx.set(id); const g = __dn.gun, u = g.gun.userData, w = gx.byId[id], d = gx.GUNS[id], e = [], say = (v, t) => v || e.push(t), gl = g.r.info;
        say(u.act && u.hands.visible, 'مش الموديل الجديد'); for (const k of ['idle', 'fire', 'reload', 'reloadFull', 'draw', 'hide']) say(u.act?.[k], 'حركة ناقصة: ' + k); for (const k of ['muzzle', 'port', 'sight', 'gripR', 'gripL']) say(d[k]?.length === 3 && d[k].every(Number.isFinite), 'نقطة ناقصة: ' + k);
        gl.reset(); g.render(); const calls = gl.render.calls, tris = gl.render.triangles; say(calls <= 6, calls + ' draw calls');
        const m = g.point('muzzle'), c0 = gx.pts(u.hands, 40).flat(); say(m.y > 0 && m.y < innerHeight && m.x > innerWidth * .4 && m.x < innerWidth, `الماسورة برة الشاشة ${m.x | 0},${m.y | 0}`); { const q = u.joint.localToWorld(new __dn.THREE.Vector3(...d.gripR)); say(m.world[2] < -.25 && m.world[2] < q.z - (w.side ? .07 : .1), `الماسورة مش قدام المسكة: ${m.world[2].toFixed(2)} والمسكة ${q.z.toFixed(2)}`); }
        { const P = gx.pts(u.hands), q = n => g.gun.getObjectByName(n).getWorldPosition(new __dn.THREE.Vector3()), grip = u.joint.localToWorld(new __dn.THREE.Vector3(...d.gripR)); for (const n of ['R_wrist', 'L_wrist', 'R_elbow']) say(gx.near(P, q(n)) < .06, `جلد الإيد بعيد عن ${n}: ${gx.near(P, q(n)).toFixed(2)}م`); say(gx.near(P, grip) < .035, `إيد الزناد مش على المسكة: ${gx.near(P, grip).toFixed(3)}م`); const on = P.filter(v => { if (v[2] > -.02) return false; const s = new __dn.THREE.Vector3(...v).project(g.cam); return Math.abs(s.x) < 1 && Math.abs(s.y) < 1; }).length / P.length; say(on > .2, 'الإيدين مش باينة: ' + on.toFixed(2)); }
        // الماسورة قدام المسكة: المسدس ماسورته 10.6 سم بس ولفّته من الجنب (SHIP 3.2) بتقصّر الفرق في العمق، والسلاح أقرب للعين من الأول (view.js HIP)
        // الضرب: ارتداد وحدث السحب لو يدوي، والرجوع للسكون
        gx.log = []; g.fire(); say(g.now?.name === 'fire' && g.flash.visible | g.fl > 0, 'الضرب'); gx.step(150); say(!g.now, 'الضرب ماخلصش'); if (d.cues.fire) say(gx.log.join() === Object.keys(d.cues.fire).join(), 'حدث الضرب: ' + gx.log);
        gx.ads(true); if (!w.scope) { const s = g.point('sight'), d = Math.hypot(s.x - innerWidth / 2, s.y - innerHeight / 2) / innerHeight * 100; say(d <= 1, `الشعيرة بعيدة عن العلامة في التصويب ${d.toFixed(2)}% من الارتفاع`); } /* SHIP 3.2 F9: نقطة المنظار على مكان الضربة (كانت: السلاح تحت العلامة) */ else { say(g.lens && g.hold.visible && g.scope.on, 'السكوب: العدسة أو السلاح مش باينين'); } gx.ads(false);
        for (const [full, want] of [[false, 'reload'], [true, 'reloadFull']]) { gx.log = []; g.reload(1, full); say(g.now.name === want, 'تعمير: ' + g.now.name); let far = 0; const s = new __dn.THREE.Vector3(), b = g.gun.getObjectByName('L_wrist'); b.getWorldPosition(s); const s0 = s.clone(); for (let i = 0; i < 60; i++) { gx.step(1); far = Math.max(far, b.getWorldPosition(s).distanceTo(s0)); } gx.step(30); say(far > .08, want + ': الإيد ماتحركتش'); say(!g.now && g.rel === 0, want + ': ماخلصش'); const n = Object.values(d.cues[want] || {}).flat().length; say(n && gx.log.length === n, `${want}: أحداث ${gx.log}`); }
        g.shots[id] = w.mag; g.reload(.5); say(g.now.name === 'reloadFull', 'ماعرفش إن الخزنة فضيت'); gx.step(60);
        // رمية في نص التعمير وضرب بعدها، ورجوع نضيف
        g.reload(1); gx.step(20); const rel = g.rel; g.throwing(.5); say(g.rel === rel && g.relT === 1, 'الرمية غيّرت التعمير'); gx.step(100); say(!g.now && g.toss.state === '' && g.toss.k === 0 && !u.left.on, 'الحالة مش نضيفة بعد الرمية'); const c1 = gx.pts(u.hands, 40).flat(); say(c1.every((v, i) => Number.isFinite(v) && Math.abs(v - c0[i]) < .03), 'الإيد مارجعتش مكانها');
        for (const k of ['idle', 'fire', 'reload', 'reloadFull', 'draw']) { if (k === 'idle') { gx.step(10); } else g.play(k, 1); if (k.startsWith('reload')) g.relT = g.rel = 1; for (let i = 0; i < 20; i++) { gx.step(3); const P = gx.pts(u.hands), hit = gx.rim().some(j => { const q = P[j]; if (q[2] > -g.cam.near) return false; const s = new __dn.THREE.Vector3(...q).project(g.cam); return Math.abs(s.x) < 1 && Math.abs(s.y) < 1; }); if (hit) { e.push(`آخر الكُم باين في ${k} عند ${(i / 20).toFixed(2)}`); break; } } gx.step(40); }
        const light = []; if (innerWidth > innerHeight) { for (const v of ['first', 'shoulder']) for (const a of [false, true]) { g.view = v; gx.step(60); gx.ads(a); const [part, on] = gx.glow(); light.push(Math.round(part * 100)); say(on > 0, 'نور الماسورة مش شغال'); say(part < .03, `نور الماسورة واخد ${Math.round(part * 100)}% من الشاشة (${v}${a ? ' تصويب' : ''})`); } gx.ads(false); g.view = 'first'; gx.step(60); if (w.auto) say(gx.steady(w.rpm) > .9, 'نور الماسورة بيقطع في الضرب المتواصل'); say(!g.lit && !g.glow.intensity, 'نور الماسورة ماطفاش'); }
        return { e, calls, tris, muzzle: [m.x | 0, m.y | 0], light };
      }, id);
      r.e.forEach(x => bad.push(`${name} ${id}: ${x}`)); info[id] = `${r.calls} calls, ${r.tris} tris, muzzle ${r.muzzle}${r.light.length ? `, نور ${r.light.join('/')}%` : ''}`;
      if (out) for (const [k, t] of [['hip', 0], ['ads', 0], ['fire', .06], ['reload', .3], ['reload', .6], ['reloadFull', .8], ['draw', .35]]) { await p.evaluate(([k, t]) => { const g = __dn.gun; gx.ads(k === 'ads'); if (t) { g.play(k, 1); if (k === 'fire') g.hot = t * 2; if (k.startsWith('reload')) g.relT = g.rel = 1; gx.step(Math.round(t * 60)); if (k === 'fire') { g.fl = 1; g.flash.visible = true; } } }, [k, t]); await shot(`${id}_${k}${t ? Math.round(t * 100) : ''}`); await p.evaluate(() => { __dn.gun.fl = 0; gx.step(80); }); }
    }
    // التبديل: القديم ينزل، الجديد يطلع، والضرب في النص مايضيعش
    ok(await p.evaluate(async () => { const g = __dn.gun; await gx.set('kaser'); await g.set(gx.byId.ladgha); if (!g.next) return false; gx.step(2); g.fire(); return g.gun.userData.w.id === 'ladgha' && g.now.name === 'fire' && !g.next; }), name + ': التبديل');
    ok(await p.evaluate(async () => { const g = __dn.gun, L = []; await gx.set('kaser'); const o = g.oncue; g.oncue = (n, id) => L.push(id); g.gun.userData.cues.hide = [[.2, 'x']]; await g.set(gx.byId.ladgha); gx.step(8); g.gun.userData.cues.hide = []; g.oncue = o; return L[0] === 'kaser'; }), name + ': حدث السلاح القديم اتبعت باسم الجديد');
  } catch (e) { bad.push(`${name} test: ${e.message}`); } finally { await b.close(); }
  return info;
}
// لو الموديلات الجديدة ماوصلتش: القديمة بإيديها تشتغل واللعب يبدأ
async function fallback() { const { b, c } = await open('chromium', { w: 915, h: 412 }); try { await c.route('**/weapons/v2/**', r => r.abort()); expectFail(c, /weapons\/v2/);   /* الفشل مقصود: اختبار الرجوع للموديل الاحتياطي */ const p = await play(c, 'fallback'); ok(await p.evaluate(() => !__dn.gun.gun.userData.act), 'الاحتياطي ماشتغلش'); await start(p); await p.waitForFunction(() => __dn.gun.gun.userData.hand && __dn.gun.gun.children.length > 1); await p.evaluate(() => { __dn.gun.fire(); __dn.gun.reload(1); __dn.gun.throwing(); }); await p.waitForTimeout(300); ok(await p.evaluate(() => __dn.gun.point('muzzle').x > 0), 'الاحتياطي: point'); if (out) await p.screenshot({ path: `${out}/fallback.png` }); } catch (e) { bad.push('fallback: ' + e.message); } finally { await b.close(); } return 'ok'; }
const jobs = [run('chromium', 'landscape', 844, 390), run('chromium', 'portrait', 412, 915), fallback()]; if (process.env.WK) jobs.push(run('webkit', 'webkit', 915, 412));
const [landscape, portrait] = await Promise.all(jobs); console.log(JSON.stringify({ landscape, portrait, bad }, null, 1)); process.exit(bad.length ? 1 : 0);
