// مسار (د) التقاط اللون: اختبارات خفيفة من غير متصفح (أقل من ثانية). node tests/wear/unit.mjs
// بكسلات متولّدة بالحساب (مفيش صور ناس): رفض اللقطة، والمربعات = ألوان اللبس الحقيقية، وwho.js زي ما هو لما wear مقفول.
import { judge, swatches, WEAR, SAY } from '../../js/eye/wear.js';
import { sample, pick, palette, WHO } from '../../js/eye/who.js';
import { EYE2 } from '../../js/eye/flags.js';
let bad = 0; const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// قصّة 256: فوق top وتحت low، وحافة bleed بكسل من الخلفية جوه الماسك (غلط الماسك على الحدود)، وضل: نص القماشة أغمق shade
function shot(top, low, { seed = 1, bleed = 0, bg = [150, 150, 150], shade = 1, noise = 3, split = false, arms = null, kind = 'mul', edgeQ = 255, hip = 130, legs = null, hem = 999, shoes = null } = {}) {
  const W = 256, H = 256, px = new Uint8ClampedArray(W * H * 4), mask = new Uint8Array(W * H), aux = new Uint8Array(W * H), r = mulberry(seed), x0 = 90, x1 = 166, y0 = 30, y1 = 240;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const arm = arms && y > 40 && y < 200 && (x > x0 - 14 && x <= x0 || x >= x1 && x < x1 + 14), i = y * W + x, on = arm || x > x0 - bleed && x < x1 + bleed && y > y0 && y < y1, body = x > x0 && x < x1, c = arm ? arms : !on || !body ? bg : y < hip ? (split && y < 80 ? low : top) : shoes && y >= 214 ? shoes : legs && y >= hem ? legs : low, f = body && !split ? (shade === 1 ? 1 : 1 - (1 - shade) * (x - x0) / (x1 - x0)) : 1; mask[i] = on ? 255 : 0; aux[i] = !on ? 0 : body || arm ? 255 : edgeQ;
    for (let k = 0; k < 3; k++) px[i * 4 + k] = Math.max(0, Math.min(255, c[k] * f + (r() - .5) * 2 * noise)); px[i * 4 + 3] = 255;
  }
  const w = sample(px, W, H, mask, kind, .5, kind === 'mul' ? aux : null); return pick(w, { sx: 0, sy: 0, k: 1 }, { x0: x0 - bleed - (arms ? 14 : 0), y0, x1: x1 + bleed + (arms ? 14 : 0), y1 }, { hip }, 0, 0, WHO.cap, 0);
}
const near = (c, want, e = 14) => Math.abs(c[0] - want[0]) < e && Math.abs(c[1] - want[1]) < e && Math.abs(c[2] - want[2]) < e;
const NAVY = [25, 35, 80], SKY = [120, 170, 230], RED = [190, 40, 40], DENIM = [60, 80, 120], WHITE = [235, 235, 232], BLACK = [14, 14, 16];

