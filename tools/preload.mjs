// بداية الصفحة (boot) في index.html: رقم النسخة، وقايمة ملفات الكود، والسكربت اللي بيشغّلهم.
//   node tools/preload.mjs          بيكتبها. شغّله بعد أي ملف أو import جديد، وبعد أي تغيير في js/ui/version.js
//   node tools/preload.mjs --check  بيقع لو قديمة (tests/pages.mjs بينده stale())
// ليه: GitHub Pages بيخلّي المتصفح يحتفظ بكل ملف 10 دقايق. بعد أي نشر، اللي كان فاتح اللعبة كان بياخد صفحة جديدة مع كود قديم، والزراير بتموت (حصل في 0.8).
//   - كل ملف في js/ وcss/ عنوانه فيه رقم النسخة (?v=)، والـimportmap بيحوّل كل import ليه. عنوان جديد = مستحيل ييجي قديم من أي كاش. vendor/ من غير رقم عشان مايتنزّلش مع كل نسخة
//     (مراجعة الملفات بـfetch no-cache اتجرّبت: Safari بيسيب القديم في الذاكرة، وفي التبويب الخاص بينزّل الكود مرتين)
//   - الموديلات والأصوات من غير رقم: أول فتحة بعد أي نسخة جديدة كل fetch بيتراجع مع السيرفر. وملفات الـworker زيهم (الـimportmap مابيوصلوش)
//   - لو حاجة وقعت أو النشر لسه بيوصل (VERSION مش زي الصفحة): بتجدّد الملفات وتفتح تاني لوحدها مرة واحدة، وبعدها رسالة «ماحملتش»
// لازم رقم النسخة يتغيّر مع كل نشر، وإلا مفيش حاجة من ده هتشتغل
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'; import { dirname, join, normalize, relative } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), page = join(root, 'index.html'), read = p => readFileSync(join(root, p), 'utf8');
const A = '<!-- boot: tools/preload.mjs -->', B = '<!-- /boot -->', MAIN = ['js/errlog.js', 'js/flags.js', 'js/flagbind.js', 'js/ui/settings.js', 'js/ui/screen.js', 'js/ui/credits.js', 'js/main.js'];

function boot(FIRST, WORKER, MAIN) {
  const h = document.documentElement, build = h.dataset.build, ready = () => h.classList.contains('ready'), v = f => f.startsWith('js/') ? f + '?v=' + build : f;
  const mem = (s, k, v) => { try { return v ? window[s].setItem(k, v) : window[s].getItem(k); } catch { } }, add = (t, o) => document.head.appendChild(Object.assign(document.createElement(t), o));
  const pull = (list, cache) => Promise.all(list.map(f => fetch(f, { cache }).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.arrayBuffer(); })));
  const show = () => h.classList.add('noboot'); let healing = false;
  // auto: لوحدها مرة واحدة لكل نسخة. بترجّع true لو هتفتح الصفحة من جديد
  const heal = window.dnHeal = auto => { if (healing) return true; if (auto) { if (mem('sessionStorage', 'dn-heal') === build) return false; mem('sessionStorage', 'dn-heal', build); if (mem('sessionStorage', 'dn-heal') !== build) return false; } healing = true; pull([...FIRST, ...MAIN].map(v).concat(WORKER), 'reload').then(() => location.reload(), () => { healing = false; show(); }); return true; };
  const fail = () => { if (!ready() && !heal(true)) show(); };
  // error من ملفاتنا بس (اسم الملف فاضي في أخطاء الـimport على Safari)، مش من إضافة في المتصفح
  // + السجل (js/errlog.js): أي خطأ قبل ما errlog يتحمّل بيستنى في dnQ (50 بالكتير) وهو بيسحبه. مفيش حاجة بتتبعت
  const q = (k, m) => { const a = window.dnQ ||= []; if (!Array.isArray(a) || a.length < 50) a.push([k, String(m).slice(0, 160)]); };
  addEventListener('error', e => { if (e.message && (!e.filename || e.filename.startsWith(location.origin))) q('error', e.message); if (e.message && !ready() && (!e.filename || e.filename.startsWith(location.origin))) setTimeout(fail, 1500); });
  addEventListener('unhandledrejection', e => q('reject', e.reason?.message ?? e.reason));
  // النت اتعلّق: 15 ثانية ولا ملف وصل. لو وصل بعدها، ready بتشيل الرسالة
  let seen = -1; const dog = setInterval(() => { if (ready()) return clearInterval(dog); const n = performance.getEntriesByType('resource').length; if (n === seen) show(); seen = n; }, 15000);
  if (mem('localStorage', 'dn-build') !== build) { const f = window.fetch; window.fetch = (u, o) => f.call(window, u, { cache: 'no-cache', ...o }); addEventListener('load', () => pull(WORKER, 'no-cache').catch(() => { })); }
  for (const f of FIRST) add('link', { rel: 'modulepreload', href: v(f) });
  const run = () => { for (const f of MAIN) add('script', { type: 'module', async: false, src: v(f), onerror: fail }); }; document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', run) : run();
}

