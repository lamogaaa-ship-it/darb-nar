// تخزين وواجهة (من مدقّق الحفظ aud-save): قيم تالفة ما توقّعش اللعبة، والاسم بيتنضّف، وزرار «انسخ تقرير الأخطاء»، وأحجام الزراير في مفتاح لوحدها.
//   node tests/s25b.mjs [url]     محاكاة Chromium على الجهاز، مش موبايل حقيقي.
import { open } from './lib.mjs';
const base = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''); let bad = 0;
const ok = (c, m, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', m, c || v === undefined ? '' : JSON.stringify(v)); return c; };
const ON = new Set((process.env.PART || '8,9,10,11,12').split(','));   // PART=10,11 لقسم واحد أو أكتر
const { b, c } = await open('chromium', { w: 844, h: 390, ui: 'clean' });
// صفحة بتخزين متحط قبل التحميل. بيرجّع { p, errs, ready }
const visit = async (store, { keep = false } = {}) => {
  const p = await c.newPage(), errs = []; p.setDefaultTimeout(60000); p.on('pageerror', e => errs.push(e.message.slice(0, 140)));
  if (!keep) await p.addInitScript(S => { try { for (const k in S) localStorage.setItem(k, S[k]); } catch { } }, store);
  await p.goto(base + '/?debug', { waitUntil: 'domcontentloaded' });
  const ready = await p.waitForFunction(() => document.documentElement.classList.contains('ready'), null, { timeout: 60000 }).then(() => true, () => false);
  await p.waitForTimeout(500); return { p, errs, ready };
};

// ---------- 8) dn-ui مش object ----------
if (ON.has('8')) for (const v of ['5', '"x"', 'true', '[1]']) for (const old of ['dn-view', 'dn-kit', 'dn-palette']) {
  const r = await visit({ 'dn-ui': v, [old]: old === 'dn-view' ? 'shoulder' : old === 'dn-kit' ? 'flash' : 'normal' });
  ok(r.ready && !r.errs.length, `8) dn-ui=${v} مع ${old}: اللعبة بتفتح من غير خطأ`, r.errs); await r.p.close();
}
if (ON.has('8')) { const r = await visit({ 'dn-hints': '5', 'dn-mods': '5', 'dn-reticle': '5' }); ok(r.ready && !r.errs.length, '8) dn-hints وdn-mods رقم: بتفتح من غير خطأ', r.errs); await r.p.close(); }
if (ON.has('8')) { const r = await visit({ 'dn-hints': '5' }); ok(r.ready, '8) dn-hints رقم: بتفتح', r.errs); await r.p.evaluate(() => { __dn.ui.hints.start(); }); await r.p.waitForTimeout(1800); ok(!r.errs.length, '8) dn-hints رقم: أول تلميح (بيكتب في التخزين) ماوقّعش حاجة', r.errs); await r.p.close(); }

// ---------- 9) مفتاح من التخزين = اسم خاصية في Object ----------
if (ON.has('9')) for (const g of ['__proto__', 'constructor', 'toString']) {
  const r = await visit({ 'dn-gun': g, 'dn-mark': g, 'dn-mode': g, 'dn-wear': JSON.stringify({ vest: g }) });
  ok(r.ready && !r.errs.length, `9) dn-gun/mark/mode/wear = ${g}: الرئيسية بتفتح من غير خطأ`, r.errs);
  const s = await r.p.evaluate(() => ({ main: __dn.ui.loadout.v.main, mark: document.getElementById('me-badge').innerHTML.length > 20 })); ok(s.main === 'kaser' && s.mark, `9) ${g}: السلاح الافتراضي والعلامة الافتراضية`, s); await r.p.close();
}

// ---------- 10) الاسم المحفوظ بيتنضّف عند العرض ----------
if (ON.has('10')) {
  const raw = 'أ' + '\u064e'.repeat(300) + '\u202etxt', r = await visit({ 'dn-nick': raw });
  const s = await r.p.evaluate(async raw => { const { nameOf } = await import('./js/rules/limits.js'); return { shown: document.getElementById('me-name').textContent, want: nameOf(raw) || 'اكتب اسمك', rawLen: raw.length }; }, raw);
  ok(r.ready && s.shown === s.want && s.shown.length < s.rawLen, '10) اسم طويل وبتشكيل واتجاه معكوس: بيتعرض منضّف زي nameOf', { shown: s.shown.length, want: s.want.length });
  await r.p.close();
}

// ---------- 11) انسخ تقرير الأخطاء ----------
if (ON.has('11')) {
  const r = await visit({ 'dn-nick': 'سامي-الاختبار' }); const p = r.p;
  await p.evaluate(() => { window.__clip = null; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__clip = t; } }, configurable: true }); });
  await p.evaluate(() => document.getElementById('go-set').click()); await p.waitForTimeout(300);
  const has = await p.evaluate(() => { const b = document.getElementById('st-rep'); const r = b?.getBoundingClientRect(); return b ? { w: r.width, h: r.height, vis: !!b.offsetParent, t: b.textContent } : null; });
  ok(!!has && has.vis && has.h >= 44, '11) فيه زرار «انسخ تقرير الأخطاء» ظاهر وقابل للمس في الإعدادات', has);
  if (has) { await p.evaluate(() => document.getElementById('st-rep').click()); await p.waitForTimeout(400);
    const s = await p.evaluate(() => ({ clip: window.__clip, toast: document.getElementById('toast').textContent })); ok(typeof s.clip === 'string' && /0\.9|النسخة|المنصة/.test(s.clip) && !/سامي/.test(s.clip), '11) النص اتنسخ وفيه النسخة والمنصة ومفيش الاسم', { len: s.clip?.length, head: s.clip?.slice(0, 80) }); ok(/اتنسخ/.test(s.toast), '11) toast «اتنسخ»', s.toast); }
  await p.close();
}

