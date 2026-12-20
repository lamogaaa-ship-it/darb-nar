// بداية الصفحة (boot) في index.html: رقم النسخة، وقايمة ملفات الكود، والسكربت اللي بيشغّلهم.
//   node tools/preload.mjs          بيكتبها. شغّله بعد أي ملف أو import جديد، وبعد أي تغيير في js/ui/version.js
//   node tools/preload.mjs --check  بيقع لو قديمة (tests/pages.mjs بينده stale())
// ليه: GitHub Pages بيخلّي المتصفح يحتفظ بكل ملف 10 دقايق. بعد أي نشر، اللي كان فاتح اللعبة بياخد صفحة جديدة مع كود قديم، والزراير بتموت (حصل في 0.8).
// فالصفحة بتقارن رقمها بآخر نسخة اشتغلت هنا:
//   نفسها     كل الملفات تتطلب مرة واحدة (modulepreload) من الكاش
//   مفيش كاش   زي الأولى، من الشبكة
//   اتغيّرت   كل ملف يتراجع مع السيرفر الأول (اللي ماتغيّرش بيرد 304)، وبعدها الكود يشتغل، وأي fetch في الفتحة دي بيتراجع برضه
//   وقعت      بتجدّد كل الملفات وتفتح تاني لوحدها مرة واحدة، وبعدها رسالة «ماحملتش»
// لازم رقم النسخة يتغيّر مع كل نشر، وإلا مفيش حاجة من ده هتشتغل
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'; import { dirname, join, normalize, relative } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), page = join(root, 'index.html'), read = p => readFileSync(join(root, p), 'utf8');
const A = '<!-- boot: tools/preload.mjs -->', B = '<!-- /boot -->', MAIN = ['js/ui/settings.js', 'js/ui/screen.js', 'js/ui/credits.js', 'js/main.js'];

function boot(FIRST, LATER, MAIN) {
  const h = document.documentElement, build = h.dataset.build, ready = () => h.classList.contains('ready'), all = [...FIRST, ...LATER, ...MAIN];
  const mem = (s, k, v) => { try { return v ? window[s].setItem(k, v) : window[s].getItem(k); } catch { } }, add = (t, o) => document.head.appendChild(Object.assign(document.createElement(t), o));
  const pull = cache => Promise.all(all.map(f => fetch(f, { cache }).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.arrayBuffer(); })));
  const show = () => h.classList.add('noboot'); let healing = false;
  // auto: لوحدها مرة واحدة لكل نسخة. بترجّع true لو هتفتح الصفحة من جديد
  const heal = window.dnHeal = auto => { if (healing) return true; if (auto) { if (mem('sessionStorage', 'dn-heal') === build) return false; mem('sessionStorage', 'dn-heal', build); if (mem('sessionStorage', 'dn-heal') !== build) return false; } healing = true; pull('reload').then(() => location.reload(), () => { healing = false; show(); }); return true; };
  const fail = () => { if (!ready() && !heal(true)) show(); };
  addEventListener('error', e => { if (e.message && !ready()) setTimeout(fail, 1500); });
  const run = () => { if (document.readyState === 'loading') return document.addEventListener('DOMContentLoaded', run); for (const src of MAIN) add('script', { type: 'module', async: false, src, onerror: fail }); };
  const go = () => { for (const href of FIRST) add('link', { rel: 'modulepreload', href }); run(); };
  // فيه نسخة محفوظة أصلًا؟ أول زيارة أو تبويب خاص: مفيش حاجة قديمة، فتفتح على طول (في Safari الخاص المراجعة كانت بتنزّل الكود مرتين)
  const kept = () => fetch('js/ui/version.js', { cache: 'only-if-cached', mode: 'same-origin' }).then(r => r.ok, () => false);
  if (mem('localStorage', 'dn-build') === build) go();
  else kept().then(old => { if (!old) return go(); const f = window.fetch; window.fetch = (u, o) => f.call(window, u, { cache: 'no-cache', ...o }); pull('no-cache').then(run, fail); });
}

export function build(html = read('index.html')) {
  const map = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports, depth = new Map(), v = read('js/ui/version.js').match(/VERSION = '([^']+)'/)[1];
  const walk = (p, d) => {
    if (depth.has(p) && depth.get(p) <= d) return; depth.set(p, d);
    for (const [, s] of read(p).matchAll(/(?:^|[;\n])\s*(?:import|export)\s*(?:[^'";]*?\sfrom\s*)?['"]([^'"]+)['"]/g)) { const q = map[s] ? normalize(map[s]) : s.startsWith('.') ? normalize(join(dirname(p), s)) : null; if (!q) throw new Error(`${p}: import مش معروف ${s}`); walk(q, d + 1); }
  };
  for (const r of MAIN) walk(r, 0);
  const first = [...depth].filter(([p]) => !MAIN.includes(p)).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)).map(([p]) => p), later = readdirSync(join(root, 'js'), { recursive: true, withFileTypes: true }).filter(f => f.isFile() && f.name.endsWith('.js')).map(f => relative(root, join(f.parentPath, f.name))).filter(p => !depth.has(p)).sort();
  const list = a => '[\n' + a.map(p => `'${p}',`).join('\n') + '\n]', block = `${A}\n<script>\n(${boot})(${list(first)}, ${list(later)}, ${JSON.stringify(MAIN).replaceAll('"', "'")});\n</script>\n${B}`;
  html = html.replace(/<html([^>]*?)(?: data-build="[^"]*")?>/, `<html$1 data-build="${v}">`).replace(/(<link rel="stylesheet" href="css\/[^"?]+)(?:\?v=[^"]*)?"/g, `$1?v=${v}"`);
  const i = html.indexOf(A), j = html.indexOf(B); if (i < 0 || j < i) throw new Error('علامات boot مش موجودة في index.html'); return { html: html.slice(0, i) + block + html.slice(j + B.length), n: first.length, later: later.length, v };
}
export const stale = () => { const h = read('index.html'); return build(h).html !== h; };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const h = read('index.html'), r = build(h); if (process.argv[2] === '--check') { if (r.html !== h) { console.log('FAIL بداية الصفحة قديمة: node tools/preload.mjs'); process.exit(1); } } else writeFileSync(page, r.html);
  console.log(`OK   نسخة ${r.v}: ${r.n} ملف في الأول، و${r.later} وقت الحاجة`);
}
