// لوحة التصوير في اللوبي (real-3): مين متغطّي ومين لأ، مين يصوّر مين، والكلام اللي بيتقال لكل لاعب. حساب بس من غير DOM، ونسخة /next/ بس (html[data-ring]) هي اللي بتستعمله من lobby.js.
// شرط البداية (قرار المدير 24/12، البديل ب): كل لاعب متصوّر عند NEED موبايل على الأقل (ن تصويرات بدل ن×(ن-1) في الأصلي). غير كده «ابدأ» مقفول بالاسم.
// اللي اتصوّر من موبايل تاني بس بيتعرّف بدقة أقل (net.js sigOf بيرجّع بصمة أي موبايل، وwho.js بيقارنها بتسامح أوسع wide: 1.25): ده اختياري ومابيمنعش البداية. لو القياس طلّع الدقة وحشة نشدّد NEED (أو نرجع للكل).
// ✓ على كارت لاعب = «اتصوّر عند حد» (مش «أنا صوّرته»)، وزرار الكارت هو اللي بيقول لو أنا صوّرته.
//   الوضعين (قرار 24/12): lend (EYE2.lend === true، تصليح «غريب اتحسب» في who.js): الشرط تغطية NEED. من غير lend (strict): الشرط الصارم القديم ن×(ن-1) بنفس الشفافية (الأسامي، «دورك»، المخرج). strict بيرجّع duty/by/pairs زي النسخة الأولى
//   scanBoard(L, me, { busy, teams, skip, good, strict })
//     L: لستة الغرفة الكاملة (r.list) عند كل الموبايلات، مش لستة مفلترة: توزيع المصوّرين لازم يطلع واحد عند الكل (التوزيع من اللستة والفريق والغياب وبصمات بس، وكلهم حالة مشتركة)
//     me: id بتاعي · busy: { idالمصوّر: idالمصوَّر } (رسالة «بيتصوّر دلوقتي»، null لو الشبكة ماجبتهاش) · teams: وضع الفرق
//     skip: ids اللي مش بتتحسب في الشرط (صاحب الغرفة بس: اللي النت قاطع عنده أكتر من 20 ث). مابتأثّرش على التوزيع
//     good(sig): البصمة تتحسب تغطية؟ (الافتراضي: أي بصمة). على /next/ مع wear/who بصمة «مبدئية» من غير ألوان ماتتحسبش (لازم ألوان فعلًا)
//     → { n, need, got, blind, who, mine, soft, myOpt, ok, perfect, key, busy, has }
//        blind: اللي محدش صوّره (مانعين) · who[id هدف] = اللي مطلوب منه يصوّره (واحد بس، يفضّل الخصم، من ترتيبه في اللستة الكاملة فمايتغيّرش لما غيره يتصوّر) · mine: المانعين اللي دوري أصوّرهم
//        soft: تصويرات ناقصة اختيارية { by, of } على لاعبين متغطّيين · myOpt: اللي أنا ممكن أصوّرهم للدقة
export const NEED = 1;
const NAMES = 2, nm = p => ({ n: p.name });
const join = (L, max = NAMES) => { const out = [], k = Math.min(L.length, max); for (let i = 0; i < k; i++) out.push(...(i ? [' و'] : []), nm(L[i])); if (L.length > k) out.push(` و${L.length - k} كمان`); return out; };