// ---------- 12) أحجام الزراير في مفتاح لوحدها (0.9.2 بتعيد حفظ dn-ui من غيرها) ----------
if (ON.has('12')) {
  const btn = { clean: { fire: { s: 2, a: 0 }, gear: { s: 0, a: 2 } } };
  // أ) 0.9.3 جديد: الحفظ بيحط الأحجام في dn-ui-btn ومش في dn-ui
  const r = await visit({ 'dn-ui': JSON.stringify({ level: 'clean', btn }) });
  const s = await r.p.evaluate(() => { __dn.ui.settings.set('hand', 'left'); return { ui: localStorage.getItem('dn-ui'), btn: localStorage.getItem('dn-ui-btn'), v: __dn.ui.settings.v.btn }; });
  ok(!/"btn"/.test(s.ui) && !!s.btn && /"s":2/.test(s.btn), '12) الحفظ: الأحجام في dn-ui-btn و dn-ui من غيرها', s);
  ok(s.v.clean?.fire?.s === 2, '12) الأحجام القديمة (جوه dn-ui) اتقرت واترقّت', s.v);
  await r.p.close();
  // ب) 0.9.2 بتعيد حفظ dn-ui من غير btn، وبعدين 0.9.3 تفتح تاني: الأحجام لسه موجودة
  const r2 = await visit({ 'dn-ui': JSON.stringify({ level: 'clean', hand: 'left' }), 'dn-ui-btn': JSON.stringify(btn) });
  const v2 = await r2.p.evaluate(() => __dn.ui.settings.v.btn); ok(v2.clean?.gear?.a === 2 && v2.clean?.fire?.s === 2, '12) بعد ما 0.9.2 مسحت btn من dn-ui: الأحجام راجعة من dn-ui-btn', v2); await r2.p.close();
  // ج) قيمة تالفة في dn-ui-btn مانوقعش حاجة
  const r3 = await visit({ 'dn-ui-btn': '5' }); ok(r3.ready && !r3.errs.length, '12) dn-ui-btn تالف: بتفتح', r3.errs); await r3.p.close();
}
await b.close(); console.log(bad ? `${bad} فشل` : 'كله تمام'); process.exit(bad ? 1 : 0);
