// مين ده ٢ (WHO_PLAN 4.1 لـ4.3 والقسم 5، هـ2): الاعتقاد على التتبع بدل الحكم من البكسلات اللي تحت العلامة لحظة الطلقة.
// ورا EYE2.who (زي who.js). مقفول = محدش بيناديه، والحكم 0.9.2 بالحرف.
// الملف ده حسابات بس، من غير متصفح ولا وقت حقيقي (now بييجي من برّه)، فبيشتغل في node (tests/who.mjs، tests/who/h2tune.mjs) زي الصفحة.
//
// كل تتبع (tid من detect.js follow، والصناديق من غير هيكل جوّاه) ليه درجة لكل لاعب + «مش لاعب» + «أنا» (المراية)، باللوغاريتم.
// الأدلة (القسم 5، الأوزان مقاسة على نص الأشخاص tune، شوف BEL):
//   اللون: واضح ×clear، ولا واحد ×none لـ«مش لاعب»، بين بين من ×1/span لـ×span حسب شبه ألوان كل لاعب (l من who.explain) قصاد مرجع «مش لاعب» وعدد البكسلات.
//   الاستمرار (4.1): تتبع اتقفل على لاعب = ×keep للاعب ده في كل طلقة بعد كده على نفس التتبع (وش بس، إيد، قعد، قلع الجاكيت).
//   آخر مكان (4.2): ذاكرة جوه العين (مش anchors.js): آخر اتجاه في الكادر الثابت (لفّة الجيرو) وآخر بُعد. شخص جديد في حدود deg من آخر مكان لاعب = ×near بينزل لحد ×1 في mem.
//   مش في مكانين (4.3): لاعب مقفول على تتبع تاني شايفينه دلوقتي = ×0.
// القرار (القسم 5): خاص كل واحد لوحده: الأعلى لو أرجح من التاني win مرة. فرق: أعلى خصم أرجح من أعلى زميل team مرة. عام: «مش لاعب» بيبدأ pub.
//   غير كده: ضربة معلّقة (pend) لحد hang، وبعدها «مش متأكد مين» من غير ضرر. مفيش ضرر بالقرعة.
// الحدود (WHO_PLAN 0): أرقام بس (اتجاه وبُعد ودرجات)، مفيش صورة ولا وش ولا مشية. الذاكرة بتتمسح مع wipe() آخر الماتش (detect.js) ومع التتبع لما يموت.

import { EYE2 } from './flags.js';   // EYE2.alike (ج-عين): مقفول = الأوزان زي هـ2 بالحرف