// رفض اللقطة: السبب الأول بس، وجملة مصرية لكل سبب (مراجعة Fable بند 3 و4 و8)
const box = { x0: 400, y0: 120, x1: 560, y1: 600 }, vw = 1280, vh = 720, good = { n: 9000, luma: 90, box, vw, vh, spin: 3, jump: .01, up: .55, low: .45 };
check('لقطة كويسة بتتقبل', judge(good).ok);
check('ضلمة', judge({ ...good, luma: 20 }).why === 'dark');
check('قريب: من الكادر بس (الراس والرجلين برّه) بقى مقبول لو اللبس فوق وتحت باين', judge({ ...good, box: { x0: 400, y0: 0, x1: 700, y1: 720 } }).ok);
check('قريب قوي: النص التحتاني مش باين والصندوق لامس تحت الكادر (الرجلين برّه)', judge({ ...good, box: { ...box, y1: vh }, up: .97, low: .03 }).say === SAY.close);
{ let e1 = null; try { judge(null); judge(undefined); } catch (e) { e1 = e.message; } check('judge(null/undefined) مابيرميش (none)', !e1 && judge(null).why === 'none' && judge(undefined).why === 'none', e1); }
check('الكعبين باينين (feet) والصندوق لامس تحت (صندوق الكاشف أوسع من الجسم): مش «ابعد» ولا «خلّي لبسه كله باين»', judge({ ...good, box: { ...box, y1: vh }, up: .97, low: .03, feet: true }).ok && judge({ ...good, box: { ...box, y1: vh }, n: 900, feet: true }).ok);
check('duel@d5d79b0: الجسم كله جوه الكادر والبنطلون الفاتح مااتشافش لبس (تحت 3%) = مش «ابعد خطوتين» (اللقطة بتتقبل)', judge({ ...good, up: .97, low: .03 }).ok, judge({ ...good, up: .97, low: .03 }));
check('قريب قوي: أعرض من الكادر', judge({ ...good, box: { x0: 100, y0: 0, x1: 1200, y1: 720 } }).why === 'close');
check('بعيد', judge({ ...good, box: { x0: 600, y0: 300, x1: 650, y1: 480 } }).why === 'far');
check('الموبايل بيتهز (جيرو): «ثبّت الموبايل»', judge({ ...good, spin: 60 }).say === SAY.shake && SAY.shake.includes('الموبايل'));
check('الشخص بيتحرك (الصندوق): «خلّيه يقف ثابت»، جملة غير الجيرو', judge({ ...good, jump: .2 }).why === 'still' && SAY.still !== SAY.shake);
check('حد تاني بيقطع صندوقه > 10%: «خلّيه يقف لوحده»', judge({ ...good, others: [{ x0: 520, y0: 120, x1: 700, y1: 600 }] }).why === 'crowd');
check('حد تاني بعيد عنه مايرفضش', judge({ ...good, others: [{ x0: 900, y0: 120, x1: 1000, y1: 600 }] }).ok);
check(`لبس قليل (أقل من ${WEAR.few}) والصندوق مقطوع عند حافة الكادر = «خلّي لبسه كله باين»`, judge({ ...good, box: { ...box, x1: vw }, n: 900 }).why === 'few');
check('لبس قليل والجسم كله جوه الكادر (الماسك مش شايف اللبس: فاتح أو أصفر) = مش رفض (التوجيه من الهندسة بس)', judge({ ...good, n: 900 }).ok, judge({ ...good, n: 900 }));
check('luma مش معروفة (-1) مابترفضش', judge({ ...good, luma: -1 }).ok);
check('النور من مسار الكاميرا (lightOf): وراه ومحروق وضلمة، وجملة الضلمة نفس #camtip', judge({ ...good, light: 'back' }).why === 'back' && judge({ ...good, light: 'burnt' }).why === 'burnt' && judge({ ...good, light: 'dark' }).say === 'المكان ضلمة، ولّع نور' && judge({ ...good, light: '' }).ok);
check('كل الجمل قصيرة (4 كلمات بالكتير)', Object.values(SAY).every(t => t.split(/\s+/).length <= 4), Object.values(SAY));

// المربعات (بند 5): كل المربعات تتفحص، مش أولهم بس
const all = (q, want, e = 14) => q.every(c => want.some(w => near(c, w, e))) && want.every(w => q.some(c => near(c, w, e)));
{ const v = [1, 2, 3].map(s => shot(NAVY, SKY, { seed: s })), q = swatches(v);
  check('الكحلي فوق والسماوي تحت: مربعين بألوانهم، فوق الأول', q.length === 2 && near(q[0], NAVY) && near(q[1], SKY), q); }
{ const q = swatches([1, 2, 3].map(s => shot(RED, DENIM, { seed: s })));
  check('أحمر وجينز: الألوان الحقيقية من غير تعديل، ومفيش غيرهم', all(q, [RED, DENIM]), q); }
// حافة الماسك في الواقع رفيعة (1..3 بكسل في القصّة) والماسك الصغير مش واثق فيها. الحافة العريضة اللي الماسكين الاتنين واثقين فيها = غلط ماسك مش حافة، وده مايتشالش هنا
{ const q = swatches([1, 2].map(s => shot(RED, DENIM, { seed: s, bleed: 4, edgeQ: 150, bg: [20, 160, 30] })));
  check('الماسك ساب حافة خلفية خضرا (4 بكسل، الصغير مش واثق): مفيش مربع أخضر', all(q, [RED, DENIM]), q); }
{ const q = swatches([1, 2].map(s => shot(RED, DENIM, { seed: s, bleed: 2, bg: [20, 160, 30] })));
  check('حافة خضرا بكسلين والصغير واثق: الجيران بيشيلوها', all(q, [RED, DENIM]), q); }