export function build(html = read('index.html')) {
  const three = './vendor/three.module.min.js', depth = new Map(), v = read('js/ui/version.js').match(/VERSION = '([^']+)'/)[1];
  const imports = p => [...read(p).matchAll(/(?:^|[;\n])\s*(?:import|export)\s*(?:[^'";]*?\sfrom\s*)?['"]([^'"]+)['"]/g)].map(([, s]) => { if (s === 'three') return normalize(three); if (s.startsWith('.')) return normalize(join(dirname(p), s)); throw new Error(`${p}: import مش معروف ${s}`); });
  const walk = (p, d, seen) => { if (seen.has(p) && seen.get(p) <= d) return seen; seen.set(p, d); for (const q of imports(p)) walk(q, d + 1, seen); return seen; };
  for (const r of MAIN) walk(r, 0, depth);
  const js = readdirSync(join(root, 'js'), { recursive: true, withFileTypes: true }).filter(f => f.isFile() && f.name.endsWith('.js')).map(f => relative(root, join(f.parentPath, f.name))).filter(p => !p.startsWith('js/lab/')).sort();
  const first = [...depth].filter(([p]) => !MAIN.includes(p)).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)).map(([p]) => p), worker = [...new Set(['js/eye-worker.js', ...walk('js/eye-core.js', 0, new Map()).keys()])].filter(p => p.startsWith('js/')).sort();
  const map = `{"imports":{"three":"${three}",\n` + js.map(p => `"./${p}":"./${p}?v=${v}"`).join(',\n') + '\n}}', list = a => '[\n' + a.map(p => `'${p}',`).join('\n') + '\n]';
  const block = `${A}\n<script type="importmap">${map}</script>\n<script>\n(${boot})(${list(first)}, ${list(worker)}, ${JSON.stringify(MAIN).replaceAll('"', "'")});\n</script>\n${B}`;
  html = html.replace(/<html([^>]*?)(?: data-build="[^"]*")?>/, `<html$1 data-build="${v}">`).replace(/(<link rel="stylesheet" href="css\/[^"?]+)(?:\?v=[^"]*)?"/g, `$1?v=${v}"`);
  const i = html.indexOf(A), j = html.indexOf(B); if (i < 0 || j < i) throw new Error('علامات boot مش موجودة في index.html'); return { html: html.slice(0, i) + block + html.slice(j + B.length), n: first.length, js: js.length, v };
}
// صفحات القياس (js/lab/): مش في الرئيسية ولا في اللعب. كل صفحة بتاخد رقم النسخة على ملف كودها وملف الرقم، عشان نفس مشكلة الكاش مايحصلش فيها
const LAB = { 'models.html': { main: 'js/lab/models.js', imports: ['js/ui/version.js'] }, 'space.html': { main: 'js/lab/space.js', imports: ['js/ui/version.js', 'js/lab/space-math.js'] } };
export function buildLab(file, html = read(file)) {
  const v = read('js/ui/version.js').match(/VERSION = '([^']+)'/)[1], { main, imports } = LAB[file]; html = html.replace(/<html([^>]*?)(?: data-build="[^"]*")?>/, `<html$1 data-build="${v}">`);
  const i = html.indexOf(A), j = html.indexOf(B); if (i < 0 || j < i) throw new Error(`علامات boot مش موجودة في ${file}`);
  const block = `${A}\n<script type="importmap">{"imports":{${imports.map(p => `"./${p}":"./${p}?v=${v}"`).join(',')}}}</script>\n<script type="module" src="${main}?v=${v}"></script>\n${B}`;
  return html.slice(0, i) + block + html.slice(j + B.length);
}
export const stale = () => { const h = read('index.html'); return build(h).html !== h || Object.keys(LAB).some(f => buildLab(f) !== read(f)); };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const h = read('index.html'), r = build(h); if (process.argv[2] === '--check') { if (r.html !== h || Object.keys(LAB).some(f => buildLab(f) !== read(f))) { console.log('FAIL بداية الصفحة قديمة: node tools/preload.mjs'); process.exit(1); } } else { writeFileSync(page, r.html); for (const f of Object.keys(LAB)) writeFileSync(join(root, f), buildLab(f)); }
  console.log(`OK   نسخة ${r.v}: ${r.n} ملف في الأول، و${r.js} ملف كود عنوانهم فيه رقم النسخة`);
}
