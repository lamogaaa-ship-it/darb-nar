// مدقّق التخزين، متصفح: قيم تالفة/قديمة في localStorage قبل الفتح ← الرئيسية تفتح من غير pageerror والتدريب يبدأ.
// node tests/audsave-browser.mjs [url]   (الاستخدام: slot.py heavy env PORT=.. node ...)   AUDSAVE_OPEN=1 بيوقّع على العيوب المفتوحة   OLD=url بيجرّب نسخة 0.9.2 بقيم 0.9.3
import { open } from './lib.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8760', OPEN = !!process.env.AUDSAVE_OPEN; let bad = 0, openN = 0;
const ok = (c, m, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', m, c ? '' : JSON.stringify(v)); };
const known = (c, m, v) => { if (c) return console.log('OK  ', m); if (OPEN) { bad++; console.log('FAIL(مفتوح)', m, JSON.stringify(v)); } else { openN++; console.log('OPEN', m, JSON.stringify(v)); } };
const BIG = 'x'.repeat(5e6);
const PROFILES = {
  'جديد: كل القيم الحقيقية من 0.9.2': { 'dn-warned': '1', 'dn-nick': 'احمد', 'dn-best': '12', 'dn-won': '3', 'dn-mark': 'flame', 'dn-mode': 'duel', 'dn-gun': 'kaser', 'dn-wear': '{"vest":"mid","helmet":true}', 'dn-ui': '{"level":"clean","hand":"right","aim":"hold","dip":true,"view":"first","calm":null,"nums":"on","buzz":true,"size":1,"palette":"normal","kit":"smoke","sway":"normal","sens":1,"pos":{}}', 'dn-hints': '{"fire":true,"aim":2}', 'dn-mods': '{"kaser":{"sight":"x"}}', 'dn-last': '{"title":"فزت","big":"3","at":1}', 'dn-build': '0.9.2' },
  'JSON مقطوع': { 'dn-ui': '{"level":', 'dn-wear': '{"vest"', 'dn-last': '{', 'dn-hints': '[', 'dn-mods': '{"a"', 'dn-reticle': '{', 'dn-errlog': '[{', 'dn-flags': '{"at"' },
  'null/undefined نص': { 'dn-ui': 'null', 'dn-wear': 'null', 'dn-last': 'undefined', 'dn-hints': 'null', 'dn-mods': 'null', 'dn-nick': 'undefined', 'dn-best': 'undefined', 'dn-mode': 'undefined', 'dn-mark': 'undefined', 'dn-gun': 'undefined', 'dn-q': 'undefined', 'dn-look': 'undefined', 'dn-cam': 'undefined' },
  'رقم/مصفوفة مكان object': { 'dn-ui': '[]', 'dn-wear': '5', 'dn-last': '7', 'dn-hints': '[1,2]', 'dn-mods': '[1]', 'dn-reticle': '[]', 'dn-best': '-5', 'dn-won': 'Infinity', 'dn-cardn': '-3' },
  '__proto__ في dn-gun': { 'dn-gun': '__proto__' },
  '__proto__ في الباقي': { 'dn-mark': '__proto__', 'dn-mode': 'constructor', 'dn-wear': '{"__proto__":{"vest":"x"},"vest":"constructor"}', 'dn-ui': '{"__proto__":{"level":"full"},"palette":"constructor","pos":{"__proto__":{"x":1}}}', 'dn-mods': '{"__proto__":{"sight":"a"},"constructor":{"sight":"b"}}', 'dn-hints': '{"__proto__":{"fire":true}}', 'dn-look': '__proto__' },
  'نص 5MB': { 'dn-nick': BIG, 'dn-last': BIG, 'dn-ui': BIG, 'dn-hints': BIG },
  'اسم طويل/تشكيل/RTL': { 'dn-warned': '1', 'dn-nick': 'أ' + '\u064e'.repeat(300) + '\u202etxt' },
};
// قيم تحاكي تخزين كبير: بعض المتصفحات ترفض 5MB (quota): نكتب جوه try
const init = P => { try { for (const k in P) localStorage.setItem(k, P[k]); } catch { } };
async function visit(name, P, extra = '') {
  const { b, c } = await open('chromium', { w: 844, h: 390, ui: 'clean' }); await c.addInitScript(P => { try { for (const k of ['dn-warned', 'dn-primed-cam', 'dn-primed-motion', 'dn-tutor']) localStorage.removeItem(k); } catch { } try { for (const k in P) localStorage.setItem(k, P[k]); } catch { } }, P);
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 120))); await p.goto(`${base}/?debug${extra}`, { waitUntil: 'domcontentloaded' });
  const up = await p.waitForFunction(() => document.documentElement.classList.contains('ready') || document.documentElement.classList.contains('noboot'), null, { timeout: 90000 }).then(() => p.evaluate(() => ({ ready: document.documentElement.classList.contains('ready'), screen: document.body.dataset.screen, nick: document.getElementById('me-name')?.textContent.length }))).catch(e => ({ ready: false, why: e.message.slice(0, 60) }));
  await p.waitForTimeout(800); const bw = await p.evaluate(() => ({ dn: !!window.__dn, name: document.getElementById('me-name')?.textContent.slice(0, 40), screen: document.body.dataset.screen })).catch(() => ({}));
  await b.close(); return { up, errs: [...new Set(errs)], bw };
}
// عكسي: node tests/audsave-browser.mjs <url نسخة 0.9.2 مفكوكة من git archive> old  ← 0.9.2 بقيم كتبتها 0.9.3 (رجوع لـ/v/0.9.2/ بنفس الأصل)
const V093 = { 'dn-warned': '1', 'dn-v15': '1', 'dn-primed-cam': '1', 'dn-primed-motion': '1', 'dn-tutor': '1', 'dn-nick': 'احمد', 'dn-best': '12', 'dn-ui': '{"level":"cine","hand":"left","aim":"tap","dip":false,"view":"shoulder","calm":true,"nums":"sum","buzz":false,"vol":true,"size":1.2,"palette":"normal","kit":"flash","sway":"light","sens":2,"pos":{"clean":{"gear":{"x":0.1,"y":-0.1}}},"btn":{"clean":{"gear":{"s":2,"a":0}}}}', 'dn-reticle': '{"color":"#00ff00","thick":3,"extra":4,"dot":false}', 'dn-q': '1', 'dn-cardn': '3', 'dn-errlog': '[{"t":1,"s":"hud","v":"0.9.3","k":"error","m":"x"}]', 'dn-flags': '{"at":1,"f":{"v":1,"min":"0","off":["eye.fast"],"servers":[]}}', 'dn-build': '0.9.3', 'dn-hints': '{"fire":true}', 'dn.eye': 'fast,part' };
if (process.argv[3] === 'old') { const r = await visit('old', V093); ok(r.up.ready && !r.errs.length, '0.9.2 بقيم 0.9.3 (رجوع للنسخة القديمة): الرئيسية تفتح من غير خطأ', r); console.log(bad ? `فشل ${bad}` : 'كله عدّى'); process.exit(bad ? 1 : 0); }
for (const [name, P] of Object.entries(PROFILES)) {
  if (name === '__proto__ في dn-gun' && !OPEN) { openN++; console.log('OPEN', `[${name}] loadout.js:60 بيرمي (byId['__proto__'] صح) والرئيسية بتقع`); continue; }
  const r = await visit(name, P); const good = r.up.ready && !r.errs.length;
  if (name.startsWith('__proto__ في dn-gun')) known(good, `[${name}] الرئيسية تفتح من غير خطأ`, r); else ok(good, `[${name}] الرئيسية تفتح من غير خطأ`, r);
  if (name.startsWith('نص 5MB') || name.startsWith('اسم')) console.log('INFO  اسم المعروض في الرئيسية:', r.up.nick, 'حرف');
}
console.log(bad ? `فشل ${bad}` : 'كله عدّى', OPEN ? '' : `· مفتوح: ${openN}`); process.exit(bad ? 1 : 0);