export function scanBoard(L, me, { busy = null, teams = false, skip = null, good = sg => !!sg, strict = false } = {}) {
  const out = skip instanceof Set ? skip : new Set(skip || []), has = (p, q) => !!good(p.sigs?.[q.id]), any = (p, q) => !!p.sigs?.[q.id], need = Math.min(NEED, L.length - 1);
  const n = L.filter(p => !out.has(p.id)).length - 1, got = {}, gotAny = {}, soft = [], all = [], who = {};
  for (const p of L) { got[p.id] = L.filter(q => q !== p && has(p, q)).length; gotAny[p.id] = L.filter(q => q !== p && any(p, q)).length; }   // got: بصمة تنفع (validPal)، gotAny: أي بصمة (حتى «كمّلت من غير ألوان»)
  L.forEach((p, i) => {
    if (L.length < 2) return;
    if (got[p.id] >= need) { if (!out.has(p.id)) for (const q of L) if (q !== p && !q.away && !out.has(q.id) && !has(p, q)) soft.push({ by: q, of: p }); return; }
    all.push(p); if (p.away) return;   // الغايب مايتحطش عليه مصوّر ومايتحطش هو مصوّر (حالة مشتركة، ثابتة عند الكل)
    const c = L.filter(q => q !== p && !q.away && !any(p, q)), foe = teams ? c.filter(q => q.team !== p.team) : c, pool = foe.length ? foe : c;   // اللي صوّره من غير ألوان مايتطلبش منه تاني (المطلوب حد جديد)
    if (pool.length) who[p.id] = pool[i % pool.length];
  });
  const blindAll = all.filter(p => !out.has(p.id)), none = blindAll.filter(p => gotAny[p.id] === 0);   // none: محدش صوّره خالص. اللي صوّروه من غير ألوان بس = bareT
  if (strict) {   // الشرط الصارم: كل لاعب صوّر كل التانيين. blind هنا = كل اللي لسه ناقص عليه تصوير (بتتحسب لـ«ابدأ من غير»)، وnone = اللي محدش صوّره خالص
    const N = L.filter(p => !out.has(p.id)), duty = {}, pairs = []; for (const q of N) duty[q.id] = [];
    const bare = []; for (const q of N) for (const p of N) if (p !== q && !has(p, q)) { if (any(p, q)) bare.push({ by: q, of: p }); else duty[q.id].push(p); pairs.push({ by: q, of: p }); }   // بصمة من غير ألوان بتمنع زي الناقصة، بس مش «دورك» (خلّص اللي يقدر عليه)
    const by = N.filter(q => duty[q.id].length).sort((a, b) => (b.id === me) - (a.id === me) || duty[b.id].length - duty[a.id].length), blind = N.filter(p => pairs.some(x => x.of === p)), none2 = N.filter(p => n > 0 && gotAny[p.id] === 0);
    return { strict: true, n, need: n, got, blind, none: none2, bare, who: {}, mine: duty[me] || [], soft: [], myOpt: [], duty, by, pairs, ok: pairs.length === 0, perfect: pairs.length === 0, key: pairs.map(x => x.by.id + '>' + x.of.id).sort().join(','), me, busy, has };
  }
  const blind = blindAll, bare = []; for (const p of blind) if (gotAny[p.id]) for (const q of L) if (q !== p && any(p, q)) bare.push({ by: q, of: p });
  const mine = blind.filter(p => who[p.id]?.id === me), myOpt = soft.filter(x => x.by.id === me).map(x => x.of);
  return { strict: false, n, need: NEED, got, blind, none, bare, who, mine, soft, myOpt, duty: {}, by: [], pairs: [], ok: blind.length === 0, perfect: blind.length === 0 && soft.length === 0, key: blind.map(p => p.id).sort().join(','), me, busy, has };
}
// المانع بالاسم: «ناقص: Zozo محدش صوّره»
export function blockParts(b) {
  if (b.ok) return '';
  if (b.strict) return strictWait(b, b.me);
  return lendBlock(b);
}
// دوري أنا: «دورك: صوّر Zozo»
export const turnParts = b => b.mine.length ? ['دورك: صوّر ', ...join(b.mine)] : '';
// السطر القصير (تحت «ابدأ» وعند الضيف): دوري الأول، وإلا المانع
export const waitParts = b => b.strict ? strictWait(b, b.me) : turnParts(b) || blockParts(b);
// التلميح: المانع بالاسم + مين هيصوّره، وبعده الاختياري («ينفع تبدأ. للدقة: Ahmed يصوّر Salma»). short: الشاشة الصغيرة، سطر واحد
export function listParts(b, short = false, host = false) {
  const bp = bareParts(b, host), pure = b.strict ? !b.by.length : !b.blind.some(p => b.none.includes(p)); if (!b.strict && !b.ok && bp && pure && !b.mine.length) return bp;   // لو فيه «دورك» عادي (حد ناقص فعلًا) هو الأول، وإلا التفسير
  if (b.strict) { const m = strictList(b, short), q = bp || []; return m.length && q.length ? [...m, ' ', ...q] : m.length ? m : q.length ? q : ''; }   // bare بيظهر مع «دورك»/«ناقص» مش بعدهم، ومايفضلش التلميح فاضي
  const out = [];
  if (!b.ok) {
    const t = turnParts(b); if (t) out.push(...t, '. ');
    out.push(...blockParts(b)); const f = b.blind.find(p => b.who[p.id] && b.who[p.id].id !== b.me);
    if (f && !short) out.push('. المطلوب من ', nm(b.who[f.id]));
    return out;
  }
  if (b.perfect) return '';
  out.push('ينفع تبدأ. للدقة: ');
  if (b.myOpt.length) out.push('صوّر ', ...join(b.myOpt, short ? 1 : 2));
  else { const q = b.soft[0].by, to = b.soft.filter(x => x.by === q).map(x => x.of); out.push(nm(q), ' يصوّر ', ...join(to, short ? 1 : 2)); const rest = new Set(b.soft.filter(x => x.by !== q).map(x => x.by.id)).size; if (rest) out.push(` · و${rest} كمان`); }
  return out;
}
// «ابدأ من غير»: القاعدة من الكود: known() في js/detect.js بيشيل أي لاعب مالوش بصمة عند أي حد = ضربه مش بيتحسب من أي حد
export function warnParts(b) {
  const bare = bareT(b), none = b.strict ? b.none : b.blind.filter(p => b.none.includes(p)), out = [];
  if (b.strict) return strictWarn(b);
  if (none.length) out.push(...join(none, 3), none.length > 1 ? ' محدش صوّرهم: ضربهم مش هيتحسب من أي حد.' : ' محدش صوّره: ضربه مش هيتحسب من أي حد.');
  if (bare.length) out.push(...(out.length ? [' '] : []), ...join(bare, 3), bare.length > 1 ? ' اتصوّروا من غير ألوان: ضربهم هيتحسب بدقة أقل (العين مش هتتأكد منهم بالألوان).' : ' اتصوّر من غير ألوان: ضربه هيتحسب بدقة أقل (العين مش هتتأكد منه بالألوان).');
  return out;
}
export const skipParts = b => b.strict ? (b.none.length ? join(b.none, 2) : ['التصوير الناقص']) : join(b.blind, 2);
// الدقة: لاعب أنا ماصوّرتوش بنفسي وبصمته جاية من موبايل تاني
export const softOf = (b, p, me) => !b.strict && b.got[p.id] >= 1 && !b.has(p, { id: me });
// ---- الوضع الصارم (نفس نصوص النسخة الأولى) ----
function strictWait(b, me) {
  const mine = b.duty[me]; if (mine?.length) return ['دورك: صوّر ', ...join(mine)];
  if (!b.by.length) return bareLine(b);
  const q = b.by[0], busy = b.busy?.[q.id], now = busy && b.duty[q.id].find(p => p.id === busy), rest = b.by.length - 1, tail = rest ? ` · و${rest} كمان` : '';
  return now ? [nm(q), ' بيصوّر ', nm(now), ' دلوقتي' + tail] : ['مستنيين ', nm(q), ' يصوّر ', ...join(b.duty[q.id]), tail];
}
function strictList(b, short) {
  const out = [], me = b.me, mine = b.duty[me]?.length; if (mine) out.push('دورك: صوّر ', ...join(b.duty[me], short ? 1 : 3), '. ');
  const others = b.by.filter(q => q.id !== me), k = short ? 1 : 3;
  if (others.length) { out.push('ناقص: '); others.slice(0, k).forEach((q, i) => out.push(...(i ? ['، '] : []), nm(q), ' يصوّر ', ...join(b.duty[q.id], short ? 1 : 2))); if (others.length > k && !short) out.push(` و${others.length - k} كمان`); out.push('.'); }
  return out;
}
function strictWarn(b) {
  const none = b.none, bare = bareT(b).filter(p => !none.includes(p)), soft = [...new Map(b.pairs.filter(x => !none.includes(x.of) && !bare.includes(x.of)).map(x => [x.of.id, x.of])).values()], out = [];
  if (none.length) out.push(...join(none, 3), none.length > 1 ? ' محدش صوّرهم: ضربهم مش هيتحسب من أي حد. ' : ' محدش صوّره: ضربه مش هيتحسب من أي حد. ');
  // الصارم: كل لاعب عنده بصمة بموبايله هو، فالدقة الأقل عند اللي صوّر من غير ألوان بس (sigOf بياخد تصوير الموبايل نفسه)
  for (const p of bare.slice(0, 3)) { const by = [...new Map(b.bare.filter(x => x.of === p).map(x => [x.by.id, x.by])).values()], at = by.length === 1 && by[0].id === b.me ? ['عندك'] : ['عند ', ...by.flatMap((q, i) => [...(i ? [' و'] : []), q.id === b.me ? 'إنت' : nm(q)])]; out.push(nm(p), ' اتصوّر من غير ألوان ', ...at, ': ضربه هيتحسب بدقة أقل ', ...at, ' (العين مش هتتأكد منه بالألوان). '); }
  if (soft.length) out.push('الباقي هيتحسب بدقة أقل عند اللي مصوّرهومش (', ...join(soft, 3), ').');
  return out;
}

