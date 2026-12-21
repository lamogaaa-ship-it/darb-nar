// الشارة الزجاجية فوق الخصم، وواجهة الإصابة والقتل والوقعة (بالعرض). بيشغّل js/ui/cards.js وjs/ui/combat.js في الصفحة بقيَم مصنوعة:
// الأشكال الأربعة، أقصى 3 مفتوحين، الراس عند الحافة الفوقانية، الصدر والإيدين والسلاح مايتغطوش، «وقع» ورسالة رجوع ضايعة، آخر مكان، وحقول ناقصة.
// مايحتاجش سطور الربط في main.js. الكاميرا وهمية والصوت مكتوم. OUT=مجلد لقطات. KIND=webkit بيشغّله على WebKit (محاكاة Safari).
import { open } from './lib.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8080', out = process.env.OUT, KIND = process.env.KIND || 'chromium'; let bad = 0;
const ok = (cond, msg) => { if (!cond) bad++; console.log(cond ? 'OK  ' : 'FAIL', msg); return cond; };
const SIZES = [[568, 320], [844, 390], [932, 430]];
const { b, c } = await open(KIND, { w: 568, h: 320, ui: 'clean' }), p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun);
await p.evaluate(async () => {
  // نوقّف لفّة اللعبة الأصلية عشان ماتخبطش، ونفتح الـHUD الحقيقي
  window.__hold = true; document.body.dataset.screen = 'hud'; document.body.dataset.mode = 'duel';
  const { cards, SIZE } = await import('/js/ui/cards.js'), { combat } = await import('/js/ui/combat.js'); window.__cards = cards; window.__combat = combat; window.SIZE = SIZE;
  const W = () => innerWidth, H = () => innerHeight, $ = id => document.getElementById(id);
  document.getElementById('pts').innerHTML = '<span class="me">3</span><span>2</span>'; $('clock').textContent = '2:41'; $('ammo').textContent = '30'; $('magz').textContent = '30';
  // لاعب مصنوع ماسك سلاح بإيديه: الراس في (hx,hy)، وحجمه بنفس نسبة اللعبة تقريبًا
  window.mk = (id, hx, hy, dist, o = {}) => {
    const r = Math.max(5, 34 / dist * H() / 390), v = { v: 1 }, q = (x, y) => ({ x: hx + x * r, y: hy + y * r, ...v });
    return { id, key: id, status: o.ally ? 'ally' : 'enemy', conf: 1, dist, age: o.age || 0, lost: !!o.lost, fade: o.fade ?? 1, mask: null, pts: o.bare ? { head: { x: hx, y: hy, r, v: 1 } } : { head: { x: hx, y: hy, r, v: 1 }, shL: q(-1.9, 2.1), shR: q(1.9, 2.1), elL: q(-2.5, 4.1), elR: q(2.3, 4.2), wrL: q(-1, 3.5), wrR: q(.6, 3.7), hipL: q(-1.2, 7.2), hipR: q(1.2, 7.2) } };
  };
  window.P = {}; window.T = 1000; window.AIM = null; window.MZ = null; window.opt = { get aim() { return window.AIM; }, ppd: 6.5, muzzle: id => window.MZ };
  window.step = (list, n = 40) => { for (let i = 0; i < n; i++) { window.T += 16; cards.update(list, id => window.P[id], window.T, opt); } };
  window.reset = (P = {}, aim = null) => { cards.clear(); window.P = P; window.AIM = aim; window.MZ = null; };
  // الشارات الباينة بمكانها المحسوب (الشكل المعروض × المقياس)
  window.rects = () => [...cards.m.values()].filter(c => c.shown).map(c => { const s = SIZE[c.bg ? 'big' : c.shape]; return { id: c.name, key: c.id, s: c.shape, x: c.tx, y: c.ty, w: s[0] * c.ts, h: s[1] * c.ts, op: +c.el.style.opacity, fs: 11.5 * c.ts }; });
  window.blockers = () => ['pill', 'gear', 'rel', 'med', 'life', 'feed', 'score', 'streak', ...(document.body.dataset.ui === 'full' ? ['fire', 'aim', 'swp', 'frag', 'smk'] : []), ...(document.getElementById('banner').classList.contains('warm') ? ['banner'] : [])].map(i => { const r = $(i).getBoundingClientRect(); return { id: i, x: r.left, y: r.top, w: r.width, h: r.height }; }).filter(r => r.w);
  window.inter = (a, b, g = 0) => a.x < b.x + b.w + g && b.x < a.x + a.w + g && a.y < b.y + b.h + g && b.y < a.y + a.h + g;
  // الجسم اللي مايتغطاش: الراس، والصدر بالكتاف والإيدين (والسلاح في الإيدين)
  window.bodyOf = e => { const t = e.pts, r = t.head.r, o = [{ id: 'الراس', x: t.head.x - r * .9, y: t.head.y - r, w: r * 1.8, h: r * 2 }]; if (t.shL) { const xs = [t.shL.x, t.shR.x, t.elL.x, t.elR.x, t.wrL.x, t.wrR.x], x = Math.min(...xs), y = t.shL.y; o.push({ id: 'الصدر والإيدين', x, y, w: Math.max(...xs) - x, h: t.hipL.y - y }); } if (window.MZ) o.push({ id: 'الماسورة', x: MZ.x - 4, y: MZ.y - 4, w: 8, h: 8 }); return o; };
  // مشكلات اللقطة الحالية: برّه الشاشة، فوق عنصر أو العلامة، فوق شارة تانية، أو فوق جسم حد
  window.issues = (list = []) => {
    const R = window.rects(), B = window.blockers(), o = [], cx = W() / 2, cy = H() / 2, cs = getComputedStyle(document.documentElement), v = n => parseFloat(cs.getPropertyValue(n)) || 0;
    for (const a of R) {
      if (a.x < v('--l') - .5 || a.y < -.5 || a.x + a.w > W() - v('--r') + .5 || a.y + a.h > H() + .5) o.push(a.id + ' برّه الشاشة');
      for (const k of B) if (window.inter(a, k)) o.push(`${a.id} على ${k.id}`);
      if (Math.hypot(Math.max(a.x - cx, cx - a.x - a.w, 0), Math.max(a.y - cy, cy - a.y - a.h, 0)) < 24) o.push(a.id + ' على العلامة');
      if (a.s === 'open' && a.fs < 10.5) o.push(`${a.id} الخط ${a.fs.toFixed(1)}px أصغر من المقروء`);
      const e = list.find(e => e.id === a.key); if (e) for (const k of window.bodyOf(e)) if (window.inter(a, k)) o.push(`${a.id} راكب على ${k.id} بتاعه`);
    }
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) if (window.inter(R[i], R[j])) o.push(`${R[i].id}×${R[j].id} راكبين`);
    return o;
  };
  // خلفية للّقطات: عرايس ماسكة سلاح تحت الشارات
  window.backdrop = list => {
    $('bd')?.remove(); const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.id = 'bd'; cv.width = W(); cv.height = H(); cv.style.cssText = 'position:fixed;inset:0;z-index:-1'; $('stage').append(cv); const g = x.createLinearGradient(0, 0, 0, H()); g.addColorStop(0, '#c9d2d6'); g.addColorStop(.55, '#a9b0a8'); g.addColorStop(1, '#7c7468'); x.fillStyle = g; x.fillRect(0, 0, W(), H());
    for (const e of list) { const t = e.pts, r = t.head.r, L = (a, b, w, c) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); }, top = e.status === 'ally' ? '#3f6f4c' : '#2f5aa0'; x.fillStyle = top; x.fillRect(t.head.x - r * 1.7, t.shL.y - r * .5, r * 3.4, r * 5.6); for (const s of ['L', 'R']) { L({ x: t['hip' + s].x, y: t['hip' + s].y }, { x: t['hip' + s].x, y: t['hip' + s].y + r * 6 }, r * 1.3, '#272b36'); L(t['sh' + s], t['el' + s], r * .95, top); L(t['el' + s], t['wr' + s], r * .7, '#c99b78'); } L(t.wrL, { x: t.wrR.x + r * 1.8, y: t.wrR.y - r * .5 }, r * .5, '#1c1c1f'); x.fillStyle = '#c99b78'; x.beginPath(); x.arc(t.head.x, t.head.y, r, 0, 7); x.fill(); }
  };
  $('cam').style.display = 'none';
});
const page = (fn, ...a) => p.evaluate(fn, ...a);
const shot = async name => { if (out) await p.screenshot({ path: `${out}/${name}.png` }); };

