// الكشف والكاميرا والحركة على Chromium وWebKit (محاكاة على الماك).
import { open, lab } from './lib.mjs';
const url = process.argv[2] || 'http://127.0.0.1:8080', out = []; let bad = 0; const check = (n, ok, v) => { out.push(`${ok ? 'OK  ' : 'FAIL'} ${n} ${v === undefined ? '' : JSON.stringify(v)}`); if (!ok) bad++; };
await Promise.all(['chromium', 'webkit'].map(async k => {
  const { b, c } = await open(k);
  try {
    for (const q of ['', '&eye=main', '&eye=cpu']) {
      const p = await lab(c, url, q), info = await p.evaluate(() => __dn.eye.info); check(`${k} تحميل ${q || 'عادي'}`, info.ok, info);
      const seen = await p.waitForFunction(() => __dn.eye.people.length === 1 && __dn.eye.aim, null, { timeout: 10000 }).then(() => true, () => false); check(`${k} شاف الشخص والعلامة عليه ${q}`, seen, await p.evaluate(() => [__dn.eye.people.length, __dn.eye.aim?.zone, Math.round(__dn.eye.ms)])); if (p.errs.length) check(`${k} تحذيرات ${q}`, false, p.errs);
      if (!q) {
        const back = await p.evaluate(async () => { const n = __cams; __dn.cam.v.srcObject.getVideoTracks()[0].stop(); await __dn.cam.revive(); return [n, __cams, __dn.cam.live]; }); check(`${k} الكاميرا رجعت بعد ما وقفت`, back[1] === back[0] + 1 && back[2], back);
        const again = await p.evaluate(async () => { await __dn.eye.check(); return { t: __dn.eye.info, busy: __dn.eye.busy }; }); check(`${k} الكشف سليم بعد الرجوع من الخلفية`, again.t.ok && !again.busy);
        const dr = await p.evaluate(() => { // لفّة 2 درجة يمين: نص الشاشة لازم يتحرك يمين في اللقطة القديمة
          const { mo, THREE } = __dn, q = d => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), d * Math.PI / 180), now = performance.now(); mo.on = true; mo.log = [{ t: now - 2000, q: q(0) }, { t: now - 400, q: q(0) }, { t: now - 100, q: q(-2) }];
          const v = mo.drift(now - 400), up = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 2 * Math.PI / 180); mo.log[2].q = up; const u = mo.drift(now - 400); mo.on = false; return [+v.x.toFixed(4), +v.y.toFixed(4), +u.y.toFixed(4)]; });
        check(`${k} تعويض اللفّة`, Math.abs(dr[0] - .0349) < .001 && Math.abs(dr[1]) < .001 && Math.abs(dr[2] - .0349) < .001, dr);
      }
      await p.close();
    }
  } catch (e) { check(k, false, e.message); } finally { await b.close(); }
}));
console.log(out.join('\n')); process.exit(bad ? 1 : 0);
