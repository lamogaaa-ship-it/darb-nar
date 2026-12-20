// بطاقة الخصم وواجهة الإصابة والقتل والوقعة (بالعرض). بيشغّل js/ui/cards.js وjs/ui/combat.js في الصفحة بقيَم مصنوعة:
// لاعب واحد واتنين وتلاتة، قريب وبعيد وعلى الطرف، دم بينقص، وقع، رجع، آخر مكان، وحقول ناقصة.
// مايحتاجش سطور الربط في main.js. الكاميرا وهمية والصوت مكتوم. OUT=مجلد لقطات. KIND=webkit بيشغّله على WebKit (محاكاة Safari).
import { open } from './lib.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8080', out = process.env.OUT; let bad = 0;
const ok = (cond, msg) => { if (!cond) bad++; console.log(cond ? 'OK  ' : 'FAIL', msg); return cond; };
const SIZES = [[568, 320], [844, 390], [932, 430]];
const { b, c } = await open(process.env.KIND || 'chromium', { w: 568, h: 320 }), p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun);
await p.evaluate(async () => {
  // نوقّف لفّة اللعبة الأصلية عشان ماتخبطش، ونفتح الـHUD بالزراير الحقيقية
  window.__hold = true; document.body.dataset.screen = 'hud'; document.body.dataset.mode = 'duel';
  const { cards } = await import('/js/ui/cards.js'), { combat } = await import('/js/ui/combat.js'); window.__cards = cards; window.__combat = combat;
  const W = () => innerWidth, H = () => innerHeight;
  // لاعب مصنوع: الراس في (hx,hy) والمسافة dist، ورسم الراس بنفس نسبة اللعبة تقريبًا
  window.mk = (id, hx, hy, dist, o = {}) => ({ id, key: id, status: o.ally ? 'ally' : 'enemy', conf: 1, dist, age: o.age || 0, lost: !!o.lost, fade: o.fade ?? 1, mask: null, pts: { head: { x: hx, y: hy, r: Math.max(5, 34 / dist * H() / 390), v: 1 } } });
  window.P = {}; window.T = 1000; window.step = (list, n = 40) => { for (let i = 0; i < n; i++) { window.T += 16; cards.update(list, id => window.P[id], window.T); } };
  window.rects = () => [...document.querySelectorAll('.pc')].filter(e => e.style.display !== 'none').map(e => { const r = e.getBoundingClientRect(); return { id: e.querySelector('.pc-n').textContent, x: r.left, y: r.top, w: r.width, h: r.height, op: +e.style.opacity, fs: parseFloat(getComputedStyle(e.querySelector('.pc-n')).fontSize) * (r.width / 112) }; });
  // الزراير والعلامة: كل اللي البطاقة ماتغطّهوش
  window.blockers = () => ['fire', 'aim', 'rel', 'swp', 'med', 'frag', 'smk', 'quit', 'life', 'mid', 'score'].map(i => { const r = document.getElementById(i).getBoundingClientRect(); return { id: i, x: r.left, y: r.top, w: r.width, h: r.height }; }).filter(r => r.w);
  window.inter = (a, b, g = 0) => a.x < b.x + b.w + g && b.x < a.x + a.w + g && a.y < b.y + b.h + g && b.y < a.y + a.h + g;
  // مشكلات التخطيط للّقطة الحالية: برّه الشاشة، فوق زرار أو العلامة، أو فوق بطاقة تانية
  window.issues = () => {
    const R = window.rects(), B = window.blockers(), o = [], cx = W() / 2, cy = H() / 2, cs = getComputedStyle(document.documentElement), v = n => parseFloat(cs.getPropertyValue(n)) || 0;
    for (const a of R) {
      if (a.x < v('--l') - .5 || a.y < -.5 || a.x + a.w > W() - v('--r') + .5 || a.y + a.h > H() + .5) o.push(a.id + ' برّه الشاشة');
      for (const k of B) if (window.inter(a, k)) o.push(`${a.id} على ${k.id}`);
      if (Math.hypot(Math.max(a.x - cx, cx - a.x - a.w, 0), Math.max(a.y - cy, cy - a.y - a.h, 0)) < 28) o.push(a.id + ' على العلامة');
      if (a.fs < 10.5) o.push(`${a.id} الخط ${a.fs.toFixed(1)}px أصغر من المقروء`);
    }
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) if (window.inter(R[i], R[j])) o.push(`${R[i].id}×${R[j].id} راكبين`);
    return o;
  };
  // خلفية للّقطات: عرايس رمادية تحت الرؤوس
  window.backdrop = list => {
    document.getElementById('bd')?.remove(); const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.id = 'bd'; cv.width = W(); cv.height = H(); cv.style.cssText = 'position:fixed;inset:0;z-index:-1'; document.getElementById('stage').append(cv);
    x.fillStyle = '#b9c4c9'; x.fillRect(0, 0, W(), H()); for (const e of list) { const h = e.pts.head, r = h.r; x.fillStyle = e.status === 'ally' ? '#3f6f4c' : '#2f5aa0'; x.beginPath(); x.arc(h.x, h.y, r, 0, 7); x.fill(); x.fillRect(h.x - r * 1.9, h.y + r * 1.3, r * 3.8, r * 6); x.fillStyle = '#272b36'; x.fillRect(h.x - r * 1.4, h.y + r * 7.3, r * 2.8, r * 6); }
  };
  document.getElementById('cam').style.display = 'none';
});
const page = (fn, ...a) => p.evaluate(fn, ...a);
const shot = async name => { if (out) await p.screenshot({ path: `${out}/${name}.png` }); };

