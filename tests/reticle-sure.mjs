// علامة العين السريعة (EYE2.fast، مسار التصويب): «شايف شخص» (sure-seen) و«هتتحسب» (sure-count) على #cross. Chromium بكاميرا وهمية، محاكاة مش موبايل.
// أ) من غير متصفح (دوم مزيّف): التحديد غير متماثل (الإطفاء فوري في نفس النداء، والإشعال 340/680 مللي)، تبديل عشوائي سريع مايعدّيش 3 إشعالات في الثانية (2 في calm)،
//    المعروض مايعلاش أبدًا عن اللي العين قالته في آخر نداء، reticle.shown() = { sure, at }، وقيمة بايظة أو من غير sure مابتلمسش أي class.
// ب) متصفح (568×320 و844×390): الحالات التلاتة ليها computed style مختلف فعلًا (الفرق بالشكل: مقطّعة قصاد مصمتة قصاد مفيش، مش باللون) وبكسلات الشاشة تختلف بعد تحويلها لرمادي،
//    وبتتقري في أقل من 150 مللي، ومش بتغطي الهدف (حلقة فاضية ≤ 1% من الشاشة)، وبتحترم setStyle ولون العدو والزميل وcalm والسكوب، والمفاتيح مقفولة (من غير a.sure) = computed style
//    للعلامة زي لقطة النهارده بالحرف (tests/reticle-sure.base.json، اتسجّلت من ddc265d قبل التعديل: BASE=write node tests/reticle-sure.mjs <رابط نسخة قبل>).
// ج) HOLD=1 (أو HOLD_ONLY=1 للحالة دي لوحدها): العقد على الشاشة مع EYE2.hold (مسار هـ). وضع «اختبار الكشف» بعروسة مرسومة، العين السريعة والموديلات الحقيقية (محاكاة على الماك)، وكاشف بطيء: نتيجة كل 250 مللي، و40 ضغطة في أوقات عشوائية ببذرة ثابتة.
//    لكل ضغطة: class الـ#cross لحظتها (قبل fired) وقرار honor. الشرط: صفر ضغطة فيها sure-count ومفيش honor صرفت الوعد. ورشّة 10 × 100 مللي: sure-count تبان قبل الأولى بس. بيتخطّى لو الكود مفيهوش hold/honor
// node tests/reticle-sure.mjs [url]     NODE_ONLY=1 (الجزء أ بس)   OUT=فولدر (لقطات الحالات التلاتة)   BASE=write (يكتب لقطة المفاتيح المقفولة)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const HOLD_ONLY = process.env.HOLD_ONLY === '1', bad = [], fail = m => bad.push(m), ok = (c, m) => { if (!c) fail(m); }, res = {};
const BASE_FILE = fileURLToPath(new URL('./reticle-sure.base.json', import.meta.url));

