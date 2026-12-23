// وضع المصوّر (js/cine/crew.js، CINE_PLAN 4.4، ورا ‎?cam=1). محاكاة في Chromium على الماك، مش موبايلات. مكتوم الصوت.
//   node tests/crew.mjs http://127.0.0.1:8080      ONLY=off,on,warm,perf (الافتراضي off,on,warm)   OUT=فولدر الصور   PORT=بورت الغرف
//   off: المفتاح مقفول = مفيش زرار ولا crew.js ولا طبقة، وأول فتحة 87 ملف (tools/preload.mjs --check).
//   on: صاحب غرفة حقيقي (صفحة) ولاعب مضاف عنده (p1)، ومصوّر بيدخل من «ادخل مصوّر» والماتش شغّال، بكاميرا وهمية فيها لاعبين مرسومين (tests/figure.js).
//       المصوّر مش في اللاعيبة ولا في العدد، والضربة عليه مرفوضة. بيستقبل الأحداث، والشارات والخط ورقم الضرر (نفس رقم الحَكَم) بيترسموا، ومفيش أي رسم على الجسم.
//       «سجّل» من clip.js: الطبقة جوه #gl وقت التسجيل، والغرفة بتعرف (rec)، والملف على الموبايل بس. آخر الماتش: النتيجة ولقطاته، والرجوع للوبي.
//   warm: صاحب الغرفة و5 لاعبين مضافين عنده (6 = الإحماء بيتفتح لوحده)، والماتش بيبدأ بإحماء 20 ثانية، والمصوّر بيدخل في نصه: مايغيّرش warm ولا عدد اللاعيبة
//   perf: زمن الفريم بإبطاء المعالج SLOW مرات: صاحب الغرفة في الماتش (المفتاح مقفول) قصاد BASE، والمصوّر وهو بيرسم وبيسجّل. شغّله لوحده (slot.py timing)
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PeerServer } from 'peer';
import { open, BODYFILES } from './lib.mjs';
const url = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), only = (process.env.ONLY || 'off,on,warm').split(','), out = process.env.OUT, PORT = +(process.env.PORT || 9233), fig = fileURLToPath(new URL('./figure.js', import.meta.url)); let bad = 0, sv = null; if (out) mkdirSync(out, { recursive: true });
const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v)); };
const till = (p, fn, arg, ms = 30000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
const errs = p => { p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|XNNPACK|Failed to load resource/.test(m.text()) || m.type() === 'warning' && /crew|clip|cine/.test(m.text())) p.errs.push(m.text().slice(0, 300)); }); return p; };
// لاعبين مرسومين: صاحب الغرفة شمال بتيشيرت أحمر وأبعد (فيه مكان فوق راسه)، وp1 يمين بتيشيرت أزرق وراسه قريبة من حافة الكادر (الشارة جنبه)
const FIG = [{ cx: .3, s: .8, shirt: '#b8332e', jean: '#3a3f52' }, { cx: .71, shirt: '#2f5f9e', jean: '#2b2f3a', pose: 'high' }];

async function host(c, q = '') {
  const p = errs(await c.newPage()); p.setDefaultTimeout(60000); await p.addInitScript(`localStorage.setItem('dn-nick', 'سلمى')`); await p.goto(`${url}/?debug&ps=127.0.0.1:${PORT}${q}`); await p.waitForFunction(() => window.__dn?.gun.gun); await p.evaluate(() => { __dn.pc.off = true; });
  await p.tap('#go-ffa'); await p.tap('#mk'); await p.waitForFunction(() => __dn.room?.code && __dn.room.players?.host); await p.evaluate(() => { const r = __dn.room; r.add('p1', 'كريم'); r.players.p1.gun = 'kaser'; }); return p;
}
// المصوّر: نفس الطريق اللي هيعمله الموبايل. ورقة «العب»، رقم الغرفة، «ادخل مصوّر»
async function crew(c, code) {
  const p = errs(await c.newPage()); p.setDefaultTimeout(60000); await p.addInitScript({ path: fig }); await p.addInitScript(f => { window.__fig = f; localStorage.setItem('dn-nick', 'المصوّر'); }, FIG);
  await p.goto(`${url}/?debug&cam=1&ps=127.0.0.1:${PORT}`); await p.waitForFunction(() => window.__dn?.crew && document.getElementById('jf-cam')); await p.evaluate(() => { __dn.pc.off = true; });
  if (process.env.DBG) await p.evaluate(() => { const c = __dn.crew, n = c.net.bind(c); window.__seen = []; c.net = m => { __seen.push([m.t, m.phase, m.wait | 0, m.warm | 0, performance.now() | 0]); return n(m); }; });
  await p.tap('#go-ffa'); await p.fill('#rc', code); await p.tap('#jf-cam'); return p;
}