for (const f of [.8, .6, .4]) { const q = swatches([1, 2].map(s => shot(WHITE, BLACK, { seed: s, shade: f })));
  check(`أبيض فيه ضل ×${f} (تدرّج): مربع أبيض واحد أفتح من نص الضل، والأسود لوحده`, q.length === 2 && q[0][0] > 235 * (1 + f) / 2 && Math.abs(q[0][0] - q[0][2]) < 8 && near(q[1], BLACK), q); }
{ const q = swatches([1, 2].map(s => shot(BLACK, [60, 60, 64], { seed: s })));
  check('أسود فوق ورمادي غامق تحت: مربعين (قطعتين)', q.length === 2 && near(q[0], BLACK) && near(q[1], [60, 60, 64]), q); }
{ const q = swatches([1, 2].map(s => shot(NAVY, SKY, { seed: s, split: true })));
  check('كحلي وسماوي في نفس القميص (قمّتين بينهم فجوة): مربعين مش واحد', q.filter(c => near(c, NAVY) || near(c, SKY)).length >= 2, q); }
{ const q = swatches([shot(RED, DENIM)]); check('لحد 4 مربعات، وأوزانهم مجموعها 1', q.length <= 4 && Math.abs(q.reduce((s, c) => s + c[3], 0) - 1) < .01, q); }
check('مفيش بكسلات = null', swatches([]) === null && swatches([null]) === null);
check('نفس اللقطات = نفس المربعات', JSON.stringify(swatches([shot(RED, DENIM)])) === JSON.stringify(swatches([shot(RED, DENIM)])));
// بند 2: من غير الماسك الكبير (الصغير = الشخص كله): رباعي الجذع والفخدين من الهيكل بس، فالدراعات (جلد) برّه
{ const SKIN = [200, 150, 120], v = shot(RED, DENIM, { arms: SKIN, kind: 'sel' }), quad = [[100, 35], [156, 35], [156, 235], [100, 235]];
  const q0 = swatches([v]), q = swatches([{ v, map: { sx: 0, sy: 0, k: 1 }, quad }]);
  check('الصغير من غير رباعي: الجلد بيطلع مربع (ده العيب)', q0.some(c => near(c, SKIN)), q0);
  check('الصغير بالرباعي: مفيش مربع جلد', !q.some(c => near(c, SKIN)) && all(q, [RED, DENIM]), q); }

// مراجعة الكود e/wear@ad59f4c: اختبارات واقعة أولًا
{ const GRAY = [200, 200, 198], q = swatches([1, 2, 3].map(s => shot(WHITE, GRAY, { seed: s, split: true, noise: 14 })));
  check('بند 5: أبيض ورمادي فاتح في نفس المنطقة (الاتنين من غير نوع لون، وضوضاء بتوصّل الفاتح) = لونين', !!q && all(q, [WHITE, GRAY], 18), q);
  const v = [1, 2, 3].map(s => shot(WHITE, WHITE, { seed: s, split: false, shade: .55 })), q2 = swatches(v);
  check('بند 5: الأبيض بضل فوق وتحت = مربع واحد (الضل اتدمج، والمتطابق بين المنطقتين كمان)', q2?.length === 1 && q2[0][0] > 235 * (1 + .55) / 2, q2); }
{ const a = swatches([1, 2, 3].map(s => shot(RED, DENIM, { seed: s }))), dim = c => c.map(v => Math.round(255 * Math.pow(Math.pow(v / 255, 2.2) * .7, 1 / 2.2)));
  const b = swatches([1, 2, 3].map(s => shot(dim(RED), dim(DENIM), { seed: s + 9 })));
  check('ثبات: نفس اللبس بنور أضعف = نفس عدد المربعات ونفس الترتيب', a?.length === b?.length && a.every((c, i) => near(b[i], dim(c), 16)), [a, b]); }
{ const q = swatches([1, 2, 3].map(s => shot(RED, DENIM, { seed: s, hip: 226 })));
  check('العرايس: الرجلين صغيرة في الكادر (6% من اللبس) والبنطلون لسه ليه مربع', !!q && all(q, [RED, DENIM]), q); }
// بند 3: seal على الخفيف من غير رباعي = الجلد مايدخلش المربعات
{ const SKIN = [200, 150, 120], W = 256, H = 256, px = new Uint8ClampedArray(W * H * 4), mask = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, arm = y > 40 && y < 200 && (x > 76 && x <= 90 || x >= 166 && x < 180), body = x > 90 && x < 166 && y > 30 && y < 240, c = arm ? SKIN : body ? (y < 130 ? RED : DENIM) : [150, 150, 150]; mask[i] = arm || body ? 255 : 0; for (let k = 0; k < 3; k++) px[i * 4 + k] = c[k]; px[i * 4 + 3] = 255; }
  const who = await import('../../js/eye/who.js'), map = { sx: 0, sy: 0, k: 1 }, B = { box: { x0: 76, y0: 30, x1: 180, y1: 240 }, hip: 130 };
  const g = () => ({ w: sample(px, W, H, mask, 'light', .5, null), map, B, quad: null }), sig = { up: [1, 2, 3], low: [1, 2, 3] };
  const was = EYE2.wear; EYE2.wear = true; let out; try { out = await who.seal(sig, Array.from({ length: 6 }, g)); } finally { EYE2.wear = was; }
  check('بند 3: لقطة خفيف من غير رباعي ماتدخلش المربعات (مفيش جلد)', !(out?.pal?.rgb || []).some(c => near(c, SKIN, 20)), out?.pal?.rgb);
  const gq = () => ({ ...g(), quad: [[91, 31], [165, 31], [165, 239], [91, 239]] }); EYE2.wear = true; let o2; try { o2 = await who.seal(sig, Array.from({ length: 6 }, gq)); } finally { EYE2.wear = was; }
  check("'pal' على light بالرباعي: ألوان اللبس من غير جلد", !!o2?.pal?.rgb?.length && !o2.pal.rgb.some(c => near(c, SKIN, 20)) && o2.pal.rgb.some(c => near(c, RED, 20)) && o2.pal.rgb.some(c => near(c, DENIM, 20)), o2?.pal?.rgb); }
