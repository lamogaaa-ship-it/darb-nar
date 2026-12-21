// ترتيب شاشة اللعب (بالعرض بس) على 9 مقاسات، والتلات مستويات، والإيدين، والمنظورين، والنوتش.
// القواعد: مفيش عنصرين راكبين (ومعاهم كبسولة الإنزال #lt في 3 حالات)، اللي بيتلمس ≥44px، كله جوه المساحة الآمنة، ومفيش حاجة في النص (40%×40%) غير العلامة.
// وفي «نضيف» و«سينمائي»: مفيش حاجة فوق السلاح. مكان السلاح بيتقرا بالبكسل من الرسم نفسه (كل الأسلحة مع بعض).
// محتاج سطور الربط في main.js (docs/patches/ui-p2.patch). OUT=مجلد لقطات.
import { open } from './lib.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8080', out = process.env.OUT; let bad = 0, runs = 0;
const SIZES = [[568, 320], [640, 360], [667, 375], [740, 360], [812, 375], [844, 390], [896, 414], [915, 412], [932, 430]];
const NOTCH = [['', ''], ['شمال', ':root{--l:47px!important;--b:21px!important}'], ['يمين', ':root{--r:47px!important;--b:21px!important}'], ['الاتنين', ':root{--l:47px!important;--r:47px!important;--b:21px!important}']];
const MODES = [['clean', 'right', 'first'], ['clean', 'right', 'shoulder'], ['clean', 'left', 'first'], ['clean', 'left', 'shoulder'], ['cine', 'right', 'first'], ['full', 'right', 'first'], ['full', 'left', 'first']];
const { b, c } = await open('chromium', { w: 568, h: 320, ui: 'clean' }), p = await c.newPage(); p.on('pageerror', e => { console.log('FAIL pageerror', e.message); bad++; });
await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun); await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live);

