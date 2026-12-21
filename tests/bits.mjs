// w17/bits: كارت الماتش (GAME ل8)، شرخ علامة الدرع على الشارة (REVIEW 47)، و«حساسية التصويب». محاكاة على Chromium، مش موبايل.
// node tests/bits.mjs [url]   PORT=بورت الغرف   OUT=فولدر الصور   TAG=بادئة اسم الصورة (before/after)
// 1. كارت الماتش: ماتش حقيقي (الحَكَم هو هو) بـ4 لاعبين على 568×320 و740×360 و844×390 بالعرض. الأرقام من end.st، الكارت جوه الشاشة كله
//    ومش راكب على تقرير الضرب ولا الزراير، ملفه مابيتحمّلش قبل الغرفة، والصورة بتترسم من الأرقام بس: مفيش video ولا canvas الكاميرا بيتقري.
// 2. الشرخ: الدرع يتكسر = العلامة تفضل باينة مكسورة (br) لحد ما يرجع، عرض الشارة زي ما هو، وفي «وميض أقل» مفيش ولا animation.
// 3. الحساسية: الافتراضي 1 والسحب بنفس رقم 0.0045 بالظبط، وكل درجة بتضرب فيه، وبتتحفظ في dn-ui.
import { open } from './lib.mjs';
import { PeerServer } from 'peer';
const PORT = +(process.env.PORT || 9231), base = process.argv[2] || 'http://127.0.0.1:8080', out = process.env.OUT, TAG = process.env.TAG || 'after';
const sv = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }); let bad = 0; const ok = (c, m, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', m, v === undefined ? '' : JSON.stringify(v)); };
const SIZES = [[568, 320], [740, 360], [844, 390]];
const errs = [];

// ماتش بـ4 لاعبين وأرقام معروفة، وبعده end حقيقي من الحَكَم
async function match(p, { teams = false } = {}) {
  await p.tap('#go-duel'); await p.tap('#mk'); await p.waitForFunction(() => __dn.room?.list?.length === 1);
  await p.evaluate(teams => { const r = __dn.room; if (teams) r.mode = 'teams'; r.add('p1', 'كريم'); r.add('p2', 'منى عبدالرحمن الطويل'); r.add('p3', 'سعيد'); if (teams) { r.players.p1.team = 1; r.players.p3.team = 1; } r.handle('host', { t: 'start' }); }, teams);
  await p.waitForFunction(() => __dn.room.phase === 'play');
  return p.evaluate(() => {
    const r = __dn.room, P = r.players, set = (id, o, st) => { Object.assign(P[id], o); Object.assign(P[id].st, st); };
    set(r.id, { kills: 6, deaths: 2 }, { shots: 48, hits: 21, heads: 4, far: 18.4, best: 3 });
    set('p1', { kills: 7, deaths: 3 }, { shots: 60, hits: 25, heads: 2, far: 31.6, best: 4 });
    set('p2', { kills: 2, deaths: 6 }, { shots: 30, hits: 9, heads: 7, far: 9.2, best: 1 });
    set('p3', { kills: 1, deaths: 5 }, { shots: 12, hits: 3, heads: 0, far: 0, best: 1 });
    window.__kitReqs = performance.getEntriesByType('resource').filter(e => /matchcard/.test(e.name)).length; r.end(); return r.id;
  });
}
const rect = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.hidden || !e.offsetParent && getComputedStyle(e).position !== 'fixed') return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
const over = (a, b) => a && b && Math.min(a.r, b.r) - Math.max(a.x, b.x) > 1 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 1;