// مراجعة 17a48f0 بند 1: palette = null (مفيش لبس) ⇒ seal يرجّع sig نفسه من غير رمية، ومع wear مفتوح كمان
{ const who = await import('../../js/eye/who.js'), sig = { up: [1, 2, 3], low: [1, 2, 3] }, empty = { w: { n: 0 }, map: { sx: 0, sy: 0, k: 1 }, B: { box: { x0: 0, y0: 0, x1: 9, y1: 9 } }, quad: null };
  for (const on of [false, true]) { const was = EYE2.wear; EYE2.wear = on; let out, err = null; try { out = await who.seal(sig, [empty]); } catch (e) { err = String(e); } finally { EYE2.wear = was; }
    check(`seal من غير لبس (wear ${on ? 'مفتوح' : 'مقفول'}): بيرجّع sig نفسه ومابيرميش`, !err && out === sig, err || out); } }
// WEAR.card = 'pal': مربعات الكارت = palette.rgb بالحرف (قرار المدير لو wear ماكسبش)، و'wear' = swatches
{ const W = await import('../../js/eye/wear.js'), who = await import('../../js/eye/who.js'), map = { sx: 0, sy: 0, k: 1 }, B = { box: { x0: 0, y0: 0, x1: 256, y1: 256 }, hip: 130 };
  const raw = s => { const Wd = 256, px = new Uint8ClampedArray(Wd * Wd * 4), mk = new Uint8Array(Wd * Wd), aux = new Uint8Array(Wd * Wd), r = mulberry(s); for (let y = 0; y < Wd; y++) for (let x = 0; x < Wd; x++) { const i = y * Wd + x, on = x > 90 && x < 166 && y > 30 && y < 240, c = !on ? [150, 150, 150] : y < 130 ? RED : DENIM; mk[i] = aux[i] = on ? 255 : 0; for (let k = 0; k < 3; k++) px[i * 4 + k] = c[k] + (r() - .5) * 6; px[i * 4 + 3] = 255; } return { w: sample(px, Wd, Wd, mk, 'mul', .5, aux), map, B, quad: null }; };
  const G = [1, 2, 3, 4].map(raw), sig = { up: [1, 2, 3], low: [1, 2, 3] }, ref = palette(G.map(g => pick(g.w, g.map, g.B.box, g.B, 0, 0, WHO.cap, WHO.need)))?.rgb;
  const was = [EYE2.wear, W.WEAR.card]; EYE2.wear = true; let a, b; try { W.WEAR.card = 'pal'; a = await who.seal(sig, G); W.WEAR.card = 'wear'; b = await who.seal(sig, G); } finally { [EYE2.wear, W.WEAR.card] = was; }
  check("WEAR.card = 'pal': المربعات = palette.rgb بالحرف", !!ref && JSON.stringify(a?.pal?.rgb) === JSON.stringify(ref), [a?.pal?.rgb, ref]);
  check("WEAR.card = 'wear': المربعات من swatches", JSON.stringify(b?.pal?.rgb) === JSON.stringify(W.swatches(G.map(g => ({ v: pick(g.w, g.map, g.B.box, g.B, 0, 0, WHO.cap, WHO.need), map: g.map, quad: null, foot: g.foot })))), b?.pal?.rgb); }
