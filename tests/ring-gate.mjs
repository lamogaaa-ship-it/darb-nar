// حلقات العين السريعة (sure-seen / sure-count على #cross::before) مقفولة ورا علامة على الجذر: html[data-ring] = نسخة /next/ بس (NEXT === true).
// الرابط الأساسي (NEXT = false) = شكل 0.9.3 بالحرف: الكلاسين دول من غير شكل هناك، حتى لو EYE2.fast مفتوح (الماتش الخاص) و detect.js حط sure.
// أ) node: كل سلكتور فيه sure-seen/sure-count أو #cross::before في css/hud.css لازم يبدأ بـ html[data-ring].  ب) node: js/ui/trialboot.js بيحط العلامة لما NEXT === true وماحطهاش لما false (نسخة مؤقتة بنفس طريقة tools/next.mjs).
// ج) متصفح (844×390، محاكاة على الماك): من غير العلامة #cross.sure-count و sure-seen = ::before نفس اللي من غير كلاس (مفيش حلقة) والنقطة 4px؛ ومعاها الحلقات (dashed/solid) والنقطة 6px.
// node tests/ring-gate.mjs [url]     NODE_ONLY=1 = أ وب بس     OUT=<dir> = لقطتين (base.png و next.png)
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = new URL('..', import.meta.url).pathname, bad = [], res = {};
const ok = (c, m) => { if (!c) bad.push(m); };
// أ) CSS ثابت
const css = readFileSync(root + 'css/hud.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const sel = [...css.matchAll(/([^{}]+)\{/g)].map(m => m[1].trim()).filter(s => s && !s.startsWith('@') && !/^(from|to|\d+%)/.test(s));
const ringy = sel.flatMap(s => s.split(',').map(x => x.trim())).filter(x => /sure-(seen|count)|#cross::before/.test(x));
res.cssRingSelectors = ringy.length;
ok(ringy.length >= 8, `أ) لقيت ${ringy.length} سلكتور حلقات بس (المفروض 8 أو أكتر): الفحص مش بيشوف الحلقات`);
for (const x of ringy) ok(/^html\[data-ring\]\s/.test(x), `أ) سلكتور حلقة من غير html[data-ring]: ${x.slice(0, 90)}`);
// ب) trialboot: العلامة مرتبطة بـNEXT
const T = mkdtempSync(join(tmpdir(), 'ring-'));
try {
  const nextSrc = readFileSync(root + 'js/next.js', 'utf8'), tb = readFileSync(root + 'js/ui/trialboot.js', 'utf8');
  ok(/export const NEXT = false;/.test(nextSrc), 'ب) js/next.js: NEXT مش false في المستودع');
  for (const [tag, v] of [['on', true], ['off', false]]) {
    mkdirSync(join(T, tag, 'js/ui'), { recursive: true }); writeFileSync(join(T, tag, 'js/next.js'), nextSrc.replace(/export const NEXT = false;/, `export const NEXT = ${v};`)); writeFileSync(join(T, tag, 'js/ui/trialboot.js'), tb);
    const el = { dataset: {} }; globalThis.document = { documentElement: el }; await import(pathToFileURL(join(T, tag, 'js/ui/trialboot.js')).href + '?' + tag); delete globalThis.document;
    res['trialboot_' + tag] = el.dataset.ring ?? null; ok(el.dataset.ring === (v ? '1' : undefined), `ب) NEXT=${v}: dataset.ring = ${el.dataset.ring} (المفروض ${v ? "'1'" : 'مش موجودة'})`);
  }
} finally { rmSync(T, { recursive: true, force: true }); }
// ج) متصفح
if (!process.env.NODE_ONLY) {
  const { open } = await import('./lib.mjs'), url = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), { b, c } = await open('chromium', { w: 844, h: 390 });
  try {
    const p = await c.newPage(); await p.goto(url + '/?debug'); await p.waitForFunction(() => window.__dn); await p.evaluate(() => { document.getElementById('hud').classList.add('on'); document.body.dataset.screen = 'hud'; });
    const read = () => p.evaluate(() => { const c = document.getElementById('cross'), out = {}, cs = (el, ps) => getComputedStyle(el, ps), pick = (el, ps) => { const s = cs(el, ps); return { content: s.content, display: s.display, bt: s.borderTopStyle + ' ' + s.borderTopWidth, w: s.width, h: s.height, animation: s.animationName }; };
      for (const k of ['', 'sure-seen', 'sure-count']) { c.classList.remove('sure-seen', 'sure-count'); if (k) c.classList.add(k); c.style.setProperty('--g', '12px'); out[k || 'none'] = { before: pick(c, '::before'), dot: cs(c.querySelector('u')).width }; }
      c.classList.remove('sure-seen', 'sure-count'); return { out, ring: document.documentElement.dataset.ring ?? null, screen: innerWidth + 'x' + innerHeight }; });
    const base = await read(); res.base = base;
    ok(base.ring === null, `ج) الرابط الأساسي فيه data-ring = ${base.ring}`);
    for (const k of ['sure-seen', 'sure-count']) { ok(JSON.stringify(base.out[k].before) === JSON.stringify(base.out.none.before), `ج) أساسي ${k}: ::before ${JSON.stringify(base.out[k].before)} غير اللي من غير كلاس ${JSON.stringify(base.out.none.before)}`); }
    ok(base.out['sure-count'].dot === base.out.none.dot, `ج) أساسي sure-count: النقطة ${base.out['sure-count'].dot} (المفروض ${base.out.none.dot})`);
    if (process.env.OUT) { mkdirSync(process.env.OUT, { recursive: true }); const shot = async f => { await p.evaluate(() => { const c = document.getElementById('cross'); c.classList.remove('sure-seen', 'sure-count'); c.classList.add('sure-count', 'enemy'); c.style.setProperty('--g', '12px'); }); await p.waitForTimeout(400); const r = await p.evaluate(() => { const r = document.getElementById('cross').getBoundingClientRect(); return { x: r.x - 40, y: r.y - 40, width: 80, height: 80 }; }); await p.screenshot({ path: process.env.OUT + '/' + f, clip: r }); }; await shot('base.png'); }
    await p.evaluate(() => { document.documentElement.dataset.ring = '1'; });   // = اللي js/ui/trialboot.js بيعمله لما NEXT === true
    const nx = await read(); res.next = nx;
    ok(nx.out['sure-seen'].before.content !== 'none' && /dashed/.test(nx.out['sure-seen'].before.bt), `ج) تجربة sure-seen: مفيش حلقة مقطّعة ${JSON.stringify(nx.out['sure-seen'].before)}`);
    ok(nx.out['sure-count'].before.content !== 'none' && /solid/.test(nx.out['sure-count'].before.bt), `ج) تجربة sure-count: مفيش حلقة مصمتة ${JSON.stringify(nx.out['sure-count'].before)}`);
    ok(nx.out['sure-count'].dot === '6px' && nx.out.none.before.content === 'none', `ج) تجربة: نقطة count ${nx.out['sure-count'].dot} (6px) ومن غير كلاس بدون حلقة`);
    if (process.env.OUT) { const c = await p.evaluate(() => 1); await p.evaluate(() => { const c = document.getElementById('cross'); c.classList.remove('sure-seen', 'sure-count'); c.classList.add('sure-count', 'enemy'); }); await p.waitForTimeout(400); const r = await p.evaluate(() => { const r = document.getElementById('cross').getBoundingClientRect(); return { x: r.x - 40, y: r.y - 40, width: 80, height: 80 }; }); await p.screenshot({ path: process.env.OUT + '/next.png', clip: r }); }
  } finally { await b.close(); }
}
console.log(JSON.stringify(res, null, 1));
if (bad.length) { console.log('FAIL ' + bad.length); for (const m of bad) console.log('  ' + m); process.exit(1); }
console.log('ring-gate OK');