try {
  // ---------- 1. كارت الماتش ----------
  for (const [w, h] of SIZES) {
    const { b, c } = await open('chromium', { w, h }); await c.addInitScript(() => localStorage.setItem('dn-nick', 'أنا')); const p = await c.newPage(); p.setDefaultTimeout(40000); p.on('pageerror', e => errs.push(`${w}: ${e.message}`));
    await p.goto(`${base}/?debug&ps=127.0.0.1:${PORT}`); await p.waitForFunction(() => window.__dn);
    const early = await p.evaluate(() => performance.getEntriesByType('resource').some(e => /matchcard/.test(e.name)));
    const me = await match(p); await p.waitForFunction(() => document.body.dataset.screen === 'done');
    const has = await p.waitForFunction(() => !document.getElementById('mcard')?.hidden && document.querySelector('#mcard .mc-row'), null, { timeout: 8000 }).then(() => true, () => false);
    // تقرير الضرب بأرقام ثابتة عشان المقاس يبقى زي ماتش حقيقي (الماتش ده مافيهوش طلقات)
    await p.evaluate(() => __dn.ui.shotReport?.show({ shots: 48, hits: 21, head: 4, body: 12, limb: 5, near: 7, why: { none: 9, lost: 6, far: 5 }, ref: { hits: 21, deny: {} } }, { mode: 'كل واحد لنفسه' }));
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
    if (out) await p.screenshot({ path: `${out}/${TAG}_done_${w}x${h}.png` });
    if (TAG === 'before') { await b.close(); continue; }
    ok(!early && has, `${w}×${h}: الكارت ظهر آخر الماتش، وملفه ماتحمّلش في أول فتحة`, { early, has });
    const txt = await p.evaluate(() => [...document.querySelectorAll('#mcard .mc-row')].map(r => r.dataset.k + ':' + r.textContent.replace(/\s+/g, ' ').trim()));
    const want = { best: /كريم.*7/, far: /كريم.*32/, head: /منى.*7/, me: /6.*21.*48|44%/ };
    ok(txt.length === 4 && Object.entries(want).every(([k, re]) => re.test(txt.find(t => t.startsWith(k + ':')) || '')), `${w}×${h}: الأحسن كريم 7، أبعد طلقة كريم 32 متر، أكتر راس منى 7، ورقمك (6 قتلات، 21 من 48)`, txt);
    const V = { x: 0, y: 0, r: w, b: h }, card = await rect(p, '#mcard'), rep = await rect(p, '#rep'), list = await rect(p, '#dlist'), btns = await Promise.all(['#again', '#dhome', '#dtitle', '#dbig', '#mcshare'].map(s => rect(p, s)));
    const inside = r => r && r.x >= -.5 && r.y >= -.5 && r.r <= V.r + .5 && r.b <= V.b + .5;
    const clip = await p.evaluate(() => { const c = document.getElementById('mcard'); return [c, ...c.querySelectorAll('*')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible' || e.scrollHeight > e.clientHeight + 1 && getComputedStyle(e).overflowY !== 'visible').map(e => `${e.className || e.tagName} ${e.scrollWidth}/${e.clientWidth} ${e.scrollHeight}/${e.clientHeight}`); });
    const ellipsis = await p.evaluate(() => [...document.querySelectorAll('#mcard b, #mcard span, #mcard small')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow !== 'ellipsis').map(e => e.textContent));
    ok(inside(card) && inside(btns[4]) && !clip.length && !ellipsis.length, `${w}×${h}: الكارت وزرار «شارك» جوه الشاشة كلهم ومن غير قص`, { card, clip, ellipsis });
    ok(!over(card, rep) && !over(card, list) && btns.slice(0, 4).every(r => !over(card, r)), `${w}×${h}: الكارت مش راكب على تقرير الضرب ولا الترتيب ولا الزراير`, { card, rep, list });
    ok(btns[4] && btns[4].h >= 44 && btns[4].w >= 44, `${w}×${h}: زرار «شارك» ≥44px`, btns[4]);
    if (w === 844) {
      // الصورة: من الأرقام بس. أي قراية من video أو canvas غير بتاع الكارت = فشل
      const img = await p.evaluate(async () => {
        const seen = []; const draw = CanvasRenderingContext2D.prototype.drawImage, read = CanvasRenderingContext2D.prototype.getImageData, wglR = WebGLRenderingContext.prototype.readPixels, wgl2R = WebGL2RenderingContext.prototype.readPixels;
        CanvasRenderingContext2D.prototype.drawImage = function (src, ...a) { seen.push('draw:' + (src?.tagName || src?.constructor?.name)); return draw.call(this, src, ...a); };
        CanvasRenderingContext2D.prototype.getImageData = function (...a) { seen.push('read'); return read.apply(this, a); };
        WebGLRenderingContext.prototype.readPixels = WebGL2RenderingContext.prototype.readPixels = function () { seen.push('gl'); };
        let file = null; navigator.canShare = () => true; navigator.share = async d => { file = d.files?.[0]; };
        document.getElementById('mcshare').click(); for (let i = 0; i < 100 && !file; i++) await new Promise(r => setTimeout(r, 30));
        CanvasRenderingContext2D.prototype.drawImage = draw; CanvasRenderingContext2D.prototype.getImageData = read; WebGLRenderingContext.prototype.readPixels = wglR; WebGL2RenderingContext.prototype.readPixels = wgl2R;
        if (!file) return { seen }; const u8 = new Uint8Array(await file.arrayBuffer()), bmp = await createImageBitmap(file);
        // تنزيل لما Web Share بالملفات مش موجود
        delete navigator.canShare; delete navigator.share; const sv = navigator.share; navigator.share = undefined; let dl = null; const ck = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { dl = this.download; }; document.getElementById('mcshare').click(); for (let i = 0; i < 100 && !dl; i++) await new Promise(r => setTimeout(r, 30)); HTMLAnchorElement.prototype.click = ck; navigator.share = sv;
        return { seen, name: file.name, type: file.type, png: u8[1] === 80 && u8[2] === 78 && u8[3] === 71, w: bmp.width, h: bmp.height, size: u8.length, dl };
      });
      ok(img.png && img.type === 'image/png' && img.w >= 1000 && !img.seen.length && /\.png$/.test(img.dl || ''), `شارك: PNG ${img.w}×${img.h} (${(img.size / 1024 | 0)}KB) مرسوم من الأرقام بس (مفيش drawImage ولا قراية بكسل)، وبيتنزّل لو المشاركة مش مدعومة`, img);
      if (out) { const b64 = await p.evaluate(async () => { const { matchCard } = await import('/js/ui/matchcard.js'); const u8 = new Uint8Array(await (await matchCard.png()).arrayBuffer()); let t = ''; for (let i = 0; i < u8.length; i += 32768) t += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(t); }); (await import('node:fs')).writeFileSync(`${out}/${TAG}_share.png`, Buffer.from(b64, 'base64')); }
    }
    await b.close();
  }
  if (TAG !== 'before') {
    // فرق: نفس الكارت، والأحسن من الأرقام برضه
    const { b, c } = await open('chromium', { w: 568, h: 320 }); await c.addInitScript(() => localStorage.setItem('dn-nick', 'أنا')); const p = await c.newPage(); p.setDefaultTimeout(40000); p.on('pageerror', e => errs.push(`teams: ${e.message}`));
    await p.goto(`${base}/?debug&ps=127.0.0.1:${PORT}`); await p.waitForFunction(() => window.__dn); await match(p, { teams: true }); await p.waitForFunction(() => document.querySelector('#mcard .mc-row'));
    const t = await p.evaluate(() => document.getElementById('mcard').textContent); ok(/كريم/.test(t) && !/undefined|NaN|null/.test(t), 'فرق: الكارت فيه الأرقام من غير undefined', t.slice(0, 120));
    // صاحب غرفة باظ أو غشّاش: أرقام ضخمة أو مش أرقام، واسم فيه HTML. الكارت بيكمّل بسقف (9999، والمسافة 500 متر)، ومايتّسعش، ومفيش HTML بيتنفّذ
    const w0 = (await rect(p, '#mcard')).w, bad = await p.evaluate(async () => {
      const { matchCard } = await import('/js/ui/matchcard.js'), me = __dn.room.id, evil = '<img src=x onerror="window.__xss=1">';
      const ok = matchCard.show([{ id: me, name: evil, kills: 1e308, deaths: -5, st: { shots: Infinity, hits: 1e308, heads: '7', far: 1e308, best: NaN } }, { id: 'x', name: { a: 1 }, kills: '9', st: null }, null, 5, { id: 'y', name: 'ي'.repeat(400), kills: 2, st: { far: 1e300, heads: 1e12 } }], me, { title: evil });
      await new Promise(r => setTimeout(r, 300)); const c = document.getElementById('mcard'), png = await matchCard.png().then(b => b.size, e => e.message);
      return { ok, txt: c.textContent, img: c.querySelectorAll('img').length + document.querySelectorAll('img[src="x"]').length, xss: window.__xss, png, rows: c.querySelectorAll('.mc-row').length };
    });
    const w1 = await rect(p, '#mcard'), clip1 = await p.evaluate(() => { const c = document.getElementById('mcard'); return [c, ...c.querySelectorAll('*')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible' && getComputedStyle(e).textOverflow !== 'ellipsis' || e.scrollHeight > e.clientHeight + 1 && getComputedStyle(e).overflowY !== 'visible').map(e => `${e.className || e.tagName} ${e.scrollWidth}/${e.clientWidth} ${e.scrollHeight}/${e.clientHeight} ${e.textContent.slice(0, 30)}`); });
    ok(bad.ok && bad.rows === 4 && /9999 قتلة/.test(bad.txt) && /500 متر/.test(bad.txt) && /9999 راس/.test(bad.txt) && !/undefined|NaN|null|Infinity|e\+|object/.test(bad.txt) && typeof bad.png === 'number', 'أرقام باظت أو ضخمة: الكارت بسقف 9999 و500 متر، من غير NaN ولا Infinity، والصورة بتترسم', bad);
    ok(!bad.img && bad.xss === undefined, 'اسم فيه HTML بيتكتب نص: مفيش img ولا كود اتنفّذ', bad.img);
    ok(Math.abs(w1.w - w0) < 1 && w1.r <= 568.5 && !clip1.length, `الكارت ما اتّسعش (${w0.toFixed(0)} و${w1.w.toFixed(0)}px) ومفيهوش قص`, { w1, clip1 });
    // «ارجع للغرفة»: الكارت بيتشال
    await p.tap('#again'); await p.waitForFunction(() => document.body.dataset.screen === 'lobby'); const gone = await p.evaluate(() => ({ hidden: document.getElementById('mcard').hidden, mc: document.getElementById('done').classList.contains('mc'), rows: document.querySelectorAll('#mcard .mc-row').length }));
    ok(gone.hidden && !gone.mc && !gone.rows, 'الرجوع للغرفة: الكارت اتشال', gone); await b.close();
  }
  if (TAG !== 'before') {
    // الكارت وصل متأخر بعد ما اللاعب راح الرئيسية: مايظهرش. ملف الكارت بيتمسك لحد ما اللاعب يخرج
    const { b, c } = await open('chromium', { w: 844, h: 390 }); await c.addInitScript(() => localStorage.setItem('dn-nick', 'أنا')); const p = await c.newPage(); p.setDefaultTimeout(40000); p.on('pageerror', e => errs.push(`late: ${e.message}`));
    const held = []; await p.route(/\/js\/ui\/matchcard\.js/, r => held.push(r));
    await p.goto(`${base}/?debug&ps=127.0.0.1:${PORT}`); await p.waitForFunction(() => window.__dn); await match(p); await p.waitForFunction(() => document.body.dataset.screen === 'done');
    const before = await p.evaluate(() => document.getElementById('mcard').hidden); await p.tap('#dhome'); await p.waitForFunction(() => document.body.dataset.screen === 'home');
    const n = held.length; for (const r of held.splice(0)) await r.continue(); await p.unroute(/\/js\/ui\/matchcard\.js/);
    await p.waitForFunction(() => performance.getEntriesByType('resource').some(e => /matchcard/.test(e.name))).catch(() => { }); await p.waitForTimeout(1200);
    const late = await p.evaluate(() => ({ hidden: document.getElementById('mcard').hidden, mc: document.getElementById('done').classList.contains('mc'), screen: document.body.dataset.screen, loaded: performance.getEntriesByType('resource').some(e => /matchcard/.test(e.name)) }));
    ok(n > 0 && before && late.loaded && late.hidden && !late.mc && late.screen === 'home', 'الكارت وصل بعد ما اللاعب راح الرئيسية: ماظهرش', { n, before, ...late }); await b.close();
  }

  if (TAG !== 'before') {
    // ---------- 2. شرخ علامة الدرع ----------
    const { b, c } = await open('chromium', { w: 844, h: 390, dpr: 3 }); const p = await c.newPage(); p.on('pageerror', e => errs.push('crack: ' + e.message));
    await p.goto(`${base}/?debug`); await p.waitForFunction(() => window.__dn);
    const r = await p.evaluate(async () => {
      const { Cards } = await import('/js/ui/cards.js'), C = new Cards(); C.mount(); document.body.dataset.screen = 'hud'; document.getElementById('hud').style.display = 'block';
      const pl = { name: 'كريم', hp: 100, sh: 50, shMax: 50, gun: 'kaser', ally: false, vest: 2, helm: true }, vis = [{ id: 'x', fade: 1, dist: 4, pts: { head: { x: 422, y: 150, r: 14 } } }];
      const tick = () => C.update(vis, () => pl, performance.now(), { aim: 'x', ppd: 12 }); const c = () => C.m.get('x'), vs = () => c().vs, cap = () => c().el.querySelector('.pc-cap').offsetWidth;   // عرض الشارة نفسه، من غير مقياس المسافة اللي بيتنعّم بين الفريمات
      const anims = () => vs().getAnimations({ subtree: true }).length, cls = () => [...vs().classList].filter(k => k !== 'gm' && k !== 'vs').sort().join(' '), op = () => +getComputedStyle(vs()).opacity;
      tick(); await new Promise(r => requestAnimationFrame(r)); const w0 = cap(), s0 = cls();
      pl.sh = 20; tick(); const s1 = cls();
      pl.sh = 0; tick(); const a2 = anims(), fl = vs().getAnimations({ subtree: true }).map(a => a.effect.getKeyframes().filter(k => k.opacity !== undefined && +k.opacity < .6).length).reduce((x, y) => x + y, 0), d2 = Math.max(0, ...vs().getAnimations({ subtree: true }).map(a => a.effect.getTiming().duration)), w2 = cap();
      for (const a of document.getAnimations()) a.finish(); await new Promise(r => setTimeout(r, 50)); tick(); const s3 = cls(), o3 = op(), w3 = cap();
      await new Promise(r => setTimeout(r, 1500)); tick(); const s4 = cls(), o4 = op();
      pl.sh = 50; tick(); const s5 = cls(), o5 = op();
      document.body.classList.add('calm'); tick(); await new Promise(r => requestAnimationFrame(r)); const w5 = cap(); pl.sh = 0; tick(); const a6 = anims(), s6 = cls(), o6 = op(), w6 = cap();   // «وميض أقل» بيشيل الشكل الكبير أصلًا، فالمقارنة جوه نفس الوضع
      return { w0, w2, w3, w5, w6, s0, s1, s3, s4, s5, s6, a2, fl, d2, a6, o3, o4, o5, o6 };
    });
    ok(r.s0 === 'k on' && r.s1 === 'cut k on', 'العلامة: سليمة وبعدين مشروخة لما الدرع يقل عن النص', [r.s0, r.s1]);
    ok(r.a2 > 0 && r.d2 <= 700 && r.fl <= 1, `لحظة الكسر: حركة واحدة ${r.d2}ms، و${r.fl} وميض بالكتير (أقل من 3 في الثانية)`, r);
    ok(/\bbr\b/.test(r.s3) && /\bbr\b/.test(r.s4) && r.o3 > .3 && r.o4 > .3, 'بعد الكسر: العلامة باينة مكسورة وفاضلة لحد ما الدرع يرجع', [r.s3, r.s4, r.o3, r.o4]);
    ok(!/\bbr\b/.test(r.s5) && /\bon\b/.test(r.s5) && r.o5 > .9, 'الدرع رجع: العلامة سليمة تاني', [r.s5, r.o5]);
    ok(r.a6 === 0 && /\bbr\b/.test(r.s6) && r.o6 > .3, '«وميض أقل»: الشرخ ثابت من غير ولا حركة', [r.a6, r.s6]);
    ok(r.w0 === r.w2 && r.w0 === r.w3 && r.w5 === r.w6, `عرض الشارة ماتغيّرش مع الكسر (${r.w0}px، وفي «وميض أقل» ${r.w5}px)`, [r.w0, r.w2, r.w3, r.w5, r.w6]);
    if (out) { await p.evaluate(() => { document.body.classList.remove('calm'); }); await p.screenshot({ path: `${out}/${TAG}_crack.png`, clip: { x: 400, y: 82, width: 150, height: 50 } }); }   // مكسورة، بعد ما الحركة خلصت
    await b.close();

    // ---------- 3. حساسية التصويب ----------
    const { b: b3, c: c3 } = await open('chromium', { w: 844, h: 390 }); const q = await c3.newPage(); q.on('pageerror', e => errs.push('sens: ' + e.message));
    await q.goto(`${base}/?debug`); await q.waitForFunction(() => window.__dn); await q.tap('#go-solo'); await q.waitForFunction(() => __dn.S.live);
    const drag = sens => q.evaluate(async sens => {
      if (sens != null) __dn.ui.settings.set('sens', sens); __dn.mo.on = false; const hud = document.getElementById('hud'), cam = __dn.fx.cam, x0 = 300, y0 = 200; const ev = (t, x, y) => (t === 'pointerdown' ? hud : window).dispatchEvent(new PointerEvent(t, { pointerId: 7, clientX: x, clientY: y, bubbles: true }));
      const yaw = () => { __dn.frame?.(performance.now()); return new __dn.THREE.Euler().setFromQuaternion(cam.quaternion, 'YXZ').y; }; const before = yaw(); ev('pointerdown', x0, y0); ev('pointermove', x0 + 100, y0); ev('pointerup', x0 + 100, y0); const after = yaw(); return { d: after - before, v: __dn.ui.settings.v.sens };
    }, sens);
    const d0 = await drag(null), d1 = await drag(.5), d2 = await drag(2), d3 = await drag(1);
    const saved = await q.evaluate(() => JSON.parse(localStorage.getItem('dn-ui')).sens);
    ok(d0.v === 1 && Math.abs(Math.abs(d0.d) - .45) < 1e-6, `الافتراضي 1: سحب 100 بكسل = 0.45 راديان زي الأول بالحرف (${d0.d.toFixed(6)})`, d0);
    ok(Math.abs(d1.d / d0.d - .5) < 1e-6 && Math.abs(d2.d / d0.d - 2) < 1e-6 && Math.abs(d3.d - d0.d) < 1e-9, `الدرجات بتضرب في نفس الرقم: ×${(d1.d / d0.d).toFixed(2)} و×${(d2.d / d0.d).toFixed(2)}`, [d1, d2, d3]);
    ok(saved === 1, 'بتتحفظ مع باقي الإعدادات في dn-ui', saved);
    await q.evaluate(() => __dn.ui.settings.set('sens', 1.4)); await q.reload(); await q.waitForFunction(() => window.__dn); const back = await q.evaluate(() => __dn.ui.settings.v.sens); ok(back === 1.4, 'بعد فتح الصفحة تاني: الحساسية زي ما اتحفظت', back);
    await q.evaluate(() => { __dn.ui.settings.set('sens', 1); __dn.ui.settings.open(); }); await q.waitForTimeout(300);
    const row = await q.evaluate(() => { const r = document.querySelector('.st-row[data-k="sens"]'); if (!r) return null; const b = [...r.querySelectorAll('button')]; return { n: b.length, on: b.find(x => x.classList.contains('on'))?.textContent, min: Math.min(...b.map(x => x.getBoundingClientRect().height)), fit: b.every(x => x.scrollWidth <= x.clientWidth + 1) }; });
    ok(row && (row.n === 3 || row.n === 5) && row.on === 'عادية' && row.min >= 40 && row.fit, 'سطر «حساسية التصويب» في الإعدادات', row);
    if (out) { await q.evaluate(() => document.querySelector('.st-row[data-k="sens"]').scrollIntoView({ block: 'center' })); await q.screenshot({ path: `${out}/${TAG}_settings.png` }); }
    await b3.close();
  }
  ok(!errs.length, 'مفيش أخطاء في الصفحة', errs.slice(0, 4));
} catch (e) { ok(false, 'الاختبار وقع: ' + e.message); }
sv.close?.(); console.log(bad ? `FAIL ${bad}` : 'OK كله'); process.exit(bad ? 1 : 0);