// بند 1 و4 و6: wearScan.step بعين مزيّفة (من غير DOM)
{ globalThis.document ??= { getElementById: () => null, createElement: () => ({ getContext: () => null }) };
  const { wearScan, noteOf } = await import('../../js/ui/wearscan.js');
  const person = { torso: 40, sh: { x: 320 }, hip: { x: 320 }, m: { sx: 0, sy: 0, k: 1 }, box: [260, 60, 380, 420], sig: { up: [.5, 0, 0], low: [.4, 0, 0] } };
  const eye = { people: [person], c: { width: 640, height: 480 }, v: null, cue: { have: { sel: true, mul: false } } }, tick = () => new Promise(r => setTimeout(r, 0));
  const run = async (r, n = 3, cue) => { const s = { done() {} }, e = { ...eye, cue: cue || eye.cue }; let t = 1000; for (let i = 0; i < n; i++) { wearScan.step(s, t += 200, { eye: e, grab: () => r, seal: async x => x, average: L => L[0] }); await tick(); await tick(); } return s.w; };
  person.box[2] = 640; let w = await run({ n: 500, up: 50, low: 50, luma: 90, w: { kind: 'mul' } }); person.box[2] = 380;
  check('بند 1: few والصندوق مقطوع عند الحافة: بيترفض فعلًا بعد الـgrab (مايدخلش الـ12)', w.got.length === 0 && w.bad > 0, w.got.length);
  w = await run({ n: 500, up: 50, low: 50, luma: 90, w: { kind: 'mul' } });
  check('few والجسم كله جوه الكادر (كامل): اللقطات بتتقبل', w.got.length === 3, w.got.length);
  person.box[3] = 480; w = await run({ n: 9000, up: 97, low: 3, luma: 90, w: { kind: 'mul' } }); person.box[3] = 420;
  check('بند 1: close (النص التحتاني مش باين والصندوق لامس تحت) بعد الـgrab بيترفض', w.got.length === 0, w.got.length);
  w = await run({ n: 9000, up: 97, low: 3, luma: 90, w: { kind: 'mul' } });
  check('duel@d5d79b0 (كامل): الجسم جوه الكادر والبنطلون مااتشافش = اللقطات بتتقبل', w.got.length === 3, w.got.length);
  w = await run({ n: 9000, up: 55, low: 45, luma: 90, w: { kind: 'mul' } });
  check('لقطة كويسة بتتقبل', w.got.length === 3, w.got.length);
  w = await run({ n: 9000, up: 55, low: 45, luma: 90 }, 2, { have: { sel: true, mul: true } });
  check('بند 4: لو حاجة رمت جوه الـthen، pend بيرجع false والتصوير مايقفش', w.pend === false, w.pend);
  // مراجعة fd2e6c2 بند 1: تصوير كامل لحد الكارت (st بيتحسب قبل ما cols تتصفّر)
  const full = async (grab, seal, s = { done() {} }) => { let t = 5000, w; for (let i = 0; i < 40 && !w?.card; i++) { wearScan.step(s, t += 200, { eye, grab, seal, average: L => ({ up: L[0].up, low: L[0].low }) }); w = s.w || w; for (let k = 0; k < 4; k++) await tick(); } return { w, s }; };
  const PAL0 = (rgb) => ({ v: 1, dev: .1, all: [[.5, 0, 0, 1]], up: [[.5, 0, 0, 1]], low: [[.4, 0, 0, 1]], rgb, n: 12, k: 1 });
  let F = await full(() => null, async x => x);
  check('بند 1 (كامل): الموديلات ماتركّبتش (grab = null) = «مبدئي… لما اللعبة تجهز» و«تمام»', /تجهز/.test(F.w?.card?.note) && F.w.card.yes === 'تمام', F.w?.card);
  const good = { n: 9000, up: 55, low: 45, luma: 90, w: { kind: 'mul' } };
  F = await full(() => good, async x => ({ ...x, pal: PAL0([]) }));
  check('rgb=[] أول مرة (كامل): مفيش «تمام»، و«صوّر تاني»', F.w?.card?.yes === null && /صوّر تاني/.test(F.w.card.note), F.w?.card);
  { const s = { done() {} }; await full(() => good, async x => ({ ...x, pal: PAL0([]) }), s); s.w = null; s.last = 0; const G = await full(() => good, async x => ({ ...x, pal: PAL0([]) }), s);
    check('rgb=[] تاني مرة ورا بعض (كامل): «كمّل من غير ألوان»', G.w?.card?.yes === 'كمّل من غير ألوان' && G.w.card.bare && s.empty === 2, [G.w?.card, s.empty]); }
  F = await full(() => good, async x => ({ ...x, pal: PAL0([[200, 40, 40, 1]]) }));
  check('فيه ألوان (كامل): «تمام» والجملة العادية', F.w?.card?.yes === 'تمام' && /شافتها/.test(F.w.card.note), F.w?.card);
  // العروسة الصفرا: «few» لحد «كمّل كده»: اللقطات بعدها لازم تبقى بالـgrab (ألوان من اللي اتشاف)، ولو برضه مفيش ألوان: «كمّل من غير ألوان» من أول مرة
  { const s = { done() {} }, few = { n: 600, up: 55, low: 45, luma: 90, w: { kind: 'mul' } }; let got = 0, t = 9000;
    let w = null; for (let i = 0; i < 70 && !w?.card; i++) { wearScan.step(s, t += 200, { eye, grab: () => few, seal: async (x, G) => { got = G.length; return { ...x, pal: PAL0(G.length ? [[230, 190, 40, 1]] : []) }; }, average: L => ({ up: L[0].up }) }); w = s.w || w; if (s.w && !s.w.loose && i === 40) { s.w.loose = true; } for (let k = 0; k < 4; k++) await tick(); }
    check('«كمّل كده»: اللقطات بعدها بالـgrab (الألوان من اللي اتشاف)', got > 0 && w?.card?.yes === 'تمام', [got, w?.card]); }
  check('«كمّل كده» ومفيش ألوان: «كمّل من غير ألوان» من أول مرة', (await import('../../js/ui/wearscan.js')).cardOf([], { pre: false, low: 0, loose: true }, 1).yes === 'كمّل من غير ألوان');
  const { bareSig, cardOf } = await import('../../js/ui/wearscan.js'), { validPal } = await import('../../js/eye/pal.js'), b = bareSig({ up: [1, 2, 3], mid: [1, 2, 3], low: [1, 2, 3], pal: PAL0([]), palv: [] });
  check('«كمّل من غير ألوان»: البصمة اللي بتتبعت من غير pal خالص (validPal = false) والقديمة موجودة (وrgb: [] لوحده كان بيعدّي validPal)', validPal(PAL0([])) && !('pal' in b) && !('palv' in b) && validPal(b.pal) === false && !!b.up, b);
  check('«كمّل كده» (cols = 0) مش «مبدئي»', !/تجهز/.test(cardOf([[1, 2, 3, 1]], { pre: false, low: 0 }).note));
}
// مراجعة fd2e6c2 بند 2: اللوبي (colors وpart) مع rgb: [] (من سطر الكود نفسه)
{ const src = (await import('fs')).readFileSync(new URL('../../js/ui/lobby.js', import.meta.url), 'utf8'), m = src.match(/const colors = ([^\n]*?),\s*\/\/[^\n]*\n\s*strip = ([^\n]*);\n/);
  const { validPal } = await import('../../js/eye/pal.js'), colors = new Function('EYE2', 'validPal', `return ${m[1]}`)({ wear: true }, validPal), strip = new Function(`return ${m[2]}`)();
  const P = rgb => ({ pal: { v: 1, dev: .1, all: [[.5, 0, 0, 1]], up: [], low: [], rgb, n: 12, k: 1 } });
  check('اللوبي: rgb: [] = مفيش ألوان (مش شريط CSS باطل، وكارتي «مبدئي»)', colors(P([])) === null && colors({}) === null, colors(P([])));
  check('اللوبي: فيه ألوان = شريط CSS سليم', colors(P([[200, 40, 40, 1]]))?.length === 1 && strip(colors(P([[200, 40, 40, 1]]))) === 'linear-gradient(90deg,rgb(200,40,40) 0% 100%)', strip(colors(P([[200, 40, 40, 1]]))));
  check('اللوبي: ضيف شبه لبس اللي صوّره = «شبه لبسك: خلّي لاعب تاني يصوّره»، وأنا أول واحد بيتقارن', /twin\[1\]\.id === r\.id \? \[\{ n: twin\[0\]\.name \}, ' شبه لبسك: خلّي لاعب تاني يصوّره\.'\]/.test(src) && /L\.filter\(q => q\.id === r\.id\), \.\.\.L\.filter/.test(src));
  check('اللوبي: part مبني على colors (مش validPal لوحده)', /part = wear && mine && !colors\(p\.sigs\[room\.id\]\)/.test(src)); }
