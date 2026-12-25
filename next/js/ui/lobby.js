// اللوبي: كروت اللاعبين، رقم الغرفة، شرايح الإعدادات، و«ابدأ» بالسبب مكتوب عليه.
//   lobby.bind({ send, scan, toast, sound, north })   main.js مرة واحدة. scan(p) بيصوّر لبس لاعب، وsound(kind) صوت خفيف: in | out | ready | kit | team، وnorth() البوصلة
//   lobby.draw(room)                           بعد أي رسالة. بيقارن وبيغيّر اللي اتغيّر بس: كل لاعب كارت واحد ثابت بالـid (data-pid)، ومابيتبنيش تاني
//   lobby.link(url, share)                     رابط الدعوة: الـQR وزرار «ابعت الرابط»
// الشكل (data-v): teams عمودين (البرتقالي شمال والأزرق يمين)، duel كارتين وش لوش، ffa لستة واحدة. الدويل اللي دخله تالت بيبقى «الكل ضد الكل» لوحده.
// الأسامي جاية من اللاعبين: textContent جوه bdi بس.
import { DROPS, TEAMS } from '../gear.js';
import { similar } from '../detect.js';
import { LEN } from '../net.js';
import { MAX, MAX_TEAM, goalOf } from '../rules/referee.js';
import { EYE2 } from '../eye/flags.js';
import { validPal, alike } from '../eye/pal.js';
import { icon, markSVG } from './icons.js';
import { gunPic } from './loadout.js';
import { PLACE, SHORT, placeUI } from './place.js';
import { blockParts, listParts, scanBoard, skipParts, softOf, waitParts, warnParts } from './scanboard.js';

const $ = id => document.getElementById(id), el = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; }, calm = () => document.body.classList.contains('calm');
// الكتابة للي اتغيّر بس، فأي كارت مااتغيّرش مابيتلمسش
const T = (e, s) => { if (e.textContent !== s) e.textContent = s; }, A = (e, k, v) => { if (e.getAttribute(k) !== String(v)) e.setAttribute(k, v); }, C = (e, c, on) => { if (e.classList.contains(c) !== !!on) e.classList.toggle(c, !!on); }, H = (e, on) => { if (e.hidden !== !!on) e.hidden = !!on; }, D = (e, on) => { if (e.disabled !== !!on) e.disabled = !!on; };
// جملة فيها أسامي: [نص، { n: اسم }]. الاسم في bdi عشان الإنجليزي مايقلبش الجملة
const say = (e, parts) => { const L = (Array.isArray(parts) ? parts : [parts]).filter(Boolean), key = JSON.stringify(L); if (e.dataset.s === key) return; e.dataset.s = key; e.replaceChildren(...L.map(x => { if (!x.n) return x; const b = el('bdi'); b.textContent = x.n; return b; })); };
const names = L => L.flatMap((p, i) => i ? [' و', { n: p.name }] : [{ n: p.name }]), kills = n => n + (n <= 10 ? ' قتلات' : ' قتلة');
const MODES = { duel: ['دويل', '1 ضد 1'], teams: ['فرق', '4 ضد 4'], ffa: ['الكل ضد الكل', 'لحد 8'] }, VIEW = { duel: 'دويل', teams: 'فرق', ffa: 'الكل' };
// مفاتيح القواعد لصاحب الغرفة: اللي ليها أثر بس (glint لسه مالوش رسم، وswap ليه زرار القفل). «الإنعاش» في الفرق بس.
// «الإنزال» (loot) مقفول افتراضيًا، وتحته مقاس المكان (أوضة 4، شقة 8، مفتوح 15 خطوة بالكتير) بيبان بس لما يتفتح
const RULE = [['heal', 'الاستخبا بيداوي', 'الدم بيرجع لو ماتضربتش'], ['streaks', 'مكافأة السلسلة', 'كشّاف ودرع وغارة'], ['near', 'صفير الطلقة', 'تسمع اللي عدّت جنبك'], ['revenge', 'التار', 'نقطة شرف على اللي وقّعك'], ['medals', 'الميداليات', 'في الراس ومن بعيد'], ['compass', 'مؤشر الاتجاه', 'منين جتلك الضربة'], ['sway', 'حركة سلاح الخصم', 'بتشوفه بيصوّب ويعمّر'], ['revive', 'الإنعاش', 'تقوّم زميلك الواقع'], ['loot', 'الإنزال', 'صناديق بتنزل وتمشيلها'], ['warm', 'إحماء قبل الماتش', '20 ثانية تبص حواليك والكل يتعرّف']];
// هـ3 (WHO 11.1): ضرب متسامح = الجزء الصغير يتحسب لو اللعبة عارفة إن فيه لاعب هنا (في المكان الخاص). مقفول = ضرب دقيق (القاعدة الأساسية). الافتراضي مفتوح (قرار إسلام)
const LOOSE = ['loose', 'ضرب متسامح', 'الجزء الصغير الباين بيتحسب'];
const AREA = [['room', 'أوضة'], ['flat', 'شقة'], ['open', 'مفتوح']], ruleOn = k => k === 'loot' || k === 'warm' ? room.rules?.[k] === true : room.rules?.[k] !== false;   // loot وwarm مقفولين افتراضيًا (warm بيفتح لوحده لما اللاعبين 6 أو أكتر)
const oklab = a => a ? `oklab(${+a[0]} ${+a[1]} ${+a[2]})` : '#999';
// EYE2.who: ألوان اللبس الحقيقية من التصوير (لحد 4 مربعات جنب بعض، من غير تعديل)، بدل مربع متوسط البصمة
// EYE2.wear (التقاط اللون، مستقل عن who): نفس المربعات، من wear.js swatches (وسيط البكسلات الحقيقية)
const colors = sg => (EYE2.wear || EYE2.who) && validPal(sg?.pal) && sg.pal.rgb.length ? sg.pal.rgb : null,   // rgb: [] (مفيش لقطة تنفع) = زي من غير ألوان
  strip = (L, dir = '90deg') => `linear-gradient(${dir},${L.map((q, i) => `rgb(${q[0] | 0},${q[1] | 0},${q[2] | 0}) ${i * 100 / L.length}% ${(i + 1) * 100 / L.length}%`).join(',')})`;