for (const [w, h] of SIZES) {
  await p.setViewportSize({ width: w, height: h }); await p.waitForFunction(w => innerWidth === w, w); const tag = `${w}x${h}`;
  // ---------- الشكل حسب الحالة ----------
  for (const [nm, hx, hy, d, aim, want] of [['بعيد عن العلامة', .16, .3, 6, null, 'mini'], ['عليه العلامة', .5, .4, 8, 'a', 'open'], ['على 40 متر', .2, .4, 40, null, 'far'], ['على 40 متر وعليه العلامة', .5, .48, 40, 'a', 'open']]) {
    const r = await page(({ x, y, d, aim }) => { reset({ a: { name: 'سعيد', hp: 100, sh: 50, gun: 'kaser' } }, aim); const L = [mk('a', x, y, d)]; step(L); return { is: issues(L), s: rects()[0]?.s }; }, { x: w * hx, y: h * hy, d, aim });
    ok(!r.is.length && r.s === want, `${tag} ${nm}: ${r.s} ${r.is.join('، ') || ''}`);
  }
  const sc = await page(({ x, y }) => { const o = []; for (const d of [1.5, 4, 10, 25, 80]) { reset({ a: { name: 'س', hp: 100 } }, 'a'); step([mk('a', x, y, d)], 60); const c = __cards.m.get('a'); o.push([+c.ts.toFixed(2), Math.round(c.w), Math.round(c.h)]); } return o; }, { x: w * .62, y: h * .5 });
  ok(sc[0][0] >= sc[2][0] && sc[2][0] >= sc.at(-1)[0] && sc.every(x => x[0] >= .93 && x[0] <= 1.21), `${tag} المقياس من 1.5م لـ80م: ${sc.map(x => x[0]).join(' / ')}، والشارة المفتوحة ${sc[0][1]}x${sc[0][2]} لـ${sc.at(-1)[1]}x${sc.at(-1)[2]}`);
  // ---------- مسح كامل: كل مكان للراس × كل مسافة. الشارة ماتركبش على الراس ولا الصدر ولا الإيدين ولا الماسورة ولا أي عنصر ----------
  const sw = await page(({ w, h }) => {
    let n = 0, none = 0, small = 0, topN = 0, topSide = 0, topNone = 0; const o = [];
    for (const d of [1.6, 3, 6, 12]) for (let ix = 0; ix < 13; ix++) for (let iy = 0; iy < 12; iy++) for (const mz of [0, 1]) {
      const x = w * (.04 + ix * .92 / 12), y = h * (.02 + iy * .05); reset({ a: { name: 'سعيد', hp: 60, sh: 20, gun: 'hoga' } }, 'a'); const L = [mk('a', x, y, d)], r = L[0].pts.head.r; if (mz) window.MZ = { x: x + r * 3.4, y: y + r * 2.6 }; step(L, 2); n++; const R = rects()[0], top = y - r * 1.2 - 7 < 28; if (top) topN++; if (!R) { none++; if (top) topNone++; continue; } if (R.s !== 'open') small++; if (top && R.x > x + r * .9 || top && R.x + R.w < x - r * .9) topSide++; for (const q of issues(L)) o.push(`${q} (${Math.round(x)},${Math.round(y)} ${d}م)`);
    } return { n, none, small, topN, topSide, topNone, o: o.length, ex: o.slice(0, 4) };
  }, { w, h });
  ok(!sw.o, `${tag} ${sw.n} مكان: ${sw.o} ركوب ${sw.ex.join('، ')}`); ok(sw.none / sw.n < .12 && sw.topNone / sw.topN < .25, `${tag} من غير مكان فاضي ${sw.none} (${(sw.none / sw.n * 100).toFixed(1)}%)، شكل صغير بدل المفتوح ${sw.small}. الراس لازقة فوق: ${sw.topN} حالة، ${sw.topSide} طلعت جنب الراس، ${sw.topNone} مالهاش مكان`);
  // ---------- على الأطراف، وحقل الكتاف ناقص ----------
  for (const [nm, hx, hy, bare] of [['شمال', 6, h * .5], ['يمين', w - 4, h * .5], ['فوق', w * .6, 8], ['ركن شمال فوق', 5, 5], ['راس بس من غير جسم', w * .62, 12, true]]) {
    const r = await page(({ x, y, bare }) => { reset({ a: { name: 'منى', hp: 80 } }); const L = [mk('a', x, y, 5, { bare })]; step(L); return issues(L); }, { x: hx, y: hy, bare }); ok(!r.length, `${tag} على الطرف (${nm}): ${r.join('، ') || 'سليمة'}`);
  }
  // ---------- زحمة: 3 مفتوحين بالكتير، واللي عليه العلامة مفتوح دايمًا ----------
  for (const [nm, hs] of [['اتنين قريبين', [[.55, .38, 4], [.6, .4, 6]]], ['اتنين فوق بعض', [[.6, .4, 5], [.6, .42, 5]]], ['تلاتة', [[.5, .38, 3], [.58, .36, 4], [.66, .4, 6]]], ['تلاتة متلاصقين', [[.6, .4, 5], [.605, .4, 5], [.61, .41, 5]]], ['سبعة', [[.44, .4, 9], [.48, .42, 10], [.5, .41, 11], [.53, .43, 9], [.56, .4, 12], [.2, .4, 8], [.85, .35, 20]]]]) {
    const r = await page(({ hs, w, h }) => { reset({}, 'p1'); const L = hs.map(([x, y, d], i) => { window.P['p' + i] = { name: ['سعيد', 'منى', 'كريم', 'نور', 'جو', 'علي', 'مي'][i], hp: 100 - i * 12, sh: i ? 0 : 50, gun: ['kaser', 'hoga', 'saqr'][i % 3], ally: i === 1 }; return mk('p' + i, x * w, y * h, d, { ally: i === 1 }); }); step(L, 60); const R = rects(); return { is: issues(), n: R.length, open: R.filter(x => x.s === 'open').length, aimed: R.find(x => x.key === 'p1')?.s }; }, { hs, w, h });
    ok(!r.is.length && r.open <= 3 && r.aimed === 'open', `${tag} ${nm}: ${r.n} باينين، ${r.open} مفتوح، اللي عليه العلامة ${r.aimed} ${r.is.join('، ')}`);
  }
  await page(({ w, h }) => { reset({ p0: { name: 'سعيد', hp: 100, sh: 50, gun: 'kaser' }, p1: { name: 'منى', hp: 70, sh: 0, gun: 'hoga', ally: true }, p2: { name: 'كريم', hp: 25, sh: 0, gun: 'saqr' }, p3: { name: 'نور', hp: 0, down: window.T + 3600, gun: 'ladgha' } }, 'p0'); const L = [mk('p0', w * .42, h * .33, 3.4), mk('p1', w * .57, h * .4, 8, { ally: true }), mk('p2', w * .68, h * .44, 18), mk('p3', w * .2, h * .42, 8)]; step(L, 60); backdrop(L); }, { w, h }); await p.waitForTimeout(260); await shot('cards_' + tag);
}