// الجزمة (العرايس في المتصفح: [26,26,26] كان بيطلع مكان البنطلون): تحت الكعبين (foot) مابيدخلش
{ const SHOE = [26, 26, 26], map = { sx: 0, sy: 0, k: 1 }, v = [1, 2, 3].map(s => shot(RED, SKY, { seed: s, shoes: SHOE }));
  const q0 = swatches(v.map(x => ({ v: x, map }))), q = swatches(v.map(x => ({ v: x, map, foot: 212 })));
  check('الجزمة من غير foot بتطلع مربع (ده العيب)', q0.some(c => near(c, SHOE)), q0);
  check('foot = الكعبين: مفيش مربع جزمة، والبنطلون ليه مربع', !!q && !q.some(c => near(c, SHOE)) && all(q, [RED, SKY]), q); }
// الكبير بيصنّف أغلب البيج القريب من الجلد «جلد» (القياس في WebKit: low 22 من 108): نسيب 1 من 4 بس من بكسلات البنطلون فوق الجزمة (1 من 2 الجزمة مابتطلعش، 1 من 10 البنطلون بيقع تحت حد palette)
const thin = v => { const w = v.w, K = []; for (let i = 0; i < v.idx.length; i++) { const y = w.xy[v.idx[i] * 2 + 1]; if (y < 130 || y >= 214 || i % 4 === 0) K.push(i); } const F = new Float32Array(K.length * 3); K.forEach((i, q) => F.set(v.F.subarray(i * 3, i * 3 + 3), q * 3)); return { ...v, F, Z: Uint8Array.from(K, i => v.Z[i]), idx: Uint32Array.from(K, i => v.idx[i]) }; };
// WebKit «بيج قريب من الجلد» (مراجعة 75254bd بند 2): الكبير (mul) والكعبين باينين: palette كان بيشوف الجزمة [26,26,26] أول مربع. above = تحت الكعبين برّه
{ const SHOE = [26, 26, 26], BEIGE = [202, 160, 122], W = await import('../../js/eye/wear.js'), map = { sx: 0, sy: 0, k: 1 }, v = [1, 2, 3].map(s => thin(shot(RED, BEIGE, { seed: s, shoes: SHOE })));
  const q0 = palette(v, 1)?.rgb, q = palette(v.map(x => W.above?.(x, map, 212)).filter(Boolean), 1)?.rgb;
  check('mul من غير قصّ: الجزمة الغامقة تحت البنطلون الفاتح بتطلع مربع (ده العيب)', !!q0 && q0.some(c => near(c, SHOE, 20)), q0);
  check('mul مقصوص عند الكعبين: مفيش جزمة، والقميص والبنطلون ليهم مربع', !!q && !q.some(c => near(c, SHOE, 20)) && q.some(c => near(c, RED, 20)) && q.some(c => near(c, BEIGE, 20)), q);
  check('above من غير كعبين (foot = null) = نفس اللقطة', W.above?.(v[0], map, null) === v[0]); }