// ---------- أ) المنطق من غير متصفح ----------
if (!HOLD_ONLY) try {
  const ops = [], cl = new Set(), tag = { textContent: '' }, calmSet = new Set();
  const cross = { dataset: {}, style: { props: {}, setProperty(k, v) { this.props[k] = v; }, removeProperty(k) { delete this.props[k]; } }, classList: { add: k => { cl.add(k); ops.push(['+', k]); }, remove: k => { cl.delete(k); ops.push(['-', k]); }, contains: k => cl.has(k), toggle() { } }, querySelectorAll: () => [], querySelector: () => null };
  globalThis.document = { getElementById: id => id === 'cross' ? cross : id === 'tag' ? tag : null, body: { classList: { contains: k => calmSet.has(k) } } };
  const { reticle } = await import('../js/ui/reticle.js'), R = { '': 0, seen: 1, count: 2 }, rank = s => R[s ?? ''];
  const sure = (s, now) => reticle.aim({ state: 'person', sure: s }, { now }), none = now => reticle.aim(null, { now }), shown = () => reticle.shown();
  // 1) الإطفاء فوري في نفس النداء، من كل حالة
  let T0 = 1e6;
  for (const [from, to] of [['seen', null], ['count', null], ['count', 'seen']]) {
    T0 += 1e6; none(T0 - 5000); sure(from, T0 - 4000); ok(shown().sure === from, `أ1: ماوصلتش لـ${from}`); const before = shown().at;
    if (to) sure(to, T0); else none(T0);
    ok(shown().sure === to, `أ1: ${from} ← ${to ?? 'لا حاجة'} ماطفتش في نفس النداء (المعروض ${shown().sure})`); ok(shown().at === T0 && before < T0, 'أ1: shown().at ماتحدّثش'); const sc = [...cl].filter(k => /^sure-/.test(k)); ok(to ? sc.length === 1 && sc[0] === 'sure-' + to : sc.length === 0, `أ1: classes غلط بعد الإطفاء (${sc})`);
  }
  // 2) الإشعال متحدّد: 340، وبعده يعدّي
  none(2e7); sure('seen', 2e7 + 1000); sure('count', 2e7 + 1100); ok(shown().sure === 'seen', 'أ2: count طلعت بعد 100 مللي من seen (المفروض متحدّدة 340)');
  sure('count', 2e7 + 1339); ok(shown().sure === 'seen', 'أ2: count طلعت عند 339'); sure('count', 2e7 + 1340); ok(shown().sure === 'count', 'أ2: count ماطلعتش عند 340');
  // 3) calm = 680
  calmSet.add('calm'); none(3e7); sure('seen', 3e7 + 1000); sure('count', 3e7 + 1679); ok(shown().sure === 'seen', 'أ3: calm: count طلعت عند 679'); sure('count', 3e7 + 1680); ok(shown().sure === 'count', 'أ3: calm: count ماطلعتش عند 680'); calmSet.delete('calm');
  // 4) تبديل عشوائي سريع: إشعالات ≤ 3 في أي ثانية (≤ 2 في calm)، والمعروض مايعلاش عن اللي العين قالته. 4 بذور × عادي وcalm
  const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let TT = 4e7;   // الزمن بيمشي لقدّام بين التشغيلات (الأحداث القديمة ماتحجبش الجديدة)
  for (const calm of [false, true]) for (const seed of [1, 7, 42, 2026]) {
    if (calm) calmSet.add('calm'); else calmSet.delete('calm'); const r = rng(seed), ups = []; let t = (TT += 1e7), prev = null, over = 0, hi = 0, flips = 0; none(t);
    for (let i = 0; i < 20000; i++) {
      t += 1 + Math.floor(r() * (r() < .3 ? 400 : 60)); const want = [null, 'seen', 'count'][Math.floor(r() * 3)]; sure(want, t); const s = shown().sure;
      if (rank(s) > rank(want)) over++; if (s !== prev) { flips++; if (rank(s) > rank(prev)) ups.push(t); prev = s; }
    }
    for (let i = 0, j = 0; i < ups.length; i++) { while (ups[i] - ups[j] >= 1000) j++; hi = Math.max(hi, i - j + 1); }
    ok(over === 0, `أ4: المعروض علا عن اللي العين قالته ${over} مرة (${calm ? 'calm' : 'عادي'} بذرة ${seed})`); ok(hi <= (calm ? 2 : 3), `أ4: ${hi} إشعالات في ثانية (${calm ? 'calm' : 'عادي'} بذرة ${seed})`);
    res[`rand_${calm ? 'calm' : 'normal'}_${seed}`] = { flips, ups: ups.length, maxUpsPerSec: hi };
  }
  calmSet.delete('calm');
  // 5) قيمة بايظة مابتلمسش class، ومن غير sure (المفاتيح مقفولة) مفيش أي sure- classes أبدًا
  none(TT += 1e7); const n = ops.length; const T5 = TT; reticle.aim({ state: 'person', sure: 'x' }, { now: T5 + 1000 }); reticle.aim({ state: 'person', sure: 'sure-count' }, { now: T5 + 2000 }); reticle.aim({ state: 'locked', who: { name: 'س' } }, { now: T5 + 3000 }); reticle.aim({ state: 'person' }, { now: T5 + 4000 });
  ok(!ops.slice(n).some(([, k]) => /^sure-/.test(k)), 'أ5: قيمة بايظة أو من غير sure لمست class'); ok(shown().sure === null, 'أ5: shown().sure مش null من غير sure'); ok(typeof shown().at === 'number', 'أ5: shown().at مش رقم');
  // 6) --rt بيتكتب وهي ظاهرة بس: من غير sure مفيش --rt أبدًا (الـDOM زي النهارده)، وبيتشال مع الإطفاء
  { const T6 = TT += 1e7; none(T6); ok(!('--rt' in cross.style.props), 'أ6: --rt موجودة من غير sure'); sure('seen', T6 + 1000); ok(cross.style.props['--rt'] === '2.5px', `أ6: --rt مش مكتوبة مع seen (${cross.style.props['--rt']})`); none(T6 + 1100); ok(!('--rt' in cross.style.props), 'أ6: --rt فضلت بعد الإطفاء'); }
  // 7) انتهاء الصلاحية: النتايج وقفت = الحلقة تنزل لوحدها بعد 450 مللي، ونتيجة جديدة بتجدّد (ساعة حقيقية)
  { const T7 = TT += 1e7, sleep = ms => new Promise(r => setTimeout(r, ms)); await sleep(520); none(T7); sure('count', T7 + 1000); ok(shown().sure === 'count', 'أ7: count ماطلعتش');
    for (let i = 0; i < 5; i++) { await sleep(200); sure('count', T7 + 1000 + (i + 1) * 200); } ok(shown().sure === 'count', 'أ7: النتايج بتيجي ومع كده الحلقة نزلت (التجديد مش شغّال)');
    await sleep(380); ok(shown().sure === 'count', 'أ7: نزلت قبل 450 مللي من آخر نتيجة'); await sleep(250); ok(shown().sure === null && ![...cl].some(k => /^sure-/.test(k)) && !('--rt' in cross.style.props), `أ7: النتايج وقفت والحلقة لسه ظاهرة (${shown().sure})`); ok(shown().at > 0, 'أ7: shown().at ماتحدّثش مع الانتهاء'); }
  // 8) fired(): أول طلقة بس. count ← seen فورًا، ومفيش count قبل 340 (680 calm) من الطلقة حتى لو aim بتقول count كل 50، ورشّة كل 100 مللي ثانيتين = ولا لحظة count
  for (const calm of [false, true]) {
    if (calm) calmSet.add('calm'); else calmSet.delete('calm'); const W = calm ? 680 : 340, T8 = TT += 1e7; none(T8); sure('count', T8 + 1000); ok(shown().sure === 'count', `أ8: count ماطلعتش (${calm})`);
    const ops0 = ops.length; reticle.fired(T8 + 2000); ok(shown().sure === 'seen' && shown().at === T8 + 2000 && shown().up === T8 + 2000, `أ8: fired ما نزّلتش count لـseen فورًا (${JSON.stringify(shown())})`);
    ok([...cl].filter(k => /^sure-/.test(k)).join() === 'sure-seen' && cross.style.props['--rt'] === '2.5px', `أ8: classes أو --rt بعد fired (${[...cl]}, ${cross.style.props['--rt']})`); ok(ops.length - ops0 === 2, 'أ8: fired لمست الـDOM أكتر من تبديل class');
    let early = 0; for (let t = T8 + 2050; t < T8 + 2000 + W; t += 50) { sure('count', t); if (shown().sure === 'count') early++; } ok(early === 0, `أ8: count طلعت قبل ${W} مللي من الطلقة (${early} مرة، calm ${calm})`);
    sure('count', T8 + 2000 + W - 1); ok(shown().sure === 'seen', `أ8: count طلعت عند ${W - 1}`); sure('count', T8 + 2000 + W); ok(shown().sure === 'count', `أ8: count ماطلعتش عند ${W} (الحافة: T − up ≥ ${W})`);
    // رشّة: fired كل 100 مللي ثانيتين، وaim بتقول count كل 50: ولا لحظة count (calm: برضه)
    reticle.fired(T8 + 5000); let cnt = 0; for (let t = T8 + 5000; t < T8 + 7000; t += 50) { if ((t - T8 - 5000) % 100 === 0 && t > T8 + 5000) reticle.fired(t); sure('count', t + 1); if (shown().sure === 'count') cnt++; } ok(cnt === 0, `أ8: رشّة: count ظهرت ${cnt} مرة (calm ${calm})`);
  }
  calmSet.delete('calm');
  // fired من غير sure معروضة: up بس، من غير لمس DOM، وبيمنع الطلوع 340 برضه
  { const T9 = TT += 1e7; none(T9); const o9 = ops.length; reticle.fired(T9 + 1000); ok(ops.length === o9 && shown().sure === null && shown().up === T9 + 1000, 'أ8: fired من غير sure لمست الـDOM أو ماحدّثتش up'); sure('count', T9 + 1100); ok(shown().sure === null, 'أ8: count طلعت بعد طلقة من غير وعد بـ100'); sure('count', T9 + 1340); ok(shown().sure === 'count', 'أ8: count ماطلعتش بعد 340 من طلقة من غير وعد');
    const T10 = TT += 1e7; none(T10); sure('seen', T10 + 1000); const o10 = ops.length; reticle.fired(T10 + 1100); ok(ops.length === o10 && shown().sure === 'seen' && shown().up === T10 + 1100 && shown().at === T10 + 1000, 'أ8: fired مع seen لازم تحدّث up بس'); }
  delete globalThis.document;
} catch (e) { fail(`أ: ${e.message}`); }

