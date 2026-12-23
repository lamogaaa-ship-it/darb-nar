// أسباب «مش متأكد مين» الجديدة (EYE2.alike: why 'alike' و'coin' و'busy'، وdoubt 'coin') على العلامة وفي تقرير الضرب. node بس، من غير متصفح.
//  1) العلامة: alike = «مش متأكد مين: لبسهم زي بعض»، coin وbusy = «مش متأكد مين» بس (من غير سبب مش صحيح)، وunsure لسه «مش واضح مين»
//  2) التقرير (نص «انسخ»): عدّاد لكل سبب لوحده، مش مدموج في «مش واضح مين»، سواء جه في why أو في other (report.js من غير KNOWN ليهم)
//  3) المنشور (من غير الأسباب) = نفس النص بالحرف
const bad = [], ok = (c, m) => { if (!c) bad.push(m); };
const el = { textContent: '', className: '', classList: { remove() { }, add() { } } };
globalThis.document = { getElementById: id => id === 'why' ? el : id === 'cross' ? { dataset: {}, style: { setProperty() { }, removeProperty() { } }, classList: { add() { }, remove() { }, contains: () => false }, querySelectorAll: () => [], querySelector: () => null } : { textContent: '' }, body: { classList: { contains: () => false } } };
const { reticle, WHY } = await import('../js/ui/reticle.js'), { tidy, asText } = await import('../js/ui/shotreport.js');
const A = 'مش متأكد مين: لبسهم زي بعض', C = 'مش متأكد مين (مفيش دليل)', B = 'مش متأكد مين (لاعب تاني باين)';
ok(WHY.alike === A && WHY.coin === 'مش متأكد مين' && WHY.busy === 'مش متأكد مين' && WHY.unsure === 'مش واضح مين', `WHY: ${[WHY.alike, WHY.coin, WHY.busy, WHY.unsure]}`);
const say = async c => { await new Promise(r => setTimeout(r, 950)); el.textContent = ''; reticle.why(c); return el.textContent; };
ok(await say('alike') === A, 'العلامة alike'); ok(await say('coin') === 'مش متأكد مين', 'العلامة coin'); ok(await say('busy') === 'مش متأكد مين', 'العلامة busy'); ok(await say('unsure') === 'مش واضح مين', 'العلامة unsure اتغيّرت');
const S = (why, other) => ({ shots: 20, hits: 8, head: 3, body: 5, limb: 0, phone: 0, near: 2, why, other });
const L = x => asText(tidy(x)).split('\n').find(l => l.startsWith('الباقي'));
ok(L(S({ unsure: 2, alike: 3 })) === `الباقي: ${A} 3، مش واضح مين 2`, `why: ${L(S({ unsure: 2, alike: 3 }))}`);
ok(L(S({ unsure: 2 }, { alike: 3 })) === `الباقي: ${A} 3، مش واضح مين 2`, `other: ${L(S({ unsure: 2 }, { alike: 3 }))}`);
{ const l = L(S({ unsure: 1 }, { alike: 4, coin: 3, busy: 2 })); ok(l === `الباقي: ${A} 4، ${C} 3، ${B} 2، مش واضح مين 1`, `الأربعة في سطر: ${l}`); }
ok(tidy(S({ unsure: 2 }, { alike: 3, coin: 1 })).why.find(([k]) => k === 'unsure')[1] === 2, 'سبب اندمج في unsure');
const old = S({ unsure: 2, far: 1 }, { weird: 5 }), T = tidy(old);
ok(L(old) === 'الباقي: مش واضح مين 2، كان بعيد 1', `المنشور اتغيّر: ${L(old)}`); ok(!/alike|coin|busy/.test(JSON.stringify(T)), 'المنشور فيه أسباب جديدة');
ok(JSON.stringify(tidy(S({}, {}))) === JSON.stringify(tidy(S({}))), 'من غير other اتغيّر');
console.log(bad.length ? 'FAIL\n' + bad.join('\n') : 'reticle-why OK'); process.exit(bad.length ? 1 : 0);