// مراجعة 1ce6d44: كعب متحدّد غلط عالي (نص الجسم، أو فوق الركبة) = footOf بيتجاهله (null) فالبنطلون مايتقصّش. الصندوق 30..240 (60% = 156)
{ const BEIGE = [202, 160, 122], W = await import('../../js/eye/wear.js'), map = { sx: 0, sy: 0, k: 1 }, bx = { y0: 30, y1: 240 }, P = (a, k = null) => { const q = []; q[27] = { x: 110, y: a, s: .9 }; q[28] = { x: 146, y: a, s: .9 }; if (k != null) { q[25] = { x: 110, y: k, s: .9 }; q[26] = { x: 146, y: k, s: .9 }; } return q; };
  const v = [1, 2, 3].map(s => shot(RED, BEIGE, { seed: s })), mid = W.footOf(P(135), map, bx), q = palette(v.map(x => W.above(x, map, mid)).filter(Boolean), 1)?.rgb;
  check('كعب عند نص الجسم (135 < 156): footOf = null والبنطلون فضل في اللقطة', mid === null && !!q && q.some(c => near(c, BEIGE, 20)), [mid, q]);
  check('كعب فوق الركبة (200 والركبة 210): footOf = null', W.footOf(P(200, 210), map, bx) === null, W.footOf(P(200, 210), map, bx));
  check('كعب عادي (212، الركبة 180): footOf = 212 (الجزمة بتتقصّ زي ما هي)', W.footOf(P(212, 180), map, bx) === 212 && W.footOf(P(212), map, bx) === 212, [W.footOf(P(212, 180), map, bx), W.footOf(P(212), map, bx)]); }
// مراجعة 17a48f0 بند 3: light والكعبين مش باينين (foot = null): الجزمة برّه برضه لأن الرباعي بيقف عند 40% من الفخد (clip، كارت 'pal')
{ const SHOE = [26, 26, 26], W = await import('../../js/eye/wear.js'), map = { sx: 0, sy: 0, k: 1 }, P = [];
  P[11] = { x: 100, y: 35, s: .9 }; P[12] = { x: 156, y: 35, s: .9 }; P[23] = { x: 104, y: 130, s: .9 }; P[24] = { x: 152, y: 130, s: .9 }; P[25] = { x: 106, y: 236, s: .9 }; P[26] = { x: 150, y: 236, s: .9 };
  const v = [1, 2, 3].map(s => shot(RED, SKY, { seed: s, kind: 'sel', shoes: SHOE })), quad = W.torsoQuad(P, map), q = palette(v.map(x => W.clip(x, map, quad, null)).filter(Boolean), 1)?.rgb;
  check('light من غير كعبين: palette على الرباعي مافيهوش جزمة، وفيه القميص والبنطلون', W.footOf(P, map) === null && !!q && !q.some(c => near(c, SHOE, 20)) && q.some(c => near(c, RED, 20)) && q.some(c => near(c, SKY, 20)), q); }