if (only.includes('off')) {
  const { b, c } = await open('chromium', { w: 844, h: 390 }); sv ||= PeerServer({ port: PORT, path: '/', host: '127.0.0.1' });
  const h = await host(c); await h.evaluate(() => __dn.room.handle('host', { t: 'start' })); await h.waitForFunction(() => __dn.S.mode === 'duel' && __dn.S.screen === 'hud'); await h.waitForTimeout(1500);
  const r = await h.evaluate(() => ({ crew: __dn.crew, btn: !!document.getElementById('jf-cam'), bar: !!document.getElementById('crewbar'), top: !!document.getElementById('crew-top'), css: !!document.getElementById('crew-css'), body: document.body.classList.contains('crew'), files: performance.getEntriesByType('resource').filter(e => /cine\/(crew|clip|clipui|mux)\.js/.test(e.name)).map(e => e.name) }));
  check('مقفول: مفيش زرار ولا crew.js ولا طبقة ولا CSS', r.crew === null && !r.btn && !r.bar && !r.top && !r.css && !r.body && !r.files.length, r);
  let pre = ''; try { pre = execSync('node tools/preload.mjs --check', { cwd: fileURLToPath(new URL('..', import.meta.url)) }).toString().trim(); } catch (e) { pre = String(e.stdout || e.message); }
  // الرقم المثبّت (87) بقى 88 لما who.js اتضاف في main.js (import ثابت)، وبعدها كل دمج بيزوّد. اللي بيهم إن المفتاح المقفول مايزوّدش ملفات: r.files فاضية فوق، وفحص preload بيعدّي، ومفيش اسم crew في قايمة أول فتحة
  const html = (await import('node:fs')).readFileSync(new URL('../index.html', import.meta.url), 'utf8'), first = html.slice(html.indexOf('(function boot('), html.indexOf('], [', html.indexOf('(function boot(')));
  check('مقفول: أول فتحة من غير crew (وفحص preload عدّى)', /^OK/.test(pre) && /\d+ ملف في الأول/.test(pre) && !/crew/.test(first), pre);
  check('مقفول: من غير errors', !h.errs.length, h.errs); await b.close();
}

