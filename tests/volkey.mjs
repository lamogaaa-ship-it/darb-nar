// «زراير الصوت تضرب»: كل ضغطة = طلقة واحدة؟ بيحاكي حدث الإضافة (key {down}) على متصفح من غير APK. node tests/volkey.mjs [رابط]
// السلاح الأوتوماتيك بيضرب تاني لو الزرار فضل مضغوط أطول من فاصل الطلقة (ACR 600 طلقة/د = 100ms): ده سلوك اللعبة مش عيب،
// فالضغطة الأقصر من الفاصل لازم تبقى طلقة واحدة، والأطول من كده بتبقى أكتر. النصف آلي دايمًا طلقة.
import { open } from './lib.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8080', GAP = +process.env.GAP || 40; let bad = 0;
const ok = (c, m, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', m, v === undefined ? '' : JSON.stringify(v)); };
const { b, c } = await open('chromium', { w: 844, h: 390 });
await c.addInitScript(() => {
  localStorage.setItem('dn-ui', JSON.stringify({ vol: true }));
  window.__key = null; window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {
    DarbNative: { addListener: async (n, f) => { if (n === 'key') window.__key = f; return { remove() { } }; }, keys: async () => { } },
    ScreenOrientation: { lock: async () => { }, unlock: async () => { } }, KeepAwake: { keepAwake: async () => { }, allowSleep: async () => { } }, Haptics: { impact: async () => { }, vibrate: async () => { } } } };
});
const seen = []; c.on('request', r => seen.push(r.url()));   // Capacitor المزيّف مايطلعش برّه 127.0.0.1: flags.json بنفس الأصل، ومفيش طلب لـgithub.io
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun && window.__key); await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live);
ok(await p.evaluate(() => typeof __key === 'function'), 'مستمع key اتسجّل من platform.onKey');
for (const id of ['kaser', 'hoga']) for (const hold of [5, 30, 60, 80, 95, 130, 200]) {
  const n = await p.evaluate(async ([id, hold]) => {
    const S = __dn.S; S.cur = id; S.main = id; S.reloading = 0; S.next = 0; S.hold = false; S.ammo[id] = 30; S.hp = 100; for (const o of __dn.drones?.list || []) { o.cool = 99; o.charge = 0; }
    await new Promise(r => setTimeout(r, 400)); __key({ down: true }); await new Promise(r => setTimeout(r, hold)); __key({ down: false }); await new Promise(r => setTimeout(r, 500)); return 30 - S.ammo[id];
  }, [id, hold]);
  const auto = id === 'kaser', want = !auto || hold < 95 ? 1 : null;
  ok(want ? n === want : n >= 1, `${id} ${auto ? 'أوتوماتيك' : 'نص آلي'}: ضغطة ${hold}ms ← ${n} طلقة`);
}
ok(!errs.length, 'مفيش خطأ في الصفحة', errs.slice(0, 3));
ok(seen.some(u => /127\.0\.0\.1:\d+\/flags\.json/.test(u)) && !seen.some(u => !/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(u)), 'كل الطلبات على 127.0.0.1 (flags.json بنفس الأصل)، مفيش طلب برّه', seen.filter(u => !/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(u)).slice(0, 3));
await b.close(); console.log(bad ? `FAIL ${bad}` : 'OK   كله'); process.exit(bad ? 1 : 0);
