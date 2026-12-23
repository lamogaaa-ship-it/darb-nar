// حارس «التعريف المكرّر الساكت»: node tests/guard-dup.mjs [ملفات...]   (GUARD_ROOT=<شجرة تانية> لرأس فرع متفكّك)
// 1) اسم method/getter/setter/static مكرّر في نفس جسم class (getter+setter بنفس الاسم مسموح): التاني بيغطّي على الأول من غير أي رسالة
//    (e/hold@238a76a: dim() اتضافت في Sharp وفيه dim(t) أصلية، فسلوك «المفتاح مقفول» اتغيّر ومحدّش خد باله في 3 مراجعات).
// 2) مفتاح مكرّر في object literal على المستوى الأول لـ`export const X = { ... }`: القيمة التانية بتغلب.
// من غير تبعيات. بيشيل التعليقات والنصوص والـregex الأول (مع الحفاظ على أرقام السطور) وبعدين بيعدّ الأقواس.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
const root = process.env.GUARD_ROOT || new URL('..', import.meta.url).pathname;
const REGEX_PREV = new Set([...'(,=:[!&|?{};+-*%<>~^']), REGEX_KW = /(?:^|[^\w$.])(?:return|typeof|case|in|of|delete|void|throw|new|else|do|yield|await)$/;
// مسح المحتوى: التعليقات والنصوص والـtemplates والـregex بتتحوّل لمسافات (والأسطر الجديدة بتفضل)
export const mask = src => {
  const o = src.split(''); let i = 0, prev = '', last = '';
  const blank = (a, b) => { for (let k = a; k < b && k < o.length; k++) if (o[k] !== '\n') o[k] = ' '; };
  const tpl = k => { while (k < src.length) { const d = src[k]; if (d === '\\') { k += 2; continue; } if (d === '`') return k + 1; if (d === '$' && src[k + 1] === '{') { let dep = 1; k += 2; while (k < src.length && dep) { const e = src[k]; if (e === '`') { k = tpl(k + 1); continue; } if (e === '"' || e === "'") { k++; while (k < src.length && src[k] !== e && src[k] !== '\n') { if (src[k] === '\\') k++; k++; } k++; continue; } if (e === '{') dep++; else if (e === '}') dep--; k++; } continue; } k++; } return k; };
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (c === '\n' || c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '/' && n === '/') { let j = i; while (j < src.length && src[j] !== '\n') j++; blank(i, j); i = j; continue; }
    if (c === '/' && n === '*') { let j = i + 2; while (j < src.length && !(src[j] === '*' && src[j + 1] === '/')) j++; j += 2; blank(i, j); i = j; continue; }
    if (c === '"' || c === "'") { let j = i + 1; while (j < src.length && src[j] !== c && src[j] !== '\n') { if (src[j] === '\\') j++; j++; } blank(i + 1, j); i = j + 1; prev = '"'; last += '"'; continue; }
    if (c === '`') { const e = tpl(i + 1); blank(i + 1, e - 1); i = e; prev = '`'; last += '`'; continue; }
    if (c === '/') {
      if (!prev || REGEX_PREV.has(prev) || REGEX_KW.test(last.slice(-14))) { let j = i + 1, cls = false; while (j < src.length && src[j] !== '\n') { const d = src[j]; if (d === '\\') { j += 2; continue; } if (d === '[') cls = true; else if (d === ']') cls = false; else if (d === '/' && !cls) break; j++; } blank(i + 1, j); i = j + 1; while (/[a-z]/i.test(src[i] || '')) i++; prev = '/'; last += 'r'; continue; }
      prev = '/'; last += '/'; i++; continue;
    }
    prev = c; last = (last + c).slice(-20); i++;
  }
  return o.join('');
};
const lineOf = (s, k) => { let n = 1; for (let i = 0; i < k; i++) if (s.charCodeAt(i) === 10) n++; return n; };
const close = (m, k, open = '{', cl = '}') => { let d = 0; for (let i = k; i < m.length; i++) { const c = m[i]; if (c === open) d++; else if (c === cl && --d === 0) return i; } return -1; };
// أعضاء جسم class: [{ name, kind: 'get'|'set'|'m'|'f', static, line }]
const classMembers = (m, a, b) => {
  const out = []; let depth = 0, start = a, k = a;
  const take = (from, to) => {
    const seg = m.slice(from, to), r = /^\s*((?:static\s+|async\s+|get\s+|set\s+)*)(\*?)\s*([#\w$]+)\s*(\(|=|;|$)/.exec(seg); if (!r) return;
    const mods = r[1], name = r[3]; if (r[4] !== '(' ) return;   // الحقول مش بتتعدّ: بس الـmethods
    if (/^(if|for|while|switch|catch|return|function)$/.test(name)) return;
    const kind = /\bget\s+$/.test(mods) ? 'get' : /\bset\s+$/.test(mods) ? 'set' : 'm';
    out.push({ name, kind, static: /\bstatic\b/.test(mods), line: lineOf(m, from + seg.search(/\S/)) });
  };
  for (; k < b; k++) {
    const c = m[k];
    if (c === '{' || c === '(' || c === '[') depth++;
    else if (c === '}' || c === ')' || c === ']') { depth--; if (depth === 0 && c === '}') { take(start, k + 1); start = k + 1; } }
    else if (c === ';' && depth === 0) { take(start, k); start = k + 1; }
  }
  return out;
};
export const dups = src => {
  const m = mask(src), res = [];
  for (const r of m.matchAll(/\bclass\b\s*([\w$]*)[^{;]*\{/g)) {
    const a = r.index + r[0].length - 1, b = close(m, a); if (b < 0) continue;
    const seen = new Map();
    for (const mem of classMembers(m, a + 1, b)) {
      const key = (mem.static ? 's:' : 'i:') + mem.name, prev = seen.get(key) || [];
      for (const p of prev) if (!(p.kind !== 'm' && mem.kind !== 'm' && p.kind !== mem.kind)) res.push({ what: `class ${r[1] || '(anon)'}: ${mem.static ? 'static ' : ''}${mem.name}()`, line: mem.line, first: p.line });
      seen.set(key, [...prev, mem]);
    }
  }
  for (const r of m.matchAll(/\bexport\s+const\s+([\w$]+)\s*=\s*\{/g)) {
    const a = r.index + r[0].length - 1, b = close(m, a); if (b < 0) continue;
    let depth = 0, start = a + 1; const keys = new Map();
    const take = (from, to) => { const seg = m.slice(from, to), kk = /^\s*([A-Za-z_$][\w$]*)\s*(:|$)/.exec(seg); if (!kk || seg.trimStart().startsWith('...')) return; if (!/:/.test(seg) && /[(\s]/.test(seg.trim())) return; const ln = lineOf(m, from + seg.search(/\S/)); if (keys.has(kk[1])) res.push({ what: `export const ${r[1]}: مفتاح ${kk[1]}`, line: ln, first: keys.get(kk[1]) }); else keys.set(kk[1], ln); };
    for (let k = a + 1; k < b; k++) { const c = m[k]; if ('{(['.includes(c)) depth++; else if ('})]'.includes(c)) depth--; else if (c === ',' && depth === 0) { take(start, k); start = k + 1; } }
    take(start, b);
  }
  return res;
};
// اختبار ذاتي: حالة مزروعة لازم تقع، والسليمة تعدّي
{
  let st = 0; const t = (n, c) => { if (!c) { console.log('FAIL الاختبار الذاتي:', n); st++; } };
  t('method مكرّرة', dups('class A {\n  dim(t) { return 1; }\n  other() { }\n  dim() { return 2; }\n}').length === 1);
  t('getter+setter مسموح', dups('class A { get x() { return 1; } set x(v) { } }').length === 0);
  t('static وinstance بنفس الاسم مسموح', dups('class A { static f() { } f() { } }').length === 0);
  t('static مكرّر', dups('class A { static f() { } static f() { } }').length === 1);
  t('method جوه نص أو تعليق مش بتتعدّ', dups("class A { f() { const s = 'g() { } g() { }'; } // g() { }\n g() { } }").length === 0);
  t('مفتاح مكرّر في export const', dups('export const X = { a: 1, b: { a: 2 }, a: 3 };').length === 1);
  t('مفاتيح مختلفة وspread', dups('export const X = { a: 1, ...Y, b: 2, c };').length === 0);
  t('class متداخلة بتتحسب لوحدها', dups('class A { f() { class B { g() { } } } g() { } }').length === 0);
  if (st) process.exit(1);
}
const files = [];
const walk = d => { for (const f of readdirSync(d)) { if (f === 'node_modules' || f.startsWith('.')) continue; const p = join(d, f), s = statSync(p); if (s.isDirectory()) walk(p); else if (/\.(js|mjs)$/.test(f)) files.push(p); } };
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
if (process.argv[1]?.endsWith('guard-dup.mjs')) {
  if (args.length) files.push(...args); else walk(join(root, 'js'));
  let bad = 0;
  for (const f of files) for (const d of dups(readFileSync(f, 'utf8'))) { bad++; console.log('FAIL', (relative(root, f) || f) + ':' + d.line, d.what, '(الأولى في سطر ' + d.first + ')'); }
  console.log(bad ? `FAIL ${bad} تعريف مكرّر` : `OK ${files.length} ملف: مفيش تعريف مكرّر`); process.exit(bad ? 1 : 0);
}