// التصوير الجديد (js/ui/wearscan.js) بيتحمّل بـimport() لما EYE2.wear بس: المفتاح مقفول = ولا بايت زيادة في أول الصفحة
// فشل التحميل (أوفلاين/404) أو تعليق أكتر من 20 ث = wsBad: المسار القديم زي 0.9.2 (من غير «بنجهّز…» ولا ضيف)، ومحاولة واحدة بس، عشان «صوّره» و«ابدأ» مايتقفلوش للأبد
let WS = null, wsP = null, wsBad = false, wsT = 0; const WS_MS = 20000, ws = () => WS || (EYE2.wear && !wsP && !wsBad && (wsP = import('./wearscan.js').then(m => { clearTimeout(wsT); WS = m.wearScan; wsBad = false; if (room) lobby.draw(room); }, () => { clearTimeout(wsT); wsBad = true; if (room) lobby.draw(room); }), wsT = setTimeout(() => { if (!WS) { wsBad = true; if (room) lobby.draw(room); } }, WS_MS)), WS);   // import معلّق من غير ما يفشل: بعد 20 ث من أول رسم بـwear = wsBad (المسار القديم)، ولو وصل بعدها يتركّب عادي (wsBad يتشال)
let prep = 0;   // «بنجهّز…»: بيرسم تاني كل ثانية لحد ما الموديلات تتركّب
// «لبسكم شبه بعض»: ألوان واحد بتفسّر 60% أو أكتر من ألوان التاني. الدالة الأدق عند ج-عين (lobby.same(fn) بيبدّلها: fn(sigA, sigB) = 0..1)
let same = (a, b) => Math.max(alike(a.pal, b.pal), alike(b.pal, a.pal)); const SAME = .6;