for (const [w, h] of SIZES) {
  await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(150); const tag = `${w}x${h}`;
  const X = k => Math.round(w * k), Y = k => Math.round(h * k);
  // ---------- لاعب واحد: قريب وبعيد ومتوسط ----------
  for (const [nm, hx, hy, d] of [['قريب', .36, .34, 2.2], ['متوسط', .62, .4, 8], ['بعيد', .3, .45, 40]]) {
    const r = await page(({ hx, hy, d, X, Y }) => { window.__cards.clear(); window.P = { a: { name: 'سعيد', hp: 100, sh: 50, gun: 'kaser' } }; const L = [mk('a', X, Y, d)]; step(L); return { is: issues(), n: document.querySelectorAll('.pc').length, rc: rects() }; }, { hx, hy, d, X: X(hx), Y: Y(hy) });
    ok(!r.is.length && r.n === 1, `${tag} لاعب ${nm} (${d}م): ${r.is.join('، ') || 'جوه الشاشة، بعيد عن الزراير والعلامة، خطه مقروء'}`);
  }
  // الحجم مع المسافة: القريب أكبر من البعيد، وبينهم حد أدنى وحد أقصى
  const sc = await page(({ x, y }) => { const o = []; for (const d of [1.5, 4, 10, 25, 80]) { window.__cards.clear(); window.P = { a: { name: 'س', hp: 100 } }; step([mk('a', x, y, d)], 60); o.push(+(rects()[0].w / 112).toFixed(2)); } return o; }, { x: X(.6), y: Y(.5) });
  ok(sc[0] > sc[2] && sc[2] >= sc.at(-1) && Math.min(...sc) >= .85 && Math.max(...sc) <= 1.31, `${tag} المقياس مع المسافة ${sc.join(' / ')} (بين .86 و1.3)`);
  // ---------- على الأطراف ----------
  for (const [nm, hx, hy] of [['شمال', 6, .5], ['يمين', w - 4, .5], ['فوق', .6, 8], ['ركن شمال فوق', 5, 5]]) {
    const r = await page(({ x, y }) => { window.__cards.clear(); window.P = { a: { name: 'منى', hp: 80 } }; step([mk('a', x, y, 5)]); return issues(); }, { x: hx > 1 ? hx : X(hx), y: hy > 1 ? hy : Y(hy) });
    ok(!r.length, `${tag} على الطرف (${nm}): ${r.join('، ') || 'جوه الشاشة'}`);
  }
  // ---------- اتنين وتلاتة قريبين من بعض ----------
  for (const [nm, hs] of [['اتنين قريبين', [[.55, .38, 4], [.6, .4, 6]]], ['اتنين فوق بعض', [[.6, .4, 5], [.6, .42, 5]]], ['تلاتة', [[.5, .38, 3], [.58, .36, 4], [.66, .4, 6]]], ['تلاتة متلاصقين', [[.6, .4, 5], [.605, .4, 5], [.61, .41, 5]]]]) {
    const r = await page(({ hs, w, h }) => { window.__cards.clear(); window.P = {}; const L = hs.map(([x, y, d], i) => { window.P['p' + i] = { name: ['سعيد', 'منى', 'كريم'][i], hp: 100 - i * 20, sh: i ? 0 : 50, gun: ['kaser', 'hoga', 'saqr'][i], ally: i === 1 }; return mk('p' + i, x * w, y * h, d, { ally: i === 1 }); }); step(L, 60); return { is: issues(), n: rects().length }; }, { hs, w, h });
    ok(!r.is.length && r.n === hs.length, `${tag} ${nm}: ${r.is.join('، ') || 'مفيش ركوب ولا تغطية'}`);
  }
  {
    await page(({ w, h }) => { window.__cards.clear(); window.P = { p0: { name: 'سعيد', hp: 100, sh: 50, gun: 'kaser' }, p1: { name: 'منى', hp: 70, sh: 0, gun: 'hoga', ally: true }, p2: { name: 'كريم', hp: 25, sh: 0, gun: 'saqr' }, p3: { name: 'نور', hp: 60, down: window.T + 3000, gun: 'ladgha' } }; const L = [mk('p0', w * .38, h * .38, 3), mk('p1', w * .6, h * .36, 6, { ally: true }), mk('p2', w * .72, h * .46, 14), mk('p3', w * .22, h * .45, 9)]; step(L, 60); backdrop(L); }, { w, h }); await shot('cards_' + tag);
  }
}

