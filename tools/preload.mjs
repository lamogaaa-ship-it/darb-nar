// قايمة modulepreload في index.html: كل ملفات الكود اللي الصفحة بتحتاجها وهي بتفتح تتطلب مرة واحدة، بدل ما كل طبقة import تستنى اللي قبلها.
//   node tools/preload.mjs          بيكتب القايمة      node tools/preload.mjs --check   بيقع لو القايمة مش مطابقة (tests/pages.mjs بينده stale())
// اللي بيتحمّل بـimport() وقت الحاجة (الكشف مثلًا) مش في القايمة عن قصد. القايمة لازم تفضل بعد الـimportmap.
import { readFileSync, writeFileSync } from 'node:fs'; import { dirname, join, normalize } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), page = join(root, 'index.html'), read = p => readFileSync(join(root, p), 'utf8');
const A = '<!-- preload: tools/preload.mjs -->', B = '<!-- /preload -->';

export function build(html = read('index.html')) {
  const map = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports, roots = [...html.matchAll(/<script type="module" src="([^"]+)"/g)].map(m => m[1]), depth = new Map();
  const walk = (p, d) => {
    if (depth.has(p) && depth.get(p) <= d) return; depth.set(p, d);
    for (const [, s] of read(p).matchAll(/(?:^|[;\n])\s*(?:import|export)\s*(?:[^'";]*?\sfrom\s*)?['"]([^'"]+)['"]/g)) { const q = map[s] ? normalize(map[s]) : s.startsWith('.') ? normalize(join(dirname(p), s)) : null; if (!q) throw new Error(`${p}: import مش معروف ${s}`); walk(q, d + 1); }
  };
  for (const r of roots) walk(r, 0);
  const list = [...depth].filter(([p]) => !roots.includes(p)).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)).map(([p]) => `<link rel="modulepreload" href="${p}">`), block = A + '\n' + list.join('\n') + '\n' + B, re = new RegExp(A + '[\\s\\S]*?' + B);
  return { html: re.test(html) ? html.replace(re, block) : html.replace(/(<script type="importmap">.*?<\/script>)/s, '$1\n' + block), n: list.length };
}
export const stale = () => { const h = read('index.html'); return build(h).html !== h; };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const h = read('index.html'), r = build(h); if (process.argv[2] === '--check') { if (r.html !== h) { console.log('FAIL القايمة قديمة: node tools/preload.mjs'); process.exit(1); } console.log(`OK   ${r.n} ملف`); }
  else { writeFileSync(page, r.html); console.log(`${r.n} ملف`); }
}