export const BEL = {
  clear: 20, none: 20,              // لون واضح لاعب / «ولا واحد» = مش لاعب. يحسموا لوحدهم
  span: 4, beta: 4, ref: -2, n0: 1500,   // بين بين: كل لاعب exp(beta·min(1, n/n0)·(l − أحسن l))، محدود بـ×1/span. و«مش لاعب» بنفس الشكل قصاد ref (شبه مرجعي)، لحد ×span. مقاس على tune (h2tune grid --place=private): beta من 0.5 لـ8 وspan من 4 لـ20 قريبين من بعض، فالخطة (×4)
  old: 2,                           // حكم 0.9.2 (look.js) على نفس الطلقة: ×old للاعب اللي قاله. دليل ضعيف
  priv: .02, pub: .5, self: .02,    // البداية: «مش لاعب» في الخاص وفي العام، و«أنا» (مراية)
  win: 1.5, team: 2, hang: 1200,    // القرار. hang: الضربة المعلّقة (مللي)
  keep: 20, lock: 8, cap: 50,       // الاستمرار: تتبع مقفول ×keep. بيتقفل لما الأعلى أرجح من التاني lock مرة. والدرجة المتجمعة على التتبع محدودة بـ×cap
  near: 4, deg: 15, mem: 3000, memMax: 6000, dist: .35,   // آخر مكان: ×near في حدود deg، بينزل خطي لـ×1 من mem لـmemMax (الخطة: 3 قصاد 6 ثواني)، والبُعد قريب (نسبة)
  life: 1500,                       // تتبع ماتشافش من أكتر من كده: بيموت (والاعتقاد بتاعه بيروح للذاكرة)
  expect: .8, cone: 3,              // هـ7 (WHO 11.1): لاعب «متوقع» = تتبع درجته الأعلى لاعب بـexpect أو أكتر، أو آخر مكان من أقل من mem. في حدود cone درجة من العلامة
  public: { pend: 'old', beta: 0, old: 1, near: 1 },
  // ج-عين «نفس اللبس» (EYE_SPRINT 3-ج، ورا EYE2.alike): لما لاعبين الاتنين بيفسّروا اللبس الباين زي بعض (e التاني ÷ e الأعلى من ambLo لـambHi)، فرق الشبه l لحد amb مابيتحسبش دليل
  // (h2-full، أزواج NOTES: لما النسبة ≥ 0.85 وفرق l أقل من 0.4، اللي فاز باللون كان الصح 53 لـ61% بس، وbeta 4 كانت بتدّيله ×2 لـ×5). oldLook: حكم 0.9.2 بيتحسب دليل بس لو look.js كان متأكد (قفل look)، مش «الأعلى» (place)
  alike: { amb: .4, ambLo: .7, ambHi: .85, oldLook: false, oldAmb: true, acc: 1, mutual: .6, guest: 15, only: true, pri: true, noCap: 4, twWin: 0, busy: true, k0: 'strict', c3: true, near: .3, offOld: true, twLock: false, swap: false, zone: false, zoneMin: .8, ambAll: false },   // mutual: «لبسكم شبه بعض» (tex.js TEX.mutual)
  // هـ10 (EYE2.tex، js/eye/tex.js): مسافة خامة اللي تحت العلامة عن كل لاعب (c.tx من who.js). بتدخل بس بين المرشحين اللي بيفسّروا زي الأعلى (نسبة e ≥ gate)، ×exp(−gamma × الفرق عن أقربهم)، لحد ×1/cap
  // sure.dark (مقفول، قرار المدير 25/12): في الضلمة مفيش لون واضح يرجّع القفل، ولاعب لوحده بيتعلّق من إنذار كاذب لحد ما النور يرجع. مفتوح: كادر ضلمة، والحدث مش تقاطع ولا تبديل، ومفيش أي جسم تاني اتشاف alone مللي قبله وبعده = القفل القديم بيرجع. الخطر: التاني موجود والكاشف مش شايفه.
  // محاكاة قواعد (ناس صناعية): لوحده معلّق 20.7% ← 20.7% من الوقت (الصندوق المكرر بتاعه بيتحسب «حد تاني»)، وواحد غاب وحد تاني مكانه بنفس اللبس اتفتح 0 ← 79% من كشوفه. عشان كده مقفول
  // side: «الصندوق المكرر مش حد تاني» (who.js apart، قرار المدير 25/12): سلسلة تقاطعات والتاني فيها صندوق لازق على التتبع بس (أقرب من side جذع)، ومفيش حد منفصل اتشاف alone مللي قبلها وبعدها = إنذار كاذب، والقفل بيرجع. غياب ونطّة ومقاس وتبديل: لسه مستنيين لون واضح
  sure: { dark: false, alone: 3000, side: .75 },
  // EYE2.sure (loose تحت): التتبع هويته مش مضمونة (mix من js/eye/track.js) = مفيش ضرر على لاعب متصوّر لحد لون واضح، حتى لو غاب ورجع مكانه (حد جديد مكانه كان بيتحسب عليه في 32..48%). الخاص لاتنين بس برّه القاعدة: مفيش حد تالت
  tex: { gate: .7, gamma: 1, cap: 4, dz: 1 },
  see0: .5, seeCap: 2,                         // شاهد موبايله شايفني بس الميل/البُعد/البوصلة مش راكبين على طلقتي: ×1/2 (بداية مننا)   // العام لوحده. near 1: آخر مكان مش دليل موجب في العام (الخطة 5: لون واضح أو استمرار قفل أو شهادة أو نور) (مقاس لوحده، h2tune grid --place=public: مفيش وزن على tune أحسن من كده). beta 0 = اللون بين بين ساكت في العام. pend: 'old' = الضربة المعلّقة في العام بتاخد حكم 0.9.2 من غير «مش معانا» (قرار المدير في هـ1: الضايع والغريب الاتنين أحسن من 0.9.2)، و'wait' = الخطة (معلّقة ثم «مش متأكد»). مقاس: wait بيوصّل الغريب لـ3 و4% بس الضايع 64% (0.9.2: 44)
};
export const opts = (place, o = BEL) => { const a = EYE2.alike && o.alike ? { ...o, ...o.alike } : o; return place === 'private' || !a.public ? a : { ...a, ...a.public }; };
const LN = Math.log, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const NONE = '#none', SELF = '#self';
export const KEYS = { NONE, SELF };