if (only.includes('on')) {
  const { b, c } = await open('chromium', { w: 844, h: 390 }); sv ||= PeerServer({ port: PORT, path: '/', host: '127.0.0.1' });
  const h = await host(c), code = await h.evaluate(() => __dn.room.code);
  // الماتش بيبدأ الأول، والمصوّر بيدخل في النص
  await h.evaluate(() => { const r = __dn.room; r.handle('host', { t: 'start' }); }); await h.waitForFunction(() => __dn.S.mode === 'duel' && __dn.S.screen === 'hud');
  const k = await crew(c, code), inCam = await till(k, () => __dn.S.mode === 'cam' && __dn.S.screen === 'hud' && __dn.eye.people.length === 2, null, 90000);
  const role = await h.evaluate(() => { const r = __dn.room, cams = Object.keys(r.cams); return { cams, players: Object.keys(r.players), list: r.list.map(p => p.id), camConn: cams.some(id => r.conns[id]) }; });
  check('المصوّر دخل والماتش شغّال: مش لاعب ولا في العدد', inCam && role.cams.length === 1 && role.players.length === 2 && !role.players.includes(role.cams[0]) && !role.list.includes(role.cams[0]) && role.camConn, { inCam, ...role });
  const ui = await k.evaluate(() => { const v = id => { const e = document.getElementById(id); return !!e && !!(e.offsetWidth || e.offsetHeight); }; return { fire: v('fire'), life: v('life'), rel: v('rel'), crewbar: v('crewbar'), alive: __dn.S.alive, live: __dn.S.live, clock: __dn.crew.endAt > performance.now() }; });
  check('المصوّر: مالوش سلاح ولا دم ولا HUD لاعب، وأدواته ظاهرة والوقت وصله', !ui.fire && !ui.life && !ui.rel && ui.crewbar && !ui.alive && !ui.live && ui.clock, ui);
  // بصمات التعارف: زي ما اللاعبين صوّروا بعض في اللوبي (رسالة sig من الحَكَم). المصوّر نفسه مابيصوّرش حد
  const sigs = await k.evaluate(() => [...__dn.eye.people].sort((a, b) => a.head.x - b.head.x).map(o => JSON.parse(JSON.stringify(o.sig))));
  await h.evaluate(([a, b]) => { const r = __dn.room; r.handle('p1', { t: 'sig', target: 'host', sig: a }); r.handle('host', { t: 'sig', target: 'p1', sig: b }); }, sigs);
  const known = await till(k, () => ['host', 'p1'].every(id => __dn.crew.vis.some(v => v.id === id && v.fade > .9)), null, 20000);
  const who = await k.evaluate(() => Object.fromEntries(__dn.crew.vis.map(v => [v.id, Math.round(v.chest.x)])));
  check('الهوية من بصمات اللوبي: الاتنين اتعرفوا في مكانهم', known && who.host < who.p1, who);
  // ضربة حقيقية بالحَكَم: صاحب الغرفة ضرب p1
  await k.evaluate(() => { const r = __dn.room, on = r.on; window.__got = []; r.on = m => { window.__got.push(m.t === 'hp' ? { t: 'hp', id: m.id, n: (m.dmg || 0) + (m.sdmg || 0), from: m.from } : { t: m.t }); return on(m); }; });
  await h.evaluate(() => { const r = __dn.room; r.t0 = 0; for (const p of Object.values(r.players)) p.safe = 0; r.handle('host', { t: 'hit', target: 'p1', w: r.players.host.gun || 'kaser', zone: 'body', part: 'chest', n: 1, dist: 5, hd: null, last: false, ads: false }); });
  const hitOk = await till(k, () => __dn.crew.stats.nums > 0 && __dn.crew.stats.lines > 0, null, 8000);
  const hit = await k.evaluate(() => { const hp = __got.find(m => m.t === 'hp'), s = __dn.fx.hits.slots.find(s => s.on && s.key === 'p1'), l = __dn.crew.lines.at(-1), v = id => __dn.crew.vis.find(v => v.id === id); return { hp, num: s ? s.hp + s.sh : null, line: l && [l.ax, l.ay, l.bx, l.by].map(Math.round), from: v('host') && [v('host').chest.x, v('host').box.y + v('host').box.h].map(Math.round), to: v('p1') && Math.round(v('p1').box.x), mark: __dn.fx.mark.t }; });
  check('الضربة وصلت للمصوّر: رقم الضرر نفسه بتاع الحَكَم مكان الطلقة', hitOk && hit.hp?.n > 0 && hit.num === hit.hp.n, hit);
  check('خط الطلقة من الرامي للمصاب (الاتنين ظاهرين)، ومن غير علامة نص الشاشة', hit.line && hit.line[0] < hit.line[2] && Math.abs(hit.line[0] - hit.from[0]) < 90 && hit.line[2] >= hit.to - 10 && hit.mark >= 1, hit);
  await k.waitForTimeout(80); if (out) await k.screenshot({ path: `${out}/crew_844x390_hit.jpg`, type: 'jpeg', quality: 85 });
  // الخط بيختفي في أقل من 200 مللي (من غير تبطيء)
  await k.waitForTimeout(260); const gone = await k.evaluate(() => __dn.crew.lines.every(l => l.t >= .18));
  check('الخط اختفى بعد 200 مللي', gone);
  // الشارات اترسمت: بكسلات فوق راس كل واحد، وولا بكسل من طبقة المصوّر جوه جسمه
  const px = await k.evaluate(() => {
    const c = document.getElementById('crew-top'), s = c.width / innerWidth, x = c.getContext('2d'), out = {};
    for (const v of __dn.crew.vis) { const hd = v.pts.head, a = (l, t, w, h) => { const d = x.getImageData(Math.round(l * s), Math.round(t * s), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 8) n++; return n; };
      const top = hd.y - hd.r, b = v.box, [l, t, w, h] = __dn.crew.tags[v.id]?.r || [0, 0, 1, 1]; out[v.id] = { badge: a(l + 2, t + 2, w - 4, h - 4), above: t + h <= top, beside: l >= b.x + b.w || l + w <= b.x, body: a(b.x, top + 2, b.w, b.y + b.h - top - 2) }; }
    return out;
  });
  check('الشارة فوق راس كل لاعب، وجنبه لو مفيش مكان فوقه', ['host', 'p1'].every(id => px[id]?.badge > 200 && (px[id].above || px[id].beside)) && px.host.above && px.p1.beside, px);
  check('مفيش ولا بكسل من طبقة المصوّر على الجسم', ['host', 'p1'].every(id => px[id]?.body === 0), px);
  if (process.env.DBG) console.log(await k.evaluate(() => { const c = document.getElementById('crew-top'), s = c.width / innerWidth, x = c.getContext('2d'), o = {}; for (const v of __dn.crew.vis) { const hd = v.pts.head, b = v.box, top = hd.y - hd.r, d = x.getImageData(Math.round(b.x * s), Math.round((top + 2) * s), Math.round(b.w * s), Math.round((b.y + b.h - top - 2) * s)), rows = {}; for (let y = 0; y < d.height; y++) for (let i = 0; i < d.width; i++) if (d.data[(y * d.width + i) * 4 + 3] > 8) rows[Math.round(y / s + top + 2)] = (rows[Math.round(y / s + top + 2)] || 0) + 1; o[v.id] = { hd: [hd.x, hd.y, hd.r].map(Math.round), box: [b.x, b.y, b.w, b.h].map(Math.round), rows: Object.entries(rows).slice(0, 12) }; } return JSON.stringify(o); }));
  // المشهد: مفيش سلاح متركّب ولا هيئة ولا حافة ولا شبح، ولا ملف من بتوعهم اتحمّل، والسلاح بتاعي مابيترسمش
  const scene = await k.evaluate(([re]) => { const R = new RegExp(re), d = __dn, g = d.gun, n0 = (g.__n = 0); const r0 = g.render; g.render = function (...a) { g.__n++; return r0.apply(this, a); }; return new Promise(ok => setTimeout(() => { g.render = r0; ok({ LOOK: d.LOOK, held: !!d.held, armor: !!d.armor, closet: !!d.closet, bodies: d.fx.bodies.slots.filter(s => s.mesh.visible).length, ghosts: d.fx.bodies.ghosts?.size || 0, gunRenders: g.__n, files: performance.getEntriesByType('resource').filter(e => R.test(e.name)).map(e => e.name) }); }, 600)); }, [BODYFILES.source]);
  check('المشهد: مفيش أي حاجة على الجسم ولا سلاح عند المصوّر', !Object.values(scene.LOOK).some(Boolean) && !scene.held && !scene.armor && !scene.closet && !scene.bodies && !scene.ghosts && !scene.gunRenders && !scene.files.length, scene);
  // الضربة على المصوّر نفسه: الحَكَم بيرفضها (مش لاعب)
  const camId = role.cams[0], miss = await h.evaluate(id => { const r = __dn.room, n = r.players.host.st.deny?.who || 0, was = r.cast; let hp = 0; r.cast = function (m, e) { if (m.t === 'hp') hp++; return was.call(this, m, e); }; r.last.host = 0; r.handle('host', { t: 'hit', target: id, w: 'kaser', zone: 'head', part: 'head', n: 1, dist: 4, hd: null, last: false, ads: false }); r.cast = was; return { hp, who: (r.players.host.st.deny?.who || 0) - n }; }, camId);
  check('المصوّر مابيتضربش', miss.hp === 0 && miss.who === 1, miss);
  // «سجّل»: الطبقة بتدخل #gl، والغرفة كلها بتعرف
  await k.waitForFunction(() => __dn.cine.clip && document.getElementById('cl-rec') && __dn.cine.mode > 0); await k.tap('#cl-rec');
  const recOn = await till(h, () => Object.values(__dn.room.cams).some(c => c.rec) && !document.getElementById('recs').hidden, null, 8000), inGl = await k.evaluate(() => ({ man: !!__dn.cine.clip.man, top: __dn.cine.topC === document.getElementById('crew-top'), hidden: document.getElementById('crew-top').style.visibility === 'hidden' }));
  check('«سجّل»: الشارات والشريط جوه #gl، وصاحب الغرفة شايف إنه بيسجّل', recOn && inGl.man && inGl.top && inGl.hidden, { recOn, ...inGl });
  // قتلة وهو بيسجّل: التبطيء على المؤثرات والخط بس، والكاميرا لايف
  await h.evaluate(() => { const r = __dn.room; r.players.p1.hp = 5; r.players.p1.sh = 0; r.last.host = 0; r.handle('host', { t: 'hit', target: 'p1', w: r.players.host.gun || 'kaser', zone: 'head', part: 'head', n: 1, dist: 7, hd: null, last: false, ads: false }); });
  const killed = await till(k, () => __dn.crew.feed.some(e => e.big) && __dn.crew.k < .6, null, 8000);
  const slow = await k.evaluate(async () => { const v = __dn.cam.video || document.getElementById('cam'), t0 = v.currentTime, f0 = __dn.cine.mode; await new Promise(r => setTimeout(r, 300)); return { k: +__dn.crew.k.toFixed(2), feed: __dn.crew.feed.map(e => e.t), live: v.currentTime > t0, mode: f0 }; });
  if (process.env.DBG) console.log(JSON.stringify(await k.evaluate(() => ({ age: Math.round(performance.now() - __dn.eye.at), fps: __dn.eye.fps, ms: __dn.eye.ms, people: __dn.eye.people.length, vis: __dn.crew.vis.map(v => [v.id, +v.fade.toFixed(2), v.lost]), cards: __dn.crew.cards, tags: __dn.crew.tags }))));
  check('القتلة: سطر في الأحداث، والمؤثرات بطيئة، والكاميرا لايف', killed && slow.live && slow.mode > 0 && slow.feed.some(t => /وقّع/.test(t)), slow);
  if (out) await k.screenshot({ path: `${out}/crew_844x390_kill.jpg`, type: 'jpeg', quality: 85 });
  // قنبلة: نفس انفجار fx مكان الوقوع، من آخر مكان اتشاف فيه الرامي (من غير بوصلة: ناحية المصوّر بالمسافة)
  await h.evaluate(() => { const r = __dn.room; r.cast({ t: 'toss', id: 'host', kind: 'frag', hd: null, d: 2 }, 'host'); setTimeout(() => r.cast({ t: 'boom', id: 'host', kind: 'frag', hd: null, d: 2, ids: [] }, 'host'), 900); });
  const boom = await till(k, () => __dn.crew.stats.booms > 0, null, 8000); check('القنبلة: الانفجار بتاع fx مكان الوقوع، وسطر في الأحداث', boom && await k.evaluate(() => __dn.crew.feed.some(e => /رمى قنبلة/.test(e.t))));
  // «صورة» وهو بيسجّل: نفس فريم #gl، والشارة جواها (المستطيل الغامق فوق راس صاحب الغرفة أغمق من اللي حواليه)
  let photo = null; for (let n = 1; n <= 3 && !(photo?.pill < photo?.around * .7); n++) {   // لو العين فقدت الشخص لحظة الصورة الشارة بتبهت (ده صح)، فبنصوّر تاني
  await k.waitForTimeout(1200); await till(k, () => __dn.crew.vis.some(v => v.id === 'host' && v.fade > .9 && !v.lost), null, 5000); await k.tap('#cl-shot'); photo = await till(k, n => __dn.cine.clip.items.filter(i => i.kind === 'photo').length >= n, n, 10000) && await k.evaluate(async () => {
    const it = __dn.cine.clip.items.filter(i => i.kind === 'photo').at(-1), bm = await createImageBitmap(it.blob), c = new OffscreenCanvas(bm.width, bm.height), x = c.getContext('2d'); x.drawImage(bm, 0, 0); const s = bm.width / innerWidth, [l, t, w, h] = __dn.crew.tags.host?.r || [0, 0, 1, 1];
    const lum = (L, T, W, H) => { const d = x.getImageData(Math.round(L * s), Math.round(T * s), Math.max(1, Math.round(W * s)), Math.max(1, Math.round(H * s))).data; let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i] + d[i + 1] + d[i + 2]; return Math.round(n / (d.length / 4) / 3); };
    return { n: __dn.cine.clip.items.filter(i => i.kind === 'photo').length, w: bm.width, h: bm.height, pill: lum(l + w * .3, t + 3, w * .4, 4), around: lum(l + w * .3, t - 14, w * .4, 6), board: lum(innerWidth / 2 - 20, innerHeight - 30, 40, 10), vis: __dn.crew.vis.map(v => [v.id, +v.fade.toFixed(2), v.lost]), eye: +__dn.eye.fps.toFixed(1) };
  }); }
  check('«صورة» وهو بيسجّل: فيها الشارة وشريط البث (جوه #gl)', photo && photo.pill < photo.around * .7 && photo.board < 120, photo);
  await k.waitForTimeout(300); await k.tap('#cr-bars'); await k.waitForTimeout(700); if (out) await k.screenshot({ path: `${out}/crew_844x390_bars.jpg`, type: 'jpeg', quality: 85 });
  await k.setViewportSize({ width: 568, height: 320 }); await k.waitForTimeout(900); if (out) await k.screenshot({ path: `${out}/crew_568x320.jpg`, type: 'jpeg', quality: 85 });
  await k.tap('#cr-bars'); await k.waitForTimeout(500); if (out) await k.screenshot({ path: `${out}/crew_568x320_nobars.jpg`, type: 'jpeg', quality: 85 }); await k.setViewportSize({ width: 844, height: 390 });
  await k.tap('#cl-rec'); const saved = await till(k, () => __dn.cine.clip.items.some(i => i.kind === 'clip'), null, 15000), off = await till(h, () => !Object.values(__dn.room.cams).some(c => c.rec), null, 8000);
  const rec = await k.evaluate(() => ({ items: __dn.cine.clip.items.map(i => ({ kind: i.kind, size: i.blob.size })), top: __dn.cine.topC, vis: document.getElementById('crew-top').style.visibility }));
  check('«وقّف»: الكليب على الموبايل ده، والطبقة رجعت DOM، والغرفة عرفت إنه وقف', saved && off && rec.items.find(i => i.kind === 'clip')?.size > 1000 && rec.top === null && rec.vis === '', rec);
  // الأحداث وصلته كلها، ومفيش ولا رسالة منه غير rec
  const got = await k.evaluate(() => [...new Set(__got.map(m => m.t))]); check('بيستقبل الأحداث (hp, kill, ...)', ['hp', 'kill'].every(t => got.includes(t)), got);
  // آخر الماتش: النتيجة ولقطاته، والرجوع للوبي من غير «جاهز» ولا تجهيز
  await h.evaluate(() => __dn.room.end()); const done = await till(k, () => __dn.S.screen === 'done' && document.getElementById('dtitle').textContent && !document.getElementById('mcard').offsetHeight, null, 15000); await k.waitForTimeout(800);
  const end = await k.evaluate(() => ({ title: document.getElementById('dtitle').textContent, list: document.getElementById('dlist').children.length, clips: document.querySelectorAll('#clips li video').length, mode: __dn.S.mode, roster: __dn.eye.roster.length }));
  check('آخر الماتش: النتيجة ولقطاته، والبصمات اتمسحت', done && end.title && end.list === 2 && end.clips >= 1 && end.mode === '' && end.roster === 0, end);
  if (out) await k.screenshot({ path: `${out}/crew_844x390_done.jpg`, type: 'jpeg', quality: 85 });
  await k.tap('#again'); const lob = await till(k, () => __dn.S.screen === 'lobby', null, 5000), lb = await k.evaluate(() => { const v = id => !!document.getElementById(id)?.offsetHeight; return { ready: v('ready'), kit: v('lb-kit'), note: v('crew-note'), scan: [...document.querySelectorAll('#room .scan')].some(e => e.offsetHeight) }; });
  check('اللوبي عند المصوّر: من غير «جاهز» ولا تجهيز ولا تصوير، وفيه سطر يقول إنه مصوّر', lob && !lb.ready && !lb.kit && !lb.scan && lb.note, lb);
  if (out) await k.screenshot({ path: `${out}/crew_844x390_lobby.jpg`, type: 'jpeg', quality: 85 });
  // ماتش تاني: المصوّر بيدخل مع start على طول
  await h.evaluate(() => __dn.room.handle('host', { t: 'start' })); check('الماتش التاني: المصوّر دخل مع البداية', await till(k, () => __dn.S.mode === 'cam' && __dn.S.screen === 'hud', null, 10000));
  await k.tap('#cr-out'); const left = await till(h, () => !Object.keys(__dn.room.cams).length, null, 8000); check('«اخرج»: المصوّر خرج من الغرفة والماتش مكمّل', left && await h.evaluate(() => __dn.S.mode === 'duel'));
  check('من غير errors (صاحب الغرفة والمصوّر)', !h.errs.length && !k.errs.length, [...h.errs, ...k.errs]); await b.close();
}

