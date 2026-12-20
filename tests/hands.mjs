// الإيدين على الـ6 أسلحة: صور واختبارات في Chromium بكاميرا وهمية. محاكاة، مش موبايل حقيقي.
// node tests/hands.mjs [url]   (OUT=فولدر الصور)
import { mkdirSync } from 'node:fs';
import { open } from './lib.mjs';
const url = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), out = process.env.OUT, bad = []; if (out) mkdirSync(out, { recursive: true });
const ids = ['kaser', 'dabbour', 'hoga', 'saqr', 'gabbar', 'ladgha'], ok = (v, m) => { if (!v) bad.push(m); };
async function run(name, w, h) {
  const { b, c } = await open('chromium', { w, h }), tris = {}, calls = {};
  try {
    const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', e => bad.push(`${name} page: ${e.message}`));
    await p.goto(`${url}/?debug`); await p.waitForFunction(() => window.__dn?.gun.gun);
    ok(await p.evaluate(() => { let n = 0; __dn.gun.scene.traverse(o => n += /^hand/.test(o.name)); return n === 0; }), name + ': الإيدين ظاهرة في شاشة العرض');
    await p.tap('#go-solo'); if (await p.evaluate(() => document.body.dataset.screen === 'warn')) await p.tap('#okwarn'); await p.waitForFunction(() => __dn.S.live);
    // بنوقف وقت السلاح عشان كل وضعية تتصوّر ثابتة، والطيارات ماتموّتناش
    await p.evaluate(async () => {
      const { byId } = await import('/js/weapons.js'), g = __dn.gun, up = Object.getPrototypeOf(g).update, T = __dn.THREE; g.update = () => up.call(g, 0); setInterval(() => { __dn.S.hp = 100; __dn.S.alive = true; }, 50);
      window.hx = {
        step: (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) up.call(g, dt); },
        set: async id => { const S = __dn.S; S.cur = id; S.ammo[id] ??= byId[id].mag; S.ads = false; g.adsTo = g.ads = 0; await g.set(byId[id]); hx.step(60); },
        pose: k => { g.rel = g.relT = g.thr = g.thrT = 0; __dn.S.ads = k === 'ads'; g.ads = g.adsTo = k === 'ads' ? 1 : 0; hx.step(40); if (k === 'reload') { g.reload(1); hx.step(1, .7); } },
        meshes: () => { const a = []; g.gun.traverse(o => /^hand-/.test(o.name) && a.push(o)); return a; },
        // آخر الكُم (آخر 8 مثلثات) لازم يفضل برة الشاشة أو ورا الكاميرا
        cut: () => g.hold.visible && hx.meshes().some(m => { g.scene.updateMatrixWorld(true); const P = m.geometry.attributes.position, v = new T.Vector3(); for (let i = P.count - 24; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); if (v.z > -g.cam.near) continue; v.project(g.cam); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1) return true; } return false; }),
        // شعاع من نص الشاشة وحواليه 14px
        cross: () => { g.scene.updateMatrixWorld(true); if (!g.hold.visible) return false; const r = new T.Raycaster(); for (let i = 0; i < 9; i++) { const a = i * Math.PI / 4, k = i < 8 ? 14 : 0; r.setFromCamera(new T.Vector2(Math.cos(a) * k / innerWidth * 2, Math.sin(a) * k / innerHeight * 2), g.cam); if (r.intersectObjects(hx.meshes(), false).length) return true; } return false; },
        home: () => { const l = g.gun.userData.hands.userData.l; return l.position.distanceTo(l.userData.home) < 1e-4 && Math.abs(l.rotation.x) + Math.abs(l.rotation.z) < 1e-4; },
      };
    });
    const shot = n => out && p.screenshot({ path: `${out}/${name}_${n}.png` });
    for (const id of ids) {
      const r = await p.evaluate(async id => {
        await hx.set(id); const m = hx.meshes(), g = __dn.gun, info = g.r.info, e = [], say = (v, t) => v || e.push(t); const draw = () => { info.reset(); g.render(); return info.render.calls; };
        const on = draw(); m.forEach(o => o.visible = false); const off = draw(); m.forEach(o => o.visible = true);
        say(m.length === 2 && g.hold.visible, 'الإيدين مش موجودة'); say(hx.home(), 'الإيد الساندة مش في مكانها'); say(!hx.cut(), 'آخر الكُم باين');
        hx.pose('ads'); say(!hx.cross(), 'الإيد مغطية المؤشر في التصويب'); say(!hx.cut(), 'آخر الكُم باين في التصويب');
        for (const ads of [0, 1]) for (const what of ['reload', 'throwing']) { hx.pose(ads ? 'ads' : 'hip'); g[what](1); let far = 0; const l = g.gun.userData.hands.userData.l; for (let i = 0; i < 50; i++) { hx.step(1, .02); far = Math.max(far, l.position.distanceTo(l.userData.home)); if (hx.cut()) { e.push(`آخر الكُم باين في ${what} ${i / 50} ads=${ads}`); break; } } hx.step(2); say(far > .1, what + ': الإيد ماتحركتش'); say(hx.home(), what + ': الإيد مارجعتش'); }
        // رمية وضرب في نص التعمير: العدادات تخلص والإيد ترجع
        hx.pose('hip'); g.reload(1); hx.step(20); const rel = g.rel; g.throwing(.5); say(g.rel === rel && g.relT === 1, 'الرمية غيّرت التعمير'); hx.step(6); g.fire(); say(g.flash.visible || g.fl > 0, 'الضرب وقف مع الرمية'); let nan = false;
        for (let i = 0; i < 60; i++) { hx.step(1); const q = g.gun.userData.hands.userData.l.position; nan ||= !isFinite(q.x + q.y + q.z + g.kick); } say(!nan, 'NaN'); say(g.rel === 0 && g.thr === 0 && hx.home(), 'الحالة مش نضيفة بعد الرمية والتعمير');
        g.throwing(); hx.step(5); g.throwing(); hx.step(60); say(hx.home(), 'رميتين ورا بعض');
        return { e, tris: m.reduce((a, o) => a + o.geometry.attributes.position.count / 3, 0), calls: on - off };
      }, id);
      r.e.forEach(x => bad.push(`${name} ${id}: ${x}`)); tris[id] = r.tris; calls[id] = r.calls; ok(r.tris < 2500, `${name} ${id}: ${r.tris} مثلث`); ok(r.calls <= 4, `${name} ${id}: ${r.calls} draw calls`);
      for (const k of ['hip', 'ads', 'reload']) { await p.evaluate(async k => { hx.pose(k); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, k); await shot(`${id}_${k}`); }
    }
  } catch (e) { bad.push(`${name} test: ${e.message}`); } finally { await b.close(); }
  return { tris, calls };
}
const [portrait, landscape] = await Promise.all([run('portrait', 412, 915), run('landscape', 915, 412)]);
console.log(JSON.stringify({ portrait, landscape, bad }, null, 1)); process.exit(bad.length ? 1 : 0);