// ---- «كمّلت من غير ألوان» (مراجعة 24/12): بصمة موجودة من غير pal صالحة. الكود: who.js بيعدّها miss ومابيحسبش ألوانها، فضربه مش بيتهمل (مش «مش معانا»): الحكم ساكت/مش متأكد وفي الخاص بيرجع لحكم 0.9.2. فهي مانع (من غير ألوان ماتتحسبش تغطية) بس مش «دورك» ومش «محدش صوّره»
const bareT = b => { const m = new Map(); for (const x of b.bare || []) if (b.blind.includes(x.of)) m.set(x.of.id, x.of); return [...m.values()]; };
// أسامي اللي عليهم bare: أنا بقول «إنت» (مش اسمي بصيغة الغايب)
const who2 = (b, t) => t.flatMap((p, i) => [...(i ? [' و'] : []), p.id === b.me ? 'إنت' : nm(p)]);
// السطر: «ناقص: Ahmed اتصوّر من غير ألوان» (وللي هو الـbare: «ناقص: إنت اتصوّرت من غير ألوان»)
function bareLine(b) { const t = bareT(b); if (!t.length) return ''; if (t.length === 1 && t[0].id === b.me) return 'ناقص: إنت اتصوّرت من غير ألوان'; return ['ناقص: ', ...who2(b, t), t.length > 1 ? ' اتصوّروا من غير ألوان' : ' اتصوّر من غير ألوان']; }
function lendBlock(b) {
  const none = b.blind.filter(p => b.none.includes(p)), bare = bareT(b), out = [];
  if (none.length) out.push('ناقص: ', ...join(none), none.length > 1 ? ' محدش صوّرهم' : ' محدش صوّره');
  if (bare.length) out.push(...(none.length ? [' · '] : ['ناقص: ']), ...who2(b, bare), bare.length === 1 && bare[0].id === b.me ? ' اتصوّرت من غير ألوان' : bare.length > 1 ? ' اتصوّروا من غير ألوان' : ' اتصوّر من غير ألوان');
  return out;
}
// التفسير بالأدوار (مفيش دور بيشوف نص فاضي): أنا الـbare: «خلّي Salma تصوّرك تاني»، أنا اللي صوّرت: «صوّره تاني»، صاحب الغرفة: المخرج «ابدأ من غير ألوانه»، التالت: «ناقص: Ahmed اتصوّر من غير ألوان.» الجمل بتتجمع
export function bareParts(b, host = false) {
  const t = bareT(b); if (!t.length) return '';
  const out = [], push = x => out.push(...(out.length ? [' '] : []), ...x), exit = (pl, me) => host ? ' أو ابدأ' : ' أو صاحب الغرفة يبدأ', end = pl => ' من غير ' + (pl ? 'ألوانهم' : 'ألوانه') + '.';
  const self = t.find(p => p.id === b.me), by = self ? [...new Map((b.bare || []).filter(x => x.of === self).map(x => [x.by.id, x.by])).values()] : [];
  if (self) push(['اتصوّرت من غير ألوان: ', ...(by.length ? ['خلّي ', ...join(by), ' تصوّرك'] : ['اتصوّر تاني']), ' تاني في نور أحسن،', host ? ' أو ابدأ' : ' أو صاحب الغرفة يبدأ', ' من غير ألوانك.']);
  const mine = (b.bare || []).filter(x => x.by.id === b.me && x.of !== self && t.includes(x.of)).map(x => x.of), rest = t.filter(p => p !== self && !mine.includes(p));
  if (mine.length) push([...join(mine), mine.length > 1 ? ' اتصوّروا' : ' اتصوّر', ' من غير ألوان: صوّره تاني في نور أحسن،', exit(), end(mine.length > 1)]);
  if (rest.length) push(host ? [...join(rest), rest.length > 1 ? ' اتصوّروا' : ' اتصوّر', ' من غير ألوان: صوّره تاني في نور أحسن،', exit(), end(rest.length > 1)] : ['ناقص: ', ...join(rest), rest.length > 1 ? ' اتصوّروا' : ' اتصوّر', ' من غير ألوان.']);
  return out;
}