// ---------- الدم بينقص: الجزء المفقود ينوّر لحظة وبعدين يختفي ----------
{
  await p.setViewportSize({ width: 844, height: 390 });
  await page(() => { window.__cards.clear(); window.P = { a: { name: 'سعيد', hp: 100, sh: 0, gun: 'kaser' } }; window.L = [mk('a', 520, 150, 6)]; step(L, 20); });
  const r0 = await page(() => ({ f: document.querySelector('.pc .f').style.transform, g: document.querySelector('.pc .g').getAnimations().length }));
  await page(() => { P.a.hp = 60; step(L, 3); });
  const r1 = await page(() => { const g = document.querySelector('.pc .g'); return { f: document.querySelector('.pc .f').style.transform, an: g.getAnimations().length, clip: g.style.clipPath }; });
  ok(r0.f === 'scaleX(1)' && r0.g === 0, 'الدم 100: الشريط كامل ومفيش وميض');
  ok(r1.f === 'scaleX(0.6)' && r1.an === 1 && /inset\(0(px)? 60% 0(px)? 0%\)/.test(r1.clip), `الدم نزل لـ60: الشريط .6 والجزء المفقود بينوّر (${r1.clip})`);
  await shot('hp_drop'); await p.waitForTimeout(1000);
  ok(await page(() => document.querySelector('.pc .g').getAnimations().length === 0 && getComputedStyle(document.querySelector('.pc .g')).opacity === '0'), 'الوميض اختفى بعد ثانية');
  await page(() => { P.a.hp = 20; step(L, 3); });
  ok(await page(() => document.querySelector('.pc').classList.contains('lo')), 'أقل من 30: لون الخطر');
  await page(() => { P.a.sh = 50; step(L, 3); }); ok(await page(() => document.querySelector('.pc').classList.contains('hs')), 'الدرع باين لما sh > 0');
  await page(() => { P.a.sh = 0; step(L, 3); }); await p.waitForTimeout(100); await page(() => step(L, 50)); ok(await page(() => !document.querySelector('.pc').classList.contains('hs')), 'الدرع يتشال لما sh = 0');
}
// ---------- بهتان وآخر مكان ----------
{
  await page(() => { window.__cards.clear(); window.P = { a: { name: 'سعيد', hp: 100 } }; window.L = [mk('a', 520, 150, 6, { fade: .5 })]; step(L, 30); });
  ok(await page(() => Math.abs(rects()[0].op - .5) < .03), 'الشفافية من fade (0.5)');
  await page(() => { L[0] = mk('a', 520, 150, 6, { lost: true, fade: 0, age: 500 }); step(L, 3); });
  const m = await page(() => { const pm = document.querySelector('.pm'); return { card: rects().length, pm: pm && pm.style.display !== 'none', op: pm && +pm.style.opacity, txt: pm?.textContent }; });
  ok(m.card === 0 && m.pm && m.op > .3 && m.txt === 'آخر مكان', `lost: البطاقة اختفت وعلامة «آخر مكان» باينة (${m.op})`); await shot('lost');
  await page(() => { L[0] = mk('a', 520, 150, 6, { lost: true, fade: 0, age: 2100 }); step(L, 3); });
  ok(await page(() => document.querySelector('.pm').style.display === 'none'), 'العلامة اختفت بعد ثانيتين');
  await page(() => { L[0] = mk('a', 520, 150, 6); step(L, 3); }); ok(await page(() => rects().length === 1), 'رجع ظاهر: البطاقة رجعت');
}
// ---------- وقع ورجع ----------
{
  await page(() => { window.__cards.clear(); window.T = 5000; window.P = { a: { name: 'سعيد', hp: 0, gun: 'kaser', down: 8000 } }; window.L = [mk('a', 520, 150, 6)]; step(L, 5); });
  const d0 = await page(() => ({ dn: document.querySelector('.pc').classList.contains('dn'), n: document.querySelector('.dnn').textContent, r: +document.querySelector('.pc .a').style.strokeDashoffset, lab: document.querySelector('.pc-dn b').textContent }));
  await page(() => step(L, 100)); // 1.6 ثانية
  const d1 = await page(() => ({ n: document.querySelector('.dnn').textContent, r: +document.querySelector('.pc .a').style.strokeDashoffset }));
  ok(d0.dn && d0.lab === 'وقع' && d0.n === '3', `وقع: «وقع» ودايرة عدّ ${d0.n}`); ok(d1.r > d0.r && +d1.n < +d0.n, `الدايرة بتتملي والعدّ بينزل (${d0.r}% → ${d1.r}%، ${d0.n} → ${d1.n})`); await shot('down');
  await page(() => { P.a = { name: 'سعيد', hp: 100, sh: 50, gun: 'kaser', back: T + 2000 }; step(L, 3); });
  ok(await page(() => { const e = document.querySelector('.pc'); return !e.classList.contains('dn') && e.classList.contains('bk') && getComputedStyle(e.querySelector('.pc-bk')).display !== 'none'; }), 'رجع: علامة الدرع ظاهرة ومفيش «وقع»'); await shot('back');
  await page(() => step(L, 140)); ok(await page(() => !document.querySelector('.pc').classList.contains('bk')), 'علامة الدرع اختفت بعد ثانيتين');
}
// ---------- حقول ناقصة، نص خبيث، ولاعب مش في الغرفة ----------
{
  const r = await page(() => { window.__cards.clear(); window.P = { a: {}, b: { name: '<img src=x onerror="window.__x=1">سعيد', hp: undefined }, c: undefined }; const L = [mk('a', 300, 150, 5), mk('b', 500, 150, 5), mk('c', 600, 150, 5)]; let err = ''; try { step(L, 20); } catch (e) { err = e.message; } return { err, n: document.querySelectorAll('.pc').length, img: document.querySelectorAll('.pc img').length, x: window.__x, name: [...document.querySelectorAll('.pc-n')].map(e => e.textContent) }; });
  ok(!r.err && r.n === 2, `حقول ناقصة بتشتغل من غير error (${r.err || r.n + ' بطاقة'}) وlاعب مش في الغرفة مالوش بطاقة`);
  ok(r.img === 0 && r.x === undefined && r.name[1].includes('<img'), 'اسم اللاعب textContent: مفيش HTML بيتنفّذ');
  await page(() => { window.__cards.clear(); }); ok(await page(() => !document.querySelector('.pc') && !document.querySelector('.pm')), 'cards.clear() بيشيل كل البطاقات');
}
// ---------- مفيش layout كل فريم: transform وopacity بس ----------
{
  const r = await page(async () => {
    window.__cards.clear(); window.P = { a: { name: 'سعيد', hp: 100, sh: 50, gun: 'kaser' }, b: { name: 'منى', hp: 60, gun: 'hoga', ally: true } }; const mkL = t => [mk('a', 300 + Math.sin(t / 300) * 90, 150, 5 + Math.sin(t / 700)), mk('b', 560, 160 + Math.cos(t / 400) * 30, 9, { ally: true })];
    step(mkL(0), 40); const root = document.getElementById('cards'), bad = []; let n = 0;
    const mo = new MutationObserver(ms => { for (const m of ms) { n++; if (m.type !== 'attributes' || m.attributeName !== 'style') bad.push(m.type + ':' + (m.attributeName || '')); else { const s = m.target.getAttribute('style') || ''; for (const prop of s.split(';').map(x => x.split(':')[0].trim()).filter(Boolean)) if (!['transform', 'opacity', 'display', 'z-index'].includes(prop)) bad.push('css:' + prop); } } });
    mo.observe(root, { subtree: true, attributes: true, childList: true, characterData: true });
    for (let i = 0; i < 90; i++) { window.T += 16; __cards.update(mkL(i * 16), id => P[id], T); } await new Promise(r => setTimeout(r)); mo.disconnect(); return { n, bad: [...new Set(bad)] };
  });
  ok(r.n > 0 && !r.bad.length, `90 فريم حركة: ${r.n} تغيير، كلها transform/opacity، مفيش DOM جديد ${r.bad.join('،')}`);
  const ms = await page(() => { window.P = { a: { name: 'سعيد', hp: 100, sh: 50, gun: 'kaser' } }; const t0 = performance.now(), L = [mk('a', 300, 150, 5), mk('a2', 500, 150, 5), mk('a3', 400, 200, 7)]; window.P.a2 = P.a; window.P.a3 = P.a; for (let i = 0; i < 600; i++) { window.T += 16; __cards.update(L, id => P[id], T); } return (performance.now() - t0) / 600; });
  ok(ms < 1, `تكلفة update لـ3 بطاقات: ${ms.toFixed(3)}ms للفريم (الهدف أقل من 1ms)`);
}
// ---------- واجهة الإصابة والقتل والوقعة ----------
{
  await page(() => { window.__cards.clear(); document.getElementById('bd')?.remove(); });
  // رسمة الجسم والدرع
  await page(() => { __combat.reset(); __combat.vitals({ sh: 50 }); __combat.hit({ zone: 'head', part: 'head' }); });
  const f = await page(() => ({ an: document.querySelector('#bodyfig [data-p=head]').getAnimations().length, other: document.querySelector('#bodyfig [data-p=legL]').getAnimations().length, sh: document.getElementById('shbar').style.transform, on: document.getElementById('shield').classList.contains('on') }));
  ok(f.an === 1 && f.other === 0, 'رسمة الجسم: الراس بس بتنوّر'); ok(f.sh === 'scaleX(1)' && f.on, 'شريط الدرع مليان على 50');
  await page(() => { __combat.hit({ zone: 'limb' }); __combat.hit({ zone: 'body', shield: true }); }); ok(await page(() => ['armL', 'armR', 'legL', 'legR', 'chest', 'belly'].every(k => document.querySelector(`#bodyfig [data-p=${k}]`).getAnimations().length === 1)), 'zone من غير part: المنطقة كلها بتنوّر');
  await page(() => __combat.vitals({ sh: 100 })); ok(await page(() => document.getElementById('shbar').style.transform === 'scaleX(1)'), 'درع 100 بعد سلسلة 5 بيملا الشريط');
  await page(() => __combat.vitals({ sh: 25 })); ok(await page(() => document.getElementById('shbar').style.transform === 'scaleX(0.5)'), 'درع 25 نص الشريط');
  // بانر القتل والميداليات
  await page(() => { document.getElementById('hp').textContent = '73'; __combat.kill({ w: 'saqr', name: 'سعيد', dist: 31.6, zone: 'head', medals: ['head', 'far', 'streak'], streak: 3 }); __combat.streak(3); __combat.feed({ from: 'me', to: 'x', w: 'saqr', zone: 'head', fromName: 'أنا', toName: 'سعيد', me: 'me' }); __combat.feed({ from: 'y', to: 'me', w: 'hoga', fromName: 'منى', toName: 'أنا', me: 'me' }); });
  await p.waitForTimeout(500);
  const k = await page(() => ({ t: document.querySelector('.kb-t').textContent, d: document.querySelector('.kb-d').textContent, m: [...document.querySelectorAll('.md')].map(e => e.textContent), s: document.getElementById('streak').textContent, sh: !document.getElementById('streak').hidden, feed: [...document.querySelectorAll('#feed li')].map(e => e.className), icon: document.querySelector('#kb .gi use').getAttribute('href'), op: +getComputedStyle(document.getElementById('kb')).opacity }));
  ok(k.t === 'وقّعت سعيد' && k.d === '32 م' && k.m.join('|') === 'في الراس|من بعيد|سلسلة 3' && k.icon === '#gi-saqr' && k.op > .5, `بانر القتل: ${k.t} · ${k.d} · ${k.m.join('، ')}`);
  ok(k.sh && /3/.test(k.s) && k.feed[0].includes('mine') && k.feed[1].includes('died'), `عدّاد السلسلة (${k.s}) وقايمة القتل (${k.feed.join(' / ')})`); await shot('kill');
  await page(() => __combat.streak(7)); ok(await page(() => document.getElementById('streak').textContent.includes('غارة')), 'سلسلة 7: «غارة»');
  await page(() => __combat.streak(0)); ok(await page(() => document.getElementById('streak').hidden), 'السلسلة ترجع صفر: العدّاد يتخفي');
  // رقم الدم مقروء على خلفية
  const lb = await page(() => { const cs = getComputedStyle(document.getElementById('life')); return { bg: cs.backgroundColor, fs: parseFloat(getComputedStyle(document.getElementById('hp')).fontSize) }; });
  ok(/rgba?\(23, 18, 14/.test(lb.bg) && lb.fs >= 28, `رقم الدم بخلفية غامقة (${lb.bg}) وخط ${lb.fs}px`);
  // كارت الوقعة
  await page(() => __combat.death({ by: 'كريم', w: 'saqr', dist: 41.3, left: 34, hits: [{ part: 'chest', dmg: 75 }, { part: 'legR', dmg: 23 }], hd: 140, facing: 90, wait: 3600, zone: 'body' }));
  const d = await page(() => { const q = s => document.querySelector(s); const r = q('.dc-in').getBoundingClientRect(), cs = getComputedStyle(document.documentElement); return { n: q('.dc-n').textContent, w: q('.dc-w').textContent, l: q('.dc-l').textContent, cnt: q('.dc-r b').textContent, ar: q('.dc-c .ar').getAttribute('style'), chest: +q('.dc-f [data-p=chest]').style.fillOpacity, leg: +q('.dc-f [data-p=legR]').style.fillOpacity, head: q('.dc-f [data-p=head]').style.fill, r: { x: r.left, y: r.top, w: r.width, h: r.height }, vw: innerWidth, vh: innerHeight, hid: q('#dc').hidden, feedOp: getComputedStyle(q('#feed')).opacity }; });
  ok(!d.hid && d.n === 'كريم' && /صقر/.test(d.w) && /41 م/.test(d.w) && d.l === 'كان فاضله 34 دم', `كارت الوقعة: ${d.n} · ${d.w} · ${d.l}`);
  ok(d.chest > d.leg && d.chest <= 1 && d.head === '', `أماكن الإصابات بقد الضرر (صدر ${d.chest.toFixed(2)} > رجل ${d.leg.toFixed(2)}، الراس ساده)`);
  ok(/rotate\(50deg\)/.test(d.ar), `سهم الاتجاه بالنسبة لقدّامك (140−90 = 50°): ${d.ar}`); ok(d.cnt === '4' || d.cnt === '3', `عدّاد الرجوع ${d.cnt}`);
  ok(d.r.x >= 0 && d.r.y >= 0 && d.r.x + d.r.w <= d.vw && d.r.y + d.r.h <= d.vh, `الكارت جوه الشاشة (${Math.round(d.r.w)}x${Math.round(d.r.h)})`);
  await shot('death');
  await page(() => __combat.death({ by: 'منى', w: 'frag', dist: 3, hits: [], wait: 0 }));
  ok(await page(() => !document.querySelector('.dc-c') && document.querySelector('.dc-r').hidden && /قنبلة/.test(document.querySelector('.dc-w').textContent)), 'من غير hd: مفيش سهم. ومن غير wait: مفيش عدّاد. والقنبلة بتتسمّى');
  await page(() => __combat.alive()); ok(await page(() => document.getElementById('dc').hidden && !document.getElementById('hud').classList.contains('dead')), 'الرجوع بيقفل كارت الوقعة');
  await page(() => { __combat.reset(); });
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
    const o = [], B = blockers().filter(k => !['life', 'mid', 'score'].includes(k.id)), q = s => document.querySelector(s).getBoundingClientRect(), box = r => ({ x: r.left, y: r.top, w: r.width, h: r.height });
    for (const [n, s] of [['كارت الوقعة', '.dc-in'], ['بانر القتل', '.kb-main'], ['ميداليات', '.kb-m']]) { const r = box(q(s)); if (r.x < 0 || r.y < 0 || r.x + r.w > innerWidth || r.y + r.h > innerHeight) o.push(n + ' برّه الشاشة'); if (n !== 'ميداليات') for (const k of B) if (inter(r, k)) o.push(`${n} على ${k.id}`); }
    const life = box(document.getElementById('life').getBoundingClientRect()), dc = box(q('.dc-in')); if (inter(dc, life)) o.push('كارت الوقعة على الدم'); const cx = innerWidth / 2, cy = innerHeight / 2; const kb = box(q('.kb-m')), kr = box(q('.kb-main'));
    for (const r of [kb, kr]) if (Math.hypot(Math.max(r.x - cx, cx - r.x - r.w, 0), Math.max(r.y - cy, cy - r.y - r.h, 0)) < 28) o.push('بانر القتل على العلامة');
    const st = document.getElementById('streak'); st.hidden = false; st.textContent = '5 سلسلة · درع'; const sr = box(st.getBoundingClientRect()); for (const k of blockers()) if (inter(sr, k)) o.push('السلسلة على ' + k.id);
    __combat.streak(0); __combat.alive(); return o;
  });
  ok(!r.length, `${w}x${h} كارت الوقعة والبانر والسلسلة: ${r.join('، ') || 'جوه الشاشة وبعيد عن الزراير والعلامة'}`);
}
// رقم الدم وشريط الدرع ورسمة الجسم مع باقي الـHUD، بنوتش
for (const [w, h] of SIZES) {
  await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(100);
  const r = await page(() => { const o = [], L = document.getElementById('life').getBoundingClientRect(), f = document.getElementById('bodyfig').getBoundingClientRect(); for (const k of blockers()) if (k.id !== 'life' && inter({ x: L.left, y: L.top, w: L.width, h: L.height }, k, 4)) o.push('الدم على ' + k.id); if (f.left < L.left || f.right > L.right || f.top < L.top || f.bottom > L.bottom) o.push('رسمة الجسم خارج لوحة الدم'); const cx = innerWidth / 2, cy = innerHeight / 2; if (L.top < cy + 28) o.push('لوحة الدم على العلامة'); return o; });
  ok(!r.length, `${w}x${h} لوحة الدم والدرع: ${r.join('، ') || 'سليمة'}`);
}
ok(errs.length === 0, 'مفيش pageerror ' + errs.join(' | '));
await b.close(); process.exit(bad ? 1 : 0);