// ---------- أدلة الطلقة الواحدة ----------
// d: نفس شكل who.js shot (n, c: [{ id, e, l, own, good, self }], t). k: نتيجة who.decide ({ v, id }). old: { status, id } حكم 0.9.2
// بيرجّع Map: مفتاح ← لوغاريتم الوزن (اللاعبين بالـid، و#none، و#self)
export function colour(d, k, old, o = BEL) {
  const L = new Map(); if (!d) return L; const t = d.t ?? 0, g = Math.min(1, (d.n || 0) / o.n0), cap = LN(o.span), quiet = k && k.v !== 'off' && k.v !== 'none', l = c => c.l?.[t] ?? -99;
  const top = Math.max(-99, ...(d.c || []).map(l));   // كل لاعب قصاد الأحسن (من ×1/span لـ×1)، و«مش لاعب» قصاد الأحسن (لو الأحسن نفسه مابيفسّرش: لحد ×span)
  const best = (d.c || []).find(c => l(c) === top), eb = best?.e?.[t] || 0;   // alike: الفرق اللي تحت amb بين اتنين بيفسّروا زي بعض مش دليل
  const tw = o.ambAll ? () => true : o.tw || (() => true), kid = c => c.self ? 'me' : c.id;   // ambAll (6-أ المحاولة 2، مقفول): «اللون مش فارق» في الطلقة نفسها بين أي اتنين، مش التوائم بس   // tw (alike): الاتنين شبه بعض في الروستر؟ من غيره = أي اتنين
  // ضيف ولاعب: شبه بعض بس لو twinsOf قال كده (d.gtw، نفس مقياس اللوبي). من غير gtw = مش شبه (مفيش منطقة ميتة بينهم)
  const gt = (g, p) => !!d.gtw?.get(g.id)?.has(kid(p)), T = (x, y) => !!x && !!y && (x.guest && y.guest ? true : x.guest ? gt(x, y) : y.guest ? gt(y, x) : tw(kid(x), kid(y)));
  const dz = c => { if (!o.amb || !eb || !T(c, best)) return 0; const r = (c.e?.[t] || 0) / eb; return o.amb * clamp((r - o.ambLo) / Math.max(1e-6, o.ambHi - o.ambLo), 0, 1); };
  for (const c of d.c || []) if (!c.guest) L.set(c.self ? SELF : c.id, quiet ? clamp(-o.beta * g * Math.max(0, top - l(c) - dz(c)), -cap, 0) : 0);
  const X = EYE2.tex && o.tex && quiet && eb ? (d.c || []).filter(c => !c.guest && c.tx != null && (c.e?.[t] || 0) >= o.tex.gate * eb) : [];   // هـ10: الخامة بين اللي اللون مش فارق بينهم بس
  if (X.length >= 2) { const m = Math.min(...X.map(c => c.tx)); for (const c of X) { const k = c.self ? SELF : c.id; L.set(k, L.get(k) + clamp(-o.tex.gamma * Math.max(0, c.tx - m - o.tex.dz), -LN(o.tex.cap), 0)); } }   // dz: فرق خامة تحت 1 كان صح 57..67% بس (texpairs)
  if (quiet && d.c?.length) L.set(NONE, clamp(o.beta * g * (o.ref - top), -cap, cap));
  const gs = quiet ? (d.c || []).filter(c => c.guest) : [];   // الضيوف: «مش لاعب» بنفس حساب اللاعبين (الأحسن فيهم)
  if (gs.length) L.set(NONE, Math.max(L.get(NONE) ?? -cap, LN(o.guest || 1) + Math.max(...gs.map(c => clamp(-o.beta * g * Math.max(0, top - l(c) - dz(c)), -cap, 0)))));   // guest: الضيف المصوَّر واقف معانا، مش غريب نادر (priv)
  if (k?.v === 'clear' && k.id != null) { const key = d.c.find(c => c.id === k.id)?.self ? SELF : k.id; L.set(key, LN(o.clear)); }
  if (k?.v === 'none') L.set(NONE, LN(o.none));
  // oldAmb (alike): صوت 0.9.2 مابيتحسبش لما فيه لاعب تاني بيفسّر اللبس زي اللي 0.9.2 قاله (نسبة ≥ ambLo): هناك 0.9.2 كان صح 60..85% بس (h2-full، أزواج NOTES)، وهو أكبر سبب لـ«لاعب غلط»
  const ambOld = id => { if (!o.oldAmb || !quiet) return false; const a = (d.c || []).find(c => c.id === id), ea = a?.e?.[t] || 0; return !!a && (d.c || []).some(c => c !== a && T(a, c) && (c.e?.[t] || 0) >= o.ambLo * Math.max(ea, 1e-6)); };
  const oid = old?.id ?? null; if (o.old !== 1 && oid != null && /^(enemy|ally|down)$/.test(old.status) && (!o.oldLook || old.lock === 'look') && !(o.offOld && !quiet && k?.v !== 'clear' && o.fresh && o.n3?.(oid)) && !ambOld(oid)) L.set(oid, (L.get(oid) || 0) + LN(o.old));
  return L;
}
// الشهادة (WHO 4.4 و5، PROTO 7): list = [{ id, w, why }] من two.js witnesses على السطور اللي اللاعبين بعتوها عن الضارب حوالين وقت الطلقة.
// w > 0: وزنه (×6 بينشّن عليّ، ×1/2 على حد تاني، ×2 بوصلتين عكس بعض). w = 0 (الميل أو البُعد أو البوصلة مش راكبين): ×see0. اللي مابعتش سطر: ساكت
// iface نسخة 3: الشهادة بتثبت «شايفني» مش «هو اللي تحت علامتي»، فوزنها جوه الاعتقاد ناعم: أقصاه ×seeCap (بدل ×6)
export function witness(list, o = BEL) { const L = new Map(); for (const x of list || []) if (x?.id != null) L.set(x.id, LN(x.w > 0 ? Math.min(x.w, o.seeCap) : o.see0)); return L; }
// البداية: كل لاعب بالتساوي، و«مش لاعب» priv أو pub من الكل، و«أنا» self (لو ليا بصمة). players: [{ id, self }]
export function prior(players, place, o = BEL) {
  const P = new Map(), n = players.filter(p => !p.self).length, s = place === 'private' ? o.priv : o.pub, me = players.some(p => p.self) ? o.self : 0, each = n ? (1 - s - me) / n : 0;
  for (const p of players) P.set(p.self ? SELF : p.id, LN(Math.max(1e-9, p.self ? me : each))); P.set(NONE, LN(n ? s : 1)); return P;
}
// المجموع (لوغاريتم) ← احتمالات، من غير اللي اتشال (×0)
export function posterior(...parts) {
  const S = new Map(); for (const [k, v] of parts[0]) S.set(k, v); for (const L of parts.slice(1)) for (const [k, v] of L) if (S.has(k)) S.set(k, S.get(k) + v);
  let m = -Infinity; for (const v of S.values()) m = Math.max(m, v); let z = 0; const P = new Map(); for (const [k, v] of S) { const e = v === -Infinity ? 0 : Math.exp(v - m); P.set(k, e); z += e; }
  for (const [k, v] of P) P.set(k, v / (z || 1)); return P;
}
// القرار (القسم 5). P: posterior. R: { id: { ally, down, self } }. place: 'private' | 'public'
// بيرجّع { status: 'enemy'|'ally'|'down'|'mirror'|'stranger'|'pend', id, p, why }. pend = الضربة المعلّقة (لسه مفيش دليل يفرّق)
// none: فيه دليل قوي إنه مش لاعب («ولا واحد»). من غيره «مش لاعب» في الأول = معلّقة، مش «مش معانا» (الدليل الضعيف عمره ما يقولها)
export function choose(P, R, place, o = BEL, none = false) {
  const L = [...P].sort((a, b) => b[1] - a[1]); if (!L.length) return { status: 'pend', p: 0 }; const [[k, p]] = L, nxt = L[1]?.[1] ?? 0;
  const as = (id, q) => { const r = R[id] || {}; return r.down ? { status: 'down', id, p: q } : r.ally ? { status: 'ally', id, p: q } : { status: 'enemy', id, p: q }; };
  if (k === NONE) return none && p >= o.win * nxt ? { status: 'stranger', p } : { status: 'pend', p };
  if (k === SELF) return p >= o.win * nxt ? { status: 'mirror', p } : { status: 'pend', p };
  // twWin (alike، مراجعة Fable بند 6): بين مرشحين twinsOf الحسم ×3 بدل win (فرق l من .4 لـ.5 بين الشبيهين الأعلى صح 68.5% بس). بين غيرهم win زي ما هو
  const tw = (a, b) => !!(EYE2.alike && o.twWin && R[a]?.tw?.has(b)), beat = (k, p, L2, w = o.win) => L2.every(([q, x]) => q === k || p >= (tw(k, q) ? Math.max(w, o.twWin) : w) * x);
  const teams = Object.values(R).some(r => r.ally);
  if (teams) {   // فرق: أعلى خصم قصاد أعلى زميل (team مرة)، وقصاد «مش لاعب» و«أنا» وأي خصم تاني (win مرة: مفيش ضرر بالقرعة بين خصمين)
    const foe = L.filter(([q]) => q !== NONE && q !== SELF && !R[q]?.ally), mate = L.filter(([q]) => q !== NONE && q !== SELF && R[q]?.ally), out = L.filter(([q]) => q === NONE || q === SELF);
    const [f] = foe, [a] = mate, top = Math.max(0, ...out.map(x => x[1]));
    if (f && f[1] >= o.team * (a?.[1] ?? 0) && f[1] >= o.win * Math.max(top, foe[1]?.[1] ?? 0) && beat(f[0], f[1], foe)) return as(f[0], f[1]);
    if (a && a[1] >= o.team * (f?.[1] ?? 0) && a[1] >= o.win * top) return as(a[0], a[1]);
    return { status: 'pend', p };
  }
  return p >= o.win * nxt && beat(k, p, L) ? as(k, p) : { status: 'pend', p };
}