// مراجعة 0d444cd بند 2: شورت على light (من غير الكبير): الرباعي لحد الركب بيدخّل جلد الفخد «تحت» ويطلع مربع
{ const SKIN = [200, 150, 120], W = await import('../../js/eye/wear.js'), map = { sx: 0, sy: 0, k: 1 };
  const P = []; P[11] = { x: 100, y: 35, s: .9 }; P[12] = { x: 156, y: 35, s: .9 }; P[23] = { x: 104, y: 130, s: .9 }; P[24] = { x: 152, y: 130, s: .9 }; P[25] = { x: 106, y: 236, s: .9 }; P[26] = { x: 150, y: 236, s: .9 };
  const v = [1, 2, 3].map(s => shot(RED, DENIM, { seed: s, kind: 'sel', legs: SKIN, hem: 178 })), knees = [11, 12, 24, 26, 25, 23].map(i => [P[i].x, P[i].y]);
  const q0 = W.swatches(v.map(x => ({ v: x, map, quad: knees }))), q = W.swatches(v.map(x => ({ v: x, map, quad: W.torsoQuad?.(P, map) })));
  check('شورت: الرباعي لحد الركب بيطلّع جلد الفخد مربع (ده العيب)', q0.some(c => near(c, SKIN)), q0);
  check('شورت: torsoQuad بيقف عند 40% من الوسط للركبة = مفيش جلد، والشورت ليه مربع', !!q && !q.some(c => near(c, SKIN)) && all(q, [RED, DENIM]), q);
  check('torsoQuad: نقطة ثقتها ≤ 0.4 = null', W.torsoQuad?.({ ...P, 25: { ...P[25], s: .3 } }, map) === null); }
// مراجعة 0d444cd بند 3: الضيوف لـج-عين بالشكل [{ pal }]
{ const { wearScan, guestPals } = await import('../../js/ui/wearscan.js'), eye = {}, pal = { v: 1, dev: .1, all: [[.5, 0, 0, 1]], up: [], low: [], rgb: [], n: 12, k: 1 };
  wearScan.addGuest({ up: [1, 2, 3], pal }, eye); wearScan.addGuest({ up: [1, 2, 3] }, eye);
  check('guestPals: الضيف اللي ليه ألوان بس، بالشكل { id, pal }، وeye.guests فيها pal', guestPals().length === 1 && guestPals()[0].pal === pal && eye.guests.length === 1 && eye.guests[0].pal === pal);
  wearScan.wipe(eye); check('ضيفين بالكتير من الموبايل: التالت مايتضافش', wearScan.addGuest({ up: [1, 2, 3], pal }, eye) === true && wearScan.addGuest({ up: [1, 2, 3], pal }, eye) === true && wearScan.addGuest({ up: [1, 2, 3], pal }, eye) === false && wearScan.guests.length === 2 && wearScan.max === 2);
  wearScan.wipe(eye); check('wipe: الضيوف اتمسحوا', guestPals().length === 0 && eye.guests.length === 0); }
// مراجعة fd2e6c2 بند 3: pick من غير body.ok = ناتج زي الأول بالحرف (من غير ok)، ومع body.ok فيه ok
{ const W = 64, px = new Uint8ClampedArray(W * W * 4).fill(120), mk = new Uint8Array(W * W).fill(255), w = sample(px, W, W, mk, 'light', .5, null), box = { x0: 0, y0: 0, x1: W, y1: W };
  const a = pick(w, { sx: 0, sy: 0, k: 1 }, box, { hip: 32 }), b = pick(w, { sx: 0, sy: 0, k: 1 }, box, { hip: 32, ok: true });
  check('pick من غير body.ok: مفيش حقل ok (صفر تخصيص)', !('ok' in a) && Object.keys(a).join() === 'F,Z,idx,n,w', Object.keys(a));
  check('pick بـbody.ok: ok موجود ونفس الباقي', b.ok instanceof Uint8Array && b.n === a.n && b.idx.length === a.idx.length); }
// palette: m = 8256 بكسل (enroll 6000) كان بيرمي (q*step بالـfloat = m فـat[2m] = undefined): وقع measure.mjs، وممكن seal على موبايل
{ const m = 8256, F = new Float32Array(m * 3), r = mulberry(5); for (let i = 0; i < m; i++) { F[i * 3] = r() * .2; F[i * 3 + 1] = r() * .2; F[i * 3 + 2] = r() - .5; }
  const shotP = { F, Z: new Uint8Array(m).fill(1), idx: Uint32Array.from({ length: m }, (_, i) => i), n: m, w: { rgb: new Uint8Array(m * 3).fill(100), n: m } };
  let ok = true, out = null; try { out = palette([shotP], 1); } catch (e) { ok = false; out = String(e); } check(`palette على ${m} بكسل مابيرميش`, ok && !!out, ok ? undefined : out); }
check('المفتاح مقفول في الكود', EYE2.wear === false);
console.log(bad ? `\n${bad} وقعوا` : '\nكله تمام'); process.exit(bad ? 1 : 0);
