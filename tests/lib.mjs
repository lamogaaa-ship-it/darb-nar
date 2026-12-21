// أدوات مشتركة: متصفح مكتوم الصوت، وكاميرا وهمية بترسم على canvas (بتشتغل في WebKit كمان).
process.env.PLAYWRIGHT_BROWSERS_PATH = '0';
const pw = await import('playwright');
// ui: مستوى الشاشة اللي الاختبار بيبدأ بيه. الاختبارات القديمة بتدوس زراير باسمها فبتشتغل على «كامل»، واللي بيختبر «نضيف» بيطلبه
export async function open(kind = 'chromium', { w = 915, h = 412, ua, ui = 'full', hints = false, dpr } = {}) {
  const b = await (kind === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ channel: 'chromium', args: ['--mute-audio', '--disable-features=WebRtcHideLocalIpsWithMdns', '--use-angle=metal', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] }));
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, userAgent: ua, deviceScaleFactor: dpr }); await c.addInitScript(fakeCam); await c.addInitScript(([ui, hints]) => { try { if (!localStorage.getItem('dn-ui')) localStorage.setItem('dn-ui', JSON.stringify({ level: ui })); if (!hints && !localStorage.getItem('dn-hints')) localStorage.setItem('dn-hints', 'all'); } catch { } }, [ui, hints]); return { b, c };
}
// window.__scene(ctx, W, H, t) بيرسم الكادر. الافتراضي العروسة المرسومة بالكود.
export function fakeCam() {
  try { localStorage.setItem('dn-warned', '1'); } catch { } window.__cams = 0;
  MediaDevices.prototype.getUserMedia = async () => {
    window.__cams++; const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const x = c.getContext('2d'); let draw = window.__scene;
    if (!draw) { const r = await fetch('/js/eye-core.js'); const { mannequin } = r.ok && await import(location.origin + '/js/eye-core.js') || {}; draw = (x, W, H, t) => { x.save(); x.fillStyle = '#b9c4c9'; x.fillRect(0, 0, W, H); if (mannequin) mannequin(x, W, H); x.restore(); }; }
    const id = setInterval(() => (window.__scene || draw)(x, 720, 1280, performance.now()), 33); draw(x, 720, 1280, 0);
    const s = c.captureStream(30), t = s.getVideoTracks()[0], stop = t.stop.bind(t); t.stop = () => { clearInterval(id); stop(); }; return s;
  };
}
export async function lab(c, url, q = '') { const p = await c.newPage(); p.setDefaultTimeout(60000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'warning' && /worker eye|failed/.test(m.text()) && p.errs.push(m.text())); await p.goto(`${url}/?debug${q}`); await p.waitForFunction(() => window.__dn); if (await p.locator('#go-set').count()) await p.tap('#go-set'); await p.tap('#go-lab'); /* 0.6 مالهاش زرار إعدادات، وperf بيقارن بيها */ await p.waitForFunction(() => __dn.S.mode === 'lab' && __dn.eye.map && __dn.eye.at > 0); return p; }
// الحكم بالبكسل (EYE2.pixel): الموديلات بتنزل وتتركّب بعد ما الماتش يبدأ، والتركيب بياخد الـworker لحظة (على جهاز مضغوط ثواني، والكروت بتختفي فيها).
// الاختبار اللي بيختبر حاجة تانية يستنى التركيب يخلص (أو يفشل ويتساب). المستوى نفسه ممكن يفضل light: جهاز مضغوط حكمه الكامل أبطأ من PIX.limit. المفتاح مقفول أو Cue عادي: على طول. بيرجّع tier: 'full' أو 'light' أو 'old' أو null (مقفول)
export const settled = (p, timeout = 60000) => p.waitForFunction(() => { const e = __dn.eye, q = e.cue; return !q?.have ? (e.pixOn ? false : 'none') : !q.fitting && !Object.keys(q.got).length && ['sel', 'det', 'mul'].every(n => q.have[n] || q.ban.has(n)) && q.tier; }, null, { timeout }).then(h => h.jsonValue()).then(v => v === 'none' ? null : v);
// الخروج من اللعب: الإيقاف وبعده خروج
export const quit = async p => { await p.tap('#pause'); await p.tap('#quit'); };

