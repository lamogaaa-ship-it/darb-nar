// التسجيل من جوه اللعبة (js/cine/clip.js، CINE_PLAN 4.1 لـ4.3 و4.6 و4.7). محاكاة على الماك، مكتومة الصوت.
//   node tests/clip.mjs http://127.0.0.1:8080      ONLY=off,on,perf (الافتراضي off,on)   KIND=chromium,webkit (الافتراضي الاتنين)
//   off: المفتاح مقفول = ولا MediaRecorder ولا captureStream على #gl ولا ملف clip بيتحمّل ولا زرار.
//   on (‎?clip=1): آخر 15 ثانية مابيعدّيش 15، قتلة في الراس بتتحفظ لوحدها، «احفظ اللقطة»، «سجّل» ووقّف، «صورة»، q أقل من 2 بيوقّف الدوّار، rec عند الغرفة، وآخر الماتش «لقطاتك» بآخر قتلة.
//       كل ملف: بيتفتح في <video> أو <img>، وليه مدة وحجم ومقاس.
//   perf: زمن الفريم والكشف، المفتاح مقفول قصاد مفتوح والتسجيل شغّال فعلًا (q2 الدوّار، q1 «سجّل»). بالتبادل، وإبطاء المعالج SLOW مرات. BASE=رابط تاني للمقفول. شغّله لوحده (slot.py timing)
import { open, lab } from './lib.mjs';
import { PeerServer } from 'peer';
const url = process.argv[2] || 'http://127.0.0.1:8080', only = (process.env.ONLY || 'off,on').split(','), kinds = (process.env.KIND || 'chromium,webkit').split(','); let bad = 0, sv = null; const PORT = +(process.env.PORT || 9183);
const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v)); };

