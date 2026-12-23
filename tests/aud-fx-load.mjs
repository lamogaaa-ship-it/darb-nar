// aud-fx جولة 2: فشل تحميل موديل سلاح (نت واقع / 404) وقت تبديل السلاح. GunView.set(w) بيحط this.w = السلاح الجديد قبل ما الموديل يوصل؛ لو التحميل فشل
// السلاح المعروض فضل القديم بس gun.w بقى الجديد: الارتداد والفوهة والتصويب بتتحسب بأرقام سلاح تاني، ومفيش حاجة بترجّعه.
//   node tests/aud-fx-load.mjs http://127.0.0.1:8712   (chromium، ماتش دويل)
import { open, expectFail } from './lib.mjs';
import { PeerServer } from 'peer';
const url = process.argv[2] || 'http://127.0.0.1:8712', PORT = +(process.env.PORT || 9752); let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const sv = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' });
const { b, c } = await open('chromium'); expectFail(c, /sahm|الموديل الجديد|السلاح/);
await c.route(/\/v2\/sahm(-low)?\.glb/, r => r.abort('connectionreset'));
const p = await c.newPage(); p.setDefaultTimeout(60000); await p.addInitScript(`localStorage.setItem('dn-nick', 'سلمى'); localStorage.setItem('dn-gun', 'kaser');`);
await p.goto(`${url}/?debug&ps=127.0.0.1:${PORT}`); await p.tap('#go-duel'); await p.tap('#mk'); await p.waitForFunction(() => __dn.room?.code && __dn.room.players?.host);
await p.evaluate(() => { const r = __dn.room; r.add('p1', 'كريم'); r.players.p1.gun = 'kaser'; r.handle('host', { t: 'start' }); });
await p.waitForFunction(() => __dn.S.mode === 'duel' && __dn.S.screen === 'hud' && __dn.gun.gun); await p.waitForTimeout(1500);
const r = await p.evaluate(async () => {
  const { byId } = await import('/js/weapons.js'), g = __dn.gun, before = g.gun.userData.w.id; let thrown = null; try { await g.set(byId.sahm); } catch (e) { thrown = String(e?.message || e).slice(0, 60); }
  await new Promise(r => setTimeout(r, 1500)); // التبديل في الماتش: القديم ينزل (HIDE) وبعدين الجديد يتركّب
  return { before, thrown, w: g.w.id, mounted: g.gun.userData.w.id };
});
check('بعد فشل تحميل سلاح: gun.w متطابق مع الموديل المعروض فعلًا', r.w === r.mounted, r);
await b.close(); sv.close?.(); console.log(bad ? `فشل ${bad}` : 'كله نجح'); process.exit(bad ? 1 : 0);
