// اللفة الرئيسية (main.js frame) في الماتش: حاجات بتحصل كل فريم ومالهاش زرار. اتكتب بعد مراجعة 2 لـs8 (تعليق بلع السطر ده).
// 1) سخونة الماسورة بتنزل لما توقف ضرب. 2) التعمير بنزلة الموبايل لتحت وطلوعه (dip) شغّال. 3) الـbloom بيقل بعد الطلقة. Chromium بكاميرا وهمية في التدريب، محاكاة.
// node tests/loop.mjs [url]
import { open } from './lib.mjs';
const url = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''); let bad = 0;
const check = (name, ok, info) => { console.log(ok ? 'OK  ' : 'FAIL', name, info === undefined ? '' : JSON.stringify(info)); if (!ok) bad++; };
const { b, c } = await open('chromium', { w: 844, h: 390 });
try {
  const p = await c.newPage(); p.setDefaultTimeout(30000); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`${url}/?debug`); await p.waitForFunction(() => window.__dn?.gun.gun); await p.tap('#go-solo'); if (await p.evaluate(() => document.body.dataset.screen === 'warn')) await p.tap('#okwarn'); await p.waitForFunction(() => __dn.S.live);
  const wait = ms => p.waitForTimeout(ms);
  // 1) السخونة: 0.6 ومن غير ضرب، بعد 600 مللي لازم تنزل (0.35 في الثانية)
  const heat = await p.evaluate(async () => { const S = __dn.S; S.hold = false; S.heat = .6; const a = S.heat; await new Promise(r => setTimeout(r, 600)); return [a, +S.heat.toFixed(3)]; });
  check('السخونة بتنزل لما توقف ضرب', heat[1] < heat[0] - .1, heat);
  // 2) التعمير بالنزلة: الموبايل لتحت (قدامه بيبص للأرض) وبعدين لفوق في أقل من 900 مللي
  const dip = await p.evaluate(async () => {
    const { S, mo, THREE, ui } = __dn, w = S.cur, raf = () => new Promise(r => requestAnimationFrame(r)); ui?.settings?.set?.('dip', true); S.ammo[w] = 1; S.reloading = 0; mo.on = true;
    mo.raw.setFromEuler(new THREE.Euler(-1.45, 0, 0)); mo.quat.copy(mo.raw); for (let i = 0; i < 10; i++) await raf(); mo.raw.identity(); mo.quat.identity(); for (let i = 0; i < 10; i++) await raf();
    const r = S.reloading; mo.on = false; return { reloading: +r.toFixed(2), dip: ui?.settings?.v?.dip };
  });
  check('التعمير بنزلة الموبايل شغّال', dip.reloading > 0, dip);
  // 3) الـbloom: بعد طلقة واحدة بيقل لحد صفر
  const bl = await p.evaluate(async () => { const S = __dn.S; S.reloading = 0; S.ammo[S.cur] = 30; S.bloom = 0; S.next = 0; dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); const a = S.bloom; await new Promise(r => setTimeout(r, 1500)); return [+a.toFixed(3), +S.bloom.toFixed(3)]; });
  check('الـbloom بيزيد بالطلقة وبيرجع صفر', bl[0] > 0 && bl[1] === 0, bl);
  check('مفيش أخطاء', !errs.length, errs.slice(0, 3));
} catch (e) { check('وقف', false, e.message.split('\n')[0]); } finally { await b.close(); }
console.log(bad ? `FAIL ${bad}` : 'PASS loop'); process.exit(bad ? 1 : 0);