if (only.includes('warm')) {
  const { b, c } = await open('chromium', { w: 844, h: 390 }); sv ||= PeerServer({ port: PORT, path: '/', host: '127.0.0.1' });
  const h = await host(c), code = await h.evaluate(() => __dn.room.code);
  await h.evaluate(() => { const r = __dn.room; for (const [i, n] of ['نور', 'مصطفى', 'منى', 'هدى'].entries()) { r.add('p' + (i + 2), n); r.players['p' + (i + 2)].gun = 'kaser'; } r.lobby(); });
  const pre = await h.evaluate(() => ({ n: __dn.room.list.length, warm: __dn.room.rules.warm }));
  await h.evaluate(() => __dn.room.handle('host', { t: 'start' })); const on = await till(h, () => __dn.S.screen === 'hud' && !!__dn.warm, null, 20000);
  const before = await h.evaluate(() => ({ n: __dn.room.list.length, players: Object.keys(__dn.room.players).length, rule: __dn.room.rules.warm, tw: __dn.room.tw, t0: __dn.room.t0, until: __dn.warm && Math.round(__dn.warm.until) }));
  check('warm: 6 لاعبين والإحماء اتفتح لوحده وبدأ', pre.n === 6 && pre.warm === true && on && before.tw > Date.now(), { pre, before });
  const k = await crew(c, code), inCam = await till(k, () => __dn.S.mode === 'cam' && __dn.S.screen === 'hud', null, 60000);
  const banner = await till(k, () => /إحماء/.test(document.getElementById('banner').textContent), null, 8000), kb = await k.evaluate(() => document.getElementById('banner').textContent);
  if (process.env.DBG) console.log(JSON.stringify(await k.evaluate(() => ({ cues: __dn.crew.cues.length, live: __dn.crew.live, room: { phase: __dn.room.phase, hi: __dn.room.hi }, seen: window.__seen.filter(x => x[0] !== 'sway' && x[0] !== 'pulse').slice(0, 12) }))));
  await h.waitForTimeout(1500);
  const after = await h.evaluate(() => ({ n: __dn.room.list.length, players: Object.keys(__dn.room.players).length, cams: Object.keys(__dn.room.cams).length, rule: __dn.room.rules.warm, tw: __dn.room.tw, t0: __dn.room.t0, until: __dn.warm && Math.round(__dn.warm.until), phase: __dn.room.phase, banner: document.getElementById('banner').textContent }));
  check('warm: المصوّر دخل وسط الإحماء، ومشافش نفسه لاعب', inCam && after.cams === 1 && banner, { inCam, kb });
  check('warm: الإحماء زي ما هو (المفتاح والمدة وعدّاد صاحب الغرفة)، وعدد اللاعيبة 6', after.rule === true && after.tw === before.tw && after.t0 === before.t0 && after.until === before.until && after.n === 6 && after.players === 6 && after.phase === 'play' && /من 5/.test(after.banner), { before, after });
  if (out) await k.screenshot({ path: `${out}/crew_844x390_warm.jpg`, quality: 80 });
  check('warm: من غير errors', !h.errs.length && !k.errs.length, [...h.errs, ...k.errs]); await b.close();
}

