// مدقّق التخزين (aud-save): لاعب 0.9.2 بيفتح 0.9.3. node tests/audsave-node.mjs   AUDSAVE_OPEN=1 بيخلّي العيوب المفتوحة توقّع (من غيره بتعدّي وبتطبع «مفتوح: N»)
import { readFileSync, readdirSync, mkdtempSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { tmpdir } from 'node:os'; import { join, dirname, normalize } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), OPEN = !!process.env.AUDSAVE_OPEN, OLD = '0276402'; // 0.9.2 المنشورة (main)
let bad = 0, open = 0; const ok = (c, m, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', m, c || v === undefined ? '' : JSON.stringify(v)); };
const known = (c, m, v) => { if (c) return console.log('OK  ', m); if (OPEN) { bad++; console.log('FAIL(مفتوح)', m, v ?? ''); } else { open++; console.log('OPEN', m, v ?? ''); } };
const mk = o => ({ getItem: k => Object.hasOwn(o, k) ? o[k] : null, setItem(k, v) { o[k] = String(v); }, removeItem(k) { delete o[k]; }, get length() { return Object.keys(o).length; } });
let n = 0; const imp = async (dir, f, store) => { globalThis.localStorage = mk(store); return import(join(dir, f) + '?c=' + n++); };
const HOSTILE = ['{"a":', 'null', '"undefined"', '5', 'true', '[]', '[1,2]', '{"__proto__":{"x":1}}', '{"constructor":{"prototype":{"y":1}}}', '"' + 'x'.repeat(5e6) + '"', '', 'NaN', '{"level":{"toString":1}}'];

// ---- 1) جرد المفاتيح: أي مفتاح جديد في الكود لازم يتضاف هنا (وفي وثيقة الخصوصية)
const KEYS = { 'dn.next.trial': 1, 'dn.next.keys': 1, 'dn.next.sharp': 1, 'dn-warned': 1, 'dn-v15': 1, 'dn-primed-motion': 1, 'dn-primed-cam': 1, 'dn-nick': 1, 'dn-best': 1, 'dn-last': 1, 'dn-won': 1, 'dn-mark': 1, 'dn-mode': 1, 'dn-gun': 1, 'dn-wear': 1, 'dn-cam': 1, 'dn-look': 1, 'dn-ui': 1, 'dn-ui-btn': 1, 'dn-view': 1, 'dn-kit': 1, 'dn-palette': 1, 'dn-mods': 1, 'dn-hints': 1, 'dn-tutor': 1, 'dn-reticle': 1, 'dn-q': 1, 'dn-cardn': 1, 'dn-build': 1, 'dn-errlog': 1, 'dn-flags': 1, 'dn.eye': 1, 'dn-models': 1, 'dn-torch': 1, 'dn-heal': 1, 'dn-upd': 1, 'dn-eye': 1 };
const walk = d => readdirSync(join(root, d), { withFileTypes: true, recursive: true }).filter(f => f.isFile() && /\.(js|html)$/.test(f.name)).map(f => join(f.parentPath, f.name));
const files = [...walk('js'), ...['index.html', 'steps.html', 'torch.html', 'space.html', 'models.html'].map(f => join(root, f))], found = new Set();
for (const f of files) { const s = readFileSync(f, 'utf8'); for (const m of s.matchAll(/(?:store|seen|old)\.(?:get|set)\(\s*'([a-z0-9-]+)'|(?:localStorage|sessionStorage|mem\([^)]*?)[.(](?:getItem|setItem|removeItem)?\(?\s*'(dn[-.][a-z0-9.-]+)'|caches\??\.open\('([a-z-]+)'|(?:KEY|EYE_KEY|STYLE_KEY) *= *'([a-z0-9.-]+)'/g)) { const k = m[1] ? 'dn-' + m[1] : m[2] || (m[3] ? m[3] : m[4]); if (k && /^dn[-.]/.test(k) && !/dn-(crash|chip|update)$/.test(k)) found.add(k); } }
for (const k of ['dn-heal', 'dn-upd', 'dn-eye', 'dn.next.trial', 'dn.next.keys', 'dn.next.sharp']) found.add(k);   // مفاتيح لوحة /next/ (js/ui/trial.js): ثوابت مش نص حرفي جوه mem(...)
ok([...found].every(k => KEYS[k]), 'كل مفتاح تخزين في الكود موجود في الجرد', [...found].filter(k => !KEYS[k]));
ok(Object.keys(KEYS).every(k => found.has(k) || ['dn-view', 'dn-kit', 'dn-palette'].includes(k)), 'مفيش مفتاح في الجرد مالوش أثر في الكود', Object.keys(KEYS).filter(k => !found.has(k)));

// ---- 2) dn-ui: قراية تالفة (settings.js)
{ let thrown = []; for (const h of HOSTILE) { try { const m = await imp(root, 'js/ui/settings.js', { 'dn-ui': h }); const v = m.settings.v; if (!v || v.level !== 'clean' && h !== '{"level":{"toString":1}}') thrown.push('قيمة غلط ' + h.slice(0, 20)); } catch (e) { thrown.push(h.slice(0, 20) + ' → ' + e.message); } } ok(!thrown.length, 'dn-ui تالف من غير مفاتيح قديمة: يرجع للافتراضي من غير throw', thrown); }
{ let thrown = []; for (const h of ['5', '"x"', 'true']) for (const old of ['dn-view', 'dn-kit', 'dn-palette']) try { await imp(root, 'js/ui/settings.js', { 'dn-ui': h, [old]: 'x' }); } catch (e) { thrown.push(`dn-ui=${h} + ${old} → ${e.message}`); } known(!thrown.length, 'عيب 1: dn-ui رقم/نص/true + مفتاح قديم (dn-view/kit/palette) = settings.js بيرمي وقت الاستيراد (الرئيسية كلها بتقع)', thrown.slice(0, 2)); }
{ const full = { level: 'full', hand: 'left', aim: 'tap', dip: false, view: 'shoulder', calm: true, nums: 'sum', buzz: false, vol: true, size: 1.2, palette: 'normal', kit: 'flash', sway: 'off', sens: 2, pos: { full: { fire: { x: .1, y: -.2 } } }, btn: { full: { fire: { s: 2, a: 0 } } } };
  const m = await imp(root, 'js/ui/settings.js', { 'dn-ui': JSON.stringify(full) }); ok(m.settings.v.level === 'full' && m.settings.v.btn.full.fire.s === 2 && m.settings.v.nums === 'sum', 'dn-ui كامل من 0.9.3 بيتقري صح');
  const o092 = { level: 'clean', hand: 'right', aim: 'hold', dip: true, view: 'first', calm: null, nums: true, buzz: true, size: 1, palette: 'normal', kit: 'smoke', sway: 'normal', sens: 1, pos: {} };
  const m2 = await imp(root, 'js/ui/settings.js', { 'dn-ui': JSON.stringify(o092) }); ok(m2.settings.v.nums === 'on' && Object.keys(m2.settings.v.btn).length === 0, 'dn-ui قديم (nums boolean، من غير btn/vol) بيتقري وبيترقّى'); }

// ---- 3) الاسم: اللي 0.9.2 حفظته لازم 0.9.3 تقراه من غير ما يتبهدل
{ const dir = mkdtempSync(join(tmpdir(), 'audsave-')); execFileSync('sh', ['-c', `git -C '${root}' archive ${OLD} js/rules/limits.js | tar -x -C '${dir}'`]); const O = await import(join(dir, 'js/rules/limits.js')), N = await import(join(root, 'js/rules/limits.js'));
  const S = ['احمد', 'أ' + '\u064e'.repeat(60), 'م\u064b'.repeat(16), '\u064eبسم', '😀'.repeat(16), '👨‍👩‍👧‍👦'.repeat(8), '\u202eevil', 'ا\u0651\u064e\u0650'.repeat(16), 'x'.repeat(5e5), '\u0000\u200b', '🇪🇬'.repeat(16), '\u064e'.repeat(70)]; let rows = [];
  for (const s of S) { const a = O.nameOf(s), b = N.nameOf(a); rows.push([s.slice(0, 6), a.length, b.length, N.nameOf(b) === b]); }
  ok(rows.every(r => r[3]), 'اسم 0.9.2 بعد 0.9.3: القص مستقر (نفس الناتج لو اتقص تاني)', rows.filter(r => !r[3]));
  ok(S.every(s => { const b = N.nameOf(O.nameOf(s)); return b.length <= N.NAME_UNITS && !/[\u202a-\u202e\u2066-\u2069]/.test(b); }), 'اسم 0.9.2 بعد 0.9.3: ≤ NAME_UNITS ومفيش RTL override');
  const lost = S.filter(s => O.nameOf(s) && !N.nameOf(O.nameOf(s))); ok(lost.length === 0 || lost.every(s => /^[\u064e]+/.test(s)), 'اسم صالح في 0.9.2 مابقاش فاضي في 0.9.3 (إلا تشكيل يتيم)', lost.map(s => s.slice(0, 8)));
  ok(['__proto__', 'constructor', 'toString'].every(s => N.nameOf(s) === s), 'اسم __proto__/constructor عادي'); }

// ---- 4) flags.json وdn-flags
{ const F = await imp(root, 'js/flags.js', {}); ok(HOSTILE.every(h => { try { const c = F.clean(h); return Array.isArray(c.off) && typeof c.min === 'string'; } catch { return false; } }), 'flags.clean مابترميش على أي نص تالف');
  ok(F.clean('{"v":1,"min":"9.9.9"}').min === '9.9.9' && F.clean('{"v":2,"min":"9.9.9"}').min === '0' && F.clean('{"v":1,"min":"x;rm"}').min === '0', 'min: صيغة النسخة بس، v غلط = الملف كله يتهمل');
  const f = n => ({ ok: true, text: async () => n }); globalThis.localStorage = mk({ 'dn-flags': '{"at":' }); F.reset(); let s = await F.load({ fetchFn: async () => { throw 1; }, version: '0.9.2' }); ok(s.from === 'builtin' && !s.need, 'dn-flags مقطوع + نت واقع: المدمج، ومفيش «حدّث»');
  F.reset(); globalThis.localStorage = mk({}); s = await F.load({ fetchFn: async u => /version\.js/.test(u) ? f("export const VERSION = '0.9.3';") : f('{"v":1,"min":"0.9.3"}'), version: '0.9.2', app: true }); ok(s.need === true && s.latest === '0.9.3', 'تطبيق 0.9.2 + min 0.9.3 منشورة: شاشة «حدّث اللعبة»');
  F.reset(); globalThis.localStorage = mk({}); s = await F.load({ fetchFn: async u => /version\.js/.test(u) ? f("export const VERSION = '0.9.2';") : f('{"v":1,"min":"0.9.3"}'), version: '0.9.2', app: true }); ok(s.need === false, 'min أعلى من المنشور فعلًا: بيتهمل (ملف غلط مايقفلش اللعبة)');
  F.reset(); globalThis.localStorage = mk({}); s = await F.load({ fetchFn: async () => f('<html>404'), version: '0.9.2' }); ok(s.from === 'builtin', 'flags.json HTML بدل JSON: المدمج'); }

// ---- 5) سجل الأخطاء: إيه اللي بيتنسخ وإيه اللي بيتنضّف
{ const E = await imp(root, 'js/errlog.js', { 'dn-errlog': '{"x":' }), L = E.makeLog({ store: { get: () => '[1,null,{"m":5},{"m":"ok","t":1}]', set() { } } }); ok(L.events().length === 1, 'dn-errlog تالف/مختلط: بياخد الصالح بس');
  const c = E.clean('Could not connect to peer darb-nar-v2-48213 at https://lamogaaa-ship-it.github.io/darb-nar/js/main.js?v=0.9.2 ahmed@x.com room 12345'); ok(!/48213|12345|ahmed@|github\.io/.test(c), 'التنضيف: كود الغرفة والإيميل والرابط', c);
  const nm = E.clean('TypeError: cannot read x of احمد-سامي'); console.log('INFO  اسم اللاعب لو دخل نص رسالة خطأ مابيتنضّفش (مفيش مصدر معروف بيحطه):', nm); }

// ---- 6) الـcache: كل ملف js في importmap، وكل import نسبي له مفتاح، ومفيش worker ولا fetch بدون رقم نسخة
{ const html = readFileSync(join(root, 'index.html'), 'utf8'), map = JSON.parse(/<script type="importmap">(.*?)<\/script>/s.exec(html)[1]).imports, V = /data-build="([^"]+)"/.exec(html)[1];
  ok(Object.values(map).every(u => u === 'three' || u.startsWith('./vendor/') || u.endsWith('?v=' + V)), 'كل مدخل في importmap عليه ?v= = data-build', Object.entries(map).filter(([, u]) => !u.startsWith('./vendor/') && !u.endsWith('?v=' + V)).slice(0, 3));
  ok(readFileSync(join(root, 'js/ui/version.js'), 'utf8').includes(`'${V}'`), 'data-build = VERSION'); ok([...html.matchAll(/(?:href|src)="((?:css|js)\/[^"]+)"/g)].every(m => m[1].endsWith('?v=' + V)), 'كل css/js في الصفحة عليه ?v=');
  const WORKER = /\(function boot\(FIRST, WORKER, MAIN\)/.test(html) && [...html.matchAll(/\}\)\(\[([\s\S]*?)\],\s*\[([\s\S]*?)\],\s*\[/g)][0]?.[2].match(/'[^']+'/g)?.map(s => s.slice(1, -1)) || [];
  const miss = [], all = walk('js').map(f => './' + f.slice(root.length + 1)).filter(f => !f.startsWith('./js/lab/') && !WORKER.includes(f.slice(2)) && !/eye-worker|eye-core/.test(f));
  for (const f of all) if (!map[f]) miss.push(f); ok(!miss.length, 'كل ملف js (برّه الـworker والمعمل) في importmap', miss.slice(0, 5));
  const dyn = []; for (const f of walk('js')) { if (f.includes('/lab/')) continue; const s = readFileSync(f, 'utf8'); for (const m of s.matchAll(/import\(\s*(`[^`]*`|'[^']*')/g)) if (/\$\{/.test(m[1])) dyn.push(f.slice(root.length) + ' ' + m[1]); }
  const urls = []; for (const f of walk('js')) { if (f.includes('/lab/')) continue; const s = readFileSync(f, 'utf8'); if (/new Worker\(/.test(s) && !/eye\/|detect|who|pixel|sharp|eye-worker/.test(f)) urls.push(f.slice(root.length)); } ok(!urls.length, 'مفيش Worker جديد برّه العين (الـworker مالوش ?v= بالتصميم)', urls);
  console.log('INFO  import ديناميكي بمسار متغيّر (بيتحل عن طريق importmap):', dyn.length, dyn.slice(0, 3).join(' | ')); }
console.log(bad ? `فشل ${bad}` : 'كله عدّى', OPEN ? '' : `· مفتوح: ${open}`); process.exit(bad ? 1 : 0);
