// لوحة التجربة (js/ui/trial.js، نسخة /next/ بس): القايمة، العدّاد على 10 طلقات وهمية، نص «انسخ»، والتخزين، والمقاسات، وإن NEXT=false = مفيش زرار ولا تحميل للملف.
// بيخدم الصفحة من سيرفر محلي بيبدّل js/next.js (NEXT) ويطبّق سطور الربط (tests/trial-patch.mjs) على js/main.js في الذاكرة بس، فالاختبار بيشتغل قبل ما المدير يدمج الربط وبعده (idempotent).
//   node tests/trial.mjs     OUT=مجلد للقطات
import { createServer } from 'node:http'; import { readFile, mkdir } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path'; import { fileURLToPath } from 'node:url';
import { patchMain, patchIndex, NEXTJS } from './trial-patch.mjs';
const root = fileURLToPath(new URL('..', import.meta.url)), out = process.env.OUT; if (out) await mkdir(out, { recursive: true });
const { open, lab, expectFail } = await import('./lib.mjs');
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', m); return c; };
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
function serve(next, eye, cam) {
  const reqs = [], s = createServer(async (q, r) => {
    let u = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (u.endsWith('/')) u += 'index.html'; reqs.push(u);
    try {
      let b; if (u === '/js/next.js') b = Buffer.from(NEXTJS(next, eye, cam)); else if (u === '/js/main.js') b = Buffer.from(patchMain(await readFile(join(root, 'js/main.js'), 'utf8'))); else if (u === '/index.html') b = Buffer.from(patchIndex(await readFile(join(root, 'index.html'), 'utf8'))); else b = await readFile(join(root, normalize(u)));
      r.writeHead(200, { 'content-type': MIME[extname(u)] || 'application/octet-stream' }); r.end(b);
    } catch { r.writeHead(404); r.end(); }
  }).listen(0); return { url: 'http://127.0.0.1:' + s.address().port, reqs, close: () => s.close() };
}
const SIZES = [[568, 320], [667, 375], [844, 390], [932, 430]], ONLY = process.env.SIZE;
const rect = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, sel);

// نص خارج من صندوقه، أو عنصرين نص متراكبين (قرار المدير: على 568×320 و667×375 وفي كل حالة: قايمة، شغّالة، سؤال، عدّاد)
const textOk = async (p, tag, what) => {
  const r = await p.evaluate(() => {
    // اللوحة مفتوحة = بتغطّي الزرار (مظلّلة)، فالمقارنة جواها بس
    const roots = [...document.querySelectorAll('#tr-sheet:not([hidden]) .tr-panel')]; if (!roots.length) roots.push(document.querySelector('#tr-btn')); const leaf = [], bad = [];
    const vis = e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
    for (const R of roots) for (const e of [R, ...R.querySelectorAll('*')]) if (vis(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) leaf.push(e);
    for (const e of leaf) { if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow !== 'ellipsis') bad.push('عرض:' + e.textContent.slice(0, 20)); if (e.scrollHeight > e.clientHeight + 1 && getComputedStyle(e).overflow !== 'visible' && !e.classList.contains('tr-grid')) bad.push('ارتفاع:' + e.textContent.slice(0, 20)); }
    const grid = document.querySelector('#tr-sheet:not([hidden]) .tr-grid'), g = grid?.getBoundingClientRect();
    for (let i = 0; i < leaf.length; i++) { const a = leaf[i].getBoundingClientRect(); for (let j = i + 1; j < leaf.length; j++) { const b = leaf[j].getBoundingClientRect(); if (leaf[i].contains(leaf[j]) || leaf[j].contains(leaf[i])) continue; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) { const inGrid = e => grid?.contains(e), clipped = e => inGrid(e) && (e.getBoundingClientRect().top < g.top - 1 || e.getBoundingClientRect().bottom > g.bottom + 1); if (!clipped(leaf[i]) && !clipped(leaf[j])) bad.push('تراكب:' + leaf[i].textContent.slice(0, 12) + '/' + leaf[j].textContent.slice(0, 12)); } } }
    return { n: leaf.length, bad };
  });
  ok(!r.bad.length, `${tag}: ${what}: ${r.n} عنصر نص، من غير خروج من الصندوق أو تراكب${r.bad.length ? ' (' + r.bad.slice(0, 4) + ')' : ''}`);
};
const meet = (a, b) => a && b && a.w > 0 && b.w > 0 && a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b;