await p.evaluate(async () => {
  const $ = id => document.getElementById(id), { WEAPONS } = await import('/js/weapons.js'), g = __dn.gun; __dn.S.live = false; __dn.drones.run = false;
  // مكان السلاح: كل الأسلحة في نفس المنظور والمقاس، مربعات 4 بكسل. fixed: الواجهة كلها ثابتة والرسم بيتقري قبل ما يتعرض
  window.gunMask = async view => {
    g.view = view; if (view === 'shoulder') for (let i = 0; i < 300 && !g.back.body; i++) await new Promise(r => setTimeout(r, 20));
    const C = 4, W = innerWidth, H = innerHeight, cols = Math.ceil(W / C), rows = Math.ceil(H / C), m = new Uint8Array(cols * rows), R = g.r, gl = R.getContext();
    for (const w of WEAPONS) {
      await g.set(w); for (let i = 0; i < 120; i++) g.update(1 / 60); R.clear(); g.render(); const bw = gl.drawingBufferWidth, bh = gl.drawingBufferHeight, px = new Uint8Array(bw * bh * 4); gl.readPixels(0, 0, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, px);
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (px[(y * bw + x) * 4 + 3] > 40) m[Math.min(rows - 1, (bh - 1 - y) / bh * H / C | 0) * cols + (x / bw * W / C | 0)] = 1;
    }
    window.__mask = { m, cols, rows, C, n: m.reduce((a, x) => a + x, 0) }; return __mask.n / m.length;
  };
  // كبسولة الإنزال (js/ui/loot.js): لوت شغّال بصندوق فاضله 12 خطوة. الحالة بتتغيّر جوه check، وبعدها بتتقفل عشان باقي الفحوص زي ما هي
  window.lootOn = async () => {
    const { Loot } = await import('/js/loot/drop.js'), { lootUI } = await import('/js/ui/loot.js'); window.LH = { ok: true, deg: -50 }; const L = window.LL = new Loot({ send() { }, me: () => 'me', heading: () => LH }); window.LU = lootUI;
    lootUI.bind(L, { feed() { }, toast() { }, name: () => '', can: () => true, aim: 20, cone: 35 }); L.hear({ t: 'drop', id: 'l1', hd: 40, steps: 15, tier: 'epic' }); lootUI.clear();
    await new Promise(r => { const l = document.querySelector('link[href*="loot.css"]'); if (l.sheet) r(); else l.onload = r; });
  };
  // حالة ماتش حقيقي مزحوم: 4 لاعبين، 3 سطور أحداث، سلسلة، إسعاف سريع، ودم قليل
  window.busy = () => {
    document.body.dataset.mode = 'duel'; document.body.classList.add('can-ping'); __dn.ui.hud.rec(['عبدالرحمن المصري', 'كريم']); $('score').innerHTML = ['أنا 3', 'سعيد 2', 'منى 1', 'كريم 0'].map(t => `<div>${t}</div>`).join(''); __dn.ui.hud.score({ rows: [{ name: 'أنا', n: 13, me: true }, { name: 'سعيد', n: 12 }] });
    $('clock').textContent = '2:41'; $('sub').textContent = 'أول واحد يوصل 10'; $('sub').classList.add('on'); $('feed').innerHTML = ['سعيد وقّع منى بـACR في الراس', 'أنا وقّعت كريم', 'منى رمى قنبلة'].map(t => `<li style="animation:none">${t}</li>`).join('');
    __dn.ui.combat.streak(5); __dn.ui.wheel.counts({ frag: 1, smoke: 1, flash: 1, med: 1 }); __dn.ui.wheel.hurt(30); $('hp').textContent = '30'; $('life').classList.add('num', 'struck');
    let s = $('nofx'); if (!s) { s = document.createElement('style'); s.id = 'nofx'; s.textContent = '#hud *,#hud{animation:none!important;transition:none!important}'; document.head.append(s); } $('banner').textContent = 'رجعت'; $('banner').style.opacity = 1;
    __dn.ui.combat.kill({ w: 'kaser', name: 'اسم طويل جدًا', dist: 120, zone: 'head', medals: ['head', 'far', 'streak'], streak: 5 });
    for (const a of document.getAnimations()) try { a.finish(); } catch { } $('kb').classList.remove('on'); $('kb').style.opacity = 1;   // الأماكن النهائية، من غير حركة الدخول
  };
  window.check = ({ level, gun }) => {
    const cs = getComputedStyle(document.documentElement), v = n => parseFloat(cs.getPropertyValue(n)) || 0, L = v('--l'), Rr = v('--r'), B = v('--b'), T = v('--t'), W = innerWidth, H = innerHeight, o = [];
    const TOUCH = level === 'full' ? ['fire', 'aim', 'rel', 'swp', 'med', 'frag', 'smk', 'ping', 'pause'] : ['gear', 'rel', 'med', 'ping', 'pause'], LOOK = ['pill', 'sub', 'feed', 'streak', 'life', 'score'];
    const shown = e => { if (!e) return null; const r = e.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden') return null; return r; };
    const R = []; for (const id of [...TOUCH, ...LOOK]) { const r = shown($(id)); if (r) R.push({ id, r, round: level === 'full' && TOUCH.includes(id) && id !== 'pause' || id === 'gear' || id === 'med' || id === 'ping' ? r.width / 2 : 0, touch: TOUCH.includes(id), cx: r.x + r.width / 2, cy: r.y + r.height / 2 }); }
    const gap = (a, b) => a.round && b.round ? Math.hypot(a.cx - b.cx, a.cy - b.cy) - a.round - b.round : Math.max(Math.max(a.r.left - b.r.right, b.r.left - a.r.right), Math.max(a.r.top - b.r.bottom, b.r.top - a.r.bottom));
    const E = level === 'full' ? .36 : .3, inMid = r => r.left < W * (1 - E) && r.right > W * E && r.top < H * (1 - E) && r.bottom > H * E;   // «كامل» زرايره ظاهرة فالنص الفاضي 28%، و«نضيف» 40%
    const onGun = r => { const { m, cols, rows, C } = __mask; let n = 0; for (let y = Math.max(0, r.top / C | 0); y <= Math.min(rows - 1, (r.bottom - .01) / C | 0); y++) for (let x = Math.max(0, r.left / C | 0); x <= Math.min(cols - 1, (r.right - .01) / C | 0); x++) n += m[y * cols + x]; return n; };
    const must = level === 'full' ? TOUCH : ['gear', 'rel', 'med', 'ping', 'pause', 'pill', 'life', 'feed']; for (const id of must) if (!R.some(x => x.id === id)) o.push(id + ' مش باين');
    R.forEach((a, i) => {
      if (a.r.left < L - .5 || a.r.top < T - 5.5 || a.r.right > W - Rr + .5 || a.r.bottom > H - B + .5) o.push(a.id + ' برّه المساحة الآمنة');
      if (a.touch && Math.min(a.r.width, a.r.height) < 43.5) o.push(`${a.id} أصغر من 44px (${Math.round(Math.min(a.r.width, a.r.height))})`);
      if (inMid(a.r)) o.push(a.id + ' في النص'); if (gun && onGun(a.r)) o.push(`${a.id} فوق السلاح (${onGun(a.r)})`);
      for (let j = i + 1; j < R.length; j++) { const b = R[j]; if (a.id === 'pause' && ['pill', 'sub'].includes(b.id)) continue; const g = gap(a, b); if (g < 5) o.push(`${a.id}×${b.id} ${Math.round(g)}`); }
    });
    // كبسولة الإنزال مكان #sub، فزيه مساحة لمس «إيقاف» (44px) مسموح تلمسها. زرار «افتح» لمس، فلازم 5px منها. أعرض كلام («لف مع السهم» و12 خطوة)، وزرار «افتح» من غير بوصلة، وتحت شريط الزمايل. نفس القواعد، ومعاها شريط الزمايل نفسه
    if (window.LL) {
      for (const k of ['walk', 'btn', 'bear']) {
        const d = LL.d; d.state = k === 'btn' ? 'here' : 'walk'; d.walked = k === 'btn' ? d.steps : 3; d.wait = 0; LH = k === 'btn' ? { ok: false, deg: null } : { ok: true, deg: -50 }; $('bear').classList.toggle('on', k === 'bear'); LU.frame(performance.now());
        const r = shown($('lt')); if (!r) { o.push('كبسولة الإنزال مش باينة ' + k); continue; } const a = { id: 'lt', r, round: 0, cx: r.x + r.width / 2, cy: r.y + r.height / 2 }, n = `الإنزال(${k})`;
        if (r.left < L - .5 || r.top < T - 5.5 || r.right > W - Rr + .5 || r.bottom > H - B + .5) o.push(n + ' برّه المساحة الآمنة'); if (inMid(r)) o.push(n + ' في النص');
        if (k === 'btn' && Math.min(r.width, r.height) < 43.5) o.push(n + ' أصغر من 44px'); if (gun && onGun(r)) o.push(`${n} فوق السلاح (${onGun(r)})`);
        for (const b of R) { if (b.id === 'sub' || b.id === 'pause' && k !== 'btn') continue; const g = gap(a, b); if (g < (b.id === 'pill' ? 4.5 : 5)) o.push(`${n}×${b.id} ${Math.round(g)}`); }
        if (k === 'bear') { const q = $('bear').getBoundingClientRect(), g = gap(a, { r: q, round: 0 }); if (g < 4.5) o.push(`${n}×bear ${Math.round(g)}`); }
        for (const e of $('lt').querySelectorAll('.lt-n,.lt-t,.lt-k,#lt-go')) if (e.offsetParent && (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > r.right + .5 || e.getBoundingClientRect().left < r.left - .5)) o.push(n + ' كلام مقصوص');
      }
      $('bear').classList.remove('on'); LU.clear();
    }
    // اللي بيظهر لحظة: البانر وبانر القتل والتلميحات والعجلة
    const pop = (n, r, over = []) => { if (!r) return o.push(n + ' مش باين'); if (inMid(r)) o.push(n + ' في النص'); if (r.left < L || r.right > W - Rr || r.top < 0 || r.bottom > H - B) o.push(n + ' برّه الشاشة'); for (const a of R) if (over.includes(a.id) && r.left < a.r.right && a.r.left < r.right && r.top < a.r.bottom && a.r.top < r.bottom) o.push(n + '×' + a.id); };
    const text = e => { const q = document.createRange(); q.selectNodeContents(e); const t = q.getBoundingClientRect(), r = e.getBoundingClientRect(); return { left: t.left, right: t.right, top: r.top, bottom: r.bottom }; };   // العرض من الكلام، والارتفاع من السطر
    pop('البانر وسطر الهدف ظاهر', text($('banner')), ['pill', 'sub', 'feed', 'streak', 'gear', 'rel']); $('sub').classList.remove('on'); pop('البانر', text($('banner')), ['pill', 'feed', 'streak', 'gear', 'rel']); pop('بانر القتل', shown(document.querySelector('.kb-main')), ['pill', 'feed', 'rel', 'score']); pop('الميداليات', shown(document.querySelector('.kb-m')), ['pill', 'feed', 'rel', 'gear']);
    if (level !== 'full') {
      const h = $('hint'); for (const [k, at, t] of [['fire', 'fire', 'المس واضرب'], ['aim', 'aim', 'استمر هنا وصوّب'], ['reload', 'fire', 'اسحب لتحت: تعمير'], ['swap', 'fire', 'اسحب على الجنب: تبديل'], ['wheel', 'gear', 'استمر هنا: كل المعدّات']]) { h.dataset.k = k; h.dataset.at = at; h.lastElementChild.textContent = t; h.classList.add('on'); const r = h.lastElementChild.getBoundingClientRect(); pop('تلميح ' + k, r, ['gear', 'rel', 'pill', 'life']); h.classList.remove('on'); }
      const gb = $('gear'), gr = gb.getBoundingClientRect(), e = { pointerId: 77, bubbles: true, cancelable: true, clientX: gr.x + gr.width / 2, clientY: gr.y + gr.height / 2 };
      gb.dispatchEvent(new PointerEvent('pointerdown', e)); return new Promise(res => setTimeout(() => {
        const it = [...document.querySelectorAll('.wi')]; if (it.length !== 4) o.push('العجلة فيها ' + it.length); const rs = it.map(x => x.getBoundingClientRect());
        rs.forEach((r, i) => { if (r.left < L - .5 || r.right > W - Rr + .5 || r.top < -.5 || r.bottom > H - B + .5) o.push('عنصر العجلة ' + i + ' برّه الشاشة'); if (Math.min(r.width, r.height) < 44) o.push('عنصر العجلة ' + i + ' صغير'); for (let j = i + 1; j < rs.length; j++) if (Math.hypot(r.x - rs[j].x, r.y - rs[j].y) < r.width - 8) o.push(`عناصر العجلة ${i}×${j}`); if (inMid(r) && Math.hypot(r.x + r.width / 2 - W / 2, r.y + r.height / 2 - H / 2) < 70) o.push('عنصر العجلة ' + i + ' على العلامة'); });
        dispatchEvent(new PointerEvent('pointercancel', e)); res(o);
      }, 260));
    }
    return o;
  };
});

await p.evaluate(() => lootOn());
const set = (level, hand, view) => p.evaluate(([l, h, v]) => { const s = __dn.ui.settings; s.set('level', l); s.set('hand', h); s.set('view', v); }, [level, hand, view]);
let st;
for (const [w, h] of SIZES) {
  await p.setViewportSize({ width: w, height: h }); await p.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h && __dn.gun.r.domElement.clientWidth === w, [w, h]); await p.evaluate(() => __dn.size());
  let last = '';
  for (const [level, hand, view] of MODES) {
    const gun = level !== 'full'; if (gun && last !== view) { await set(level, hand, view); const k = await p.evaluate(v => gunMask(v), view); last = view; if (k < .02) { bad++; console.log('FAIL', `${w}x${h} ${view}: السلاح مش مرسوم (${k})`); } }
    for (const [nl, css] of NOTCH) {
      if (nl && w < 740) continue; // نوتش وشريط تحت بيجوا مع موبايلات عرضها 740 وأكتر
      if (st) { await st.evaluate(e => e.remove()); st = null; } if (css) st = await p.addStyleTag({ content: css }).then(h => h.evaluateHandle(e => e));
      await set(level, hand, view); await p.evaluate(() => busy()); if (level === 'cine') await p.evaluate(() => document.getElementById('hud').classList.add('fresh'));
      const r = await p.evaluate(a => check(a), { level, gun }); runs++; if (r.length) { bad++; console.log('FAIL', `${w}x${h} ${level} ${hand === 'left' ? 'شمال' : 'يمين'} ${view}`, nl ? 'نوتش ' + nl : '', r.join('، ')); if (out) await p.screenshot({ path: `${out}/layout_fail_${w}x${h}_${level}_${hand}_${view}${nl ? '_n' + NOTCH.findIndex(n => n[0] === nl) : ''}.png` }); }
    }
  }
  if (st) { await st.evaluate(e => e.remove()); st = null; } console.log('    ', `${w}x${h} خلص`);
}
// أرقام الضرر: على 3 مقاسات، قريب وبعيد، وفي كل ناحية من الجسم. مابتركبش على العلامة ولا الشارة ولا العدّاد، ومقاسها بيتقري. العروسة من معرض المؤثرات
{
  let n = 0; for (const [w, h] of [[667, 375], [844, 390], [932, 430]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h && __dn.gun.r.domElement.clientWidth === w, [w, h]); await p.evaluate(() => __dn.size());
    const r = await p.evaluate(async () => {
      const D = __dn, F = D.fx, G = D.gallery, o = []; let n = 0; G.open(); await F.load(); const man = G.pose(innerWidth, innerHeight)[0], box = { x: 0, y: 0, w: 92, h: 24 }, put = F.F.put; let min = 99; F.card = () => box; D.gun.update(0);
      F.F.put = function (x, y, a, b, rot, add, kind, p, u0) { if (kind === 8 && add === 0 && u0 < .7) min = Math.min(min, b); return put.apply(this, arguments); };
      for (const k of [1, .5, .22]) for (const part of ['head', 'chest', 'elL', 'elR']) for (const side of [-1, 1]) for (const [hp, sh] of [[18, 0], [125, 0], [10, 40]]) {
        G.place(man, innerWidth, innerHeight, .5, k); man.dist = 4 / k; const q = part === 'chest' ? man.chest : man.pts[part], dx = innerWidth / 2 - q.x, dy = innerHeight / 2 - q.y; for (const j of Object.values(man.pts)) { j.x += dx; j.y += dy; } man.chest.x += dx; man.chest.y += dy; man.box.x += dx; man.box.y += dy;
        box.x = side < 0 ? man.pts.head.x - 50 - 92 * k - 20 : man.pts.head.x + 50 * k + 20; box.y = man.pts.head.y - 30; F.hits.clear(); let t = performance.now(), s = null; const V = [man], fr = () => { t += 16.7; F.frame({ now: t, dt: 1 / 60, visible: V, w: innerWidth, h: innerHeight, cam: F.cam, playerOf: () => null }); F.F.n = F.B.n = 0; };
        fr(); F.hit({ key: 'lab', at: F.hitAt({ x: innerWidth / 2, y: innerHeight / 2 }, 'lab'), dmg: hp, sdmg: sh, zone: part === 'head' ? 'head' : 'body' }); n++;
        for (let i = 0; i < 36; i++) { fr(); s = F.hits.slots.find(s => s.on); if (!s || i < 8) continue; const H = 34, L = s.lx - s.lw / 2, R = s.lx + s.lw / 2, T = s.ly - H / 2, B = s.ly + H / 2, hit = (a, b, c, d) => L < c && R > a && T < d && B > b, cx = innerWidth / 2, cy = innerHeight / 2, at = `${k} ${part} ${side} ${hp}+${sh} ف${i}`;
          if (L < 4 || R > innerWidth - 4 || T < 0 || B > innerHeight) { o.push('برّه الشاشة ' + at); break; } if (hit(cx - 15, cy - 15, cx + 15, cy + 15)) { o.push('على العلامة ' + at); break; } if (hit(box.x, box.y, box.x + box.w, box.y + box.h)) { o.push('على الشارة ' + at); break; } const pr = document.getElementById('pill').getBoundingClientRect(); if (hit(pr.left, pr.top, pr.right, pr.bottom)) { o.push('على العدّاد ' + at); break; } }
      }
      F.F.put = put; F.card = null; G.close(); if (min < 24) o.push('أصغر رقم ' + min.toFixed(1)); return { o, n, min: +min.toFixed(1) };
    }); n += r.n; runs++; if (r.o.length) { bad++; console.log('FAIL', `أرقام الضرر ${w}x${h}`, r.o.length, r.o.slice(0, 6).join('، ')); } else console.log('    ', `أرقام الضرر ${w}x${h}: ${r.n} حالة، أصغر ارتفاع خانة ${r.min}px`);
  }
}
console.log(bad ? `FAIL ${bad} من ${runs}` : `OK   ${runs} ترتيب (9 مقاسات × المستويات × الإيدين × المنظورين × النوتش)`); await b.close(); process.exit(bad ? 1 : 0);