// عدّاد: كل MediaRecorder يتعمل، وكل captureStream على #gl (الكاميرا الوهمية بتستخدم captureStream على canvas تاني)
function spy() {
  window.__mr = 0; window.__cs = 0; const M = window.MediaRecorder; if (M) window.MediaRecorder = class extends M { constructor(...a) { super(...a); window.__mr++; } };
  const c = HTMLCanvasElement.prototype.captureStream; if (c) HTMLCanvasElement.prototype.captureStream = function (...a) { if (this.id === 'gl') window.__cs++; return c.apply(this, a); };
}
// دويل حقيقي بالحَكَم: أنا صاحب الغرفة، وp1 متضاف من غير شبكة
async function duel(kind, q, size = {}) {
  const { b, c } = await open(kind, size), p = await c.newPage(); p.setDefaultTimeout(60000); p.errs = [];
  p.on('pageerror', e => p.errs.push(process.env.DBG ? e.stack.slice(0, 600) : e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|XNNPACK/.test(m.text() + m.location().url) && !((/^blob:/.test(m.location().url || '') || /WebKitBlobResource/.test(m.text())) && /Failed to load resource/.test(m.text())) || m.type() === 'warning' && /clip|cine/.test(m.text())) p.errs.push(m.text().slice(0, 300)); });
  sv ||= PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }); await p.addInitScript(spy); await p.addInitScript(`localStorage.setItem('dn-nick', 'سلمى'); localStorage.setItem('dn-gun', 'kaser');`); await p.goto(`${url}/?debug&ps=127.0.0.1:${PORT}${q}`); await p.waitForFunction(() => window.__dn?.gun.gun); await p.evaluate(() => { __dn.pc.off = true; });
  await p.tap('#go-duel'); await p.tap('#mk'); await p.waitForFunction(() => __dn.room?.code && __dn.room.players?.host);
  await p.evaluate(() => { const r = __dn.room; r.add('p1', 'كريم'); r.players.p1.gun = 'kaser'; r.handle('host', { t: 'start' }); });
  await p.waitForFunction(() => __dn.S.mode === 'duel' && __dn.S.screen === 'hud' && __dn.cine.mode === 2 && __dn.cine.show === 1); return { b, p };
}
const kill = (p, o) => p.evaluate(o => { const r = __dn.room; r.on({ t: 'kill', from: r.id, to: 'p1', w: 'kaser', kills: 1, streak: 1, dist: 6, ...o }); }, o);
const has = (p, kind, ms = 20000) => p.waitForFunction(k => __dn.cine.clip.items.some(i => i.kind === k), kind, { timeout: ms });
// كل لقطة: بتتفتح فعلًا؟ مدتها ومقاسها وحجمها
const meta = p => p.evaluate(() => Promise.all(__dn.cine.clip.items.map(it => new Promise(ok => {
  const base = { kind: it.kind, type: it.blob.type, size: it.blob.size, said: +it.dur.toFixed(2) }; setTimeout(() => ok({ ...base, timeout: true }), 10000);
  if (!it.video) { const i = new Image(); i.onload = () => ok({ ...base, w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => ok({ ...base, err: 'img' }); i.src = it.url; return; }
  const audio = async () => { const u = new Uint8Array(await it.blob.arrayBuffer()), { tracks } = await import('/js/cine/mux.js'); let peak = -1; try { const b = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(u.slice().buffer); for (let c = 0; c < b.numberOfChannels; c++) for (const x of b.getChannelData(c)) peak = Math.max(peak, Math.abs(x)); } catch { } return { tracks: tracks(u, it.blob.type).join('+'), peak: +peak.toFixed(4) }; };
  const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.onloadeddata = () => { const d = v.duration; v.onseeked = () => { const c = document.createElement('canvas'); c.width = 64; c.height = 36; const x = c.getContext('2d'); x.drawImage(v, 0, 0, 64, 36); const px = x.getImageData(0, 0, 64, 36).data; let l = 0; for (let i = 0; i < px.length; i += 4) l += px[i + 1]; audio().then(a => ok({ ...base, dur: +d.toFixed(2), w: v.videoWidth, h: v.videoHeight, luma: +(l / (px.length / 4)).toFixed(1), ...a })); }; v.currentTime = isFinite(d) ? d * .6 : 1; }; v.onerror = () => ok({ ...base, err: v.error?.code }); v.src = it.url;
}))));

if (only.includes('off')) for (const kind of kinds) {
  const { b, p } = await duel(kind, ''); await p.waitForTimeout(5000); await p.evaluate(() => __dn.room.end()); await p.waitForFunction(() => __dn.S.screen === 'done'); await p.waitForTimeout(300);
  const r = await p.evaluate(() => ({ recorders: __mr, captures: __cs, clip: !!__dn.cine.clip, bar: !!document.getElementById('clipbar'), shelf: !!document.getElementById('clips'), files: performance.getEntriesByType('resource').filter(e => /cine\/(clip|clipui|mux)\.js/.test(e.name)).length, rec: __dn.room.list.some(q => q.rec) }));
  check(`${kind} المفتاح مقفول: مفيش MediaRecorder ولا تسجيل ولا زراير`, !r.recorders && !r.captures && !r.clip && !r.bar && !r.shelf && !r.files && !r.rec, r);
  check(`${kind} مقفول: من غير errors`, !p.errs.length, p.errs); await b.close();
}

// كل خطوة ليها مهلتها: لو وقعت بتتكتب FAIL، والباقي بيكمّل
async function step(name, ms, f) { let id; try { return await Promise.race([f(), new Promise((_, no) => { id = setTimeout(() => no(new Error(`عدّى ${ms / 1000} ثانية`)), ms); })]); } catch (e) { check(name, false, e.message.split('\n')[0].slice(0, 200)); return null; } finally { clearTimeout(id); } }

if (only.includes('on')) for (const kind of kinds) {
  const { b, p } = await duel(kind, '&clip=1'), t0 = Date.now(), K = s => `${kind} ${s}`;
  // حارس البطء (الدوّار بيقف لو الرسم بطّأ) بيتقفل هنا، وليه فحص لوحده تحت: تحت حمل الجهاز كان بيوقف الدوّار في نص الاختبار
  await step(K('الدوّار بيبدأ لوحده على q2، والزراير، وrec عند الغرفة'), 30000, async () => {
    await p.waitForFunction(() => __dn.cine.clip); await p.evaluate(() => { __dn.cine.clip.guard = false; }); await p.waitForFunction(() => __dn.cine.clip.cur, null, { timeout: 25000 });
    const st = await p.evaluate(() => ({ type: __dn.cine.clip.type, bar: !document.getElementById('clipbar').hidden, save: !document.getElementById('cl-save').hidden, rec: __dn.room.players[__dn.room.id].rec, recs: __dn.room.list.find(q => q.id === __dn.room.id)?.rec, cs: __cs }));
    check(K('آخر 15 ثانية شغّال لوحده على q2، والزراير باينة'), st.bar && st.save && st.cs >= 1, st); check(K('rec وصل الغرفة («بيسجّل» عند الكل)'), st.rec === true && st.recs === true, st);
  });
  // الذاكرة: 20 ثانية تسجيل، اللي محفوظ عمره ما بيعدّي 15
  await step(K('آخر 15 ثانية في الذاكرة'), 40000, async () => {
    const held = await p.evaluate(() => new Promise(ok => { const k = __dn.cine.clip; let m = 0, n = 0, by = 0, off = 0; const id = setInterval(() => { m = Math.max(m, k.held()); n = Math.max(n, k.segs.length); by = Math.max(by, k.segs.reduce((a, s) => a + s.blob.size, 0)); off = Math.max(off, Math.abs(k.dur - k.segs.reduce((a, s) => a + s.t1 - s.t0, 0))); }, 200); setTimeout(() => { clearInterval(id); ok({ max_s: +m.toFixed(2), segs: n, max_mb: +(by / 1e6).toFixed(2), turns: k.stats.turns, stops: k.stats.stops, dur_err_ms: +off.toFixed(3) }); }, 20000); }));
    check(K('آخر 15 ثانية مابيعدّيش 15 ثانية في الذاكرة'), held.max_s <= 15.3 && held.max_s > 12 && held.segs <= 3 && held.dur_err_ms < .01, held);
  });
  await step(K('قتلة في الراس بتتحفظ لوحدها'), 25000, async () => { await kill(p, { zone: 'head', medals: ['head'] }); await has(p, 'head'); });
  await step(K('«احفظ اللقطة»'), 25000, async () => { await p.tap('#cl-save'); await has(p, 'save'); });
  await step(K('«سجّل» ووقّف'), 30000, async () => { await p.tap('#cl-rec'); await p.waitForFunction(() => __dn.cine.clip.man); const paused = await p.evaluate(() => !__dn.cine.clip.cur); await p.waitForTimeout(3000); await p.tap('#cl-rec'); await has(p, 'clip'); check(K('«سجّل» بيوقّف الدوّار لحد ما يخلص'), paused); });
  await step(K('«صورة»'), 20000, async () => { await p.tap('#cl-shot'); await has(p, 'photo'); });
  await step(K('الدوّار رجع بعد الكليب'), 20000, () => p.waitForFunction(() => __dn.cine.clip.cur, null, { timeout: 19000 }));
  // الحارس: فريمات بطيئة بجد (30 مللي شغل في كل فريم) ← الدوّار بيقف ويستنى. بعدها بيرجع
  await step(K('حارس البطء'), 30000, async () => {
    const g = await p.evaluate(() => new Promise(ok => { const k = __dn.cine.clip, s0 = k.stats.stops; k.guard = true; let on = true; const spin = () => { const t = performance.now(); while (performance.now() - t < 30); if (on) requestAnimationFrame(spin); }; requestAnimationFrame(spin); const t0 = performance.now(), w = () => { if (k.stats.stops > s0 || performance.now() - t0 > 9000) { on = false; ok({ stops: k.stats.stops - s0, roll: !!k.cur, cool: k.cool > performance.now(), avg: +k.fr.avg.toFixed(1), base: +k.fr.base.toFixed(1) }); } else setTimeout(w, 100); }; w(); }));
    check(K('الرسم بطّأ ← الدوّار وقف لوحده وبيستنى'), g.stops === 1 && !g.roll && g.cool, g);
    await p.evaluate(() => { const k = __dn.cine.clip; k.guard = false; k.cool = 0; }); await p.waitForFunction(() => __dn.cine.clip.cur, null, { timeout: 20000 });
  });
  // q1: الدوّار بيقف. q0: الزراير بتختفي ومفيش تسجيل
  await step(K('q1 وq0'), 30000, async () => {
    const q1 = await p.evaluate(async () => { const w = f => new Promise(ok => { const t = () => f() ? ok(true) : requestAnimationFrame(t); t(); }); document.body.dataset.q = 1; await w(() => __dn.cine.mode === 1 && !__dn.cine.clip.cur); const a = { roll1: !!__dn.cine.clip.cur, bar1: !document.getElementById('clipbar').hidden }; document.body.dataset.q = 0; await w(() => __dn.cine.mode === 0); await new Promise(r => setTimeout(r, 300)); a.bar0 = !document.getElementById('clipbar').hidden; a.roll0 = !!__dn.cine.clip.cur; document.body.dataset.q = 2; return a; });
    check(K('q1 الدوّار واقف والزراير باينة، q0 مفيش زراير'), !q1.roll1 && q1.bar1 && !q1.bar0 && !q1.roll0, q1);
    await p.waitForFunction(() => __dn.cine.mode === 2 && __dn.cine.clip.cur, null, { timeout: 20000 }); await p.waitForTimeout(1500);
  });
  // آخر قتلة في الماتش، وبعدها الماتش يخلص
  await step(K('آخر الماتش و«لقطاتك»'), 40000, async () => {
    await kill(p, { zone: 'body', medals: [], kills: 2 }); await p.waitForTimeout(700); await p.evaluate(() => __dn.room.end());
    await p.waitForFunction(() => __dn.S.screen === 'done'); await has(p, 'last');
    await p.waitForFunction(() => document.querySelectorAll('#clips li').length >= __dn.cine.clip.items.length && !document.querySelector('#clips li.wait'), null, { timeout: 20000 });
    const end = await p.evaluate(() => ({ shown: !!document.getElementById('clips')?.offsetParent, title: document.querySelector('#clips>b')?.textContent, li: document.querySelectorAll('#clips li').length, btn: [...document.querySelectorAll('#clips li button')].map(b => b.textContent), kinds: __dn.cine.clip.items.map(i => i.kind), names: new Set(__dn.cine.clip.items.map(i => i.name)).size, rec: __dn.room.players[__dn.room.id].rec, live: !!(__dn.cine.clip.cur || __dn.cine.clip.man), held: __dn.cine.clip.held() }));
    check(K('«لقطاتك» آخر الماتش ومع كل لقطة زرار، والأسامي مختلفة'), end.shown && end.title === 'لقطاتك' && end.li === end.kinds.length && end.li >= 5 && end.names === end.li && end.btn.every(t => t === 'شارك' || t === 'نزّل'), end);
    check(K('آخر الماتش: التسجيل واقف وrec رجع false'), end.rec === false && !end.live && end.held === 0, end);
  });
  await step(K('كل لقطة بتتفتح'), 90000, async () => {
    const M = await meta(p), vids = M.filter(m => m.type.startsWith('video')), W = await p.evaluate(() => __dn.cine.canvas.width);
    for (const m of M) {
      if (m.kind === 'photo') { check(K('الصورة بتتفتح بمقاس الرسم'), m.w === W && m.size > 5000, m); continue; }
      const [lo, hi] = m.kind === 'clip' ? [2, 4.6] : m.kind === 'last' ? [1.5, 15.5] : [7, 15.5];
      check(K(`${m.kind}: بيتفتح وليه مدة وحجم وصوت`), !m.err && !m.timeout && isFinite(m.dur) && m.dur >= lo && m.dur <= hi && Math.abs(m.dur - m.said) < 1.2 && m.size > 20000 && m.w > 0 && m.luma > 25 && m.tracks === 'video+audio', m); // luma: الكادر فيه الكاميرا، مش أسود
    }
    const hd = M.find(m => m.kind === 'head'); check(K('صوت اللعبة في الكليب (القتلة في الراس بتتسمع)'), hd?.peak > .001, hd && { peak: hd.peak, tracks: hd.tracks });
    check(K(`الصيغة: ${kind === 'webkit' ? 'mp4' : 'webm'}`), vids.every(m => m.type === (kind === 'webkit' ? 'video/mp4' : 'video/webm')), vids.map(m => m.type));
    const s = await p.evaluate(() => __dn.cine.clip.stats); check(K('اللصق ماوقعش لأي لقطة'), !s.joinFail && !s.fail, s);
  });
  // السقف: عدد وحجم. لقطات 0.4MB زيادة على سقف 4 لقطات و1MB: الأقدم بيمشي حتى لو يدوي («سجّل»)، والـURL بتاعه بيتقفل، والسطر بيختفي
  await step(K('سقف «لقطاتك»'), 20000, async () => {
    const c = await p.evaluate(async () => {
      const k = __dn.cine.clip, old = k.items.map(i => ({ kind: i.kind, url: i.url })), cap = k.cap; k.cap = { n: 4, mb: 1 };
      try {
      for (let i = 0; i < 3; i++) k.keep({ kind: 'photo', blob: new Blob([new Uint8Array(4e5)], { type: 'image/jpeg' }), dur: 0 });
      const gone = old.filter(o => !k.items.some(i => i.url === o.url)), dead = await Promise.all(gone.map(o => fetch(o.url).then(() => false, () => true))), mb = k.items.reduce((a, i) => a + i.blob.size, 0) / 1e6;
      return { n: k.items.length, mb: +mb.toFixed(2), gone: gone.map(o => o.kind), dead: dead.every(Boolean), li: document.querySelectorAll('#clips li').length, names: new Set(k.items.map(i => i.name)).size };
      } finally { k.cap = cap; }
    });
    check(K('سقف «لقطاتك» بالعدد والحجم، والأقدم (حتى اليدوي) بيمشي وURL بتاعه بيتقفل'), c.n <= 4 && c.mb <= 1 && c.gone.includes('clip') && c.dead && c.li === c.n && c.names === c.n, c);
  });
  // الخروج للرئيسية: اللقطات وURLs بتتمسح
  await step(K('الرئيسية بتمسح اللقطات'), 20000, async () => {
    const urls = await p.evaluate(() => __dn.cine.clip.items.map(i => i.url)); await p.tap('#dhome'); await p.waitForFunction(() => __dn.S.screen !== 'done');
    const r = await p.evaluate(async u => ({ items: __dn.cine.clip.items.length, shelf: !!document.getElementById('clips'), dead: (await Promise.all(u.map(x => fetch(x).then(() => false, () => true)))).every(Boolean), screen: __dn.S.screen }), urls);
    check(K('ساب شاشة النهاية ← اللقطات والـURLs اتمسحت'), !r.items && !r.shelf && r.dead && urls.length > 0, { ...r, n: urls.length });
  });
  check(K('مفتوح: من غير errors'), !p.errs.length, p.errs); console.log(kind, 'ثواني', ((Date.now() - t0) / 1000).toFixed(0)); await b.close();
}

// المكان: 3 مقاسات بالعرض. #clipbar مايركبش على البوصلة ولا الأحداث ولا أي زرار، و«لقطاتك» مايركبش على كارت الماتش ولا الزراير. OUT=فولدر الصور
if (only.includes('shots')) for (const [w, h] of [[568, 320], [740, 360], [844, 390]]) {
  const kind = kinds[0], { b, p } = await duel(kind, '&clip=1', { w, h }), out = process.env.OUT; await p.waitForFunction(() => __dn.cine.clip?.cur, null, { timeout: 20000 });
  const hit = (a, list) => p.evaluate(([a, list]) => { const R = e => e && e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none' ? e.getBoundingClientRect() : null, over = (x, y) => x && y && x.width && y.width && x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1, mine = [...document.querySelectorAll(a)].map(R).filter(Boolean); const bad = [], ring = (m, r) => { const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2, x = Math.max(m.left, Math.min(cx, m.right)), y = Math.max(m.top, Math.min(cy, m.bottom)); return Math.hypot(x - cx, y - cy) < r.width / 2; }; for (const s of list) for (const e of document.querySelectorAll(s)) { const r = R(e); if (mine.some(m => s === '#sweep' ? r && ring(m, r) : over(m, r))) bad.push(s); } /* #sweep دايرة حوالين العلامة، مش مربع */ return { n: mine.length, bad, box: mine.map(r => [r.left, r.top, r.right, r.bottom].map(Math.round)) }; }, [a, list]);
  const HUD = ['#bear', '#sweep', '#radar', '#feed li', '#feed', '#top', '#tl', '#score', '#frag', '#smk', '#med', '#gear', '#ping', '#fire', '#aim', '#rel', '#swp', '#life', '#cross', '#pause'];
  await kill(p, { zone: 'head', medals: ['head'] }); await p.waitForTimeout(400); let r = await hit('#clipbar button, #cl-note', HUD); if (out) await p.screenshot({ path: `${out}/hud-${w}x${h}.png` });
  check(`${w}×${h} #clipbar مابيغطّيش حاجة في الـHUD`, r.n >= 3 && !r.bad.length, r);
  await p.tap('#cl-rec'); await p.waitForTimeout(1300); r = await hit('#clipbar button, #cl-note', HUD); if (out) await p.screenshot({ path: `${out}/hud-rec-${w}x${h}.png` }); check(`${w}×${h} وهو بيسجّل برضه`, !r.bad.length, r); await p.tap('#cl-rec');
  await p.evaluate(() => { const r = __dn.room, P = r.players; P.host.st = { shots: 9, hits: 5, heads: 1, far: 14, best: 1 }; P.p1.st = { shots: 4, hits: 1, heads: 0, far: 3, best: 0 }; }); await p.evaluate(() => __dn.room.end()); await p.waitForFunction(() => __dn.S.screen === 'done' && document.querySelectorAll('#clips li').length >= 1 && !document.querySelector('#clips li.wait'), null, { timeout: 20000 }).catch(async e => { if (out) await p.screenshot({ path: `${out}/done-fail-${w}x${h}.png` }); console.log(await p.evaluate(() => JSON.stringify({ scr: __dn.S.screen, items: __dn.cine.clip.items.map(i => i.kind), clips: !!document.getElementById('clips'), li: document.querySelectorAll('#clips li').length, wait: !!document.querySelector('#clips li.wait'), parent: document.getElementById('clips')?.parentElement?.id, ending: __dn.cine.clip.ending, stats: __dn.cine.clip.stats })), p.errs); throw e; }); await p.waitForTimeout(500);
  r = await hit('#clips', ['#mcard', '#again', '#dhome', '#dtitle', '#dbig', '#rep']); const card = await p.evaluate(() => !document.getElementById('mcard').hidden); if (out) await p.screenshot({ path: `${out}/done-${w}x${h}.png` });
  check(`${w}×${h} «لقطاتك» مابيركبش على كارت الماتش ولا الزراير`, r.n === 1 && !r.bad.length, { ...r, card }); if (p.errs.length) check('من غير errors', false, p.errs); await b.close();
}

if (only.includes('perf')) {
  const base = process.env.BASE || url, slow = +(process.env.SLOW || 4), laps = +(process.env.LAPS || 3), secs = +(process.env.SECS || 6), res = {}, at = (a, k) => +a[Math.min(a.length - 1, Math.floor(a.length * k))].toFixed(1);
  for (let r = 0; r < laps; r++) for (const q of (process.env.QS || '2,1').split(',').map(Number)) for (const [who, u, qs] of r % 2 ? [['مفتوح', url, '&clip=1'], ['مقفول', base, '']] : [['مقفول', base, ''], ['مفتوح', url, '&clip=1']]) {
    const { b, c } = await open('chromium'), p = await lab(c, u, qs), s = await c.newCDPSession(p); await p.waitForFunction(() => __dn.eye.people.length);
    await p.evaluate(q => { __dn.pc.off = true; const { r } = __dn.gun; document.body.dataset.q = q; r.setPixelRatio([1, 1.6, 2][q]); __dn.size(); }, q); await p.waitForFunction(q => __dn.cine.mode === q && __dn.cine.show === 1, q);
    if (qs) { if (q === 2) await p.waitForFunction(() => __dn.cine.clip?.cur, null, { timeout: 20000 }); else { await p.waitForFunction(() => __dn.cine.clip); await p.evaluate(() => __dn.cine.clip.toggle()); } }
    await s.send('Emulation.setCPUThrottlingRate', { rate: slow }); await p.waitForTimeout(1500);
    const m = await p.evaluate(secs => new Promise(ok => { const g = [], ms = [], f0 = performance.now(); let last = f0, n = 0, t = __dn.eye.at; (function f() { const now = performance.now(); g.push(now - last); last = now; if (__dn.eye.at !== t) { t = __dn.eye.at; n++; ms.push(__dn.eye.ms); } now - f0 < secs * 1000 ? requestAnimationFrame(f) : ok({ g, det: n / secs, ms, on: !!(__dn.cine.clip?.cur || __dn.cine.clip?.man), stops: __dn.cine.clip?.stats.stops || 0 }); })(); }), secs);
    const e = (res[`q${q} ${who}`] ||= { g: [], det: [], ms: [], on: [], stops: 0 }); e.g.push(...m.g); e.det.push(m.det); e.ms.push(...m.ms); e.on.push(m.on); e.stops += m.stops;
    if (p.errs.length) check(`من غير errors q${q} ${who}`, false, p.errs); await b.close();
  }
  for (const k of Object.keys(res).sort()) { const up = (a, b) => a - b, g = res[k].g.sort(up), ms = res[k].ms.sort(up); console.log(JSON.stringify({ k, slow, fps: +(1000 * g.length / g.reduce((a, b) => a + b, 0)).toFixed(1), p50: at(g, .5), p95: at(g, .95), p99: at(g, .99), over33_pct: +(g.filter(x => x > 33.4).length / g.length * 100).toFixed(2), eye_ms_p50: ms.length ? at(ms, .5) : null, eye_ms_p95: ms.length ? at(ms, .95) : null, detect_per_s: res[k].det.map(x => +x.toFixed(1)), rec_on: res[k].on.join(','), stops: res[k].stops })); }
}
sv?.close?.(); console.log(bad ? `فشل ${bad}` : 'كله نجح'); process.exit(bad ? 1 : 0);