// شكل الخصم رقمي (js/viewmodel/look.js): فريم واحد من اللعبة من غير سلاحي أنا. بيرجّع البكسلات المرسومة على جسم اللي متشاف وحواليه، وعدد أوامر الرسم كلها
export const onBody = p => p.evaluate(async () => {
  window.__hold = true; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const { gun, seenNow } = __dn, r = gun.r, gl = r.getContext(), v = seenNow.find(v => !v.lost && v.fade > .5), draw = gun.render; let out = { px: -1, calls: -1 };
  if (v) {
    const C = __dn.cine; if (C) C.begin = C.end = () => { }; /* الكاميرا والتلوين بيترسموا على اللوحة كلها، ومش على الجسم */ gun.render = () => { }; r.info.autoReset = false; r.info.reset(); __dn.frame(performance.now()); const k = r.getPixelRatio(), b = v.box, m = b.w * .4, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, x = Math.max(0, (b.x - m) * k | 0), w = Math.min(W, (b.x + b.w + m) * k | 0) - x, y1 = Math.min(H, (b.y + b.h + m / 2) * k | 0), y0 = Math.max(0, (b.y - m) * k | 0), d = new Uint8Array(w * (y1 - y0) * 4);
    gl.readPixels(x, H - y1, w, y1 - y0, gl.RGBA, gl.UNSIGNED_BYTE, d); let px = 0; for (let i = 3; i < d.length; i += 4) px += d[i] > 3; out = { px, calls: r.info.render.calls, of: d.length / 4 }; r.info.autoReset = true; gun.render = draw; if (C) { delete C.begin; delete C.end; }
  }
  window.__hold = false; requestAnimationFrame(__dn.frame); return out;
});
// أي ملف من ملفات الرسم على الجسم: لازم مايتطلبش غير لما «هيئة الخصم» تتفتح
export const BODYFILES = /viewmodel\/(held|armor|closet|frames)\.js|armor\.glb|(?<!grenade)-low\.glb/; // grenade-low: القنبلة الطايرة، مش اللي في إيده
// كود الرسم على جسم الخصم مقفول في اللعب، ولسه بيتختبر: بيتفتح جوه الاختبار بس
export const openLook = (p, keys = ['held', 'armor']) => p.evaluate(async keys => { for (const k of keys) __dn.LOOK[k] = true; await __dn.dress(); }, keys);
// ماتش بخصم مرسوم في الكاميرا: p1 بيتضاف للغرفة من غير شبكة، والحَكَم هو الحقيقي، وبيتعرف من لون لبسه اللي العين شافته. الصفحة مفتوحة على ?debug&ps=...
export async function foe(p) {
  await p.tap('#go-duel'); await p.tap('#mk'); await p.waitForFunction(() => __dn.room?.list?.length === 1); await p.evaluate(() => { const r = __dn.room; r.add('p1', 'كريم'); r.players.p1.gun = 'kaser'; r.handle('host', { t: 'start' }); });
  await p.waitForFunction(() => __dn.S.mode === 'duel' && __dn.eye.people[0]?.sig?.up);
  await p.evaluate(() => { const r = __dn.room, sig = JSON.parse(JSON.stringify(__dn.eye.people[0].sig)); for (const q of [r.players.p1, r.list.find(q => q.id === 'p1')]) q.sigs.host = sig; __dn.eye.roster = [{ id: 'p1', name: 'كريم', sig }]; });
  await p.waitForFunction(() => __dn.S.live && __dn.seenNow[0]?.id === 'p1' && __dn.seenNow[0].fade > .9); await p.evaluate(() => __dn.room.handle('p1', { t: 'gun', w: 'kaser' }));
}