// لاعب النت قاطع عنده: 20 ثانية «ابدأ» بتستناه، وبعدها صاحب الغرفة يقدر يبدأ من غيره (مكانه بيفضل محجوز)
const WAIT_AWAY = 20000, late = (r, p) => p.away && r.isHost && Date.now() - (r.players[p.id]?.away || Infinity) > WAIT_AWAY;
// نسخة /next/ بس (html[data-ring]، js/ui/trialboot.js): حالة التصوير على كل كارت عند كل اللاعبين، وسطر باسم الناقص، و«دورك: صوّر X»، ومخرج صاحب الغرفة (js/ui/scanboard.js). المقفول = اللوبي زي ما هو بالحرف
const ring = () => document.documentElement.dataset.ring === '1';
let seatTm = 0, SB = null, armKey = '', skipSet = new Set(), nextT = null, redoAt = 0, seatT = 0, seatK = null; const REDO_MS = 5000, SEAT_MS = 10000;   // «غيّرت لبسي»: صاحب الغرفة بيسيب الدوسة الزيادة من غير رد (عقد الشبكة): الزرار يتقفل 5 ث
let calmTip = false, io = {}, of = null, timer = 0, cards = new Map(), first = true, moving = false, room = null;
const pop = (e, from) => { if (!calm()) e.animate?.(from === 'in' ? [{ opacity: 0, transform: 'translateY(8px) scale(.97)' }, { opacity: 1, transform: 'none' }] : [{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.25,1)' }); };

function build(p) {
  const li = el('li', 'lp'), av = el('i', 'av'), who = el('div', 'who'), nm = el('b', 'nm'), n = el('bdi'), note = el('small', 'say'), mv = el('button', 'mv'), gn = el('span', 'gn'), rdy = el('i', 'rdy'); li.dataset.pid = p.id; mv.type = 'button';
  nm.append(n); who.append(nm, note); li.append(av, who, gn, rdy); rdy.innerHTML = icon('check'); rdy.setAttribute('role', 'img'); mv.onclick = () => io.send({ t: 'team', target: p.id }); const c = { li, av, nm, n, note, mv, gn, rdy, scan: null, was: {} };
  if (p.id !== room.id) { const b = c.scan = el('button', 'scan'); b.type = 'button'; c.sw = el('i', 'sw'); c.st = el('span'); b.innerHTML = icon('cam'); b.append(c.st, c.sw); b.onclick = () => io.scan(room.list.find(q => q.id === p.id) || p); who.append(b); }
  if (p.id === 'host') { const k = el('i', 'crown'); k.innerHTML = markSVG('crown'); k.setAttribute('role', 'img'); k.setAttribute('aria-label', 'صاحب الغرفة'); nm.prepend(k); } return c;
}
// حالة اللاعب على كارته عند كل اللاعبين (جوه سطر الاسم، فالاسم هو اللي بيقصّ): «✓» اتصوّر عند واحد على الأقل، «محدش صوّره» (مانع، أصفر)، «بيصوّر» لو الشبكة بعتت إنه بيصوّر دلوقتي. الدقة (اتصوّر من موبايل تاني بس) على زرار الكارت مش هنا
function stat(c, p, me) {
  const none = SB.none.includes(p), bare = !none && SB.blind.includes(p) && SB.bare.some(x => x.of === p) && !(SB.strict && SB.duty[p.id]?.length), k = SB.strict ? SB.duty[p.id]?.length ?? 0 : 0, busy = SB.busy?.[p.id] && room.list.find(q => q.id === SB.busy[p.id]), t = p.away || SB.n < 1 ? '' : busy ? 'بيصوّر' : none || bare ? '!' : me ? '' : k ? String(k) : '✓', by = SB.who[p.id];
  if (!c.sc) { if (!t) return; c.sc = el('i', 'sc-st'); c.sc.setAttribute('role', 'status'); c.nm.append(c.sc); } T(c.sc, t); A(c.sc, 'data-w', k && !busy && !none && !bare ? 'ناقص ' : ''); H(c.sc, !t); C(c.sc, 'ok', t === '✓'); C(c.sc, 'now', !!busy);
  A(c.sc, 'aria-label', busy ? `${p.name} بيصوّر ${busy.name} دلوقتي` : none ? `${p.name} محدش صوّره${by ? `، المطلوب من ${by.name}` : ''}` : bare ? `${p.name} اتصوّر من غير ألوان: صوّره تاني في نور أحسن` : k ? `${p.name} لسه هيصوّر: ${SB.duty[p.id].map(q => q.name).join('، ')}` : `${p.name} اتصوّر`);
}
// بيرجّع إيه اللي اتغيّر، للصوت
function fill(c, p, teams) {
  const w = c.was, me = p.id === room.id, sg = room.sigOf(p), mine = !!p.sigs[room.id], ready = p.id === 'host' || !!p.ready, gun = p.kit?.main || 'kaser', col = teams ? 't' + p.team : 'tn'; let what = '';
  if (w.col !== col) { if (w.col) { c.li.classList.remove(w.col); what = 'team'; } c.li.classList.add(col); } if (w.mark !== p.mark) c.av.innerHTML = markSVG(p.mark); C(c.li, 'me', me); C(c.li, 'away', p.away); C(c.li, 'rec', p.rec && !p.away);
  T(c.n, p.name); C(c.nm, 'lg', p.name.length > 11); T(c.note, p.away ? 'بيرجع...' : me ? 'إنت' : p.rec ? 'بيسجّل' : ''); A(c.note, 'data-x', me && sg && !p.away ? SB ? ` · اتصوّرت ${SB.got[p.id] ?? 0}/${SB.n}` : ' · اتصوّرت' : '');
  if (SB) stat(c, p, me);
  // النت قاطع عنده: صاحب الغرفة يقدر يفضّي الخانة
  if (!!p.away && room.isHost && !me) { if (!c.out) { const b = c.out = el('button', 'out'); b.type = 'button'; b.textContent = 'شيله'; b.onclick = () => io.send({ t: 'kick', target: p.id }); } A(c.out, 'aria-label', `شيل ${p.name} من الغرفة`); if (!c.out.isConnected) c.li.append(c.out); } else if (c.out?.isConnected) c.out.remove();
  // EYE2.wear: «بنجهّز…» لحد ما الموديلات تتركّب (من غيرها اللقطة بتطلع بالقديم)، و«مبدئي» لو تصويري ليه اتعمل من غير ألوان. وشريط ألوانه بعرض الكارت (كارتي أنا كمان: ألواني عند صحابي)
  const wear = !!EYE2.wear && (ws(), !wsBad), wr = wear ? WS : null, prepping = wear && (!wr || !wr.ready(io.eye?.())), part = wear && mine && !colors(p.sigs[room.id]);
  if (EYE2.wear) { const pc = colors(sg), k = pc ? strip(pc, SB ? '180deg' : '90deg') : ''; if (!c.bar) { c.bar = el('i', 'wbar'); c.bar.setAttribute('aria-hidden', 'true'); c.li.append(c.bar); } if (w.bar !== k) { c.bar.style.background = k; H(c.bar, !k); w.bar = k; } }
  if (c.scan && wear) { H(c.scan, p.away); D(c.scan, prepping); C(c.scan, 'prep', prepping); T(c.st, prepping ? 'بنجهّز…' : part ? 'مبدئي: صوّر تاني' : mine ? SB ? 'صوّرته' : 'اتصوّر' : SB && softOf(SB, p, room.id) ? 'صوّره (أدق)' : 'صوّره'); C(c.scan, 'ok', mine && !part); H(c.sw, true); A(c.scan, 'aria-label', prepping ? 'الكاميرا بتجهز للتصوير' : `${mine ? 'صوّر لبس ' + p.name + ' تاني' : 'صوّر لبس ' + p.name}`); }
  else if (c.scan) { if (EYE2.wear) { D(c.scan, false); C(c.scan, 'prep', false); } H(c.scan, p.away); T(c.st, mine ? SB ? 'صوّرته' : 'اتصوّر' : SB && softOf(SB, p, room.id) ? 'صوّره (أدق)' : 'صوّره'); C(c.scan, 'ok', mine); const pc = colors(sg), k = pc ? strip(pc) : sg?.up ? oklab(sg.up) + oklab(sg.low) : ''; if (w.sw !== k) { H(c.sw, !k); c.sw.style.background = pc ? k : k ? `linear-gradient(${oklab(sg.up)} 50%,${oklab(sg.low)} 50%)` : ''; c.sw.style.width = pc ? pc.length * 11 + 'px' : ''; w.sw = k; } A(c.scan, 'aria-label', `${mine ? 'صوّر لبس ' + p.name + ' تاني' : 'صوّر لبس ' + p.name}`); }
  if (c.scan && SB) { const soft = !mine && softOf(SB, p, room.id); C(c.scan, 'soft', soft); if (soft) A(c.scan, 'aria-label', `دقة أقل: صوّر لبس ${p.name} بنفسك`); }
  if ((teams && room.isHost) !== c.mv.isConnected) teams && room.isHost ? c.note.after(c.mv) : c.mv.remove(); A(c.mv, 'aria-label', `انقل ${p.name} للفريق التاني`); if (!c.mv.firstChild) c.mv.innerHTML = icon('swap');
  if (w.gun !== gun) { if (w.gun) what = 'kit'; c.gn.replaceChildren(gunPic(gun)); if (w.gun) pop(c.gn); } if (w.ready !== ready) { C(c.li, 'on', ready); A(c.rdy, 'aria-label', ready ? 'جاهز' : 'لسه مش جاهز'); if (ready && w.ready != null) { what = 'ready'; pop(c.rdy); } }
  Object.assign(w, { col, mark: p.mark, gun, ready }); return what;
}
// الخانات الفاضية: زرار بينقلني لو في الفريق التاني ومسموح، وإلا شكل بس
function slots(ul, n, team, go) {
  const S = ul.slots ||= []; while (S.length < n) { const b = el('button', 'slot'), s = el('span'); b.type = 'button'; b.innerHTML = icon('plus'); b.append(s); b.onclick = () => io.send({ t: 'team', target: room.id }); S.push(b); } S.forEach((b, i) => { const on = i < n; if (on && !b.isConnected) { ul.append(b); if (!first) pop(b, 'in'); } else if (!on) b.remove(); if (on && b.nextSibling && i === n - 1) ul.append(b); D(b, !go); T(b.lastChild, go ? 'انقل هنا' : 'مستني'); });
}
function place(ul, L) { L.forEach((li, i) => { if (ul.children[i] !== li) ul.insertBefore(li, ul.children[i] || null); }); }

// ---------- ورقة الاختيار (الوضع، نوع المكان) ----------
let sheet = null;
function open(kind) {
  const box = $('lb-pop'), L = $('lb-opts'); sheet = kind; H(box, !kind); if (!kind) return; io.sound?.('tap'); T($('lb-pop-t'), kind === 'mode' ? 'نوع اللعب' : 'نوع المكان'); L.replaceChildren();
  const add = (key, ic, t, note, on, off, m) => { const b = el('button'), s = el('span'), k = el('b'), n = el('small'); b.type = 'button'; b.dataset[kind === 'mode' ? 'm' : 'p'] = key; b.innerHTML = icon(ic); k.textContent = t; n.textContent = note; s.append(k, n); b.append(s); b.disabled = !!off; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.onclick = () => { io.send(m); open(null); }; L.append(b); };
  box.dataset.k = kind; if (kind === 'rules') { T($('lb-pop-t'), room.isHost ? 'قواعد الماتش' : 'قواعد الماتش (صاحب الغرفة بيغيّرها)'); return rules(); }
  if (kind === 'mode') { const now = view(); for (const k in MODES) add(k, 'm-' + k, MODES[k][0], k === 'duel' && room.list.length > 2 ? 'للاعبين اتنين بس' : MODES[k][1], k === now, k === 'duel' && room.list.length > 2, { t: 'mode', mode: k }); }
  else for (const k in PLACE) add(k, k === 'private' ? 'house' : 'people', PLACE[k], placeUI.note(k), k === room.place, false, { t: 'place', place: k });
}
function rules() {
  const L = $('lb-opts'), R = [...(EYE2.who || EYE2.aim) && room.rules && Object.hasOwn(room.rules, 'loose') ? [LOOSE] : [], ...RULE].filter(([k]) => k !== 'revive' || room.mode === 'teams');   // «ضرب متسامح» أول بند، وبيبان بس لما الحَكَم بيعرفه (rules.loose، ج-شبكة) والمتسامح نفسه شغّال (who أو aim): غير كده مفتاح ميت
  if (L.children.length !== R.length + 1 || !L.firstChild?.dataset?.r) {
    const sw = R.map(([k, t, n]) => { const b = el('button'), s = el('span'), h = el('b'), m = el('small'), w = el('i', 'tg'); b.type = 'button'; b.dataset.r = k; b.setAttribute('role', 'switch'); h.textContent = t; m.textContent = n; s.append(h, m); b.append(s, w); b.onclick = () => { io.sound?.('tap'); io.send({ t: 'rules', [k]: !ruleOn(k) }); }; return b; });
    // مقاس المكان: 3 زراير، والعدد هو أقصى خطوات للصندوق
    const g = el('div', 'lb-area'), q = el('small'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', 'مقاس المكان للإنزال'); q.textContent = 'المكان'; g.append(q);
    for (const [a, t] of AREA) { const b = el('button'), h = el('b'), n = el('small'); b.type = 'button'; b.dataset.a = a; b.setAttribute('role', 'radio'); h.textContent = t; n.textContent = `${DROPS.areas[a]} ${DROPS.areas[a] > 10 ? 'خطوة' : 'خطوات'}`; b.append(h, n); b.onclick = () => { io.sound?.('tap'); io.send({ t: 'rules', area: a }); }; g.append(b); }
    L.replaceChildren(...sw, g);
  }
  for (const b of L.children) { if (!b.dataset.r) continue; const on = ruleOn(b.dataset.r); C(b, 'on', on); A(b, 'aria-checked', on); D(b, !room.isHost); }
  const g = L.lastElementChild, area = room.area || DROPS.area; H(g, !ruleOn('loot')); for (const b of g.querySelectorAll('button')) { const on = b.dataset.a === area; C(b, 'on', on); A(b, 'aria-checked', on); D(b, !room.isHost); }
}
// iPhone: البوصلة بتاخد الشمال والموبايل نايم وشاشته لفوق. بيظهر بدل التلميح لما مفيش حاجة تانية مطلوبة منه. بيرجّع true لو لسه محتاجها
let nOk = 0, nWas = false;
function north(free) {
  const c = io.north?.(), box = $('lb-north'), apple = c?.on && c.acc != null && room?.rules?.compass !== false, need = !!apple && !c.set, now = Date.now(); if (need) { nWas = true; nOk = 0; } else if (nWas && apple) { nWas = false; nOk = now; }
  const done = nOk && now - nOk < 2500, on = free && (need || done); H(box, !on); H($('tip'), on); if (on) { const p = done ? 1 : clamp(c.sum / (3 + 3 * c.odd)), hard = need && c.odd > .5; box.style.setProperty('--p', p.toFixed(2)); C(box, 'done', done); T(box.querySelector('b'), done ? 'الاتجاهات شغّالة' : hard ? 'ابعد عن أي حديد' : p > .05 ? 'خليه ثابت...' : 'نيّم الموبايل 3 ثواني'); T(box.querySelector('small'), done ? 'السهم والرادار هيعرفوا مكان الخصم.' : hard ? 'أو شيل الجراب لو فيه مغناطيس.' : 'الشاشة لفوق، عشان السهم يعرف مكان الخصم.'); } return need || !!done;
}
const clamp = x => Math.max(0, Math.min(1, x || 0));
// الوقت الباقي على محاولات الرجوع. مؤقّت واحد، شغّال بس طول ما حد النت قاطع عنده أو البوصلة محتاجة الموبايل ينام
function ticking(r) {
  const lost = r && !r.closed && !r.over && !r.isHost && !r.up && r.phase !== 'play' && r.left, on = lost || r && !r.closed && r.phase !== 'play' && (r.isHost && r.list.some(p => p.away) || north(calmTip));
  H($('cut'), !lost); if (lost) T($('cut-s'), String(Math.max(0, Math.ceil((r.left.ms - (Date.now() - r.left.at)) / 1000)))); if (on && !timer) timer = setInterval(() => { if (!room.closed && room.phase !== 'play' && (room.isHost || room.up)) lobby.draw(room); else ticking(room); }, 500); else if (!on && timer) timer = clearInterval(timer) || 0;
}
const view = () => room.mode === 'teams' ? 'teams' : room.duel && room.list.length < 3 ? 'duel' : 'ffa';

export const lobby = {
  bind(o) {   // أول قراية من بوصلة iPhone ممكن تيجي بعد ما اللوبي اترسم. 60 حدث من غيرها = مش iPhone
    io = o; let n = 0; const f = e => { const apple = Number.isFinite(e.webkitCompassHeading); if (!apple && ++n < 60) return; removeEventListener('deviceorientation', f); if (apple && of) setTimeout(() => of && ticking(room), 0); }; addEventListener('deviceorientation', f);
  },
  link(url, share) { const q = qrcode(0, 'M'); q.addData(url); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); $('share').onclick = share; if (!$('qr-big').hidden) bigQR(true); },
  onwake: null,
  same(fn) { same = typeof fn === 'function' ? fn : same; },   // ج-عين: «لبسكم شبه بعض» الأدق
  hide() { of = null; skipSet.clear(); armKey = ''; ticking(null); H($('qr-big'), true); net(''); },
  closeQR() { H($('qr-big'), true); skipSet.clear(); armKey = ''; },   // الماتش بدأ: تكبير الـQR مايفضلش مغطّي الشاشة (main.js بينادي عليها عند start)   // خرجنا من الغرفة
  draw(r) {
    if (!r?.list) return; if (r.phase === 'play') H($('qr-big'), true); room = r; if (of !== r) { of = r; skipSet.clear(); armKey = ''; for (const c of cards.values()) c.li.remove(); cards.clear(); first = true; moving = false; open(null); }
    const L = r.list, host = !!r.isHost, v = view(), teams = v === 'teams', me = L.find(p => p.id === r.id), box = $('room'), cut = !host && !r.up, uls = [$('tm0'), $('tm1')]; A(box, 'data-v', v); A($('lobby'), 'data-v', v); if ($('code').textContent !== r.code) T($('code'), r.code); const sounds = new Set();
    // ---- الكروت ----
    if (r.phase === 'play') { skipSet.clear(); armKey = ''; } SB = ring() ? scanBoard(L, r.id, { busy: r.busy, teams, skip: L.filter(p => late(r, p)).map(p => p.id), good: sg => (EYE2.wear || EYE2.who) ? validPal(sg?.pal) : !!sg, strict: EYE2.lend !== true }) : null; if (!SB) { skipSet.clear(); armKey = ''; } else for (const id of [...skipSet]) if (!SB.blind.some(p => p.id === id)) skipSet.delete(id);   // اللي اتصوّر بعد التأكيد مايفضلش «متعدّي». التوزيع من اللستة الكاملة (مش المفلترة) عشان يطلع واحد عند كل الموبايلات
    const here = new Set(L.map(p => p.id)); for (const [id, c] of cards) if (!here.has(id)) { c.li.remove(); cards.delete(id); sounds.add('out'); }
    const side = [[], []]; L.forEach((p, i) => { let c = cards.get(p.id); if (!c) { cards.set(p.id, c = build(p)); fill(c, p, teams); if (!first) { pop(c.li, 'in'); sounds.add('in'); } } else { const k = fill(c, p, teams); if (k && p.id !== r.id) sounds.add(k); } side[teams ? p.team : v === 'duel' ? i : 0].push(c.li); });
    uls.forEach((ul, t) => place(ul, side[t])); const free = MAX - L.length, may = teams && !!me && (host || r.rules?.swap !== false);
    if (teams) uls.forEach((ul, t) => slots(ul, Math.max(0, 4 - side[t].length), t, may && me.team !== t && side[t].length < MAX_TEAM)); else if (v === 'duel') uls.forEach((ul, t) => slots(ul, 1 - side[t].length)); else { slots(uls[0], Math.min(free, Math.max(4, L.length + (L.length % 2 ? 1 : 2)) - L.length)); slots(uls[1], 0); }
    for (const t of [0, 1]) { T($('tn' + t), teams ? 'ال' + TEAMS[t].name : t || v === 'duel' ? '' : 'اللاعيبة'); T($('tc' + t), teams ? `${side[t].length}/${Math.max(4, side[t].length)}` : t || v === 'duel' ? '' : `${L.length}/${MAX}`); uls[t].style.setProperty('--n', Math.max(4, side[t].length)); C(uls[t], 'tight', teams && side[t].length > 4); } uls[0].style.setProperty('--m', Math.ceil((L.length + (uls[0].slots?.filter(b => b.isConnected).length || 0)) / 2));
    // ---- أدوات صاحب الغرفة في الفرق ----
    if (moving && !(teams && host)) moving = false; H($('lb-host'), !(teams && host)); C(box, 'moving', moving); A($('lb-move'), 'aria-pressed', moving); const lock = r.rules?.swap === false; if ($('lb-lock').dataset.k !== String(lock)) { $('lb-lock').dataset.k = lock; $('lb-lock').innerHTML = icon(lock ? 'lock' : 'unlock'); A($('lb-lock'), 'aria-pressed', lock); A($('lb-lock'), 'aria-label', lock ? 'الفرق مقفولة: إنت بس اللي بتنقل' : 'الفرق مفتوحة: كل واحد بيختار فريقه'); }
    // ---- الشرايح ----
    if ($('mode').dataset.k !== v) { $('mode').dataset.k = v; $('mode').firstElementChild.innerHTML = icon('m-' + v); T($('mode-t'), VIEW[v]); T($('mode-n'), MODES[v][1]); } D($('mode'), !host); D($('place'), !host); T($('len-t'), `${LEN / 60} دقايق`); T($('goal-t'), kills(goalOf(r.mode, L.length))); placeUI.draw(r); if (sheet && (!host || sheet === 'place' && !EYE2.place)) open(null);
    // ---- «ابدأ» و«جاهز» والسبب ----
    // EYE2.wear (مراجعة Fable بند 12): «لبسكم شبه بعض» من لقطتين نفس المصوّر (نفس الكاميرا ونورها)، وأنا الأول. من غير wear زي 0.9.2
    const both = (A, B) => { if (!EYE2.wear) return [r.sigOf(A), r.sigOf(B)]; for (const by of [r.id, ...L.map(q => q.id)]) if (A.sigs?.[by] && B.sigs?.[by]) return [A.sigs[by], B.sigs[by]]; return [null, null]; };
    let close = null; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const [a, b] = both(L[i], L[j]); if (a && b && (colors(a) && colors(b) ? same(a, b) >= SAME : similar(a, b) > .7)) close = [L[i], L[j]]; }   // EYE2.who: ألوان واحد بتفسّر 60% من ألوان التاني
    // ضيف لابس زي لاعب (EYE2.wear): الضيف محلي على الموبايل ده
    let twin = null; if (EYE2.wear && EYE2.alike && WS) for (const g of WS.guests) for (const p of [...L.filter(q => q.id === r.id), ...L.filter(q => q.id !== r.id)]) {   // أنا الأول: ضيف شبه اللي صوّره بيترفض عند العين (منع «ضيف توأم»)
      const a = r.sigOf(p); if (!twin && a && colors(a) && colors(g.sig) && same(a, g.sig) >= SAME) twin = [g, p]; }
    guestRow(); if (EYE2.wear && !wsBad && !prep && (!WS || !WS.ready(io.eye?.()))) prep = setTimeout(() => { prep = 0; if (room && !room.closed && room.phase !== 'play') lobby.draw(room); }, 1000);
    const N = L.filter(p => !late(r, p)), full = !teams || new Set(N.map(p => p.team)).size > 1, todo = N.some(p => p.id !== r.id && !p.sigs[r.id]), all = N.every(p => N.every(q => p === q || p.sigs[q.id])), wait = N.filter(p => p.id !== 'host' && !p.ready), gone = N.filter(p => p.away);
    const skipped = !!SB && host && !SB.ok && SB.blind.every(p => skipSet.has(p.id)), todoR = SB ? !skipped && SB.mine.length > 0 : todo, allR = SB ? SB.ok || skipped : all, armed = !!SB && !SB.ok && !skipped && armKey === SB.key, short = !!globalThis.matchMedia?.('(max-height:340px)').matches;
    if (!SB || r.seated !== true || seatK !== r) { seatK = SB && r.seated === true ? r : null; seatT = seatK ? Date.now() : 0; }   // «رجعت بتصويرك القديم» (عقد e/scan-keep: room.seated): 10 ث من أول رسم، أو لحد «جاهز»
    const seatOn = !!SB && !!seatT && !!me && Date.now() - seatT < SEAT_MS && !(me.ready && !host); if (seatOn && !seatTm) seatTm = setTimeout(() => { seatTm = 0; if (room && room.phase !== 'play') lobby.draw(room); }, SEAT_MS - (Date.now() - seatT) + 50);
    const why = N.length < 2 ? 'مستني لاعب' : gone.length ? [{ n: gone[0].name }, ' بيرجع...'] : !full ? 'كل فريق محتاج لاعب' : todoR ? SB ? blockParts(SB) : 'صوّر لبس الباقي' : !allR ? SB ? blockParts(SB) : 'مستنيين الباقي يصوّر' : wait.length > 1 ? `${wait.length} مش جاهزين` : wait.length ? [{ n: wait[0].name }, ' مش جاهز'] : '';
    const s = $('start'), g = $('ready'); H(s, !host); D(s, why !== ''); say($('start-n'), why === '' && skipped ? SB.none.length ? ['من غير تصوير ', ...skipParts(SB)] : 'من غير التصوير الناقص' : why); H(g, host); if (me && !host) { D(g, cut); A(g, 'aria-pressed', !!me.ready); say($('ready-n'), me.ready ? 'مستنيين صاحب الغرفة' : SB && !SB.ok ? waitParts(SB) : ''); }
    say($('tip'), moving ? 'دوس على أي لاعب ينتقل للفريق التاني.' : L.length < 2 ? 'ابعت الرابط لصاحبك، أو خليه يصوّر المربع.' : armed ? ['لو بدأت من غير التصوير: ', ...warnParts(SB)] : close && SB && teams && close[0].team !== close[1].team ? ['لبس ', { n: close[0].name }, ' و', { n: close[1].name }, ' شبه بعض وهم في فريقين: واحد فيهم يغيّر التيشيرت، أو انقلوهم لنفس الفريق.'] : close ? EYE2.wear ? ['لبسكم شبه بعض: ', { n: close[0].name }, ' و', { n: close[1].name }, teams && close[0].team !== close[1].team ? '. خليكم فريق واحد، أو حد يغيّر التيشيرت.' : '. لو حد يغيّر التيشيرت هتبقى أدق.'] : EYE2.who ? ['لبسكم شبه بعض: ', { n: close[0].name }, ' و', { n: close[1].name }, '. لو حد يغيّر التيشيرت هتبقى أدق.'] : ['لبس ', { n: close[0].name }, ' و', { n: close[1].name }, ' قريب من بعض. لو حد يغيّر التيشيرت هتبقى أدق.'] : twin ? twin[1].id === r.id ? [{ n: twin[0].name }, ' شبه لبسك: خلّي لاعب تاني يصوّره.'] : [{ n: twin[0].name }, ' لابس زي ', { n: twin[1].name }, '. خليه يبعد عن الكاميرا أو يغيّر التيشيرت.'] : todoR ? SB ? listParts(SB, short, host) : 'كل واحد يصوّر لبس التانيين: دوس على كارت صاحبك.' : !full ? 'دوس على خانة فاضية في الفريق التاني عشان تنقل.' : !allR ? SB ? listParts(SB, short, host) : 'مستنيين الباقي يصوّر.' : seatOn ? 'رجعت بتصويرك القديم. لو اللاعب أو اللبس اتغيّر: دوس غيّرت لبسي' : wait.length ? wait.some(p => p.id === r.id) ? 'راجع تجهيزك ودوس «جاهز».' : ['مستنيين ', ...names(wait.slice(0, 2)), wait.length > 2 ? ' والباقي' : '', ' يدوس «جاهز».'] : SB && !SB.perfect ? listParts(SB, short, host) : 'كله جاهز.');
    acts(r, !!me && !me.away, host && N.length > 1 && !gone.length && full, skipped, armed, short);
    calmTip = !moving && !close && !twin && !(L.length > 1 && (SB ? (!SB.ok && !skipped) || armed : todo)); if (sheet === 'rules') rules();   // اسم المانع وتحذير التأكيد ليهم الأولوية على كارت البوصلة
    if (!first) for (const k of sounds) io.sound?.(k); first = false; ticking(r);
  },
};

// نسخة /next/: «صوّر X» (دورك) و«ابدأ من غير التصوير الناقص» (صاحب الغرفة بس، بتأكيد بتحذير). الاتنين تحت التلميح
function acts(r, mine, canSkip, skipped, armed, short) {
  let box = $('lb-act'); if (!SB) { if (box) box.hidden = true; return; }
  if (!box) {
    box = el('div'); box.id = 'lb-act'; const n = el('button', 'gnext'), k = el('button', 'gskip'), d = el('button', 'gredo'); n.id = 'lb-next'; k.id = 'lb-skip'; d.id = 'lb-redo'; n.type = k.type = d.type = 'button'; d.hidden = true; box.append(n, k, d); $('lb-say').insertBefore(box, $('tip').nextSibling);
    n.onclick = () => { const t = nextT && room?.list?.find(q => q.id === nextT); if (t) { io.sound?.('tap'); io.scan(t); } };
    k.onclick = () => { io.sound?.('tap'); if (!SB || !room) return; if (k.dataset.m === 'back') skipSet.clear(); else if (k.dataset.m === 'ok') { for (const p of SB.blind) skipSet.add(p.id); armKey = ''; } else armKey = SB.key; lobby.draw(room); };
    d.onclick = () => { if (Date.now() - redoAt < REDO_MS) return; io.sound?.('tap'); redoAt = Date.now(); D(d, true); setTimeout(() => { const b = $('lb-redo'); if (b && Date.now() - redoAt >= REDO_MS - 50) D(b, false); }, REDO_MS); io.send({ t: 'sigdrop' }); };   // مستني رسالة الشبكة (مهندس الشبكة): الحَكَم يمسح التصوير اللي اتعمل ليّ والكل يصوّرني تاني
  }
  box.hidden = false; const n = $('lb-next'), k = $('lb-skip'), d = $('lb-redo'), blk = !skipped && mine && SB.mine.length ? SB.mine : null, opt = !blk && mine && SB.ok && SB.myOpt.length ? SB.myOpt : null, L = blk || opt, t = L?.[0] ?? null; nextT = t?.id ?? null;
  H(n, !t); if (t) say(n, ['صوّر ', { n: t.name }, L.length > 1 ? ` (+${L.length - 1})` : '', opt ? ' (أدق)' : '']);
  const mode = skipped ? 'back' : armed ? 'ok' : 'ask', on = (canSkip && !SB.ok) || skipped; H(k, !on); k.dataset.m = mode; C(k, 'armed', mode === 'ok');
  if (on) say(k, mode === 'back' ? 'ارجع للتصوير' : mode === 'ok' ? ['أكّد: ابدأ من غير ', ...skipParts(SB)] : short ? 'ابدأ من غير التصوير' : 'ابدأ من غير التصوير الناقص');
  H(d, !(r.keeps && mine)); if (r.keeps && mine) { T(d, 'غيّرت لبسي: صوّروني تاني'); D(d, Date.now() - redoAt < REDO_MS); }
}
// «حد مش بيلعب؟ صوّره» (EYE2.wear): زرار ونتايج الضيوف تحت التلميح. محلي على الموبايل ده
function guestRow() {
  const box = $('lb-say'); if (!box) return; let g = $('lb-guest'); const on = !!EYE2.wear && !!EYE2.alike && !!io.guest && !!WS && room?.phase !== 'play';   // الضيف ورا alike: قارئه عند ج-عين (من غيره التصوير مابيغيّرش حكم)
  if (!on) { if (g) g.hidden = true; return; }
  if (!g) { g = el('div'); g.id = 'lb-guest'; const b = el('button', 'gadd'); b.type = 'button'; b.id = 'lb-gadd'; b.textContent = 'حد مش بيلعب؟ صوّره'; b.onclick = () => { io.sound?.('tap'); io.guest(); }; g.append(b); box.append(g); }
  g.hidden = false; const L = WS.guests, key = L.map(q => q.id).join(','); if (g.dataset.k === key) return; g.dataset.k = key; g.querySelectorAll('.gst').forEach(e => e.remove());
  const add = $('lb-gadd'), full = L.length >= WS.max; add.disabled = full; add.textContent = full ? `${WS.max} ضيوف بالكتير من كل موبايل` : 'حد مش بيلعب؟ صوّره';   // حد الحَكَم: ≤ 2 من كل مرسل
  for (const q of L) { const c = el('span', 'gst'), sw = el('i', 'sw'), n = el('b'), x = el('button', 'gx'); const P = colors(q.sig); if (P) { sw.style.background = strip(P); sw.style.width = P.length * 11 + 'px'; } else sw.hidden = true; n.textContent = q.name; x.type = 'button'; x.innerHTML = icon('close'); x.setAttribute('aria-label', `امسح ${q.name}`); x.onclick = () => { io.sound?.('tap'); WS.dropGuest(q.id, io.eye?.()); lobby.draw(room); }; c.append(sw, n, x); g.append(c); }
}
// الـQR الكبير: لمسة على المربع تكبّره ملو الشاشة، ولمسة عليه (أو على أي حتة) ترجّعه. نفس الـSVG فمفيش حاجة تتبعت
function bigQR(on) { const b = $('qr-big'); if (on) { const i = el('i'), c = el('b'); i.innerHTML = $('qr').innerHTML; c.textContent = $('code').textContent; b.replaceChildren(i, c); } H(b, !on); if (on) io.sound?.('tap'); }
// الشبكة والنوم: شريحة واحدة فوق اللوبي. «النت قطع» لحد ما يرجع، و«رجع» ثانيتين. الموبايل لما يصحى بيحدّث الكروت ويقول
let netT = 0;
function net(t, ok, ms) { const n = $('lb-net'); clearTimeout(netT); if (!t) return H(n, true); T(n.querySelector('span'), t); C(n, 'ok', ok); H(n, false); if (ms) netT = setTimeout(() => net(''), ms); }
const here = () => document.body.dataset.screen === 'lobby' && room && !room.closed && !room.over;
addEventListener('offline', () => { if (here()) net('النت قطع. مكانك محجوز، وهنرجّعك أول ما يرجع.', false); });
addEventListener('online', () => { if (here()) { net('النت رجع', true, 2000); lobby.draw(room); } else net(''); });
document.addEventListener('visibilitychange', () => { if (document.hidden || !here()) return; lobby.draw(room); lobby.onwake?.(); if (navigator.onLine !== false) net('الموبايل صحي: بنحدّث الغرفة', true, 1600); });
if ($('lobby')) {
  for (const [i, n] of [['lb-back', 'back'], ['share', 'share'], ['lb-move', 'swap'], ['lb-pop-x', 'close']]) $(i).insertAdjacentHTML('afterbegin', icon(n)); $('copy').insertAdjacentHTML('beforeend', icon('copy')); for (const [i, n] of [['len', 'clock'], ['goal', 'cup'], ['place', 'house']]) $(i).firstElementChild.innerHTML = icon(n); $('lb-north').firstElementChild.innerHTML = icon('compass');
  $('qr').onclick = () => bigQR(true); $('qr').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); bigQR(true); } }; $('qr-big').onclick = () => bigQR(false); addEventListener('keydown', e => { if (e.key === 'Escape' && !$('qr-big').hidden) bigQR(false); });
  $('copy').onclick = async () => { const t = $('code').textContent; try { await navigator.clipboard.writeText(t); io.toast('الرقم اتنسخ'); } catch { io.toast('رقم الغرفة ' + t); } };
  $('mode').onclick = () => open(sheet === 'mode' ? null : 'mode'); $('place').onclick = () => open(sheet === 'place' ? null : 'place'); $('goal').onclick = () => open(sheet === 'rules' ? null : 'rules'); $('lb-pop-x').onclick = () => open(null); $('lb-pop').onclick = e => { if (e.target === $('lb-pop')) open(null); };
  $('lb-move').onclick = () => { moving = !moving; io.sound?.('tap'); lobby.draw(room); }; $('lb-lock').onclick = () => { io.sound?.('tap'); io.send({ t: 'rules', swap: room.rules?.swap === false }); };
  $('start').onclick = () => io.send({ t: 'start' }); $('ready').onclick = () => { const p = room?.list?.find(q => q.id === room.id); if (p) io.send({ t: 'ready', on: $('ready').getAttribute('aria-pressed') !== 'true' }); };
}