if (only.includes('perf')) {
  // نفس الجهاز، الفريم بإبطاء المعالج. الصفحتين في نفس المتصفح بالتبادل، فالرقم نسبي مش موبايل
  const SLOW = +(process.env.SLOW || 4), BASE = (process.env.BASE || '').replace(/\/$/, ''), N = +(process.env.N || 3);
  const frames = async (p, ms = 5000) => p.evaluate(ms => new Promise(ok => { const t = []; let l = performance.now(), sum = 0; const f = n => { const d = n - l; l = n; t.push(d); sum += d; if (sum < ms) return requestAnimationFrame(f); t.shift(); t.sort((a, b) => a - b); ok({ avg: +(t.reduce((a, b) => a + b, 0) / t.length).toFixed(2), p95: +t[Math.floor(t.length * .95)].toFixed(2), eye: +__dn.eye.ms.toFixed(1), crew: __dn.crew?.live ? +__dn.crew.stats.draw.toFixed(2) : null }); }; requestAnimationFrame(f); }), ms);
  const slow = async p => { const s = await p.context().newCDPSession(p); await s.send('Emulation.setCPUThrottlingRate', { rate: SLOW }); };
  const { b, c } = await open('chromium', { w: 844, h: 390 }); sv ||= PeerServer({ port: PORT, path: '/', host: '127.0.0.1' });
  const duelOf = async base => { const p = errs(await c.newPage()); p.setDefaultTimeout(60000); await p.addInitScript(`localStorage.setItem('dn-nick', 'سلمى')`); await p.goto(`${base}/?debug&ps=127.0.0.1:${PORT}`); await p.waitForFunction(() => window.__dn?.gun.gun); await p.evaluate(() => { __dn.pc.off = true; }); await p.tap('#go-ffa'); await p.tap('#mk'); await p.waitForFunction(() => __dn.room?.players?.host); await p.evaluate(() => { const r = __dn.room; r.add('p1', 'كريم'); r.handle('host', { t: 'start' }); }); await p.waitForFunction(() => __dn.S.mode === 'duel' && __dn.cine.mode === 2); await slow(p); return p; };
  const pages = { now: await duelOf(url), ...BASE && { base: await duelOf(BASE) } };
  const h = await host(c), code = await h.evaluate(() => __dn.room.code); await h.evaluate(() => __dn.room.handle('host', { t: 'start' })); const k = await crew(c, code); await k.waitForFunction(() => __dn.S.mode === 'cam' && __dn.eye.people.length === 2 && __dn.cine.mode === 2, null, { timeout: 90000 });
  const sigs = await k.evaluate(() => [...__dn.eye.people].sort((a, b) => a.head.x - b.head.x).map(o => JSON.parse(JSON.stringify(o.sig)))); await h.evaluate(([a, b]) => { const r = __dn.room; r.handle('p1', { t: 'sig', target: 'host', sig: a }); r.handle('host', { t: 'sig', target: 'p1', sig: b }); }, sigs); await k.waitForFunction(() => __dn.crew.vis.length === 2); await slow(k);
  const fire = setInterval(() => h.evaluate(() => { const r = __dn.room; r.t0 = 0; for (const p of Object.values(r.players)) { p.safe = 0; p.hp = 100; p.alive = true; } r.last.host = 0; r.handle('host', { t: 'hit', target: 'p1', w: r.players.host.gun || 'kaser', zone: 'body', part: 'chest', n: 1, dist: 5, hd: null, last: false, ads: false }); }).catch(() => { }), 400);
  const res = { now: [], base: [], crew: [], rec: [] };
  for (let i = 0; i < N; i++) { for (const [n, p] of Object.entries(pages)) { await p.bringToFront(); res[n].push(await frames(p)); } await k.bringToFront(); res.crew.push(await frames(k)); }
  await k.tap('#cl-rec'); for (let i = 0; i < N; i++) { await k.bringToFront(); res.rec.push(await frames(k)); } await k.tap('#cl-rec'); clearInterval(fire);
  const med = L => { if (!L.length) return null; const s = k => [...L].map(x => x[k]).sort((a, b) => a - b)[L.length >> 1]; return { avg: s('avg'), p95: s('p95'), eye: s('eye'), crew: s('crew') }; };
  console.log('perf', `إبطاء ${SLOW}×`, JSON.stringify({ duel: med(res.now), ...BASE && { duelBase: med(res.base) }, crew: med(res.crew), crewRec: med(res.rec) })); await b.close();
}
sv?.close?.(); console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
