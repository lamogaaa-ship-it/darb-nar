// ت7: الطلقة على الأسطح (js/fx/surf.js، ورا ‎?surf=1). ماتش بخصم مرسوم واقف على جنب، والعلامة على الحيطة. محاكاة على الماك، مش موبايل.
//   node tests/surf.mjs http://127.0.0.1:8311      OUT=فولدر اللقطات (568×320 و844×390)   PORT=9313
// بيعدّ: (1) مقفول = الملف مابيتحمّلش ومفيش صوت ولا أثر. (2) مفيش ولا مستطيل اترسم جوه صندوق شخص، بالهندسة كل فريم وبالبكسل.
// (3) الأثر اللي بقى عليه شخص بيختفي. (4) نوع السطح من لون الحيطة (تخمين). (5) نور الشرار 3 في الثانية بالكتير، و«وميض أقل» بيشيله.
// (6) متثبّت في العالم مع لفّة الموبايل. (7) الشوتجن رشّة والقناصة أعمق. (8) سقف الآثار لكل مستوى جودة. (9) shot() مابيأخّرش الطلقة.
import { mkdirSync } from 'node:fs';
import { open, foe, settled, lab } from './lib.mjs'; import { PeerServer } from 'peer';
const base = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), PORT = +(process.env.PORT || 9313), OUT = process.env.OUT; if (OUT) mkdirSync(OUT, { recursive: true });
PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }); let bad = 0; const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
// الكادر: الحيطة بلون window.__bg (مع شوية نسيج)، والعروسة في شريط لوحدها، وwindow.__dx بيزقها على جنب
const SCENE = () => { window.__bg = '#c9c3b8'; window.__dx = 0; import(location.origin + '/js/eye-core.js').then(m => { window.__scene = (x, W, H) => { x.fillStyle = window.__bg; x.fillRect(0, 0, W, H); x.globalAlpha = .08; for (let i = 0; i < 40; i++) { x.fillStyle = i % 2 ? '#000' : '#fff'; x.fillRect((i * 97) % W, (i * 211) % H, 30, 18); } x.globalAlpha = 1; const u = H / 384; x.save(); x.translate(window.__dx * W, 0); x.beginPath(); x.rect(W / 2 - 70 * u, 0, 140 * u, H); x.clip(); m.mannequin(x, W, H); x.restore(); }; }).catch(() => { }); };
async function game(w, h, q = '&surf=1') {
  const o = await open('chromium', { w, h, ui: 'clean' }); await o.c.addInitScript(() => localStorage.setItem('dn-nick', 'سلمى')); await o.c.addInitScript(SCENE); const p = await o.c.newPage(); p.setDefaultTimeout(90000); p.errs = []; p.files = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('request', r => p.files.push(r.url())); p.on('console', m => /fx (surf|rehearse)/.test(m.text()) && p.errs.push(m.text()));
  await p.goto(`${base}/?debug&ps=127.0.0.1:${PORT}${q}`); await foe(p); await settled(p);
  await p.evaluate(async () => { const D = __dn; for (const q of [D.room.players.p1, D.room.list.find(q => q.id === 'p1')]) q.hp = 1e6; D.room.rules.heal = false; window.calls = 0; const f = D.sfx.surf; D.sfx.surf = (...a) => { calls++; return f.apply(D.sfx, a); };
    window.gun = async id => { const { byId } = await import('/js/weapons.js'); D.S.main = D.S.cur = id; D.S.ammo[id] = byId[id].mag; D.S.reloading = 0; await D.gun.set(byId[id]); };
    window.sleep = ms => new Promise(r => setTimeout(r, ms)); window.frames = n => new Promise(r => { const f = () => --n > 0 ? requestAnimationFrame(f) : r(); requestAnimationFrame(f); });
    // طلقة واحدة (أو رش لحد ms): المسافة بين الطلقات زي السلاح
    window.fire = async (ms = 0) => { D.S.next = 0; dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); if (ms) await sleep(ms); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); };
    window.wall = async bg => { window.__bg = bg; await sleep(400); __dn.fx.surf.last.at = -1e9; };   // لون الحيطة اتغيّر من غير ما الموبايل يلف: العيّنة القديمة ماتنفعش
    window.aside = async (dx = .4) => { window.__dx = dx; await sleep(dx ? 1500 : 1200); };   // العين بتلحق الشخص في مكانه الجديد
  });
  await p.evaluate(() => aside()); return { ...o, p };
}
// كل فريم: المستطيلات اللي surf رسمها قصاد صناديق الناس (من غير هامش). بيرجّع عدد اللي دخلوا صندوق
const WATCH = p => p.evaluate(() => { const S = __dn.fx.surf; S.debug = true; window.inside = 0; window.drawnN = 0; window.boxN = 0; (function f() { if (!S.debug) return; const d = S.drawn, V = __dn.fx.visible; for (const v of V) { if (!v.box || v.fade < .02 && v.lost) continue; const b = v.box; window.boxN++; for (let i = 0; i < d.length; i += 3) if (d[i] + d[i + 2] > b.x && d[i] - d[i + 2] < b.x + b.w && d[i + 1] + d[i + 2] > b.y && d[i + 1] - d[i + 2] < b.y + b.h) window.inside++; } window.drawnN += d.length / 3; d.length = 0; requestAnimationFrame(f); })(); });
const UNWATCH = p => p.evaluate(() => { __dn.fx.surf.debug = false; return { inside, drawn: drawnN, boxes: boxN }; });
// بالبكسل: فريم فيه مؤثرات surf بس (من غير كاميرا ولا سلاح ولا باقي المؤثرات)، وبيعدّ البكسلات المرسومة جوه صندوق كل شخص وحوالين نص الشاشة
const PIX = p => p.evaluate(async () => {
  window.__hold = true; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const D = __dn, fx = D.fx, r = D.gun.r, gl = r.getContext(), C = D.cine, draw = D.gun.render, k = r.getPixelRatio(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
  C.begin = C.end = () => { }; D.gun.render = () => { }; fx.P.clear(); fx.hits.clear(); fx.mark.t = 9; r.setClearColor(0, 0); r.clear(); D.frame(performance.now()); const read = (x0, y0, x1, y1) => { x0 = Math.max(0, x0 * k | 0); y0 = Math.max(0, y0 * k | 0); x1 = Math.min(W, x1 * k | 0); y1 = Math.min(H, y1 * k | 0); if (x1 <= x0 || y1 <= y0) return 0; const d = new Uint8Array((x1 - x0) * (y1 - y0) * 4); gl.readPixels(x0, H - y1, x1 - x0, y1 - y0, gl.RGBA, gl.UNSIGNED_BYTE, d); let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 3; return n; };
  let inBox = 0, boxes = 0; for (const v of fx.visible) { if (!v.box || v.fade < .02 && v.lost) continue; const b = v.box; boxes++; inBox += read(b.x + 1, b.y + 1, b.x + b.w - 1, b.y + b.h - 1); } const w = innerWidth, h = innerHeight, mid = read(w / 2 - 60, h / 2 - 60, w / 2 + 60, h / 2 + 60);
  delete C.begin; delete C.end; D.gun.render = draw; window.__hold = false; requestAnimationFrame(D.frame); return { inBox, boxes, mid, decals: fx.surf.decals.filter(d => d.t < d.life).length };
});
const st = p => p.evaluate(() => { const s = __dn.fx.surf; return { ...s.stats, kinds: { ...s.stats.kinds }, live: s.decals.filter(d => d.t < d.life).length, deep: s.decals.filter(d => d.t < d.life && d.deep).length, last: s.last.kind }; });

try {
  // (1) مقفول: نفس اللعبة
  { const { b, p } = await game(844, 390, ''); await p.evaluate(async () => { await gun('kaser'); await fire(1200); await sleep(300); }); const r = await p.evaluate(() => ({ surf: __dn.fx.surf === undefined, calls, ammo: __dn.S.ammo.kaser })); check('مقفول: fx.surf مش موجود، وsfx.surf مااتندهتش، والضرب شغال', r.surf && r.calls === 0 && r.ammo < 30, r); check('مقفول: surf.js مااتطلبش', !p.files.some(f => /fx\/surf\.js/.test(f)), p.files.filter(f => /surf/.test(f))); check('مقفول: من غير errors', !p.errs.length, p.errs.slice(0, 3)); await b.close(); }

  const { b, p } = await game(844, 390); check('مفتوح: surf اتحمّل', await p.evaluate(() => !!__dn.fx.surf));
  // (4) نوع السطح من لون الحيطة. (9) shot() نفسه
  const kinds = {}; for (const [bg, want] of [['#e8e6e1', 'puff'], ['#2a2b2d', 'spark'], ['#8a5a32', 'dust']]) { await p.evaluate(async bg => { window.__bg = bg; await sleep(400); __dn.fx.surf.last.at = -1e9; __dn.fx.surf.askAt = -1e9; await gun('ladgha'); await fire(); await sleep(350); }, bg); kinds[want] = (await st(p)).last; }
  check('نوع السطح من لون الحيطة (تخمين): فاتح نفخة، غامق شرار، بني غبار', kinds.puff === 'puff' && kinds.spark === 'spark' && kinds.dust === 'dust', kinds);
  let r = await st(p); check('الطلقة الطايشة: أثر وصوت', r.spawned >= 3 && r.live >= 1 && (await p.evaluate(() => calls)) >= 1, { ...r, calls: await p.evaluate(() => calls) });
  r = await p.evaluate(async () => { const S = __dn.fx.surf, f = S.shot.bind(S); let worst = 0; S.shot = o => { const t = performance.now(); f(o); worst = Math.max(worst, performance.now() - t); }; await gun('kaser'); await fire(1500); S.shot = f; return +worst.toFixed(3); }); check('shot() جوه الطلقة أقل من نص مللي (العيّنة بعدها)', r < .5, r);
  // (5) الوميض: رش متواصل على حيطة غامقة 4 ثواني
  r = await p.evaluate(async () => { await wall('#2a2b2d'); const S = __dn.fx.surf, f0 = S.stats.flashes, s0 = S.stats.spawned; await gun('dabbour'); const t = performance.now(); dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); while (performance.now() - t < 4000) { if (__dn.S.ammo.dabbour < 4) __dn.S.ammo.dabbour = 32; await sleep(40); } dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); const sec = (performance.now() - t) / 1000; return { flashes: S.stats.flashes - f0, per_s: +((S.stats.flashes - f0) / sec).toFixed(2), shots: S.stats.spawned - s0 }; });
  check('نور الشرار 3 في الثانية بالكتير تحت رش متواصل', r.per_s <= 3 && r.shots > 20, r);
  r = await p.evaluate(async () => { await sleep(700); document.body.classList.add('calm'); await frames(2); const S = __dn.fx.surf, f0 = S.stats.flashes, P = S.P; let most = 0; await gun('dabbour'); dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); const t = performance.now(); while (performance.now() - t < 1500) { most = Math.max(most, P.live); await new Promise(requestAnimationFrame); } dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); await sleep(300); const fc = S.stats.flashes - f0; document.body.classList.remove('calm'); await sleep(600); let full = 0; await gun('dabbour'); dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); const t2 = performance.now(); while (performance.now() - t2 < 1500) { full = Math.max(full, P.live); await new Promise(requestAnimationFrame); } dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); return { flashes: fc, calm: most, full }; });
  check('«وميض أقل»: مفيش نور، وشرار أقل', r.flashes === 0 && r.calm < r.full * .75, r);
  // (2) مفيش حاجة جوه صندوق شخص: رش والعروسة جنب العلامة بالظبط، وبعدين بتدخل على الآثار
  await WATCH(p); r = await p.evaluate(async () => { await wall('#8a5a32'); await gun('hoga'); for (let i = 0; i < 4; i++) { await fire(); await sleep(900); await gun('hoga'); } await gun('kaser'); await aside(.3); await fire(1500); return __dn.fx.surf.stats; }); const g1 = await UNWATCH(p);
  check('بالهندسة: ولا مستطيل اتشاف جوه صندوق شخص (كل فريم)', g1.inside === 0 && g1.drawn > 50 && g1.boxes > 50, g1);
  let px = await PIX(p); check('بالبكسل: صفر بكسل جوه صندوق الشخص، والآثار باينة جنبه', px.inBox === 0 && px.boxes >= 1 && px.mid > 20, px);
  if (OUT) { await p.screenshot({ path: `${OUT}/844x390_dust_side.jpg`, type: 'jpeg', quality: 70 }); }
  // (3) الشخص بيدخل على الآثار: بتختفي
  await WATCH(p); const e0 = (await st(p)).erased; await p.evaluate(() => aside(0)); r = await st(p); const g2 = await UNWATCH(p); px = await PIX(p);
  check('الشخص دخل على الآثار: اتشالت، وولا بكسل عليه', r.erased > e0 && g2.inside === 0 && px.inBox === 0, { erased: r.erased - e0, g2, px });
  // (6) متثبّت في العالم: لفّة الموبايل 3 درجات بتحرّك الأثر بنفس مقدار العالم
  r = await p.evaluate(async () => { await aside(.4); const D = __dn, fx = D.fx, S = fx.surf; await gun('saqr'); await fire(); await sleep(200); D.mo.on = true; await frames(3); const d = S.decals.filter(d => d.t < d.life).sort((a, b) => b.born - a.born)[0], v = fx.hit3; fx.spot(d.dir, v); const x0 = v.x; const q = new D.THREE.Quaternion().setFromAxisAngle(new D.THREE.Vector3(0, 1, 0), 3 * Math.PI / 180); D.mo.raw.copy(q); D.mo.quat.copy(q); await frames(4); fx.spot(d.dir, v); const x1 = v.x, want = fx.k * Math.tan(3 * Math.PI / 180); D.mo.on = false; D.mo.quat.identity(); D.mo.raw.identity(); await frames(3); return { moved: +(x1 - x0).toFixed(1), want: +want.toFixed(1), deep: d.deep }; });
  check('الأثر متثبّت في العالم (لفّة 3 درجات)، والقناصة أعمق', Math.abs(Math.abs(r.moved) - r.want) < 2 && r.deep === 1, r);
  // (7) الشوتجن رشّة، و(8) سقف لكل مستوى جودة
  r = await p.evaluate(async () => { const S = __dn.fx.surf, o = {}; for (const q of ['0', '1', '2']) { document.body.dataset.q = q; await frames(2); S.clear(); await gun('hoga'); const n0 = S.stats.spawned; for (let i = 0; i < 6; i++) { await fire(); await sleep(850); } o[q] = { live: S.decals.filter(d => d.t < d.life).length, shots: S.stats.spawned - n0 }; } document.body.dataset.q = '2'; return o; });
  check('الشوتجن رشّة آثار، وسقف الآثار q0 8 وq1 16 وq2 32', r[0].live <= 8 && r[1].live <= 16 && r[2].live <= 32 && r[2].live > 16 && r[0].live >= 6, r);
  if (OUT) { await p.evaluate(async () => { await wall('#e8e6e1'); await gun('saqr'); await fire(); await sleep(140); }); await p.screenshot({ path: `${OUT}/844x390_puff_saqr.jpg`, type: 'jpeg', quality: 70 }); await p.evaluate(async () => { await wall('#2a2b2d'); await gun('kaser'); await fire(700); await sleep(40); }); await p.screenshot({ path: `${OUT}/844x390_spark_spray.jpg`, type: 'jpeg', quality: 70 }); }
  check('مفتوح: من غير errors', !p.errs.length, p.errs.slice(0, 3)); await b.close();
  // معرض المؤثرات: زراير الأسطح بتطلع بالمفتاح بس، وبتشتغل جنب العروسة من غير ما ترسم عليها
  for (const q of ['', '&surf=1']) { const o = await open('chromium', { w: 844, h: 390 }), g = await lab(o.c, base, q); await g.evaluate(() => __dn.gallery.open()); await g.waitForTimeout(800); const n = await g.locator('#fxgal button', { hasText: 'شرار' }).count();
    if (!q) { check('المعرض مقفول: مفيش زراير أسطح', n === 0, n); await o.b.close(); continue; }
    for (const t of ['شرار', 'غبار', 'نفخة', 'شوتجن', 'قناصة']) { await g.locator('#fxgal button', { hasText: t }).first().click(); await g.waitForTimeout(250); } const r = await g.evaluate(() => ({ ...__dn.fx.surf.stats, kinds: { ...__dn.fx.surf.stats.kinds } })); if (OUT) await g.screenshot({ path: `${OUT}/844x390_gallery.jpg`, type: 'jpeg', quality: 70 });
    check('المعرض: 5 زراير أسطح شغالة', n === 1 && r.spawned === 5 && r.kinds.spark === 2 && r.kinds.puff === 1 && !g.errs.length, { n, r, errs: g.errs }); await o.b.close(); }
  if (OUT) { const s = await game(568, 320); await s.p.evaluate(async () => { await wall('#8a5a32'); await gun('hoga'); await fire(); await sleep(160); }); await s.p.screenshot({ path: `${OUT}/568x320_dust_hoga.jpg`, type: 'jpeg', quality: 70 }); await s.p.evaluate(async () => { await wall('#2a2b2d'); await gun('kaser'); await fire(600); await sleep(30); }); await s.p.screenshot({ path: `${OUT}/568x320_spark.jpg`, type: 'jpeg', quality: 70 }); await s.p.evaluate(async () => { await sleep(2500); }); await s.p.screenshot({ path: `${OUT}/568x320_marks_after.jpg`, type: 'jpeg', quality: 70 }); check('568×320: من غير errors', !s.p.errs.length, s.p.errs.slice(0, 3)); await s.b.close(); }
} catch (e) { bad++; console.log('FAIL', e.stack.split('\n').slice(0, 3).join(' ')); }
process.exit(bad ? 1 : 0);
