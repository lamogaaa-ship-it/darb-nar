// حارس «التعليق اللي بلع كود»: node tests/guard-comment.mjs [ملفات...]
// تعليق // حقيقي (مش جوه string أو template أو regex أو URL) نصه بينتهي بـ ; أو } أو ) وفيه كلمة كود ASCII = FAIL بالملف والسطر.
// السبب: سطر طويل بيتحط عليه تعليق في آخره وبعده كود على نفس السطر، فالكود بيتبلع (3 فروع اتكسرت كده في 23 ديسمبر).
// بيلف على js/**/*.js و*.html (السكربتات المضمّنة) في المستودع. ALLOW: «ملف:نص التعليق» للحالات المقصودة.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
const root = process.env.GUARD_ROOT || new URL('..', import.meta.url).pathname;   // GUARD_ROOT: شجرة تانية (رأس فرع متفكّك في فولدر مؤقت) قبل دمجه
const ALLOW = new Set([
  // توثيق مقصود في آخر سطر (مفيش كود بعده): who.js:250 بيشرح سطر main.js
  'js/eye/who.js:// للمسار أ (bystander-unsure.patch): main.js eye.bystanders = () => bystanders(eye)',
]);
const CODE = /(\bconst |\blet |\bvar |\bif \(|\bfor \(|\bwhile \(|\breturn\b[ ;]|\bawait |=>|\bthis\.\w+ ?=[^=]|\bfunction\b ?\w*\(|\bimport \{|\bexport (const|function|default)|\.(then|catch|push|add|set|get|call|apply)\()/;
const REGEX_PREV = new Set([...'(,=:[!&|?{};+-*%<>~^']);
const REGEX_KW = /(?:^|[^\w$.])(?:return|typeof|case|in|of|delete|void|throw|new|else|do|yield|await)$/;
// بيرجّع [{ line, text }] لكل تعليق // حقيقي
export const comments = src => {
  const out = []; let i = 0, line = 1, prev = '', last = '';   // prev: آخر حرف مش فاضي في الكود، last: آخر ~12 حرف
  const tpl = [];   // ستاك أعماق الأقواس جوه ${ } للـtemplate
  let depth = 0;
  const adv = c => { if (c === '\n') line++; };
  const sig = c => { prev = c; last = (last + c).slice(-14); };
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (c === '\n') { line++; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { if (last) last += ' '; i++; continue; }
    if (c === '/' && n === '/') { let j = i + 2; while (j < src.length && src[j] !== '\n') j++; out.push({ line, text: src.slice(i, j).trimEnd(), trailing: /\S/.test(src.slice(src.lastIndexOf('\n', i - 1) + 1, i)) }); i = j; continue; }
    if (c === '/' && n === '*') { let j = i + 2; while (j < src.length && !(src[j] === '*' && src[j + 1] === '/')) { adv(src[j]); j++; } i = j + 2; continue; }
    if (c === '"' || c === "'") { let j = i + 1; while (j < src.length && src[j] !== c && src[j] !== '\n') { if (src[j] === '\\') j++; j++; } i = j + 1; sig('"'); continue; }
    if (c === '`') { i = tplBody(i + 1); sig('`'); continue; }
    if (c === '/') {   // regex أو قسمة
      const isRe = !prev || REGEX_PREV.has(prev) || REGEX_KW.test(last.trimEnd());
      if (isRe) { let j = i + 1, cls = false; while (j < src.length && src[j] !== '\n') { const d = src[j]; if (d === '\\') { j += 2; continue; } if (d === '[') cls = true; else if (d === ']') cls = false; else if (d === '/' && !cls) break; j++; } i = j + 1; while (/[a-z]/i.test(src[i] || '')) i++; sig('/'); last += 'r'; continue; }
      sig('/'); i++; continue;
    }
    if (c === '{' && tpl.length) depth++;
    if (c === '}' && tpl.length) { if (depth === 0) { i = tplBody(i + 1, true); continue; } depth--; }
    sig(c); i++;
  }
  return out;
  // جسم template من i لحد ` أو ${ ؛ ${ بيرجّع للكود وبيحط عمق على الستاك
  function tplBody(k, resumed) {
    if (resumed) { depth = tpl.pop(); }
    while (k < src.length) {
      const d = src[k];
      if (d === '\\') { adv(src[k + 1]); k += 2; continue; }
      if (d === '`') return k + 1;
      if (d === '$' && src[k + 1] === '{') { tpl.push(depth); depth = 0; return k + 2; }
      adv(d); k++;
    }
    return k;
  }
};
// الكود اللي اتبلع بييجي بعد نص التعليق: الجزء بعد آخر حرف مش ASCII (عربي) هو اللي بيتفحص. تعليق ASCII كله يتفحص بس لو جاي بعد كود على نفس السطر
// (تعليق شرح بيذكر await أو => في نص عربي بيخلص بقوس مش بلع). تعليق سطر كامل ASCII (كود متعلّق) مش بلع.
// الكود المبلوع ممكن يبقى كلمة كود (CODE) أو تعيين بسيط في أول الجزء ده (a.b = x;) أو نداء بسيط في أوله (fn(x);). والتعليق ممكن يكون فيه تعليق تاني جواه
// (التعليق الأصلي اللي كان في آخر السطر اتلزق بعد الكود المبلوع)، فكل جزء قبل « // » تانية بيتفحص لوحده.
const ASSIGN = /^[\s)\]}.,:]*[A-Za-z_$][\w$]*(?:\.[\w$]+|\[[^\]]*\])*\s*[-+*/|&]?=(?![=>])\s*\S/, CALL = /^[\s)\]}.,:]*[A-Za-z_$][\w$]*(?:\.[\w$]+)*\(.*\)\s*;$/;
const swallowed = (t, trailing) => {
  t = t.trimEnd(); if (!/[;})]$/.test(t)) return false;
  const k = [...t].map(ch => ch.charCodeAt(0) > 127).lastIndexOf(true);
  if (k < 0 && !trailing) return false;
  const tail = k < 0 ? t : [...t].slice(k + 1).join('');
  return CODE.test(tail) || /;$/.test(t) && (ASSIGN.test(tail) || CALL.test(tail));
};
export const bad = (src) => comments(src).filter(c => {
  const t = c.text.replace(/^\/\/+\s*/, ''), parts = t.split(/\s\/\/+\s*/);
  return parts.some(p => swallowed(p, c.trailing));
});
// اختبار ذاتي: الحالات المعروفة لازم تقع، والسليمة تعدّي (من غير ملفات برّه)
{
  const must = [
    'let mp, files, hmin = .5;   // hmin: حد تركيب الإيد (PIX.hmin، .5 زي جوجل) const T = {}, gl = {};',
    'x(); // مع lightOf: النور اتحكم عليه قبل اللقطة if (!j.ok) { w.pend = false; return no(w, j.say, performance.now()); }',
    'const a = 1;   // سبب التعليق هنا const e = Math.min(1, dt * 9); c.w += e;',
  ], fine = [
    'const u = "https://x.com/a"; const r = /a\\/\\/b/; // نص عادي (شرح)',
    '// await eyeFiles.ready   لحد ما الملفات تخلص',
    'const t = `a ${b // not comment\n} c`; // تمام',
    '  // const old = 1;',
    'f(); // use "a // b" هنا',
  ];
  let st = 0;
  for (const m of must) if (!bad(m).length) { console.log('FAIL الاختبار الذاتي: كان لازم يقع على:', m.slice(0, 80)); st++; }
  for (const m of fine) if (bad(m).length) { console.log('FAIL الاختبار الذاتي: غلط إنذار على:', m.slice(0, 80)); st++; }
  if (st) process.exit(1);
}
const files = [];
const walk = d => { for (const f of readdirSync(d)) { if (f === 'node_modules' || f.startsWith('.')) continue; const p = join(d, f), s = statSync(p); if (s.isDirectory()) walk(p); else if (/\.(js|mjs)$/.test(f) && relative(root, p).startsWith('js/') || /\.html$/.test(f)) files.push(p); } };
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
if (import.meta.url === new URL(process.argv[1], 'file:').href || process.argv[1]?.endsWith('guard-comment.mjs')) {
  if (args.length) files.push(...args); else { walk(join(root, 'js')); for (const f of readdirSync(root)) if (f.endsWith('.html')) files.push(join(root, f)); for (const d of ['app', 'docs']) { try { walk(join(root, d)); } catch { } } }
  let n = 0, failed = 0;
  for (const f of files) {
    let src; try { src = readFileSync(f, 'utf8'); } catch { continue; }   // ملف مؤقت اتمسح وقت المشي (اختبار تاني بيكتب في app/www)
    const rel = relative(root, f) || f;
    if (f.endsWith('.html')) { const parts = []; src.replace(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi, (m, body, off) => { parts.push({ body, off }); return m; }); for (const { body, off } of parts) { const base = src.slice(0, off).split('\n').length - 1; for (const b of bad(body)) { n++; const key = rel + ':' + b.text; if (!ALLOW.has(key)) { failed++; console.log('FAIL', rel + ':' + (b.line + base), b.text.slice(0, 160)); } } } continue; }
    for (const b of bad(src)) { n++; const key = rel + ':' + b.text; if (ALLOW.has(key)) continue; failed++; console.log('FAIL', rel + ':' + b.line, b.text.slice(0, 160)); }
  }
  console.log(failed ? `FAIL ${failed} تعليق بلع كود` : `OK ${files.length} ملف: مفيش تعليق بلع كود`); process.exit(failed ? 1 : 0);
}