// ---------- خصم لازق في الكاميرا: راسه برّه الكادر. الشارة جوه الشاشة وجنب جسمه، ومن غير خط طاير ----------
{
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForFunction(() => innerWidth === 844); const r = await page(() => { reset({ a: { name: 'سعيد', hp: 100, gun: 'kaser' } }, 'a'); const far = [mk('a', 470, 120, 5)]; step(far, 20); const on = __cards.m.get('a').lv, L = [mk('a', 470, -60, 1.3)]; step(L, 60); return { on, off: __cards.m.get('a').lv, is: issues(L), n: rects().length }; }); ok(r.on && !r.off && !r.is.length && r.n === 1, `خصم قريب جدًا وراسه برّه الكادر: الشارة جنب جسمه ومن غير خط ${r.is.join('، ')}`);
}
// ---------- الدم بينقص: الجزء المفقود ينوّر لحظة، والشارة الصغيرة تتفتح لما يتضرب ----------
{
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForFunction(() => innerWidth === 844);
  await page(() => { document.getElementById('bd')?.remove(); reset({ a: { name: 'سعيد', hp: 100, sh: 0, gun: 'kaser' } }); window.L = [mk('a', 640, 150, 6)]; step(L, 20); });
  const st = () => page(() => ({ f: document.querySelector('.pc .f').style.transform, g: document.querySelector('.pc .g').getAnimations().length, clip: document.querySelector('.pc .g').style.clipPath, s: rects()[0].s })); const r0 = await st(); await page(() => { P.a.hp = 60; step(L, 3); }); const r1 = await st();
  ok(r0.f === 'scaleX(1)' && r0.g === 0 && r0.s === 'mini', 'الدم 100 وبعيد عن العلامة: صغيرة والشريط كامل'); ok(r1.f === 'scaleX(0.6)' && r1.g === 1 && /inset\(0(px)? 60% 0(px)? 0%\)/.test(r1.clip) && r1.s === 'open', `اتضرب لـ60: اتفتحت، الشريط .6، والمفقود بينوّر (${r1.clip})`); await shot('hp_drop');
  await p.waitForFunction(() => !document.querySelector('.pc .g').getAnimations().length); ok(await page(() => getComputedStyle(document.querySelector('.pc .g')).opacity === '0'), 'الوميض اختفى'); await page(() => step(L, 110)); ok((await st()).s === 'mini', 'بعد ثانية ونص رجعت صغيرة');
  await page(() => { P.a.hp = 20; P.a.sh = 50; step(L, 3); }); ok(await page(() => { const c = document.querySelector('.pc').classList; return c.contains('lo') && c.contains('hs'); }), 'أقل من 30: لون الخطر. ومعاه درع: الخط الأزرق'); await page(() => { P.a.sh = 0; step(L, 3); }); ok(await page(() => !document.querySelector('.pc').classList.contains('hs')), 'الدرع خلص: الخط اتشال');
}
// ---------- التجهيز على الشارة: معلومة بس، واللي مش معروف مابيبانش، ومن غير ما عرضها يزيد ----------
{
  const st = () => page(() => { const c = document.querySelector('.pc'), m = k => { const e = c.querySelector('.' + k); return { on: e.classList.contains('on'), k: e.classList.contains('k'), cut: e.classList.contains('cut'), r: e.dataset.r || '', an: e.getAnimations({ subtree: true }).length, w: e.getBoundingClientRect().width }; }; const cap = c.querySelector('.pc-cap'), kit = c.querySelector('.pc-kit').getBoundingClientRect(), b = cap.getBoundingClientRect(); return { hm: m('hm'), vs: m('vs'), w: cap.offsetWidth, h: cap.offsetHeight, in: kit.left >= b.left - .5 && kit.right <= b.right + .5 && kit.top >= b.top - .5 && kit.bottom <= b.bottom + .5 }; });
  await page(() => { reset({ a: { name: 'سعيد', hp: 100, sh: 50, gun: 'kaser' } }, 'a'); window.L = [mk('a', 640, 150, 4)]; step(L, 30); }); const a = await st();
  ok(a.vs.on && !a.vs.r && !a.hm.k && a.w === 140 && a.h === 36 && a.in, `بروتوكول 5 (درع بس): علامة درع من غير درجة ولا خوذة، والشارة ${a.w}x${a.h}`);
  await page(() => { Object.assign(P.a, { vest: 3, helm: true, sh: 75, shMax: 75 }); step(L, 5); }); const b = await st(); ok(b.vs.r === '3' && b.hm.on && b.w === 140 && b.h === 36 && b.in, `التجهيز معروف: خوذة وسترة درجة ${b.vs.r} في نفس المقاس ${b.w}x${b.h}`); await shot('gear');
  await page(() => { P.a.sh = 20; step(L, 2); }); const d = await st(); ok(d.vs.on && d.vs.cut && !d.vs.an, 'الدرع قل: علامته اتشرخت'); await page(() => { P.a.sh = 0; P.a.helm = false; step(L, 2); }); const e = await st(); ok(!e.vs.on && e.vs.an === 3 && !e.hm.on && e.hm.an === 3, 'الدرع والخوذة راحوا: العلامتين بيتكسروا'); await page(() => step(L, 5)); ok((await st()).vs.an === 3, 'الكسر مرة واحدة مش كل فريم'); await shot('gear_break');
  // الخوذة بتقع وتختفي. السترة (REVIEW 47): بتتشرخ لحظة وتفضل باينة مكسورة (.br) لحد ما الدرع يرجع. الفحص الكامل في tests/bits.mjs
  await p.waitForFunction(() => ['.pc .vs', '.pc .hm'].every(s => !document.querySelector(s).getAnimations({ subtree: true }).length)); ok(await page(() => { const v = document.querySelector('.pc .vs'); return getComputedStyle(document.querySelector('.pc .hm')).opacity === '0' && v.classList.contains('br') && +getComputedStyle(v).opacity > .3; }), 'وبعدها الخوذة اختفت، والسترة فاضلة مكسورة لحد ما الدرع يرجع');
  await page(() => { P.a.sh = 50; step(L, 2); __cards.fire('a'); }); ok(await page(() => { const n = document.querySelector('.pc-gi').getAnimations().filter(x => !x.transitionProperty).length; __cards.fire('a'); __cards.fire('مفيش'); return n === 1 && document.querySelector('.pc-gi').getAnimations().filter(x => !x.transitionProperty).length === 1; }), 'ضرب طلقة: أيقونة سلاحه بتتنفض، والطلقات الورا بعض مابتتراكمش');
  for (const s of ['down', 'back']) { await page(s => { P.a[s] = T + 3000; step(L, 3); }, s); ok(await page(() => getComputedStyle(document.querySelector('.pc-kit')).display === 'none' && document.querySelector('.pc-cap').offsetWidth === 140), `${s === 'down' ? 'واقع' : 'راجع بحماية'}: السلاح والتجهيز بيسيبوا مكانهم للحالة`); await page(s => { P.a[s] = 0; step(L, 3); }, s); }
}
// ---------- الشارة الكبيرة (140×36): لما العلامة عليه أو لسه متصاب بس. التجهيز بيبان هنا وبس، فلازم يتقري: اسم 14px، أيقونات 13px، ودم 5px. وفي الحالة العادية صغيرة ----------
{
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForFunction(() => innerWidth === 844); await page(() => document.getElementById('bd')?.remove());
  const m = () => page(() => { const c = document.querySelector('.pc'), cap = c.querySelector('.pc-cap'), g = k => c.querySelector('.' + k).getBoundingClientRect(); return { s: rects()[0]?.s, big: c.classList.contains('xl'), w: cap.offsetWidth, h: cap.offsetHeight, hm: g('hm').width, vs: g('vs').width, fh: g('f').height, nf: parseFloat(getComputedStyle(c.querySelector('.pc-n')).fontSize), gi: g('pc-gi').width, is: issues(L) }; });
  await page(() => { reset({ a: { name: 'سعيد', hp: 100, sh: 50, shMax: 75, gun: 'kaser', vest: 3, helm: true } }, 'a'); window.L = [mk('a', 640, 150, 4)]; step(L, 30); }); const a = await m();
  ok(a.big && a.w === 140 && a.h === 36 && a.nf >= 14 && a.hm >= 12.5 && a.vs >= 12.5 && a.fh >= 4.9 && a.gi >= 33 && !a.is.length, `العلامة عليه: كبيرة ${a.w}x${a.h}، الاسم ${a.nf}px، الخوذة ${a.hm.toFixed(1)} والسترة ${a.vs.toFixed(1)}، الدم ${a.fh.toFixed(1)}px، ${a.is.join('، ') || 'من غير ركوب'}`); await shot('big_aimed');
  await page(() => { window.AIM = null; step(L, 40); }); const b = await m(); ok(b.s === 'mini' && !b.big, 'بعيد عن العلامة ومش متصاب: الشارة الصغيرة بس');
  await page(() => { reset({ a: { name: 'سعيد', hp: 100, sh: 50, shMax: 75, gun: 'kaser', vest: 3, helm: true } }); window.L = [mk('a', 422, 150, 6)]; step(L, 40); }); const c = await m(); ok(c.s === 'open' && !c.big && c.w === 92 && c.h === 24, `قريب من العلامة من غير ما عليه: مفتوحة عادية ${c.w}x${c.h}، مش كبيرة`);
  await page(() => { P.a.hp = 70; step(L, 3); }); ok((await m()).big, 'اتصاب: كبيرة'); await shot('big_hit');
  await page(() => step(L, 130)); ok(!(await m()).big, 'بعد 1.6 ثانية من الإصابة: رجعت عادية');
  await page(() => { window.AIM = 'a'; step(L, 2); window.AIM = null; step(L, 10); }); ok((await m()).big, 'العلامة عدّت من عليه: الكبيرة بتفضل لحظة (مابترجّش على حافة الجسم)'); await page(() => step(L, 40)); ok(!(await m()).big, 'وبعدها رجعت عادية');
}
// ---------- بهتان وآخر مكان ----------
{
  await page(() => { reset({ a: { name: 'سعيد', hp: 100 } }); window.L = [mk('a', 520, 150, 6, { fade: .5 })]; step(L, 30); }); ok(await page(() => Math.abs(rects()[0].op - .5) < .03), 'الشفافية من fade (0.5)');
  await page(() => { L[0] = mk('a', 520, 150, 6, { lost: true, fade: 0, age: 500 }); step(L, 3); }); const m = await page(() => { const pm = document.querySelector('.pm'); return { card: rects().length, pm: pm && pm.style.display !== 'none', op: pm && +pm.style.opacity, txt: pm?.textContent }; }); ok(m.card === 0 && m.pm && m.op > .3 && m.txt === 'آخر مكان', `lost: الشارة اختفت وعلامة «آخر مكان» باينة (${m.op})`); await shot('lost');
  await page(() => { L[0] = mk('a', 520, 150, 6, { lost: true, fade: 0, age: 2100 }); step(L, 3); }); ok(await page(() => document.querySelector('.pm').style.display === 'none'), 'العلامة اختفت بعد ثانيتين'); await page(() => { L[0] = mk('a', 520, 150, 6); step(L, 3); }); ok(await page(() => rects().length === 1), 'رجع ظاهر: الشارة رجعت');
}
// ---------- وقع، رجع، ورسالة الرجوع ضاعت ----------
{
  const st = () => page(() => ({ s: rects()[0]?.s, n: document.querySelector('.dnn').textContent, r: +document.querySelector('.pc-ring .a').style.strokeDashoffset, dn: document.querySelector('.pc').classList.contains('dn') }));
  await page(() => { reset({ a: { name: 'سعيد', hp: 0, gun: 'kaser', down: 8000 } }); window.T = 5000; window.L = [mk('a', 700, 150, 6)]; step(L, 5); }); const d0 = await st(); await page(() => step(L, 100)); const d1 = await st();
  ok(d0.dn && d0.s === 'ring' && d0.n === '3', `وقع: دايرة عدّ ${d0.n}`); ok(d1.r > d0.r && +d1.n < +d0.n, `الدايرة بتتملي والعدّ بينزل (${d0.r}% → ${d1.r}%، ${d0.n} → ${d1.n})`); await shot('down');
  await page(() => { window.AIM = 'a'; step(L, 3); }); ok(await page(() => rects()[0].s === 'open' && getComputedStyle(document.querySelector('.pc-dn')).display !== 'none'), 'بصّيت عليه وهو واقع: اسمه و«وقع»');
  // رسالة الرجوع ضاعت: الوقت عدّى بثانية ونص والشارة اختفت بدل ما تقف على صفر
  await page(() => { window.AIM = null; step(L, Math.ceil((8000 + 1400 - T) / 16)); }); ok((await st()).s === 'ring', 'بعد وقت الرجوع بـ1.4 ثانية: لسه مستنية'); await page(() => step(L, 12)); ok(await page(() => rects().length === 0), 'بعد 1.5 ثانية من غير رسالة رجوع: الشارة اختفت');
  await page(() => { P.a = { name: 'سعيد', hp: 100, sh: 50, gun: 'kaser', back: T + 2000 }; step(L, 3); }); ok(await page(() => { const c = document.querySelector('.pc').classList; return rects().length === 1 && !c.contains('dn') && c.contains('bk'); }), 'الرسالة وصلت متأخر: الشارة رجعت ومعاها علامة الحماية'); await shot('back'); await page(() => step(L, 140)); ok(await page(() => !document.querySelector('.pc').classList.contains('bk')), 'علامة الحماية اختفت بعد ثانيتين');
  await page(() => { reset({ a: { name: 'سعيد', hp: 0, down: true } }); step(L, 400); }); const t0 = await page(() => rects().length); await page(() => step(L, 120)); ok(t0 === 1 && await page(() => rects().length === 0), 'down من غير وقت: بتختفي بعد 8 ثواني');
  await page(() => { P.a = { name: 'سعيد', hp: 0, down: T + 3000 }; step(L, 3); }); ok(await page(() => rects().length === 1 && document.querySelector('.dnn').textContent === '3'), 'وقع مرة تانية: العدّ بيبدأ من الأول');
}
// ---------- حقول ناقصة، نص خبيث، ولاعب مش في الغرفة ----------
{
  const r = await page(() => { reset({ a: {}, b: { name: '<img src=x onerror="window.__x=1">سعيد', hp: undefined }, c: undefined }); const L = [mk('a', 200, 150, 5), mk('b', 500, 150, 5), mk('c', 600, 150, 5), { id: 'a2' }]; P.a2 = { name: 'من غير نقط' }; let err = ''; try { step(L, 20); __cards.update(null, null, T += 16); __cards.update(L, id => P[id], T += 16); __cards.update(L, id => P[id], T += 16, { aim: null }); } catch (e) { err = e.message; } return { err, n: rects().length, img: document.querySelectorAll('.pc img').length, x: window.__x, name: [...document.querySelectorAll('.pc-n')].map(e => e.textContent) }; });
  ok(!r.err && r.n === 2, `حقول ناقصة بتشتغل من غير error (${r.err || r.n + ' شارة'})، ولاعب مش في الغرفة مالوش شارة`); ok(r.img === 0 && r.x === undefined && r.name.some(x => x.includes('<img')), 'اسم اللاعب textContent: مفيش HTML بيتنفّذ');
  await page(() => __cards.clear()); ok(await page(() => !document.querySelector('.pc') && !document.querySelector('.pm') && !document.querySelector('.pc-l')), 'cards.clear() بيشيل كل حاجة');
}
// ---------- مفيش layout كل فريم، ومفيش objects جديدة في حساب المكان ----------
{
  await page(() => { window.moving = () => { reset({ a: { name: 'سعيد', hp: 100, sh: 50, gun: 'kaser' }, b: { name: 'منى', hp: 60, gun: 'hoga', ally: true }, c: { name: 'كريم', hp: 80, gun: 'saqr' } }, 'a'); const M = [mk('a', 380, 150, 5), mk('b', 560, 160, 9, { ally: true }), mk('c', 200, 150, 7)], X = M.map(m => Object.fromEntries(Object.entries(m.pts).map(([k, q]) => [k, [q.x, q.y]]))); const pl = id => P[id]; step(M, 40); return (i) => { const dx = Math.sin(i / 19) * 60, dy = Math.cos(i / 25) * 25; for (let j = 0; j < 3; j++) for (const k in M[j].pts) { M[j].pts[k].x = X[j][k][0] + dx; M[j].pts[k].y = X[j][k][1] + dy; } window.T += 16; __cards.update(M, pl, T, opt); }; }; });
  const r = await page(async () => {
    const go = moving(), root = document.getElementById('cards'), bad = []; let n = 0;
    const mo = new MutationObserver(ms => { for (const m of ms) { n++; if (m.type !== 'attributes' || !['style', 'data-s'].includes(m.attributeName)) bad.push(m.type + ':' + (m.attributeName || '')); else for (const prop of (m.target.getAttribute('style') || '').split(';').map(x => x.split(':')[0].trim()).filter(Boolean)) if (!['transform', 'opacity', 'display', 'z-index'].includes(prop)) bad.push('css:' + prop); } });
    mo.observe(root, { subtree: true, attributes: true, childList: true, characterData: true }); for (let i = 0; i < 90; i++) go(i); await new Promise(r => setTimeout(r)); mo.disconnect(); return { n, bad: [...new Set(bad)] };
  }); ok(r.n > 0 && !r.bad.length, `90 فريم حركة: ${r.n} تغيير، كلها transform/opacity، مفيش DOM جديد ${r.bad.join('،')}`);
  if (KIND === 'chromium') {
    const cdp = await c.newCDPSession(p); await page(() => { window.__go = moving(); for (let i = 0; i < 3000; i++) __go(i); }); await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 256, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); await page(() => { for (let i = 0; i < 3000; i++) __go(i); }); const { profile } = await cdp.send('HeapProfiler.stopSampling');
    const by = {}; (function w(n) { if (/ui\/cards\.js/.test(n.callFrame.url)) by[n.callFrame.functionName] = (by[n.callFrame.functionName] || 0) + n.selfSize; n.children.forEach(w); })(profile.head); const calc = ['place', 'try', 'free', 'add', 'body', 'fill'].reduce((a, k) => a + (by[k] || 0), 0) / 3000, all = Object.values(by).reduce((a, x) => a + x, 0) / 3000;
    ok(calc < 400, `حساب المكان لـ3 شارات بتتحرك: ${calc.toFixed(0)} بايت للفريم، أرقام عشرية بس من غير objects (الباقي نصوص transform: ${(all - calc).toFixed(0)} بايت) ${Object.entries(by).map(([k, v]) => k + ' ' + Math.round(v / 3000)).join('، ')}`);
  }
  const ms = await page(() => { const go = moving(); for (let i = 0; i < 600; i++) go(i); const t0 = performance.now(); for (let i = 0; i < 1200; i++) go(i); return (performance.now() - t0) / 1200; }); ok(ms < 1, `تكلفة update لـ3 شارات بتتحرك: ${ms.toFixed(3)}ms للفريم (الهدف أقل من 1ms)`);
}
// ---------- واجهة الإصابة والقتل والوقعة ----------
{
  await page(() => { reset(); document.getElementById('bd')?.remove(); document.body.dataset.ui = 'clean'; });
  // رسمة الجسم والدرع
  await page(() => { __combat.reset(); __combat.vitals({ sh: 50 }); __combat.hit({ zone: 'head', part: 'head' }); });
  const f = await page(() => ({ an: document.querySelector('#bodyfig [data-p=head]').getAnimations().length, other: document.querySelector('#bodyfig [data-p=legL]').getAnimations().length, sh: document.getElementById('shbar').style.transform, on: document.getElementById('shield').classList.contains('on') }));
  ok(f.an === 1 && f.other === 0, 'رسمة الجسم: الراس بس بتنوّر'); ok(f.sh === 'scaleX(1)' && f.on, 'شريط الدرع مليان على 50');
  await page(() => { __combat.hit({ zone: 'limb' }); __combat.hit({ zone: 'body', shield: true }); }); ok(await page(() => ['armL', 'armR', 'legL', 'legR', 'chest', 'belly'].every(k => document.querySelector(`#bodyfig [data-p=${k}]`).getAnimations().length === 1)), 'zone من غير part: المنطقة كلها بتنوّر');
  await page(() => __combat.vitals({ sh: 100 })); ok(await page(() => document.getElementById('shbar').style.transform === 'scaleX(1)'), 'درع 100 بعد سلسلة 5 بيملا الشريط');
  await page(() => __combat.vitals({ sh: 25 })); ok(await page(() => document.getElementById('shbar').style.transform === 'scaleX(0.5)'), 'درع 25 نص الشريط');
  // تجهيزي جنب الدم: درعي بعلامة بتتشرخ وتتكسر، والخوذة لو الشبكة بعتتها بس
  const mine = () => page(() => { const [h, v] = document.getElementById('wear').children, b = document.getElementById('wear').getBoundingClientRect(), l = document.getElementById('life').getBoundingClientRect(); return { h: h.classList.contains('on'), hk: h.classList.contains('k'), v: v.classList.contains('on'), cut: v.classList.contains('cut'), r: v.dataset.r || '', an: v.getAnimations({ subtree: true }).length, in: b.left >= l.left - 1 && b.right <= l.right && b.bottom <= l.bottom + 3, w: b.width }; });
  await page(() => { __combat.reset(); }); const g0 = await mine(); await page(() => __combat.vitals({ sh: 50 })); const g1 = await mine(); await page(() => __combat.vitals({ sh: 50, vest: 2, helm: true })); const g2 = await mine(); await shot('mine'); await page(() => __combat.vitals({ sh: 10, vest: 2, helm: true })); const g3 = await mine(); await page(() => __combat.vitals({ sh: 0, vest: 2, helm: true })); const g4 = await mine();
  ok(!g0.v && g0.w === 0 && g1.v && !g1.hk && !g1.r && g1.in, 'درعي جنب الدم: علامة لما يبقى فيه درع، ومن غير خوذة لو مش معروفة'); ok(g2.h && g2.r === '2' && g2.in && g3.cut && !g4.v && g4.an === 3 && g4.h, `سترة درجة ${g2.r} وخوذة، اتشرخت عند 10 واتكسرت عند صفر`);
  await page(() => __combat.reset()); ok((await mine()).w === 0, 'reset بينضّف علامات التجهيز من غير كسر');
  // القنبلة ليها رسمتها في البانر والقايمة وكارت الوقعة، مش بندقية
  await page(() => { __combat.kill({ w: 'frag', name: 'سعيد', dist: 4 }); __combat.feed({ from: 'me', to: 'x', w: 'frag', fromName: 'أنا', toName: 'سعيد', me: 'me' }); }); await p.waitForTimeout(250); await shot('kill_frag'); ok(await page(() => !document.querySelector('#kb .gi use') && !!document.querySelector('#kb .gi.sq path') && !!document.querySelector('#feed li:last-child .gi.sq path')), 'قتل بقنبلة: رسمة القنبلة في البانر والقايمة'); await page(() => { document.getElementById('feed').textContent = ''; });
  // بانر القتل والميداليات
  await page(() => { document.getElementById('hp').textContent = '73'; __combat.kill({ w: 'saqr', name: 'سعيد', dist: 31.6, zone: 'head', medals: ['head', 'far', 'streak'], streak: 3 }); __combat.streak(3); __combat.feed({ from: 'me', to: 'x', w: 'saqr', zone: 'head', fromName: 'أنا', toName: 'سعيد', me: 'me' }); __combat.feed({ from: 'y', to: 'me', w: 'hoga', fromName: 'منى', toName: 'أنا', me: 'me' }); });
  await p.waitForTimeout(500);
  const k = await page(() => ({ t: document.querySelector('.kb-t').textContent, d: document.querySelector('.kb-d').textContent, m: [...document.querySelectorAll('.md')].map(e => e.textContent), s: document.getElementById('streak').textContent, sh: !document.getElementById('streak').hidden, feed: [...document.querySelectorAll('#feed li')].map(e => e.className), icon: document.querySelector('#kb .gi use').getAttribute('href'), op: +getComputedStyle(document.getElementById('kb')).opacity }));
  ok(k.t === 'وقّعت سعيد' && k.d === '32 م' && k.m.join('|') === 'في الراس|من بعيد|سلسلة 3' && k.icon === '#gi-saqr' && k.op > .5, `بانر القتل: ${k.t} · ${k.d} · ${k.m.join('، ')}`);
  ok(k.sh && /3/.test(k.s) && k.feed[0].includes('mine') && k.feed[1].includes('died'), `عدّاد السلسلة (${k.s}) وقايمة القتل (${k.feed.join(' / ')})`); await shot('kill');
  await page(() => __combat.streak(7)); ok(await page(() => document.getElementById('streak').textContent.includes('غارة')), 'سلسلة 7: «غارة»');
  await page(() => __combat.streak(0)); ok(await page(() => document.getElementById('streak').hidden), 'السلسلة ترجع صفر: العدّاد يتخفي');
  // الدم: الرقم بيبان مع التغيير وبيختفي، ولو قليل بيفضل. الخط عليه ظل عشان يتقري على خلفية فاتحة
  const lb = await page(async () => { const L = document.getElementById('life'), hp = document.getElementById('hp'); L.classList.remove('num', 'low'); hp.textContent = '73'; await new Promise(r => setTimeout(r, 50)); const on = L.classList.contains('num'); hp.textContent = '22'; await new Promise(r => setTimeout(r, 50)); const low = L.classList.contains('low'); hp.textContent = '100'; await new Promise(r => setTimeout(r, 50)); const cs = getComputedStyle(hp); return { on, low, back: !L.classList.contains('low'), fs: parseFloat(cs.fontSize), sh: cs.textShadow !== 'none' }; });
  ok(lb.low && lb.back && lb.fs >= 26 && lb.sh, `رقم الدم: بيفضل لو أقل من 35، خط ${lb.fs}px بظل`);
  // كارت الوقعة
  await page(() => __combat.death({ by: 'كريم', w: 'saqr', dist: 41.3, left: 34, hits: [{ part: 'chest', dmg: 75 }, { part: 'legR', dmg: 23 }], hd: 140, facing: 90, wait: 3600, zone: 'body' }));
  const d = await page(() => { const q = s => document.querySelector(s); const r = q('.dc-in').getBoundingClientRect(), cs = getComputedStyle(document.documentElement); return { n: q('.dc-n').textContent, w: q('.dc-w').textContent, l: q('.dc-l').textContent, cnt: q('.dc-r b').textContent, ar: q('.dc-c .ar').getAttribute('style'), chest: +q('.dc-f [data-p=chest]').style.fillOpacity, leg: +q('.dc-f [data-p=legR]').style.fillOpacity, head: q('.dc-f [data-p=head]').style.fill, r: { x: r.left, y: r.top, w: r.width, h: r.height }, vw: innerWidth, vh: innerHeight, hid: q('#dc').hidden, feedOp: getComputedStyle(q('#feed')).opacity }; });
  ok(!d.hid && d.n === 'كريم' && /Bolt-Action/.test(d.w) && /41 م/.test(d.w) && d.l === 'كان فاضله 34 دم', `كارت الوقعة: ${d.n} · ${d.w} · ${d.l}`);
  ok(d.chest > d.leg && d.chest <= 1 && d.head === '', `أماكن الإصابات بقد الضرر (صدر ${d.chest.toFixed(2)} > رجل ${d.leg.toFixed(2)}، الراس ساده)`);
  ok(/rotate\(50deg\)/.test(d.ar), `سهم الاتجاه بالنسبة لقدّامك (140−90 = 50°): ${d.ar}`); ok(d.cnt === '4' || d.cnt === '3', `عدّاد الرجوع ${d.cnt}`);
  ok(d.r.x >= 0 && d.r.y >= 0 && d.r.x + d.r.w <= d.vw && d.r.y + d.r.h <= d.vh, `الكارت جوه الشاشة (${Math.round(d.r.w)}x${Math.round(d.r.h)})`);
  // الاسم إنجليزي والمسافة عربي: الاسم على اليمين والمسافة على شماله، وكل واحد مقروء لوحده
  const bd = await page(() => { const n = document.querySelector('.dc-w bdi'), m = document.querySelector('.dc-d'), a = n.getBoundingClientRect(), b = m.getBoundingClientRect(); return { tag: !!n, a: a.left, b: b.right, t: n.textContent }; }); ok(bd.tag && bd.a >= bd.b - 1, `اتجاه الاسم الإنجليزي في كارت الوقعة: ${bd.t} يمين المسافة`);
  await shot('death');
  await page(() => __combat.death({ by: 'منى', w: 'frag', dist: 3, hits: [], wait: 0 }));
  ok(await page(() => !document.querySelector('.dc-c') && document.querySelector('.dc-r').hidden && /M67/.test(document.querySelector('.dc-w').textContent)), 'من غير hd: مفيش سهم. ومن غير wait: مفيش عدّاد. والقنبلة بتتسمّى');
  await page(() => __combat.alive()); ok(await page(() => document.getElementById('dc').hidden && !document.getElementById('hud').classList.contains('dead')), 'الرجوع بيقفل كارت الوقعة');
  await page(() => { __combat.reset(); });
}
// أيقونة M4 (sahm) وAK-74M (zelzal): كل واحدة ليها رسمتها هي (مش ACR) في بانر القتل وقايمة القتل وكارت الوقعة، من غير أي كتابة على السلاح، والاسم الحقيقي نص جنبها
{
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(150);
  const sh = await page(() => { const g = id => { const m = document.querySelector(`#gi-sprite #gi-${id}`); return m ? m.innerHTML : null; }; return { has: ['kaser', 'sahm', 'zelzal'].map(g).every(Boolean), diff: new Set(['kaser', 'sahm', 'zelzal', 'saqr', 'ladgha'].map(g)).size === 5, text: [...document.querySelectorAll('#gi-sprite text, #gi-sprite image, #gi-sprite tspan')].length }; });
  ok(sh.has && sh.diff && sh.text === 0, `السبرايت فيه sahm وzelzal برسمة لكل واحد غير ACR وباقي الأسلحة، ومفيش text ولا image جواه (${JSON.stringify(sh)})`);
  const box = await page(() => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), o = {}; s.setAttribute('viewBox', '0 0 64 24'); s.style.cssText = 'position:absolute;left:0;top:0;width:640px;height:240px'; document.body.append(s); for (const id of ['sahm', 'zelzal']) { const g = document.querySelector(`#gi-sprite #gi-${id} g`)?.cloneNode(true); if (!g) continue; s.append(g); const b = g.getBBox(); o[id] = [b.x, b.y, b.x + b.width, b.y + b.height].map(v => +v.toFixed(1)); g.remove(); } s.remove(); return o; });
  ok(Object.keys(box).length === 2 && Object.values(box).every(([x0, y0, x1, y1]) => x0 >= 0 && y0 >= 0 && x1 <= 64 && y1 <= 24 && x1 - x0 > 52 && y1 - y0 > 14), `الرسمتين جوه 64x24 وعريضتين (${JSON.stringify(box)})`);
  for (const [w, nm, nm2] of [['sahm', 'M4', 'AK-74M'], ['zelzal', 'AK-74M', 'M4']]) {
    const o = w === 'sahm' ? 'zelzal' : 'sahm';
    await page(([w, o]) => { document.getElementById('feed').textContent = ''; __combat.kill({ w, name: 'سعيد', dist: 18, zone: 'body' }); __combat.feed({ from: 'me', to: 'x', w, fromName: 'أنا', toName: 'سعيد', me: 'me' }); __combat.feed({ from: 'y', to: 'me', w: o, fromName: 'منى', toName: 'أنا', me: 'me' }); }, [w, o]); await p.waitForTimeout(500);
    const k = await page(() => ({ b: document.querySelector('#kb .gi use')?.getAttribute('href'), f: [...document.querySelectorAll('#feed li .gi use')].map(e => e.getAttribute('href')), t: document.querySelector('.kb-main').textContent })); await shot('kill_' + w);
    ok(k.b === '#gi-' + w && k.f.join() === `#gi-${w},#gi-${o}`, `${nm}: بانر القتل وقايمة القتل برسمته (${k.b} · ${k.f.join(' ')})`);
    await page(w => __combat.death({ by: 'كريم', w, dist: 22, left: 40, hits: [{ part: 'chest', dmg: 50 }], hd: 140, facing: 90, wait: 3600, zone: 'body' }), w); await p.waitForTimeout(350);
    const d = await page(() => ({ u: document.querySelector('.dc-w .gi use')?.getAttribute('href'), t: document.querySelector('.dc-w').textContent, tags: [...document.querySelectorAll('.dc-w svg text')].length })); await shot('death_' + w);
    ok(d.u === '#gi-' + w && d.t.includes(nm) && !d.t.includes(nm2) && d.tags === 0, `${nm}: كارت الوقعة برسمته والاسم الحقيقي نص جنبها (${d.u} · ${d.t})`);
    await page(() => __combat.alive());
  }
  await page(() => { document.getElementById('feed').textContent = ''; __combat.reset(); });
}
// بانر الإحماء («إحماء: بص حواليك · 14» و«اتعرّف على 3 من 7»): كبسولة زجاج بعرض المحتوى. مايغطّيش العلامة ولا النتيجة ولا الزراير ولا الشارات، والعدّ مقروء، ومن غير animation ولا وميض، ومفيش حركة في «وميض أقل»
for (const [w, h] of [[568, 320], [740, 360], [844, 390]]) {
  await p.setViewportSize({ width: w, height: h }); await p.waitForFunction(w => innerWidth === w, w); const tag = `${w}x${h}`;
  const r = await page(({ w, h }) => {
    const b = document.getElementById('banner'), sub = document.getElementById('sub'), bear = document.getElementById('bear'), out = [], box = e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
    b.className = 'stay warm'; b.textContent = 'إحماء: بص حواليك · 14\nاتعرّف على 3 من 7'; b.style.setProperty('--wp', .7);
    const res = { cases: [] }; let hit = 0;
    for (const [nm, sb, br] of [['عادي', 0, 0], ['ومعاه سطر الهدف', 1, 0], ['ومعاه البوصلة', 0, 1]]) {
      sub.classList.toggle('on', !!sb); sub.textContent = sb ? 'أول واحد يوصل 5' : ''; bear.classList.toggle('on', !!br);
      const q = box(b), cs = getComputedStyle(b), cx = w / 2, cy = h / 2, o = [];
      if (q.x < 0 || q.y < 0 || q.x + q.w > w || q.y + q.h > h) o.push('برّه الشاشة');
      if (Math.abs(q.x + q.w / 2 - cx) > 1.5) o.push('مش في النص');
      if (Math.hypot(Math.max(q.x - cx, cx - q.x - q.w, 0), Math.max(q.y - cy, cy - q.y - q.h, 0)) < 28) o.push('على العلامة');
      for (const k of blockers()) if (k.id !== 'banner' && inter(q, k, 2)) o.push('على ' + k.id);
      for (const id of ['tl', 'cross', 'bear', 'sub']) { const e = document.getElementById(id); if (e && id !== (br ? '' : 'bear') && id !== (sb ? '' : 'sub')) { const k = box(e); if (k.w && k.h && inter(q, k, 1)) o.push('على ' + id); } }
      if (q.w > w * .54 + 1) o.push('أعرض من 54% من الشاشة');
      res.cases.push([nm, o.join('، ') || 'سليم', Math.round(q.x), Math.round(q.y), Math.round(q.w), Math.round(q.h)]); out.push(...o.map(x => nm + ': ' + x));
    }
    sub.classList.remove('on'); bear.classList.remove('on'); sub.textContent = '';
    const cs = getComputedStyle(b), fl = getComputedStyle(b, '::first-line'), af = getComputedStyle(b, '::after'), q = box(b);
    res.out = out; res.anim = cs.animationName; res.op = +cs.opacity; res.fs = [parseFloat(fl.fontSize), parseFloat(cs.fontSize)]; res.fam = fl.fontFamily.split(',')[0]; res.tr = af.transitionDuration; res.bar = [af.width, getComputedStyle(b, '::before').width];
    document.body.classList.add('calm'); res.calm = getComputedStyle(b, '::after').transitionDuration; document.body.classList.remove('calm');
    // الشارات: رأس خصم في كل مكان تحت البانر وحواليه. الشارة تتزحزح من تحته
    reset({ a: { name: 'سعيد', hp: 80, sh: 20, gun: 'kaser' } }, null); const bad = []; let n = 0;
    for (let ix = 0; ix < 9; ix++) for (let iy = 0; iy < 6; iy++) for (const d of [3, 6]) { const x = q.x + q.w * (ix / 8 * 1.4 - .2), y = q.y + q.h * (iy / 5 * 2.4 - .6); reset({ a: { name: 'سعيد', hp: 80, sh: 20, gun: 'kaser' } }, null); const L = [mk('a', x, Math.max(y, 6), d)]; step(L, 40); n++; const R = rects()[0]; if (R && inter({ x: R.x, y: R.y, w: R.w, h: R.h }, q, 0)) bad.push(`${Math.round(x)},${Math.round(y)}@${d}`); const is = issues(L).filter(t => /banner|بانر/.test(t)); if (is.length) bad.push(...is); }
    res.n = n; res.bad = bad; reset(); return res;
  }, { w, h });
  ok(r.cases.every(c => c[1] === 'سليم'), `${tag} بانر الإحماء: ${r.cases.map(c => `${c[0]} ${c[1]} [${c[2]},${c[3]} ${c[4]}x${c[5]}]`).join(' | ')}`);
  ok(r.anim === 'none' && r.op === 1 && r.tr === '1s' && r.calm === '0s', `${tag} من غير animation (${r.anim})، ظاهر ثابت (${r.op})، والشريط ${r.tr} خطي وفي «وميض أقل» ${r.calm}`);
  ok(r.fs[0] >= 17 && r.fs[0] <= 23 && r.fs[1] >= 12 && r.fs[1] <= 14 && /Lalezar/.test(r.fam), `${tag} سطر العدّ ${r.fs[0]}px Lalezar وتحته ${r.fs[1]}px`);
  ok(!r.bad.length, `${tag} ${r.n} مكان لراس خصم تحت البانر: الشارة بتتزحزح ومابتركبش عليه ${r.bad.slice(0, 4).join('، ')}`);
  if (w === 568 || w === 844) { await page(() => { const b = document.getElementById('banner'); b.className = 'stay warm'; b.textContent = 'إحماء: بص حواليك · 14\nاتعرّف على 3 من 7'; b.style.setProperty('--wp', .7); }); await p.waitForTimeout(1200); await shot('warm_banner_' + tag); }
  await page(() => { const b = document.getElementById('banner'); b.className = ''; b.textContent = ''; });
}
// كل دوال الواجهة بتشتغل بحقول ناقصة (undefined) من غير error
{
  const r = await page(() => { try { __combat.hit(); __combat.hit({}); __combat.vitals(); __combat.kill(); __combat.kill({}); __combat.streak(); __combat.feed(); __combat.feed({}); __combat.death(); __combat.death({ hits: [{ part: 'nope', dmg: 'x' }, null], hd: 'x' }); __combat.alive(); __combat.reset(); return ''; } catch (e) { return e.message; } });
  ok(!r, 'combat بحقول ناقصة أو غلط من غير error ' + r);
}
// كارت الوقعة والبانر في كل المقاسات: جوه الشاشة وبعيدين عن الزراير
for (const [w, h] of SIZES) {
  await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(150);
  const r = await page(() => {
    __combat.kill({ w: 'kaser', name: 'اسم طويل جدًا للاعب', dist: 120, zone: 'head', medals: ['head', 'far', 'last', 'noscope'], streak: 5 }); __combat.death({ by: 'اسم طويل جدًا للاعب', w: 'gabbar', dist: 120, left: 100, hits: [{ part: 'head', dmg: 99 }, { part: 'armL', dmg: 10 }, { part: 'belly', dmg: 30 }], hd: 10, facing: null, wait: 4000 });
    const o = [], B = blockers().filter(k => ['pill', 'feed'].includes(k.id)), q = s => document.querySelector(s).getBoundingClientRect(), box = r => ({ x: r.left, y: r.top, w: r.width, h: r.height });
    for (const [n, s] of [['كارت الوقعة', '.dc-in'], ['بانر القتل', '.kb-main'], ['ميداليات', '.kb-m']]) { const r = box(q(s)); if (r.x < 0 || r.y < 0 || r.x + r.w > innerWidth || r.y + r.h > innerHeight) o.push(n + ' برّه الشاشة'); if (n !== 'ميداليات') for (const k of B) if (inter(r, k)) o.push(`${n} على ${k.id}`); }
    const cx = innerWidth / 2, cy = innerHeight / 2; const kb = box(q('.kb-m')), kr = box(q('.kb-main'));
    for (const r of [kb, kr]) if (Math.hypot(Math.max(r.x - cx, cx - r.x - r.w, 0), Math.max(r.y - cy, cy - r.y - r.h, 0)) < 28) o.push('بانر القتل على العلامة');
    const st = document.getElementById('streak'); st.hidden = false; st.textContent = '5 سلسلة · درع'; const sr = box(st.getBoundingClientRect()); for (const k of blockers()) if (k.id !== 'streak' && inter(sr, k)) o.push('السلسلة على ' + k.id);
    __combat.streak(0); __combat.alive(); return o;
  });
  ok(!r.length, `${w}x${h} كارت الوقعة والبانر والسلسلة: ${r.join('، ') || 'جوه الشاشة وبعيد عن الزراير والعلامة'}`);
}
// رقم الدم وشريط الدرع ورسمة الجسم مع باقي الـHUD، بنوتش
for (const [w, h] of SIZES) {
  await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(100);
  const r = await page(() => { const o = [], L = document.getElementById('life').getBoundingClientRect(), f = document.getElementById('bodyfig').getBoundingClientRect(); for (const k of blockers()) if (k.id !== 'life' && inter({ x: L.left, y: L.top, w: L.width, h: L.height }, k, 4)) o.push('الدم على ' + k.id); if (f.width && (f.left < 0 || f.bottom > innerHeight || f.left < innerWidth * .7 && f.right > innerWidth * .3 && f.top < innerHeight * .7)) o.push('رسمة الجسم في النص أو برّه الشاشة'); return o; });
  ok(!r.length, `${w}x${h} لوحة الدم والدرع: ${r.join('، ') || 'سليمة'}`);
}
ok(errs.length === 0, 'مفيش pageerror ' + errs.join(' | '));
await b.close(); process.exit(bad ? 1 : 0);
