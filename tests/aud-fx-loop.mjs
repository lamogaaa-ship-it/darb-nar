// aud-fx: حارس حلقة الفريم (js/main.js frame). نظام يرمي جوه الفريم ← الحلقة لازم تكمّل، والتبليغ مش مكتوم ومش مغرق (≤ مرة/ثانية لكل رسالة).
//   node tests/aud-fx-loop.mjs http://127.0.0.1:8712   (chromium، ماتش تدريب)
import { open, expectFail } from './lib.mjs';
const url = process.argv[2] || 'http://127.0.0.1:8712'; let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const { b, c } = await open('chromium'); expectFail(c, /aud-fx-boom/);
const p = await c.newPage(); p.setDefaultTimeout(60000); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript(`localStorage.setItem('dn-nick', 'سلمى');`); await p.goto(`${url}/?debug`); await p.waitForFunction(() => window.__dn);
await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live && __dn.S.screen === 'hud'); await p.waitForTimeout(1000);
const frames = () => p.evaluate(() => window.__n || 0);
await p.evaluate(() => { const f = __dn.fx, o = f.frame.bind(f); window.__n = 0; window.__mode = 0; window.__o = o; f.frame = a => { if (window.__mode === 1) { window.__mode = 0; throw new Error('aud-fx-boom1'); } if (window.__mode === 2) throw new Error('aud-fx-boom2'); window.__n++; return o(a); }; });
await p.waitForTimeout(500); const a = await frames(); check('الفريمات شغّالة قبل ما نكسر', a > 5, a);
// 1: رمية واحدة
await p.evaluate(() => { window.__mode = 1; }); await p.waitForTimeout(1200); const b1 = await frames(); await p.waitForTimeout(800); const b2 = await frames();
check('رمية واحدة من جوه الفريم: الفريمات بتكمّل بعدها', b2 > b1 && b1 > a, { a, b1, b2 });
const ammo = () => p.evaluate(() => __dn.S.ammo[__dn.S.cur]); const m0 = await ammo(); await p.tap('#fire'); await p.waitForTimeout(300); const m1 = await ammo();
check('والضرب شغّال', m1 < m0, { m0, m1 });
check('الرمية الواحدة اتبلّغت (مش مكتومة)', errs.filter(e => /aud-fx-boom1/.test(e)).length === 1, errs);
// 2: كل فريم
const f0 = await frames(); await p.evaluate(() => { window.__mode = 2; }); await p.waitForTimeout(3200); const t = errs.filter(e => /aud-fx-boom2/.test(e)).length;
await p.evaluate(() => { window.__mode = 0; }); await p.waitForTimeout(800); const f1 = await frames(); await p.waitForTimeout(800); const f2 = await frames();
check('بيرمي كل فريم 3 ثواني: التبليغ ≤ مرة في الثانية (وأكتر من صفر)', t >= 1 && t <= 4, { t });
check('والحلقة لسه عايشة: لما يبطّل الفريمات بتزيد', f2 > f1 && f1 >= f0, { f0, f1, f2 });
const bad2 = errs.filter(e => !/aud-fx-boom/.test(e)); check('مفيش أخطاء تانية', !bad2.length, bad2);
await b.close(); console.log(bad ? `فشل ${bad}` : 'كله نجح'); process.exit(bad ? 1 : 0);