// القرار كله على طلقة: choose، والمعلّقة في العام زي pend. old: حكم 0.9.2 { status, id }. بيرجّع نفس شكل choose و(لو من 0.9.2) why: 'old'
export function settle(P, R, place, old, o = BEL, none = false) {
  const v = choose(P, R, place, o, none); if (v.status !== 'pend' || place === 'private' || o.pend !== 'old' || !old) return v;
  // alike في العام: حكم 0.9.2 على لاعب ليه توأم في الروستر (twinsOf) ومفيش دليل تاني (قفل تتبع أو لون واضح اتحسبوا قبل كده) = مش متأكد مين، مش قرعة
  if (EYE2.alike && old.id != null && [...R[old.id]?.tw || []].some(j => R[j] && !R[j].self)) return { status: 'pend', p: v.p, why: 'coin' };
  return old.status === 'stranger' ? { status: 'pend', p: v.p, why: 'old' } : /^(enemy|ally|down)$/.test(old.status) && old.id != null ? { status: old.status, id: old.id, p: v.p, why: 'old' } : old.status === 'mirror' ? { status: 'mirror', p: v.p, why: 'old' } : { ...v, why: 'old' };
}

// ---------- الاعتقاد على التتبع والذاكرة ----------
// مكان شخص: { x, y } بكسل الكادر وقت at، size (نص طول الجذع تقريبًا زي detect follow)، dist بالمتر
// pan(a, b): لفّة الموبايل من a لـb ببكسل الكادر (detect.pan)، أو null = مانعرفش (من غير جيرو أو لفّ أكتر من 60°)
// f: البعد البؤري ببكسل الكادر
// قاعدة sure شغّالة هنا؟ الشرط الوحيد، والكل بيسأله: ربط التتبّع (detect.js follow، بـwho.sureFor)، والقفل هنا، واللون حوالين العلامة (who.js). برّه القاعدة = 11d6158 بالحرف في الكل، عشان نص القاعدة من غير النص التاني بيحسم طلقات من غير حارس
// الخاص لاتنين بس: أي حد قدامي هو الخصم، فمفيش «مين». ومفيش ولا لاعب متصوّر: مفيش لون يرجّع القفل
export const sureOn = (place, R) => !!EYE2.sure && !!R && !(place === 'private' && Object.keys(R).filter(id => !R[id].self).length < 2) && Object.values(R).some(r => r.pal);
export class Belief {
  constructor(o = BEL) { this.o = o; this.T = new Map(); this.mem = new Map(); this.base = null; }
  wipe() { this.T.clear(); this.mem.clear(); this.base?.wipe(); }
  // التتبع: درجاته المتجمّعة (لوغاريتم لكل مفتاح) وقفله
  track(tid, now) { let b = this.T.get(tid); if (!b) this.T.set(tid, b = { L: new Map(), lock: null, at: now, seen: now, born: now }); return b; }
  // دليل جديد على تتبع (لون الطلقة أو التسخين): بيتجمع ومحدود بـcap، والقفل لو الأعلى سبق التاني lock مرة
  // pl (alike، مراجعة Fable بند 2): { pr: prior(...)، priv }. القفل على (البداية + المتجمّع) مش المتجمّع لوحده، و«مش لاعب» و«أنا» مابيتقفلوش بالتراكم في الخاص
  //   (ملاحظتين ساكتين محدش بيفسّرهم = ×16 فوق حد القفل ×8، وبعده كل طلقة على التتبع «مش معانا» لحد ما يموت: 10..17% من الطلقات في seq). من غير pl = النهارده بالحرف
  add(tid, L, now, pos = null, pl = null) {
    const b = this.track(tid, now), cap = LN(this.o.cap), c4 = pl?.priv && pl.cap > 1 ? LN(pl.cap) : cap; for (const [k, v] of L) b.L.set(k, clamp((b.L.get(k) || 0) + v, -cap, k === NONE || k === SELF ? c4 : cap)); b.at = now; if (pos) b.pos = pos;   // noCap: سقف المتجمّع بتاعهم في الخاص (what-if بتاع Fable ×4). مقفول (0): الغلط بيزيد 1.5..4 نقط من أقفال على لاعب غلط، محتاج بند 7 الأول
    const V = pl ? [...new Set([...b.L.keys(), ...pl.pr.keys()])].map(k => [k, (b.L.get(k) || 0) + (pl.pr.get(k) ?? 0)]) : [...b.L], val = k => V.find(x => x[0] === k)?.[1] ?? 0;
    const S = V.sort((a, c) => c[1] - a[1]), no = k => pl?.priv && (k === NONE || k === SELF) || !!pl?.twin?.(k);   // twin (بند 7): لاعب ليه شبيه في الروستر مابيتقفلش بالتراكم (القفل من لون واضح كامل أو شهادة أو «مش في مكانين» بس)
    if (S.length && !no(S[0][0]) && S[0][1] - (S[1]?.[1] ?? (pl ? -Infinity : 0)) >= LN(this.o.lock)) { if (b.lock !== S[0][0]) { b.lockAt = now; b.pinned = false; } b.lock = S[0][0]; }
    else if (b.lock != null && (no(b.lock) || val(b.lock) < Math.max(pl ? -Infinity : 0, ...S.filter(([k]) => k !== b.lock).map(x => x[1])))) b.lock = null;   // دليل أقوى قلب الأعلى: القفل بيروح
    return b;
  }
  // قفل مباشر (القرار نفسه: لون واضح، أو حكم مؤكّد)
  pin(tid, key, now, pos = null) { const b = this.track(tid, now); b.lock = key; b.lockAt = now; b.pinned = true; b.L.set(key, Math.max(b.L.get(key) || 0, LN(this.o.lock))); if (pos) b.pos = pos; if (key !== NONE && key !== SELF && pos) this.mem.set(key, { ...pos, at: now }); return b; }
  // التتبعات اللي شايفينها دلوقتي (detect.js follow بعد كل لقطة): مكانها، والقديم بيموت بعد life وقفله بيروح للذاكرة
  see(list, now) {
    if (this.base) this.base.on = this.on; this.base?.see(list, now); this.at = now; if (list.length > 1) this.manyAt = now;
    for (const q of list) { const b = this.track(q.tid, now); b.seen = now; b.pos = q; if (this.on && q.mix > (b.mix ?? 0)) { if (!b.mix || b.known && q.mix - b.mix > this.o.sure.alone) b.dup = true; if (q.mixWhy !== 'cross') b.dup = false; b.solo = q.mixWhy !== 'cross' && q.mixWhy !== 'swap' && (!b.mix || b.known || !!b.solo); b.mix = q.mix; b.known = false; if (q.mixWhy === 'cross' || q.mixWhy === 'swap') b.near = q.mix; } if (b.lock != null && b.lock !== NONE && b.lock !== SELF && !this.loose(b)) this.mem.set(b.lock, { ...q, at: now }); }
    if (this.on) for (const q of list) { const b = this.T.get(q.tid); if (b.solo && Math.abs((this.manyAt ?? -1e9) - b.mix) <= this.o.sure.alone) b.solo = false; }
    if (this.on) for (const q of list) { const b = this.T.get(q.tid); if (q.apart) b.apart = now; if (!b.mix) continue; if (Math.abs((b.apart ?? -1e9) - b.mix) <= this.o.sure.alone) b.dup = false; if (b.dup && now - b.mix >= this.o.sure.alone) b.known = true; }
    // بند 7 (alike، swap): تتبعين مقفولين على زوج شبيه قرّبوا لأقل من عرض جسم ونص = التتبع ممكن يتبدّل (detect.follow أقرب جار): القفلين وآخر مكانهم بيتمسحوا
    const tw = EYE2.alike && this.o.alike?.swap && this.tw; if (tw) { const L = list.map(q => [q, this.T.get(q.tid)]).filter(([, b]) => b?.lock != null && b.lock !== NONE && b.lock !== SELF);
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const [p, a] = L[i], [q, c] = L[j]; if (!tw(a.lock, c.lock)) continue; const w = 1.5 * Math.max(p.size || 0, q.size || 0);
        if (w > 0 && Math.hypot(p.x - q.x, p.y - q.y) < w) for (const b of [a, c]) { this.mem.delete(b.lock); b.L.delete(b.lock); b.lock = null; } } }
    for (const [tid, b] of this.T) if (now - b.seen > this.o.life) this.T.delete(tid);
  }
  // EYE2.sure: التتبع ده حصله حدث (mix) بعد آخر مرة اتعرف، والمقفول عليه لاعب متصوّر؟ القفل والمتجمّع بيفضلوا زي ما هم (ودليل «مش لاعب» معاهم)، بس مابيقولوش «اللاعب ده هنا» ولا بيدّوا ضرر
  // لاعب من غير بصمة لبس سليمة: مفيش لون يرجّع القفل، فهو زي المقفول
  loose(b, id = b.lock) { return !!(this.on && b.mix && !b.known && this.R?.[id]?.pal); }
  // الضرر من غير لون واضح موقوف على التتبع ده (طلقة على كادر at؛ 0 = دلوقتي)؟ خاص لاتنين: أي حد قدامي هو الخصم، فمفيش «مين»
  // dark: الكادر ده ضلمة (recall). بيستنى alone بعد الحدث عشان يتأكد إن محدش ظهر
  hung(b, at, place, R, dark = false) { if (dark && this.o.sure?.dark && b?.solo && (at || this.at) - b.mix >= this.o.sure.alone) return false; return !!(b?.mix && (at > 0 && at <= b.mix || !b.known)) && sureOn(place, R); }
  // اللاعبين المقفولين على تتبعات تانية شايفينها دلوقتي (مش في مكانين)
  busy(tid, now, fresh = 400) { const S = new Set(); for (const [q, b] of this.T) if (q !== tid && b.lock != null && b.lock !== NONE && b.lock !== SELF && now - b.seen <= fresh && !this.loose(b)) S.add(b.lock); return S; }
  // آخر مكان (4.2): وزن لكل لاعب لشخص في pos دلوقتي. لاعب في حدود deg وبُعده قريب = ×near، بينزل لـ×1 من mem لـmemMax
  near(pos, now, pan, f) {
    const L = new Map(), o = this.o; if (!pos || !f) return L;
    for (const [id, m] of this.mem) {
      const age = now - m.at; if (age > o.memMax) { this.mem.delete(id); continue; } const p = pan?.(m.at, now); if (!p) continue;   // من غير جيرو مانعرفش الاتجاه اتغيّر قد إيه
      const deg = Math.atan(Math.hypot(pos.x - m.x - p.x, pos.y - m.y - p.y) / f) * 180 / Math.PI; if (deg > o.deg) continue;
      if (pos.dist && m.dist && Math.abs(Math.log(pos.dist / m.dist)) > Math.log(1 + o.dist) + .1 * age / 1000) continue;   // البُعد: بيسمح أكتر مع الوقت (ماشي)
      const w = age <= o.mem ? o.near : 1 + (o.near - 1) * (1 - (age - o.mem) / Math.max(1, o.memMax - o.mem)); if (w > 1) L.set(id, LN(w));
    }
    return L;
  }
  // كل الأدلة اللي على التتبع ده قبل لون الطلقة: البداية، والمتجمّع، والاستمرار، وآخر مكان، ومش في مكانين
  // players: [{ id, self }]. بيرجّع { parts: [Map...], lock, why }
  before(tid, players, place, now, pan, f, pos, tw = null) {
    const o = this.o, P = prior(players, place, o), b = tid != null ? this.T.get(tid) : null, parts = [P], why = [];
    const busy = this.busy(tid, now), lock = b?.lock != null && !busy.has(b.lock) ? b.lock : null;
    if (b?.L.size) parts.push(b.L);
    if (lock != null) { parts.push(new Map([[lock, LN(o.keep)]])); why.push('keep'); }
    else { const M = this.near(pos || b?.pos, now, pan, f);
      // alike: آخر مكان بيقول «حد لابس زي A كان هنا»، فبيدّي التوأم نفس الوزن (مابيحسمش بينهم). tw(a, b) من twinsOf
      if (tw) for (const [id, w] of [...M]) for (const p of players) if (p.id !== id && tw(id, p.id)) M.set(p.id, Math.max(M.get(p.id) ?? -Infinity, w));
      for (const id of busy) M.delete(id); if (M.size) { parts.push(M); why.push('mem'); } }
    if (busy.size) { parts.push(new Map([...busy].map(id => [id, -Infinity]))); why.push('busy'); }   // مش في مكانين: ×0
    return { parts, lock, why };
  }
  // الطلقة كلها (القسم 5 بالترتيب): الاستمرار (قفل التتبع) ← اللون الواضح ← «ولا واحد» ← الاعتقاد (البداية + المتجمّع + آخر مكان + مش في مكانين + اللون بين بين + حكم 0.9.2)
  // q: { tid, d (أرقام اللون من who.js أو null), k (who.decide أو null), old: حكم 0.9.2 { status, id }, R, place, now, pan, f, pos }
  // بيرجّع { status: enemy|ally|down|mirror|stranger|pend, id, why: keep|look|none|mem|old|bel, L: أدلة اللون (عشان المعلّقة تتعاد من غير ما تتجمّع مرتين) }
  // alike بيقلّل بس (مكتب القياس): نسخة ظل من الاعتقاد من غير alike بتاخد نفس الكشوف والطلقات، وحكم alike لازم يبقى حكمها نفسه أو «مش متأكد» أو «ولا حد».
  // أي «لاعب Y» مختلف عن حكم الظل (حتى لو الظل كان مش متأكد) = معلّقة (why 'alike'). كده alike مايقدرش ينقل ضربة من X لـY مهما اتغيّرت حالة التتبع والذاكرة
  judge(q, o = this.o, learn = true) {
    if (!EYE2.alike || this.shadow || BEL.alike.only === false) return this.decide(q, o, learn);   // only: false للقياس بس (من غير الضمان)
    const B0 = this.base ||= Object.assign(new Belief(this.o), { shadow: true }); EYE2.alike = false; let b0;
    try { b0 = B0.decide({ ...q, L: q.Lb ?? null, k: q.kb !== undefined ? q.kb : q.k, d: q.d?.c?.some(c => c.guest) ? { ...q.d, c: q.d.c.filter(c => !c.guest) } : q.d }, o, learn); } finally { EYE2.alike = true; }   // الضيوف مش موجودين من غير alike: d من غير ضيوف وk = kb (decide من غير ضيوف، who.js)
    const v = this.decide(q, o, learn), who = x => /^(enemy|ally|down|mirror)$/.test(x.status) ? x.status + ':' + (x.id ?? '') : null, a = who(v);
    const k0 = BEL.alike.k0 !== false && b0.status === 'stranger' && b0.why === 'keep' && !b0.pin && v.why !== 'mem' && (BEL.alike.k0 !== 'strict' || v.id != null && !q.R?.[v.id]?.tw?.size && !q.k?.part && q.d?.body !== false);   // ومن غير شبيه للاعب وحسم مش من جزء (المدير): غير كده الاستثناء بيعدّي ضرر على لاعب غلط ماكانش في المنشور   // الظل «مش معانا/أنا» من قفل بالتراكم (اتشال في الخاص، بند 2): مش لاعب تاني، فمسموح (prop بيعدّه استثناء)
    // base0: حكم الظل وقت الطلقة نفسها (المعلّقة بتتعاد بعدين: المنشور كان حكم ساعتها، مش دلوقتي)
    const r0 = q.base0 ? who(q.base0) : null, out = a && (a !== who(b0) && !k0 || r0 && a !== r0) ? { status: 'pend', p: v.p, why: 'alike', L: v.L } : v; return { ...out, Lb: b0.L, base: { status: b0.status, id: b0.id ?? null, why: b0.why ?? null, ...b0.pin && { pin: true } } };
  }
  decide(q, o = this.o, learn = true) {
    this.R = q.R; this.on = sureOn(q.place, q.R); const mx = this.on && q.tid != null ? this.T.get(q.tid) : null, late = !!mx?.mix && q.at <= mx.mix; if (late) learn = false;   // كادر من قبل الحدث: صاحب التتبع دلوقتي ممكن يكون غيره، فمابيعلّمش
    // held: القفل بتاع قبل الحدث بيتحسب؟ null = مفيش حدث معلّق
    const held = mx && this.hung(mx, q.at, q.place, q.R, q.dark) ? !q.R[mx.lock]?.pal : null;
    const O0 = opts(q.place, o), { tid, R, now } = q, b = tid != null ? this.T.get(tid) : null, O = EYE2.alike && R && Object.values(R).some(r => r.tw) ? { ...O0, tw: (a, c) => !!R[a]?.tw?.has(c), n3: id => [...R[id]?.n3 || []].some(j => R[j] && !R[j].self), fresh: !b?.L?.size } : O0, _tw = (this.tw = O.tw || null), busy = this.busy(tid, now), L = q.L || colour(q.d, q.k, q.old, O), self = Object.keys(R).find(id => R[id].self);
    const as = (key, why) => key === NONE ? { status: 'stranger', why } : key === SELF ? { status: 'mirror', why } : R[key]?.down ? { status: 'down', id: key, why } : R[key]?.ally ? { status: 'ally', id: key, why } : { status: 'enemy', id: key, why };
    let lock = b?.lock ?? null; if (lock != null && lock !== NONE && lock !== SELF && (busy.has(lock) || !R[lock] || held === false)) lock = null;   // مقفول على لاعب شايفينه في تتبع تاني دلوقتي، أو خرج: القفل مايتحسبش
    const clear = q.k?.v === 'clear' && q.k.id != null ? (q.k.id === self ? SELF : q.k.id) : null; let v;
    if (lock != null && (clear == null || clear === lock)) v = { ...as(lock, 'keep'), ...b?.pinned && { pin: true } };   // pin: القفل من حكم مباشر (لون واضح أو «مش لاعب» واضح)، مش تراكم
    else if (clear != null && EYE2.alike && O.busy && q.place === 'private' && busy.has(clear)) v = { status: 'pend', p: 0, why: 'busy' };   // alike (بند 4): لون واضح على لاعب مقفول على تتبع تاني باين = معلّقة (مش في مكانين)
    else if (clear != null) v = as(clear, 'look');
    else if (q.k?.v === 'none') v = as(NONE, 'none');
    else { const players = Object.keys(R).map(id => ({ id, self: !!R[id].self })), B = this.before(tid, players, q.place, now, q.pan, q.f, q.pos, O.tw), P = posterior(...B.parts, L); v = settle(P, R, q.place, q.old, O, false); v.why = v.why || (B.why.includes('mem') ? 'mem' : 'bel');
      // الشهادة (PROTO 7، EYE2.two أو EYE2.sense): لو لسه معلّقة والشهود (js/rules/two.js witnesses، نفس أرقام الحَكَم) بيحسموها = القفل 'see'. ماتقلبش قرار اتاخد من غير شهادة
      // iface نسخة 3: الحكم 'see' صارم زي الحَكَم: شاهد واحد بس عدّى (أي حد تاني شاف الضارب بنفس الهندسة = twin)، وq.nc === 1 (شخص واحد مش متعرّف عليه على نفس البُعد)، وفي الخاص بس
      if (v.status === 'pend' && q.see?.length && q.place === 'private' && q.nc === 1) { const ok = q.see.filter(x => x.w > 0), W = witness(q.see, O), v2 = settle(posterior(...B.parts, L, W), R, q.place, q.old, O, false); if (ok.length === 1 && v2.status !== 'pend' && v2.status !== 'stranger' && v2.id === ok[0].id) v = { ...v2, why: 'see' }; } }
    // sure: من بعد الحدث لحد لون واضح (أو طلقة كادرها من قبل الحدث)، الضرر على لاعب متصوّر بلون واضح في الكادر نفسه بس. غير كده معلّقة
    if (held != null && /^(enemy|down)$/.test(v.status) && v.why !== 'look' && R[v.id]?.pal && !(held && v.id === lock)) v = { status: 'pend', p: 0, why: 'mix' };
    if (mx?.mix && !mx.known && learn && (v.why === 'look' || v.why === 'none')) { mx.known = true; if (mx.lock !== (clear ?? NONE)) mx.L.clear(); }   // اتعرف من جديد. طلع حد تاني = المتجمّع كان بتاع اللي قبله
    // acc (alike): اللون الساكت بين شبيهين مش أدلة مستقلة (نفس التحيّز كل كادر)، فبيتجمّع على التتبع بنسبة acc بس
    // raw (alike): التتبع بيجمّع اللون من غير المنطقة الميتة ومن غير شيل صوت 0.9.2 (زي النهارده)، والمنطقة الميتة على قرار الطلقة بس
    // اللي بيتجمّع على التتبع (add): من غير حد «مش لاعب» بتاع الضيف (كل كادر ساكت كان بيدّي NONE ×15 فالتتبع يتقفل على «غريب» بالتراكم). ضيف واضح = decide بيقول none، وده بيتجمّع عادي
    const dg = q.d?.c?.some(c => c.guest) ? { ...q.d, c: q.d.c.filter(c => !c.guest) } : q.d;
    const La = q.L != null ? L : O.raw ? colour(dg, q.k, q.old, { ...O, ...(O.raw !== 'old' && { amb: 0 }), ...(O.raw !== 'amb' && { oldAmb: false }) }) : dg !== q.d ? colour(dg, q.k, q.old, O) : L;
    // ضيف شبه لاعب (decide: quiet وguest): الكادر ده مابيتجمّعش على التتبع، عشان «ولا واحد» مايتقفلش على لاعب لابس زي الضيف
    if (learn && tid != null) { if (q.L == null && !(q.k?.guest && q.k.v === 'quiet')) this.add(tid, O.acc != null && O.acc !== 1 && q.k?.v === 'quiet' ? new Map([...La].map(([k, x]) => [k, x * O.acc])) : La, now, q.pos, EYE2.alike && O.pri && q.place === 'private' && Object.keys(R).filter(id => !R[id].self).length >= 2 ? { pr: prior(Object.keys(R).map(id => ({ id, self: !!R[id].self })), q.place, this.o), priv: true, cap: O.noCap, ...O.twLock && { twin: k => !!R[k]?.tw?.size && [...R[k].tw].some(j => R[j]) } } : null); if (v.why === 'look' || v.why === 'none') this.pin(tid, clear ?? NONE, now, q.pos); }
    return { ...v, L };
  }
  // هـ7: فيه لاعب متوقع في حدود cone درجة من النقطة (x, y بكسل الكادر وقت now)؟ L: تتبعات { tid, x0, y0, x1, y1 } متوقّعة لحد now، وplayers للبداية
  expected(x, y, now, f, L, players, place, pan) {
    const o = this.o, r = Math.tan(o.cone * Math.PI / 180) * f, gap = b => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1));
    for (const q of L) {
      if (gap(q) > r) continue; const B = this.before(q.tid, players, place, now, pan, f, q.pos), P = posterior(...B.parts); let k = null, p = 0; for (const [a, v] of P) if (v > p) { p = v; k = a; }
      if (k !== NONE && k !== SELF && p >= o.expect) return { by: B.lock != null ? 'keep' : B.why.includes('mem') ? 'mem' : 'prior', id: k };
    }
    for (const [id, m] of this.mem) { const p = pan?.(m.at, now); if (!p || now - m.at > o.mem) continue; const h = (m.size || 0) * 1.6, w = (m.size || 0) * .8, X = m.x + p.x, Y = m.y + p.y; if (gap({ x0: X - w, x1: X + w, y0: Y - h, y1: Y + h }) <= r) return { by: 'mem', id }; }
    return null;
  }
}