// ---------- ب) متصفح ----------
if (!process.env.NODE_ONLY && !HOLD_ONLY) {
  const { open } = await import('./lib.mjs'), url = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), out = process.env.OUT; if (out) mkdirSync(out, { recursive: true });
  const SIZES = [[568, 320], [844, 390]], snap = {}, writing = process.env.BASE === 'write'; let base = null; if (!writing) { try { base = JSON.parse(readFileSync(BASE_FILE, 'utf8')); } catch { fail('ب: tests/reticle-sure.base.json مش موجود'); } }
  for (const [W, H] of SIZES) {
    const key = `${W}x${H}`, { b, c } = await open('chromium', { w: W, h: H }); res[key] = {};
    try {
      const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', e => fail(`${key} page: ${e.message}`));
      await p.goto(`${url}/?debug`); await p.waitForFunction(() => window.__dn?.gun.gun); await p.evaluate(() => { document.documentElement.dataset.ring = '1'; });   /* الحلقات ورا html[data-ring] (نسخة /next/ بس: js/ui/trialboot.js بيحطها لما NEXT === true)، والأساسي من غير: tests/ring-gate.mjs */ await p.tap('#go-solo'); if (await p.evaluate(() => document.body.dataset.screen === 'warn')) await p.tap('#okwarn'); await p.waitForFunction(() => __dn.S.live);
      // العين متسكّتة (مفيش نداء من التطبيق يغلّط الحالة)، والخلفية لون واحد عشان مقارنة البكسلات
      await p.evaluate(() => { __dn.eye.onresult = () => { }; for (const e of document.querySelectorAll('canvas,video')) e.style.visibility = 'hidden'; document.body.style.background = '#556'; window.__w = ms => new Promise(r => setTimeout(r, ms)); });
      // الفتحة بيكتبها اللعب كل فريم (main.js: reticle.gap): نخلّيها بتاعتنا عشان نختبر فتحات 12 و33 بالظبط
      await p.evaluate(async () => { const { reticle } = await import('/js/ui/reticle.js'); window.__gap = reticle.gap.bind(reticle); reticle.gap = () => { }; });
      const read = (sure, o = {}) => p.evaluate(async ([sure, o]) => {
        const { reticle } = await import('/js/ui/reticle.js'), cr = document.getElementById('cross'); window.__T = (window.__T || performance.now()) + 2000;
        const aim = o.aim === 'enemy' ? { state: 'locked', who: { name: 'خصم' } } : o.aim === 'ally' ? { state: 'locked', ally: { name: 'زميل' } } : { state: 'person' };
        reticle.aim(null, { now: window.__T }); window.__T += 2000; await window.__w(360);   // 360: النسخة القديمة بتحجب أي تغيير في أقل من 340 مللي بالساعة الحقيقية
         if (o.gap != null) window.__gap(o.gap); if (sure != null) aim.sure = sure; reticle.aim(aim, { now: window.__T }); await window.__w(o.wait ?? 300);   // أقل من 450 (انتهاء صلاحية الحلقة): القراية لازم تخلص والحلقة لسه ظاهرة
        const cs = (el, ps) => { const s = getComputedStyle(el, ps), r = {}; for (const k of ['content', 'display', 'position', 'width', 'height', 'left', 'top', 'opacity', 'transform', 'color', 'background-color', 'border-top-style', 'border-top-width', 'border-top-color', 'border-radius', 'box-shadow', 'animation-name', 'animation-duration', 'transition-property', 'visibility', 'stroke', 'stroke-width']) r[k] = s.getPropertyValue(k); return r; };
        return { cls: cr.className, shown: reticle.shown ? reticle.shown() : null, cross: cs(cr), before: cs(cr, '::before'), after: cs(cr, '::after'), kids: [...cr.children].map(e => cs(e)), g: cr.style.getPropertyValue('--g'), styleAttr: cr.getAttribute('style') || '' };
      }, [sure, o]);
      const ring = s => ({ style: s.before['border-top-style'], bw: parseFloat(s.before['border-top-width']), w: parseFloat(s.before.width), op: parseFloat(s.before.opacity), disp: s.before.display, content: s.before.content, bg: s.before['background-color'], col: s.before['border-top-color'], anim: s.before['animation-name'], dur: s.before['animation-duration'], dot: parseFloat(s.kids[4].width), dotDisp: s.kids[4].display });
      // 1) الحالات التلاتة
      const sn = {}; for (const [n, v] of [['none', null], ['seen', 'seen'], ['count', 'count']]) sn[n] = await read(v, { gap: 12 });
      const Rg = Object.fromEntries(Object.entries(sn).map(([k, s]) => [k, ring(s)])); res[key].ring = Rg;
      ok(Rg.none.content === 'none', `${key} مفيش: المفروض مفيش حلقة (content ${Rg.none.content})`);
      ok(Rg.seen.content !== 'none' && Rg.count.content !== 'none', `${key}: seen وcount من غير حلقة على الشاشة (content ${Rg.seen.content}/${Rg.count.content}): مفيش CSS للحالتين`);
      ok(Rg.seen.style === 'dashed' && Rg.count.style === 'solid', `${key}: الفرق مش بالشكل (seen ${Rg.seen.style}، count ${Rg.count.style}): المفروض مقطّعة قصاد مصمتة`);
      ok(Rg.count.bw > Rg.seen.bw, `${key}: حلقة count مش أتخن من seen (${Rg.count.bw} قصاد ${Rg.seen.bw})`); ok(Rg.count.dot > Rg.none.dot && Rg.count.dot >= 6, `${key}: نقطة count مش أكبر (${Rg.count.dot} قصاد ${Rg.none.dot})`);
      ok(Rg.seen.col === Rg.count.col && Rg.seen.col === sn.none.cross.color, `${key}: لون الحلقة مش لون العلامة (currentColor): ${Rg.seen.col} / ${sn.none.cross.color}`);
      ok(sn.count.styleAttr.includes('--rt') && !sn.none.styleAttr.includes('--rt'), `${key}: --rt مش بتتكتب مع count بس (${sn.count.styleAttr} / ${sn.none.styleAttr})`); ok(sn.seen.shown?.sure === 'seen' && sn.count.shown?.sure === 'count' && sn.none.shown?.sure === null, `${key}: reticle.shown() مش بترجّع المعروض (${JSON.stringify([sn.none.shown, sn.seen.shown, sn.count.shown])})`);
      // 2) مش بتغطي الهدف: حلقة فاضية، خطها ≤ 3.5، ومساحتها ≤ 1% من الشاشة (على أوسع فتحة 33)
      for (const g of [12, 33]) {
        const r = ring(await read('count', { gap: g })), ar = Math.PI * ((r.w / 2) ** 2 - (r.w / 2 - r.bw) ** 2);
        ok(/rgba\(0, 0, 0, 0\)|transparent/.test(r.bg), `${key} g${g}: الحلقة مش فاضية من جوه (${r.bg})`); ok(r.bw <= 3.5 + 1e-6, `${key} g${g}: خط الحلقة ${r.bw} > 3.5`); ok(ar / (W * H) <= .01, `${key} g${g}: الحلقة بتغطي ${(ar / (W * H) * 100).toFixed(2)}% من الشاشة`); ok(Math.abs(r.w - 2 * g) < .6, `${key} g${g}: قطر الحلقة ${r.w} مش قد الفتحة ×2`);
        res[key]['g' + g] = { d: r.w, bw: r.bw, areaPct: +(ar / (W * H) * 100).toFixed(3) };
      }
      // زمن القراية: بعد 150 مللي من الإشعال الحلقة وصلت لشفافيتها الكاملة، والأنيميشن ≤ 100
      for (const [v, full] of [['seen', .8], ['count', 1]]) { let r = ring(await read(v, { gap: 12, wait: 150 })); for (let k = 0; k < 2 && Math.abs(r.op - full) >= .02; k++) r = ring(await read(v, { gap: 12, wait: 150 }));   /* الماك تحت حمل: أول فريم الأنيميشن ممكن يتأخر على SwiftShader، فبنعيد القراية لحد مرتين قبل ما نحكم */ ok(Math.abs(r.op - full) < .02, `${key} ${v}: بعد 150 مللي الشفافية ${r.op} (المفروض ${full})`); ok(parseFloat(r.dur) <= .1 + 1e-6, `${key} ${v}: الأنيميشن ${r.dur} أطول من 100 مللي`); res[key]['read_' + v] = { op150: r.op, dur: r.dur }; }
      // 3) setStyle: لون وسُمك وفتحة ونقطة، ولون العدو والزميل
      await p.evaluate(async () => { const { reticle } = await import('/js/ui/reticle.js'); reticle.setStyle({ color: '#f0e442', thick: 5, extra: 8, dot: false }); });
      { const s = await read('count', { gap: 12 }), r = ring(s); ok(r.col === s.cross.color, `${key} setStyle: لون الحلقة ${r.col} مش لون الخطوط ${s.cross.color}`); ok(r.bw <= 3.5 + 1e-6 && r.bw >= 2, `${key} setStyle: سُمك الحلقة ${r.bw} برّه 2..3.5 مع thick 5`); ok(Math.abs(r.w - 2 * 20) < .6, `${key} setStyle: قطر الحلقة ${r.w} مش (12+8)×2`); ok(r.dotDisp === 'none', `${key} setStyle: النقطة اترجعت مع dot:false`);
        // لون المستخدم بيتطبّق على العلامة وهي من غير تصنيف (reticle.paint)، فالحلقة تاخده: class يدوي من غير aim
        const y = await p.evaluate(async () => { const { reticle } = await import('/js/ui/reticle.js'), cr = document.getElementById('cross'); reticle.aim(null, { now: (window.__T += 2000) }); await window.__w(50); cr.classList.add('sure-count'); await window.__w(150); const r = getComputedStyle(cr, '::before').borderTopColor; cr.classList.remove('sure-count'); return r; });
        ok(y === 'rgb(240, 228, 66)', `${key} setStyle: لون الحلقة ${y} مش الأصفر من غير تصنيف`);
        const e = ring(await read('count', { gap: 12, aim: 'enemy' })), l = ring(await read('count', { gap: 12, aim: 'ally' })), ec = (await read(null, { gap: 12, aim: 'enemy' })).cross.color;
        ok(e.col === ec && e.col !== 'rgb(240, 228, 66)', `${key}: لون الحلقة مش لون العدو (${e.col} / ${ec})`); ok(l.col !== e.col && l.col !== 'rgb(240, 228, 66)', `${key}: لون الحلقة مش لون الزميل (${l.col})`); res[key].enemy = e.col; res[key].ally = l.col; res[key].userColorNoCls = y; }
      await p.evaluate(async () => { const { reticle } = await import('/js/ui/reticle.js'); reticle.setStyle({ color: '#ffffff', thick: 2.5, extra: 0, dot: true }); });
      // 4) calm: مفيش أنيميشن، والشكل (مقطّعة/مصمتة) زي ما هو
      await p.evaluate(() => document.body.classList.add('calm')); { const a = ring(await read('count', { gap: 12 })), t = ring(await read('seen', { gap: 12 })); ok(a.anim === 'none' && t.anim === 'none', `${key} calm: الأنيميشن شغّال (${a.anim})`); ok(t.style === 'dashed' && a.style === 'solid', `${key} calm: الفرق بالشكل اتمسح`); } await p.evaluate(() => document.body.classList.remove('calm'));
      // 5) السكوب: الحلقة مخفية (العدسة بتاخد المركز)
      // (اللعب بيشيل scoped كل فريم لو مفيش سلاح سكوب، فالقراية في نفس اللحظة من غير await)
      await read('count', { gap: 12 }); { const sc = await p.evaluate(() => { document.body.classList.add('scoped'); const cr = document.getElementById('cross'), r = { d: getComputedStyle(cr, '::before').display, dot: getComputedStyle(cr.querySelector(':scope>u')).width }; document.body.classList.remove('scoped'); return r; }); ok(sc.d === 'none', `${key} scoped: الحلقة ظاهرة جوه السكوب`); ok(sc.dot === '4px', `${key} scoped: النقطة الكبيرة ظاهرة جوه السكوب (${sc.dot})`); }
      // fired(): count ← seen فورًا والحلقة تبقى مقطّعة، ومفيش count قبل 340، وبعدها count مصمتة (كله في نفس اللحظة من غير await عشان الانتهاء)
      { const r = await p.evaluate(async () => { const { reticle } = await import('/js/ui/reticle.js'), cr = document.getElementById('cross'), T = window.__T += 2000; reticle.aim(null, { now: T }); reticle.aim({ state: 'person', sure: 'count' }, { now: T + 1000 }); const a = cr.className; reticle.fired(T + 1100); const b = cr.className, bs = getComputedStyle(cr, '::before').borderTopStyle; reticle.aim({ state: 'person', sure: 'count' }, { now: T + 1200 }); const c = cr.className; reticle.aim({ state: 'person', sure: 'count' }, { now: T + 1440 }); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return { a, b, bs, c, d: cr.className, ds: getComputedStyle(cr, '::before').borderTopStyle, sh: reticle.shown() }; });
        ok(r.a.includes('sure-count') && r.b.includes('sure-seen') && !r.b.includes('sure-count') && r.bs === 'dashed', `${key} fired: count ما نزلتش seen (${r.b}, ${r.bs})`); ok(!r.c.includes('sure-count') && r.d.includes('sure-count') && r.ds === 'solid' && r.sh.sure === 'count', `${key} fired: الطلوع بعد 340 مش مظبوط (${r.c} ← ${r.d})`); res[key].fired = { afterFired: r.b, ring: r.bs, after340: r.ds }; }
      // انتهاء الصلاحية: العين سكتت (مفيش eye.onresult): بعد 450 مللي الحلقة والنقطة الكبيرة يرجعوا، والمعروض null
      { const a = await read('count', { gap: 12, wait: 100 }); ok(a.shown?.sure === 'count' && a.cls.includes('sure-count'), `${key} انتهاء: count مش ظاهرة بعد 100 مللي`); await p.waitForTimeout(700); const z = await p.evaluate(() => { const cr = document.getElementById('cross'); return { cls: cr.className, c: getComputedStyle(cr, '::before').content, dot: getComputedStyle(cr.querySelector(':scope>u')).width }; }); ok(!z.cls.includes('sure-') && z.c === 'none' && z.dot === '4px', `${key} انتهاء: النتايج وقفت والحلقة لسه ظاهرة (${JSON.stringify(z)})`); res[key].expire = z; }
      // 6) بكسلات الشاشة: الحالات التلاتة مختلفة بعد تحويلها لرمادي (يعني الفرق مش لون بس)
      const shots = {};
      for (const [n, v] of [['none', null], ['seen', 'seen'], ['count', 'count']]) {
        await read(v, { gap: 12, wait: 300 }); const r = await p.evaluate(() => { const r = document.getElementById('cross').getBoundingClientRect(); return { x: r.x, y: r.y }; }), clip = { x: Math.max(0, Math.round(r.x - 50)), y: Math.max(0, Math.round(r.y - 50)), width: 100, height: 100 };
        shots[n] = (await p.screenshot({ clip })).toString('base64'); if (out) { await p.screenshot({ path: `${out}/${W}x${H}_${n}.png` }); await p.screenshot({ path: `${out}/${W}x${H}_${n}_crop.png`, clip }); }
      }
      const diff = await p.evaluate(async sh => {
        const px = async b => { const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob()), cv = new OffscreenCanvas(im.width, im.height), x = cv.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, im.width, im.height).data, g = new Uint8Array(im.width * im.height); for (let i = 0; i < g.length; i++) g[i] = .299 * d[i * 4] + .587 * d[i * 4 + 1] + .114 * d[i * 4 + 2]; return g; };
        const G = { none: await px(sh.none), seen: await px(sh.seen), count: await px(sh.count) }, n = (a, b) => { let k = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 40) k++; return k; }; return { ns: n(G.none, G.seen), nc: n(G.none, G.count), sc: n(G.seen, G.count) };
      }, shots);
      res[key].grayDiffPx = diff; ok(diff.ns >= 20 && diff.nc >= 40 && diff.sc >= 20, `${key}: الحالات التلاتة متشابهة على الشاشة بعد تحويلها لرمادي (none/seen ${diff.ns}، none/count ${diff.nc}، seen/count ${diff.sc})`);
      // 7) المفاتيح مقفولة (من غير a.sure): computed style العلامة وأولادها زي لقطة النهارده بالحرف
      const closed = {}; for (const [n, o] of [['none', {}], ['person', {}], ['enemy', { aim: 'enemy' }], ['ally', { aim: 'ally' }]]) { const s = await read(null, { ...o, gap: 12, wait: 450 }); ok(!s.styleAttr.includes('--rt'), `${key} مفاتيح مقفولة (${n}): --rt موجودة في style (${s.styleAttr})`); closed[n] = { cls: s.cls, cross: s.cross, before: s.before, after: s.after, kids: s.kids }; } snap[key] = closed;   // قوس #lock (kids[5]) opacity وtransform في transition .16s من الحالة اللي قبلها: بنشيلهم من المقارنة (الـCSS بتاعه ماتلمسش، git diff)
      const norm = o => { const c = JSON.parse(JSON.stringify(o)); for (const k of Object.keys(c)) { delete c[k].kids[5].opacity; delete c[k].kids[5].transform; for (let i = 0; i < 4; i++) { delete c[k].kids[i].top; delete c[k].kids[i].left; } } return c; };   // top/left للخطوط الأربعة = الفتحة --g (اللعب بيكتبها كل فريم، واللقطة الأصل اتسجّلت بفتحة اللعب 17.4/25.9 مش 12): الباقي (عرض وطول ولون وظل...) بيتقارن
      if (!writing && base?.[key]) {
        for (const n of Object.keys(closed)) if (JSON.stringify(norm(closed)[n]) !== JSON.stringify(norm(base[key])[n])) { const d = [], walk = (x, y, pth) => { if (x && typeof x === 'object') for (const k of new Set([...Object.keys(x), ...Object.keys(y || {})])) walk(x[k], y?.[k], pth + '.' + k); else if (x !== y) d.push(`${pth}: ${y} ← ${x}`); }; walk(norm(closed)[n], norm(base[key])[n], n); fail(`${key} مفاتيح مقفولة (${n}): العلامة اتغيّرت عن النهارده: ${d.join(' | ')}`); }
      } else if (!writing) fail(`${key}: مفيش لقطة أساس`);
    } finally { await b.close(); }
  }
  if (writing) { writeFileSync(BASE_FILE, JSON.stringify(snap, null, 1)); console.log('اتكتبت', BASE_FILE); }
}
// ---------- ج) العقد على الشاشة (EYE2.hold) ----------
if (process.env.HOLD === '1' || HOLD_ONLY) {
  const { open, lab, settled } = await import('./lib.mjs'), url = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), { b, c } = await open('chromium', { w: 844, h: 390 });
  try {
    const p = await lab(c, url, '&cue=1'); await p.waitForFunction(() => __dn.eye.people.length && __dn.eye.cue); const st0 = Date.now(); res.holdCase = {}; res.holdCase.sharp = await p.evaluate(async () => { const { EYE2 } = await import('/js/eye/flags.js'); if (!('hold' in EYE2)) return 'no-hold'; EYE2.hold = true; const q = await __dn.eye.pix(); return typeof q?.honor === 'function' ? 'ok' : 'no-honor'; });   /* «اختبار الكشف» مابيحمّلش sharp.js لوحده: pix() بيحمّله ويلفّ الـCue */ res.holdCase.id = await p.evaluate(async () => { const t = await (await fetch('/js/eye/sharp.js', { cache: 'no-store' })).arrayBuffer(), h = await crypto.subtle.digest('SHA-256', t); return location.origin + ' sharp.js sha256:' + [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 12); });   /* هوية الكود المتقاس: البورت وبصمة sharp.js */ res.holdCase.tier = await settled(p, 150000).catch(() => 'لسه-بيركّب'); res.holdCase.settleMs = Date.now() - st0;   /* الموديلات على SwiftShader تحت حمل: لو ماخلصتش بنكمّل وبنسجّل الحالة، والحكم بعدها على ظهور «هتتحسب» */
    const cap = { hold: res.holdCase.sharp !== 'no-hold', honor: res.holdCase.sharp === 'ok' };
    if (!cap.hold || !cap.honor) { console.log('ج) SKIP: الكود مفيهوش EYE2.hold/honor (فرع من غير مسار هـ)'); res.holdCase = 'skip'; }
    else {
      await p.evaluate(async () => {
        const { EYE2 } = await import('/js/eye/flags.js'); EYE2.hold = true; const { reticle: R0 } = await import('/js/ui/reticle.js'); __dn.eye.shown = () => R0.shown();   /* main.js بيربطها عند التحميل ورا EYE2.hold، والمفتاح اتفتح بعده */ const e = __dn.eye, q = e.cue, step = e.step.bind(e); let gate = 0;
        // كاشف بطيء: نتيجة كل 250 مللي. الفريمات اللي بينها بنخلّي detect يشوف إن لسه مش وقته (last = now): dim بيتنده في أول step بس والكشف مابيبدأش
        e.step = now => { if (now - gate < 250) e.last = now; else gate = now; return step(now); };
        const h = window.__hold = { log: [], hon: null, dims: 0, dimAt: -1e9 }, honor = q.honor.bind(q), nm = q.lower ? 'lower' : 'dim', dim0 = q[nm]?.bind(q); if (dim0 && (nm === 'lower' || EYE2.hold)) q[nm] = t => { const r = dim0(t); if (r && nm === 'lower') { h.dims++; h.dimAt = performance.now(); } return r; };   /* lower (be76c0e) = نزول «هتتحسب»؛ على فرع قديم من غير lower مفيش عدّ (dim الأصلية معناها تانية) */   /* dim = العين نزّلت «هتتحسب» قبل ما حد يضغط */ q.honor = (...a) => { const r = honor(...a); h.hon = r; return r; };
        window.__press = async () => { const { reticle } = await import('/js/ui/reticle.js'), { byId } = await import('/js/weapons.js'), S = __dn.S, w = byId[S.cur] || Object.values(byId)[0], cr = document.getElementById('cross'), r = { t: Math.round(performance.now()), count: cr.classList.contains('sure-count'), dimBefore: performance.now() - h.dimAt < 600, shown: reticle.shown().sure, hon: null, hit: null, done: false }; h.hon = null; h.log.push(r); reticle.fired(); q.fire(w, w.spread || 0, v => { r.hon = h.hon; r.hit = !!v?.who; r.done = true; }); return r; };
      });
      const lit = await p.waitForFunction(() => document.getElementById('cross').classList.contains('sure-count'), null, { timeout: 120000 }).then(() => true, () => false); res.holdCase.lit = lit; if (lit && process.env.OUT) { const box = await p.evaluate(() => { const r = document.getElementById('cross').getBoundingClientRect(); return { x: Math.max(0, r.x + r.width / 2 - 60), y: Math.max(0, r.y + r.height / 2 - 60), width: 120, height: 120 }; }); await p.screenshot({ path: process.env.OUT + '/hold-count.png', clip: box }); } if (!lit) res.holdCase.state = await p.evaluate(() => { const e = __dn.eye, q = e.cue; return { cls: document.getElementById('cross').className, have: q?.have && Object.fromEntries(Object.entries(q.have).map(([k, v]) => [k, !!v])), ban: q?.ban && [...q.ban], fitting: q?.fitting, tier: q?.tier, ms: Math.round(e.ms || 0), fast: e.fastOn, shown: e.shown?.() }; });
      if (!lit) fail('ج) العلامة ماوعدتش «هتتحسب» ولا مرة في 120 ثانية (الكشف على SwiftShader؟): الحالة ماتقاسّتش');
      else {
        let seed = 2026; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
        for (let i = 0; i < 40; i++) { await p.waitForTimeout(150 + Math.floor(rnd() * 1350)); await p.evaluate(() => __press()); }
        await p.waitForTimeout(2500); const L = await p.evaluate(() => __hold.log.map(r => ({ ...r }))), viol = L.filter(r => r.count && r.hon !== true), shownCount = L.filter(r => r.count).length;
        res.holdCase.random = { dims: await p.evaluate(() => __hold.dims), dimBeforePress: L.filter(r => r.dimBefore).length, presses: L.length, countAtPress: shownCount, honored: L.filter(r => r.count && r.hon === true).length, violations: viol.length, hits: L.filter(r => r.hit).length };
        ok(L.length === 40 && L.every(r => r.done), `ج) ضغطات ماخلصتش (${L.filter(r => r.done).length}/${L.length})`); ok(shownCount >= 3, `ج) sure-count ظهرت وقت ${shownCount} ضغطة بس من 40 (الحالة ما اتقاسّتش بجد)`); ok(viol.length === 0, `ج) ${viol.length} ضغطة والعلامة «هتتحسب» وhonor ماصرفتش الوعد: ${JSON.stringify(viol.slice(0, 4))}`);
        // رشّة 10 × 100 مللي: «هتتحسب» قبل الأولى بس
        await p.waitForFunction(() => document.getElementById('cross').classList.contains('sure-count'), null, { timeout: 60000 }).catch(() => { }); await p.evaluate(() => { __hold.log.length = 0; });
        await p.evaluate(() => __press()); for (let i = 1; i < 10; i++) { await p.waitForTimeout(100); await p.evaluate(() => __press()); } await p.waitForTimeout(1500); const S2 = await p.evaluate(() => __hold.log.map(r => ({ ...r })));
        res.holdCase.spray = { presses: S2.length, countAt: S2.map(r => +r.count).join('') }; ok(S2.length === 10 && !S2.slice(1).some(r => r.count), `ج) رشّة: sure-count ظاهرة بعد الأولى (${S2.map(r => +r.count).join('')})`); ok(S2[0]?.count === true, 'ج) رشّة: الأولى ماكانتش «هتتحسب» (الحالة ما اتقاسّتش)');
      }
    }
  } finally { await b.close(); }
}
console.log(JSON.stringify(res, null, 1));
if (bad.length) { console.log('\nFAIL ' + bad.length + '\n' + bad.join('\n')); process.exit(1); }
console.log('\nreticle-sure OK');