// ---------- 1) NEXT=false: مفيش زرار ولا تحميل ----------
{
  const S = serve(false), { b, c } = await open('chromium', { w: 568, h: 320 }); const p = await lab(c, S.url);
  await p.waitForTimeout(800);
  ok(!(await p.locator('#tr-btn').count()) && !(await p.locator('#tr-sheet').count()), 'NEXT=false: مفيش زرار ولا لوحة في «اختبار الكشف»');
  ok(S.reqs.includes('/js/ui/trialboot.js') && !S.reqs.some(u => /trial\.(js|css)$/.test(u)), `NEXT=false: trialboot اتحمّل وtrial.js وtrial.css ماتطلبوش (${S.reqs.filter(u => /trial/.test(u)).join(' ')})`);
  ok(!(await p.evaluate(() => !!window.__trial)), 'NEXT=false: مفيش __trial'); await b.close(); S.close();
}
// ---------- 2) NEXT=true ----------
const S = serve(true);
for (const [w, h] of SIZES) {
  if (ONLY && ONLY !== w + 'x' + h) continue; const tag = `${w}x${h}`, { b, c } = await open('chromium', { w, h }), p = await lab(c, S.url, '&cue=1');
  await p.waitForSelector('#tr-btn', { state: 'visible', timeout: 15000 });
  const btn = await rect(p, '#tr-btn'); ok(btn.h >= 44 && btn.w >= 44, `${tag}: زرار «تجربة» ≥ 44px (${Math.round(btn.w)}×${Math.round(btn.h)})`);
  ok(S.reqs.some(u => /css\/trial\.css$/.test(u)) && S.reqs.some(u => /ui\/trial\.js$/.test(u)), `${tag}: NEXT=true بيحمّل trial.js وtrial.css`);
  // الزرار ما بيغطّيش العلامة ولا زراير الـHUD (اختبار الكشف: العلامة واللوحة)، قبل وبعد ما العدّاد يتفتح
  const hudSel = ['#cross', '#pill', '#labui', '#tl', '#feed', '#life', '#fire', '#aim', '#rel', '#swp', '#hint'];
  const clash = async what => { const bad = []; for (const s of hudSel) { const r = await p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const st = getComputedStyle(e); if (st.display === 'none' || st.visibility === 'hidden') return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, s); if (meet(await rect(p, '#tr-btn'), r)) bad.push(s); } ok(!bad.length, `${tag}: ${what} ما بيغطّيش ${hudSel.length} عنصر HUD${bad.length ? ' (بيغطّي ' + bad + ')' : ''}`); };
  await clash('زرار «تجربة»');
  if (out) await p.screenshot({ path: `${out}/${tag}-1-button.png` });
  await p.tap('#tr-btn'); await p.waitForSelector('#tr-sheet:not([hidden])');
  const tiles = await p.$$eval('#tr-sheet .tr-case', E => E.map(e => ({ t: e.querySelector('b').textContent, h: e.getBoundingClientRect().height, how: e.querySelector('small').textContent })));
  ok(tiles.length === 8 && ['وش بس', 'إيد وموبايل من ورا ساتر', 'رجلين بس', 'واقف ورا حاجة ونصه باين', 'اتنين لابسين زي بعض', 'حد مش بيلعب بنفس لون لاعب', 'لف سريع وضرب', 'بعيد 8 متر'].every((n, i) => tiles[i].t === n && tiles[i].how.length > 20), `${tag}: القايمة 8 حالات بالاسم والشرح`);
  ok(tiles.every(t => t.h >= 44), `${tag}: كل حالة ≥ 44px (${Math.round(Math.min(...tiles.map(t => t.h)))})`);
  const pan = await rect(p, '#tr-sheet .tr-panel'); ok(pan.y >= 0 && pan.b <= h && pan.x >= 0 && pan.r <= w, `${tag}: اللوحة جوه الشاشة (${Math.round(pan.y)}..${Math.round(pan.b)} من ${h})`);
  const small = await p.$$eval('#tr-sheet button', E => E.filter(e => e.getBoundingClientRect().height < 43.5 || e.getBoundingClientRect().width < 43.5).map(e => e.textContent)); ok(!small.length, `${tag}: كل أزرار اللوحة ≥ 44px${small.length ? ' (صغير: ' + small + ')' : ''}`);
  const sc = await p.$eval('#tr-sheet .tr-grid', e => ({ s: e.scrollHeight, c: e.clientHeight })); console.log(`     ${tag}: الشبكة سكرول ${sc.s > sc.c + 1 ? 'محتاج (' + sc.s + '>' + sc.c + ')' : 'مش محتاج'}`);
  await textOk(p, tag, 'القايمة'); if (out) await p.screenshot({ path: `${out}/${tag}-2-list.png` });
  // الحالة 1: 10 طلقات وهمية: 6 اتحسبت (باسم)، 4 لأ بأسباب
  await p.tap('#tr-sheet .tr-case:nth-child(1)'); await p.waitForSelector('#tr-sheet', { state: 'hidden' });
  ok(/وش بس · 0\/10/.test(await p.textContent('#tr-btn')), `${tag}: العدّاد بيبدأ 0/10`);
  const shot = (okk, why, who, d) => p.evaluate(([okk, why, who, d]) => __trial.shot(okk ? { who: { id: who }, zone: 'head', dist: d } : null, okk ? null : why, 'x', 0), [okk, why, who, d]);
    for (const [k, why, who] of [[1, , 'سلمى'], [1, , 'سلمى'], [0, 'none'], [1, , 'كريم']]) await shot(k, why, who, 3);   // الـid هنا شبه اسم حقيقي: لازم ماتظهرش في النص ولا التخزين
  let t = await p.textContent('#tr-btn'); ok(/4\/10/.test(t) && /اتحسبت 3/.test(t) && /ماتحسبتش 1/.test(t) && /آخر: اتحسبت على /.test(t), `${tag}: بعد 4 طلقات: ${t.replace(/\s+/g, ' ')}`);
  await clash('العدّاد (شغّال)'); await textOk(p, tag, 'العدّاد'); if (out) await p.screenshot({ path: `${out}/${tag}-3-counter.png` });
  for (const [k, why] of [[0, 'unsure'], [1], [0, 'far'], [1], [0, 'weak'], [1]]) await shot(k, why, 'سلمى', 3);
  await p.waitForSelector('#tr-sheet:not([hidden])'); const d1 = await p.evaluate(() => __trial.D());
  ok(d1.cur === null && d1.cases.face.n === 10 && d1.cases.face.ok === 6 && d1.cases.face.no === 4 && d1.cases.face.why.none === 1 && d1.cases.face.why.unsure === 1, `${tag}: بعد 10: الحالة اتقفلت ومتسجّلة (ok 6، no 4)`);
  ok(/✓ 6\/10/.test(await p.textContent('#tr-sheet .tr-case:nth-child(1)')), `${tag}: الحالة 1 معلّم عليها ✓ والقايمة رجعت`);
  { const T = await p.evaluate(() => __trial.text()), L = await p.evaluate(() => localStorage.getItem('dn.next.trial') + (document.querySelector('#tr-btn')?.textContent || '') + document.querySelector('#tr-sheet').textContent);
    ok(!/سلمى|كريم/.test(T) && !/سلمى|كريم/.test(L) && /لاعب أ/.test(T) && /لاعب ب/.test(T), `${tag}: خصوصية: مفيش اسم ولا id لاعب في النص ولا التخزين ولا الشاشة (لاعب أ/ب بدل كده)`); }
  ok(/تجربة/.test(await p.textContent('#tr-btn')), `${tag}: الزرار رجع «تجربة»`);
  // الحالة 4 (ورا ساتر ونصه باين): بعد 10 سؤال «كام طلقة على الساتر اتحسبت؟»
  await p.tap('#tr-sheet .tr-case:nth-child(4)'); for (let i = 0; i < 10; i++) await shot(i < 6, 'none', 'سلمى', 3);
  await p.waitForSelector('#tr-sheet .tr-step'); ok(/على الساتر/.test(await p.textContent('#tr-sheet h2')), `${tag}: الحالة 4 بتسأل «كام طلقة على الساتر اتحسبت؟»`);
  await textOk(p, tag, 'سؤال الساتر');
  for (let i = 0; i < 9; i++) await p.evaluate(() => [...document.querySelectorAll('#tr-sheet .tr-step button')].find(e => e.textContent === '+').click());
  ok(await p.textContent('#tr-sheet .tr-step b') === '6', `${tag}: «+» بيقف عند عدد اللي اتحسب (6 مش 10)`);
  await p.evaluate(() => { const B = [...document.querySelectorAll('#tr-sheet .tr-step button')]; B.find(e => e.textContent === '−').click(); B.find(e => e.textContent === '−').click(); B.find(e => e.textContent === 'تمام').click(); });
  { const d4 = await p.evaluate(() => __trial.D().cases.half); ok(d4.ans === 'set' && d4.wrong === 4 && d4.ok === 6, `${tag}: الساتر اتسجّل 4 من 6 اتحسبوا`); }
  // الحالة 5 (اتنين لابسين زي بعض): بعد 10 سؤال «اتحسبت صح؟»
  await p.tap('#tr-sheet .tr-case:nth-child(5)'); for (let i = 0; i < 10; i++) await shot(i < 8, 'unsure', 'سلمى', 3);
  await p.waitForSelector('#tr-sheet .tr-two'); ok(/اتحسبت صح/.test(await p.textContent('#tr-sheet h2')), `${tag}: الحالة 5 بتسأل «اتحسبت صح؟»`);
  const two = await p.$$eval('#tr-sheet .tr-two button', E => E.map(e => e.textContent)); ok(two.join() === 'كله صح,فيه غلط', `${tag}: زرارين كله صح / فيه غلط`);
  await textOk(p, tag, 'سؤال «اتحسبت صح؟»'); if (out) await p.screenshot({ path: `${out}/${tag}-4-ask.png` });
  await p.tap('#tr-sheet .tr-two button:nth-child(2)'); await p.waitForSelector('#tr-sheet .tr-step:not([hidden])');
  await p.evaluate(() => [...document.querySelectorAll('#tr-sheet .tr-step button')].find(e => e.textContent === '+').click()); await p.evaluate(() => [...document.querySelectorAll('#tr-sheet .tr-step button')].find(e => e.textContent === 'تمام').click());
  const d5 = await p.evaluate(() => __trial.D().cases.twin); ok(d5.ans === 'bad' && d5.wrong >= 2 && d5.n === 10, `${tag}: إجابة «فيه غلط» وعدد الغلط اتسجّلوا (${d5.ans}، ${d5.wrong})`);
  // الحالة 6: «كله صح»
  await p.tap('#tr-sheet .tr-case:nth-child(6)'); for (let i = 0; i < 10; i++) await shot(i < 3, 'stranger', 'كريم', 3); await p.waitForSelector('#tr-sheet .tr-grid');
  ok(!(await p.locator('#tr-sheet .tr-two').count()) && /✓ غلط 3/.test(await p.textContent('#tr-sheet .tr-case:nth-child(6)')), `${tag}: الحالة 6 من غير سؤال: 3 طلقات اتحسبت = غلط 3 تلقائي`);
  // الحالة 7 (لف سريع): ok = 0 مافيش سؤال. وبعدين تاني بـ5 اتحسبوا: «كام اتحسبت وهي مش على جسمه؟»
  await p.tap('#tr-sheet .tr-case:nth-child(7)'); for (let i = 0; i < 10; i++) await shot(0, 'none', 'سلمى', 3); await p.waitForSelector('#tr-sheet .tr-grid');
  ok(!(await p.locator('#tr-sheet .tr-step').count()) && (await p.evaluate(() => __trial.D().cases.spin)).ans === 'set', `${tag}: لف سريع بـ0 اتحسبت: من غير سؤال`);
  await p.tap('#tr-sheet .tr-case:nth-child(7)'); for (let i = 0; i < 10; i++) await shot(i < 5, 'none', 'سلمى', 3); await p.waitForSelector('#tr-sheet .tr-step');
  ok(/مش على جسمه/.test(await p.textContent('#tr-sheet h2')), `${tag}: لف سريع بيسأل «كام اتحسبت وهي مش على جسمه؟»`);
  await p.evaluate(() => { const B = [...document.querySelectorAll('#tr-sheet .tr-step button')]; B.find(e => e.textContent === '+').click(); B.find(e => e.textContent === '+').click(); B.find(e => e.textContent === 'تمام').click(); });
  ok((await p.evaluate(() => __trial.D().cases.spin)).wrong === 2, `${tag}: لف سريع: اتسجّل 2 اتحسبوا وهي مش عليه`);
  // الحالة 8: المسافة، وحالة شغّالة وسط القايمة
  await p.tap('#tr-sheet .tr-case:nth-child(8)'); for (let i = 0; i < 3; i++) await shot(1, null, 'سلمى', 8.2);
  await p.tap('#tr-btn'); ok(/شغّالة: بعيد 8 متر \(3\/10\)/.test(await p.$$eval('#tr-sheet .tr-run', E => E.map(e => e.textContent).join(' | '))), `${tag}: القايمة بتقول الحالة الشغّالة`);
  // النسخ: النص ثابت ومضغوط وأرقام بس
  const txt = await p.evaluate(() => __trial.text()); if (w === 568) console.log('----- نص «انسخ» (مثال) -----\n' + txt + '\n-----');
  ok(/^ضرب نار · تجربة العين · نسخة 0\.\d/.test(txt) && txt.split('\n').length === 5 + 8 + 1 + (/اتغيّر من اللوحة/.test(txt) ? 1 : 0), `${tag}: النص: ترويسة + 4 سطور بيئة + 8 حالات + خلاصة (${txt.split('\n').length} سطر، ${txt.length} حرف)`);
  ok(/1 وش بس ✓: 10 طلقة \| اتحسبت 6 \| ماتحسبتش 4 \| الأسباب: .*مفيش حد 1/.test(txt) && /اتحسبت على: .*لاعب أ/.test(txt) && /5 اتنين لابسين زي بعض ✓: .*النتيجة: غلط 2 من 8 اتحسبوا/.test(txt) && /6 حد مش بيلعب.*النتيجة: غلط 3/.test(txt) && /4 واقف ورا حاجة ونصه باين ✓.*على الباين اتحسبت 2، على الساتر 4/.test(txt) && /7 لف سريع وضرب ✓.*اتحسبت وهي مش عليه 2 \(المفروض صفر\)/.test(txt) && /الخلاصة: 5 من 8 حالات خلصت، فيها غلط في 4 حالة/.test(txt) && /8 بعيد 8 متر \[شغّالة 3\/10\].*مسافة ~8\.2 م/.test(txt) && /2 إيد وموبايل من ورا ساتر: لسه/.test(txt), `${tag}: النص فيه كل حالة بأرقامها`);
  ok(!/data:|blob:|base64|<img/i.test(txt), `${tag}: النص أرقام ونص بس`);
  ok(/الكاميرا: \d+x\d+/.test(txt) && /المفاتيح المفتوحة: /.test(txt) && /العين: /.test(txt) && /الموبايل: .*الشاشة \d+x\d+/.test(txt), `${tag}: سطور الكاميرا والمفاتيح والعين والموبايل موجودة`);
  await textOk(p, tag, 'القايمة والحالة شغّالة'); ok(await p.evaluate(() => { const s = getComputedStyle(document.querySelector('#top')).visibility, c = getComputedStyle(document.querySelector('#cards')).display; return s === 'hidden' && c === 'none'; }), `${tag}: كبسولة الـHUD وكروت الخصم متخفية واللوحة مفتوحة`); if (out) await p.screenshot({ path: `${out}/${tag}-5-running.png` });
  // ---------- المرحلة 2: مفاتيح العين والكاميرا ----------
  await p.evaluate(() => __trial.close()); await p.tap('#tr-btn'); await p.waitForSelector('#tr-sheet:not([hidden])'); await p.tap('#tr-sheet .tr-tab:nth-child(2)'); await p.waitForSelector('#tr-sheet .tr-key');
  const names = await p.evaluate(() => __trial.keyNames()), kt = await p.$$eval('#tr-sheet .tr-key', E => E.map(e => ({ t: e.querySelector('b').textContent, h: Math.round(e.getBoundingClientRect().height) })));
  ok(kt.length === names.length && names.length >= 10 && names.some(n => n.startsWith('eye.')) && names.some(n => n.startsWith('cam.')) && kt.every(k => k.h >= 44), `${tag}: تبويب المفاتيح: ${kt.length} مفتاح عين وكاميرا، كل واحد ≥ 44px`);
  await textOk(p, tag, 'تبويب المفاتيح'); if (out && w !== 667) await p.screenshot({ path: `${out}/${tag}-6-keys.png` });
  if (w === 568) {
    const flags = () => p.evaluate(async () => { const { EYE2, eyeWant } = await import(new URL('js/eye/flags.js', location.href).href); return { fast: EYE2.fast, want: eyeWant.fast }; });
    const f0 = await flags(); await p.evaluate(() => [...document.querySelectorAll('#tr-sheet .tr-key')].find(e => e.querySelector('b').textContent === 'eye.fast').click());
    const f1 = await flags(), kv = await p.evaluate(() => JSON.parse(localStorage.getItem('dn.next.keys')));
    ok(f1.fast === !f0.fast && f1.want === f1.fast && kv['eye.fast'] === f1.fast, `${tag}: قفل/فتح eye.fast بيتطبّق (${f0.fast} ← ${f1.fast}) ومتخزّن في dn.next.keys`);
    ok(new RegExp('اتغيّر من اللوحة: eye\\.fast=' + (f1.fast ? 'on' : 'off')).test(await p.evaluate(() => __trial.text())), `${tag}: «انسخ» بيقول المفتاح اللي اتغيّر`);
    await p.evaluate(() => [...document.querySelectorAll('#tr-sheet .tr-act')].find(e => e.textContent === 'رجّع الأصلي').click());
    const f2 = await flags(); ok(f2.fast === f0.fast && f2.want === undefined && (await p.evaluate(() => localStorage.getItem('dn.next.keys'))) === null, `${tag}: «رجّع الأصلي» بيرجّع القيمة ويمسح dn.next.keys`);
  }
  // التخزين والـreload
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem('dn.next.trial'))); ok(st.cur?.id === 'far' && st.cur.n === 3 && st.cases.face.ok === 6, `${tag}: dn.next.trial متخزّنة (الشغّالة 3/10)`);
  await p.close(); await b.close();
}
S.close();
// ---------- 3) تخزين وحذف + نسخ بالزرار + حركة أقل ----------
if (!ONLY) {
  const S2 = serve(true), { b, c } = await open('chromium', { w: 568, h: 320 }); await c.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => { });
  let p = await lab(c, S2.url, '&cue=1'); await p.waitForSelector('#tr-btn', { state: 'visible' });
  await p.evaluate(() => localStorage.setItem('dn.next.trial', JSON.stringify({ v: 1, cur: { id: 'spin', n: 2, ok: 1, no: 1, why: { none: 1 }, who: { سلمى: 1 }, ds: 0, dn: 0 }, cases: { face: { n: 10, ok: 9, no: 1, why: { far: 1 }, who: { سلمى: 9 }, runs: 2, ans: null, wrong: 0, at: 1 } } })));
  await p.close(); p = await lab(c, S2.url, '&cue=1'); await p.waitForSelector('#tr-btn', { state: 'visible', timeout: 30000 }); await p.waitForFunction(() => window.__trial);
  ok(/لف سريع وضرب · 2\/10/.test(await p.textContent('#tr-btn')), 'بعد reload: الحالة الشغّالة كملت من 2/10');
  await p.tap('#tr-btn'); await p.tap('#tr-sheet .tr-head .tr-act:nth-of-type(1)'); await p.waitForTimeout(400);
  const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => null)); ok(clip == null ? true : /1 وش بس ✓: 10 طلقة \| اتحسبت 9/.test(clip), 'زرار «انسخ النتيجة» بيكتب النص في الـclipboard' + (clip == null ? ' (القراية ممنوعة هنا، اتجاوزت)' : ''));
  const lbl = await p.textContent('#tr-sheet .tr-head .tr-act:nth-of-type(1)'); ok(/اتنسخت|ماتنسخش/.test(lbl), `زرار النسخ بيرد: ${lbl}`);
  await p.tap('#tr-sheet .tr-head .tr-act:nth-of-type(2)'); ok(/متأكد/.test(await p.textContent('#tr-sheet .tr-head .tr-act:nth-of-type(2)')), '«امسح» بيطلب تأكيد'); await p.tap('#tr-sheet .tr-head .tr-act:nth-of-type(2)');
  ok(await p.evaluate(() => localStorage.getItem('dn.next.trial') === null && __trial.D().cur === null && !Object.keys(__trial.D().cases).length), '«امسح» بيمسح المفتاح والحالات');
  // المفاتيح المحفوظة بتتطبّق أول ما اللوحة تتحمّل (صفحة جديدة)
  await p.evaluate(() => { localStorage.setItem('dn.next.trial', JSON.stringify({ v: 1, cur: null, cases: { face: { n: 10, ok: 5, no: 5, why: {}, who: { 'سلمى': 5 }, runs: 1, ans: null, wrong: 0, at: 1 } } })); localStorage.setItem('dn.next.sharp', 'الحدّة 0.02 <script>x()</script> ' + 'ab12'.repeat(16) + ' Back Camera'); });
  await p.evaluate(() => localStorage.setItem('dn.next.keys', JSON.stringify({ 'eye.aim': true, 'cam.fast': true, 'eye.bogus': true, 'x.y': 1 }))); await p.close(); p = await lab(c, S2.url, '&cue=1'); await p.waitForFunction(() => window.__trial, null, { timeout: 30000 });
  const kk = await p.evaluate(async () => { const { EYE2, eyeWant } = await import(new URL('js/eye/flags.js', location.href).href), { CAM2 } = await import(new URL('js/camera.js', location.href).href); return { aim: EYE2.aim, want: eyeWant.aim, cam: CAM2.fast, K: __trial.K() }; });
  { const L = await p.evaluate(() => [localStorage.getItem('dn.next.trial'), localStorage.getItem('dn.next.sharp'), __trial.text()].join('\n'));
    ok(!/سلمى|script|ab12ab12|Camera/.test(L) && /الحدّة 0\.02/.test(L), 'التخزين نفسه اتنضّف أول ما اللوحة اتحمّلت: الاسم القديم وسطر الحدّة العدائي اتشالوا من localStorage ومن النص'); if (!(!/سلمى|script|ab12ab12|Camera/.test(L) && /الحدّة 0\.02/.test(L))) console.log(L.slice(0, 700)); }
  ok(kk.aim === true && kk.want === true && kk.cam === true && Object.keys(kk.K).sort().join() === 'cam.fast,eye.aim', `مفاتيح dn.next.keys بتتطبّق على الصفحة الجديدة، والمفتاح الغريب بيتهمل (${JSON.stringify(kk)})`);
  // المفاتيح المعروضة = NEXT_EYE ∪ EYE_TRY والكاميرا = NEXT_CAM بس. مفتاح برّاهم مالوش زرار، وقيمته المكتوبة بالإيد في dn.next.keys بتتهمل
  { await p.evaluate(() => { localStorage.setItem('dn.next.keys', JSON.stringify({ 'eye.face': true, 'eye.beam': true, 'eye.wear': true, 'eye.alike': true, 'cam.expo': true, 'eye.aim': true })); });
    await p.close(); p = await lab(c, S2.url, '&cue=1'); await p.waitForFunction(() => window.__trial, null, { timeout: 30000 });
    const kf = await p.evaluate(async () => { const { EYE2, eyeWant } = await import(new URL('js/eye/flags.js', location.href).href), { CAM2 } = await import(new URL('js/camera.js', location.href).href); return { names: __trial.keyNames(), K: Object.keys(__trial.K()).sort().join(), face: EYE2.face, beam: EYE2.beam, wear: EYE2.wear, alike: EYE2.alike, expo: CAM2.expo, want: Object.keys(eyeWant).sort().join() }; });
    ok(kf.names.join() === 'eye.fast,eye.who,eye.aim,eye.part,eye.pair,eye.zoom,cam.hd,cam.fast,cam.tune,cam.lock,cam.tip,cam.panel,cam.crisp,cam.crop', `المفاتيح المعروضة هي القايمة المتراجَعة بس (${kf.names.length})`);
    ok(kf.K === 'eye.aim' && !kf.face && !kf.beam && !kf.wear && !kf.alike && !kf.expo && !/face|beam|wear|alike/.test(kf.want), `قيم مكتوبة بالإيد لمفاتيح برّه القايمة اتهملت (${JSON.stringify(kf)})`);
    await p.evaluate(() => __trial.open('list')); await p.tap('#tr-sheet .tr-tab:nth-child(2)'); await p.waitForSelector('#tr-sheet .tr-key');
    ok(!(await p.$$eval('#tr-sheet .tr-key b', E => E.map(e => e.textContent))).some(n => /face|beam|sense|place|pixel|wear|alike|expo|hold|cover|lum|tri|tex|two|big|hand/.test(n)), 'مفيش زرار لأي مفتاح خارج القايمة');
    // alike ⇒ who: قفل who بيقفل alike حتى لو الكود فاتحه
    const al = await p.evaluate(async () => { const { EYE2 } = await import(new URL('js/eye/flags.js', location.href).href); EYE2.alike = true; EYE2.who = true; __trial.setKey('eye.who', false); const a = { who: EYE2.who, alike: EYE2.alike }; __trial.resetKeys(); return a; });
    ok(al.who === false && al.alike === false, `قفل who بيقفل alike (${JSON.stringify(al)})`);
    // «رجّع الأصلي» مايمسحش اللي جاي من ?eye= في الرابط
    await p.evaluate(() => localStorage.removeItem('dn.next.keys')); await p.close(); p = await lab(c, S2.url, '&cue=1&eye=part,zoom'); await p.waitForFunction(() => window.__trial, null, { timeout: 30000 });
    const rs = await p.evaluate(async () => { const { EYE2, eyeWant } = await import(new URL('js/eye/flags.js', location.href).href); const a = { part: EYE2.part, want: eyeWant.part }; __trial.setKey('eye.part', false); const b = { part: EYE2.part }; __trial.resetKeys(); return { a, b, c: { part: EYE2.part, want: eyeWant.part, zoom: EYE2.zoom } }; });
    ok(rs.a.part === true && rs.b.part === false && rs.c.part === true && rs.c.want === true && rs.c.zoom === true, `«رجّع الأصلي» بيرجّع ?eye= اللي الصفحة فتحت بيه (${JSON.stringify(rs)})`);
    // الأسباب المحمّلة من التخزين بتتفلتر
    await p.evaluate(() => localStorage.setItem('dn.next.trial', JSON.stringify({ v: 1, cur: null, cases: { face: { n: 10, ok: 5, no: 5, why: { 'سلمى<script>x()': 3, none: 2 }, who: {}, runs: 1, ans: null, wrong: 0, at: 1 } } })));
    await p.evaluate(() => localStorage.setItem('dn.next.sharp', 'الحدّة 0.02 ' + 'سلمى@' + ' <img src=x> Back Camera')); await p.close(); p = await lab(c, S2.url, '&cue=1'); await p.waitForFunction(() => window.__trial, null, { timeout: 30000 });
    const tx = await p.evaluate(() => [localStorage.getItem('dn.next.trial'), __trial.text()].join('\n')); ok(!/script|<img|x\(\)/.test(tx) && /مفيش حد 2/.test(tx), 'الأسباب والسطور المحمّلة من التخزين اتفلترت'); if (/script|<img/.test(tx)) console.log(tx.slice(0, 500)); }
  // رقم الفريمات ما بيتسمّمش: وقفة طويلة بعدها فريم = مفيش عيّنة «0»
  const fp = await p.evaluate(() => { const A = __trial; A.sample(false); const f = A.fps; f.avg = f.min = f.n = f.t = f.c = 0; f.src = null; let t = 100; for (let i = 0; i < 100; i++) { A.feed(t); t += 33.3; } const mid = { avg: f.avg, min: f.min, n: f.n }; t += 60000; for (let i = 0; i < 100; i++) { A.feed(t); t += 33.3; } return { mid, avg: f.avg, min: f.min, n: f.n }; });
  ok(fp.mid.n >= 2 && fp.min > 25 && fp.avg > 25 && fp.n > fp.mid.n, `الفريمات: وقفة 60 ث ما بتعملش «أقل 0» (متوسط ${fp.avg.toFixed(1)}، أقل ${fp.min.toFixed(1)}، ${fp.n} عيّنة)`);
  // «اختبار الكشف» من غير cue مابيعدّش طلقات: الزرار مخفي
  await p.evaluate(async () => { const { EYE2 } = await import(new URL('js/eye/flags.js', location.href).href); EYE2.cue = 'duel'; __trial.vis(); });
  ok(await p.evaluate(() => document.querySelector('#tr-btn').hidden) && !(await p.locator('#tr-btn').isVisible()), 'اختبار الكشف من غير cue: الزرار مخفي');
  await p.evaluate(async () => { const { EYE2 } = await import(new URL('js/eye/flags.js', location.href).href); EYE2.cue = true; __trial.vis(); });
  ok(!(await p.evaluate(() => document.querySelector('#tr-btn').hidden)), 'وبـcue: الزرار ظاهر');
  // النسخ فشل بالطريقتين: النص يظهر متحدد في خانة
  await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) }, configurable: true }); document.execCommand = () => false; __trial.open('list'); });
  await p.tap('#tr-sheet .tr-head .tr-act:nth-of-type(1)'); await p.waitForSelector('#tr-sheet .tr-ta');
  ok(/^ضرب نار · تجربة العين/.test(await p.inputValue('#tr-sheet .tr-ta')), 'فشل النسخ بالطريقتين: النص ظاهر في خانة متحدّدة'); await textOk(p, 'نص يدوي', 'خانة النص');
  await p.tap('#tr-sheet .tr-head .tr-act'); await p.evaluate(() => __trial.close());
  // «اختبار الحدّة»: الموديول 404 (محاكاة): الزرار بيتداس، الـimport بيقع، والصف بيستخبى من غير ما اللوحة تتكسر
  expectFail(c, /sharptest/);
  await p.route(/js\/cine\/sharptest\.js/, r => r.fulfill({ status: 404, body: '' }));   // الموديول موجود في الفرع دلوقتي: بنحاكي غيابه (404) هنا، والنجاح بصفحة تانية تحت
  await p.evaluate(() => __trial.open('list')); ok(/الحدّة/.test(await p.textContent('#tr-sheet')) && await p.evaluate(() => [...document.querySelectorAll('#tr-sheet .tr-run .tr-act')].some(e => /اختبار الحدّة|عيده/.test(e.textContent))), 'صف «اختبار الحدّة» ظاهر في القايمة (السطر المحفوظ والزرار)');
  await p.evaluate(() => [...document.querySelectorAll('#tr-sheet .tr-run .tr-act')].find(e => /اختبار الحدّة|عيده/.test(e.textContent)).click());
  await p.waitForFunction(() => !document.querySelector('#tr-sheet')?.hidden && !/اختبار الحدّة/.test(document.querySelector('#tr-sheet').textContent), null, { timeout: 15000 });
  ok(true, 'الـimport وقع (الموديول مش موجود): الزرار اتخبّى واللوحة رجعت القايمة'); await p.evaluate(() => __trial.close());
  // الموديول بيرجّع سطر: بيتخزّن في dn.next.sharp ويبان في «انسخ» (موديول بديل سريع بدل الـ20 ثانية)
  { await p.unroute(/js\/cine\/sharptest\.js/); await c.route(/js\/cine\/sharptest\.js/, r => r.fulfill({ status: 200, contentType: 'text/javascript', body: "export const runSharpTest = async () => ({ line: 'حدّة 0.05 ضوضاء 1.2' });" }));
    await p.evaluate(() => localStorage.removeItem('dn.next.sharp')); await p.close(); p = await lab(c, S2.url, '&cue=1'); await p.waitForFunction(() => window.__trial, null, { timeout: 30000 }); await p.evaluate(() => __trial.open('list'));
    await p.evaluate(() => [...document.querySelectorAll('#tr-sheet .tr-run .tr-act')].find(e => /اختبار الحدّة/.test(e.textContent)).click());
    await p.waitForFunction(() => localStorage.getItem('dn.next.sharp') === 'حدّة 0.05 ضوضاء 1.2', null, { timeout: 15000 }).catch(() => { });
    ok(await p.evaluate(() => localStorage.getItem('dn.next.sharp') === 'حدّة 0.05 ضوضاء 1.2' && /حدّة 0\.05 ضوضاء 1\.2/.test(__trial.text())), 'اختبار الحدّة: السطر اتخزّن وظهر في «انسخ»'); await p.evaluate(() => __trial.close()); }
  // حركة أقل
  const pr = await (await c.newPage()).evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches); void pr;
  ok(/prefers-reduced-motion:reduce\)\{#hud #tr-btn,#tr-sheet \*\{transition:none!important;animation:none!important/.test(await (await fetch(S2.url + '/css/trial.css')).text()), 'CSS: «حركة أقل» محترمة');
  // الطلقة الحقيقية: لمسة على الصورة في «اختبار الكشف» بتوصل للعدّاد من main.js (الربط الحقيقي)
  await p.evaluate(async () => { const { EYE2 } = await import(new URL('js/eye/flags.js', location.href).href); EYE2.cue = true; });
  await p.evaluate(() => { __trial.close(); __trial.start('face'); }); await p.touchscreen.tap(140, 230); await p.waitForFunction(() => __trial.D().cur?.n >= 1, null, { timeout: 15000 }).catch(() => { });
  const live = await p.evaluate(() => __trial.D().cur); ok(live?.n >= 1, `لمسة «اختبار الكشف» وصلت العدّاد من main.js (n=${live?.n}، اتحسبت ${live?.ok}، لأ ${live?.no})`);
  await b.close(); S2.close();
}
console.log(bad ? `FAIL ${bad}` : 'OK   لوحة التجربة'); process.exit(bad ? 1 : 0);
