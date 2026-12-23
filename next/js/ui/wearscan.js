// التصوير في اللوبي ورا EYE2.wear (EYE_SPRINT 3-د، WHO_PLAN 3.6، ومراجعة Fable design-review.md): 12 لقطة مقبولة، والألوان من بكسلات اللبس (who.js grab وseal)،
// ورفض اللقطة الوحشة بجملة قصيرة، و«كمّل كده» بعد 6 ثواني رفض، وفي الآخر كارت على الجنب: «قبل» (مربعين 0.9.2) و«دلوقتي» (المربعات) و«تمام» أو «صوّر تاني».
// بيتحمّل بـimport() لما EYE2.wear بس (main.js وlobby.js)، فالمفتاح مقفول = ولا بايت زيادة في أول الصفحة.
//   wearScan.step(s, now, env)   من scanStep في main.js. s = scanning (scan() بيعمله جديد كل مرة). env = { eye, grab, seal, average, ok() صوت الآخر }
//   wearScan.ready(eye)          الموديلات اللي التصوير محتاجها اتركّبت؟ (have.sel). لحد كده زرار «صوّره» في اللوبي «بنجهّز…»
//   wearScan.stat                { scans: تصوير خلص، again: «صوّر تاني»، keep: «كمّل كده» } لـ«انسخ النتيجة» في /next/
//   wearScan.addGuest(sig, eye) / dropGuest(id, eye) / wipe(eye) / guests   الضيف (ورا EYE2.alike: قارئه عند ج-عين). محلي، وبيتمسح آخر الماتش
// مين بيصوّر مين (زي 0.9.2 بالظبط، مااتغيّرش): كل موبايل بيصوّر التانيين من كارتهم في اللوبي (snap في main.js)، بالكاميرا الخلفية نفسها اللي اللعبة شغّالة بيها،
// والبصمة بتتبعت للحَكَم {t:'sig', target}. مفيش تصوير للنفس ولا مراية.
// الحدود: أرقام بس (ألوان وعدّ بكسلات). مفيش صورة بتتخزن ولا بتتبعت، وعينات البكسلات (w.cols) بتتمسح بعد seal.
import { judge, SAY, WEAR } from '../eye/wear.js';
import { EYE2 } from '../eye/flags.js';

const $ = id => document.getElementById(id), el = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
const RAD = 180 / Math.PI, rgb = q => `rgb(${q[0] | 0},${q[1] | 0},${q[2] | 0})`, okl = a => `oklab(${+a[0]} ${+a[1]} ${+a[2]})`;
let guests = [], gid = 0, t0 = 0; const stat = { scans: 0, again: 0, keep: 0 };

function ui() {   // سطر التوجيه، و«كمّل كده»، وكارت التأكيد: بيتعملوا مرة جوه #scan
  const sc = $('scan'); if (!sc) return null; let say = $('scsay'), keep = $('sckeep'), ok = $('scok');
  if (!say) { say = el('b'); say.id = 'scsay'; say.setAttribute('role', 'status'); say.setAttribute('aria-live', 'polite'); sc.append(say); }
  if (!keep) { keep = el('button', 'glass light'); keep.type = 'button'; keep.id = 'sckeep'; keep.textContent = 'كمّل كده'; keep.hidden = true; sc.append(keep); }
  if (!ok) {
    ok = el('div', 'glass strong'); ok.id = 'scok'; ok.setAttribute('role', 'dialog'); ok.setAttribute('aria-labelledby', 'scok-t'); ok.hidden = true;
    const t = el('b'), now = el('div', 'sws'), was = el('div', 'was'), note = el('small'), row = el('div', 'row'), yes = el('button', 'big'), again = el('button', 'glass light'); t.id = 'scok-t'; yes.type = again.type = 'button'; yes.id = 'scok-y'; again.id = 'scok-n';
    was.append(el('span'), el('i'), el('i')); was.firstChild.textContent = 'قبل'; yes.textContent = 'تمام'; again.textContent = 'صوّر تاني'; row.append(yes, again); ok.append(t, now, was, note, row); sc.append(ok);
  }
  return { say, keep, ok };
}
const tell = (U, t) => { if (U && U.say.textContent !== t) U.say.textContent = t; };
function start(s) {
  const U = ui(); s.w = { got: [], cols: [], disp: [], low: 0, pend: false, prev: null, U, name: $('scname')?.textContent || '', bad: 0, loose: false };
  if (U) { U.ok.hidden = U.keep.hidden = true; tell(U, ''); U.keep.onclick = () => { if (s.w) { s.w.loose = true; stat.keep++; U.keep.hidden = true; tell(U, ''); } }; }
  if (!s.wrap) { s.wrap = true; const done = s.done; s.done = v => { if (s.w) { s.w.cols = s.w.disp = []; s.w = null; } const q = ui(); if (q) { q.ok.hidden = q.keep.hidden = true; tell(q, ''); } done(v); }; }
}
// الشخص اللي في النص (زي 0.9.2)، وصندوقه بكسل الكادر
const pickOne = eye => eye.people.filter(p => p.torso > 26).sort((a, b) => Math.abs((a.sh.x + a.hip.x) / 2 - eye.c.width / 2) - Math.abs((b.sh.x + b.hip.x) / 2 - eye.c.width / 2))[0];
const boxOf = o => { const m = o.m, b = o.box; return { x0: m.sx + b[0] * m.k, y0: m.sy + b[1] * m.k, x1: m.sx + b[2] * m.k, y1: m.sy + b[3] * m.k }; };
// لفّة الموبايل في آخر 150 مللي، °/ث (من غير جيرو = 0)
const spinOf = (eye, now) => { const d = eye.drift?.(now - 150, now); return d ? Math.acos(Math.max(-1, Math.min(1, -d.z))) * RAD / .15 : 0; };
// النور من مسار الكاميرا (js/cine/light.js lightOf، على كادر 32×18): الحد والجملة واحدة مع #camtip. لو الملف مش موجود (لسه مادخلش): luma القصّة بس
let lightFn, lc = null; const lightP = import('../cine/light.js').then(m => { lightFn = m.lightOf; }, () => { lightFn = null; });
function lightNow(eye) { try { const v = eye.v; if (!lightFn || !v?.videoWidth) return ''; lc ||= Object.assign(document.createElement('canvas'), { width: 32, height: 18 }); const x = lc.getContext('2d', { willReadFrequently: true }); x.drawImage(v, 0, 0, 32, 18); return lightFn(x.getImageData(0, 0, 32, 18).data, 32, 18)?.k || ''; } catch { return ''; } }
// رفض: الجملة، وبعد WEAR.keep مللي رفض متواصل «كمّل كده»
function no(w, say, now) { tell(w.U, say); w.bad ||= now; if (w.U && now - w.bad >= WEAR.keep && !w.loose) w.U.keep.hidden = false; }

export const wearScan = {
  stat, get guests() { return guests; }, guestPals: () => guestPals(),
  // الماسك الصغير اتركّب. ومخرج: من غير worker أو الحكم بالبكسل مقفول أو الماسك اترفض، أو 30 ثانية استنا = زي 0.9.2 (الكارت هيقول «مبدئي»)، عشان «ابدأ» مايتقفلش للأبد
  ready(eye) { const c = eye?.cue; if (c?.have?.sel || !eye?.w || !EYE2.pixel || c?.ban?.has?.('sel')) return true; t0 ||= performance.now(); return performance.now() - t0 > 30000; },
  step(s, now, env) {
    if (!s) return true; if (!s.w) start(s); const w = s.w, { eye } = env; if (w.pend || w.sealing || now - (s.last || 0) < 130) return true;
    const o = pickOne(eye); if (!o) { no(w, SAY.none, now); w.prev = null; return true; } const g = o.sig; if (!g?.up) return true;
    const v = eye.v, vw = v?.videoWidth || eye.c.width, vh = v?.videoHeight || eye.c.height, box = boxOf(o), h = box.y1 - box.y0, others = eye.people.filter(p => p !== o && p.m).map(boxOf);
    const jump = w.prev ? Math.hypot((box.x0 + box.x1 - w.prev.x0 - w.prev.x1) / 2, (box.y0 + box.y1 - w.prev.y0 - w.prev.y1) / 2) / Math.max(1, h) / Math.max(1, (now - w.prev.at) / 130) : 0;
    w.prev = { ...box, at: now }; s.last = now;
    // «كمّل كده» (w.loose): من غير حكم، بس الـgrab شغّال (الألوان من اللي الكاميرا شافته، حتى لو قليل)
    const pre = w.loose ? { ok: true } : judge({ n: Infinity, luma: -1, box, vw, vh, spin: spinOf(eye, now), jump, others, light: lightNow(eye) }); if (globalThis.__wj && globalThis.__wj.length < 40) globalThis.__wj.push({ pre: pre.why, x0: box.x0 / vw, x1: box.x1 / vw, y0: box.y0 / vh, y1: box.y1 / vh, vw, vh, np: eye.people.length });   // قياس بس (tests/wear/scan.mjs DBG=1)
    if (!pre.ok) { no(w, pre.say, now); return true; }
    w.pend = true;
    Promise.resolve(env.grab(eye, o)).catch(() => null).then(async r => {
      if (s.w !== w || w.sealing) return;
      if (globalThis.__wj && !r) globalThis.__wj.push({ grab: null });   // قياس بس
      // الموديلات لسه ماتركّبتش (r = null): اللقطة بتتقبل بالبصمة القديمة لوحدها زي 0.9.2، والكارت هيقول «مبدئي». مع lightOf: النور اتحكم عليه قبل اللقطة
      const j = r && !w.loose ? judge({ n: r.n, luma: lightFn ? -1 : r.luma ?? -1, box, vw, vh, up: r.up, low: r.low, feet: r.foot != null }) : { ok: true };
      if (globalThis.__wj && r) { let my = 0; for (let i = 0; i < r.w.n; i++) my = Math.max(my, r.map.sy + (r.w.xy[i * 2 + 1] + .5) * r.map.k); globalThis.__wj.push({ x0: box.x0 / vw, x1: box.x1 / vw, y0: box.y0 / vh, y1: box.y1 / vh, wd: (box.x1 - box.x0) / vw, mask: my / vh, foot: r.foot == null ? null : r.foot / vh, n: r.n, up: r.up, low: r.low, kind: r.w.kind, why: j.why }); }   // قياس بس (tests/wear/scan.mjs DBG=1)
      if (!j.ok) return no(w, j.say, performance.now());
      // بند 2: الدرجة light والكبير موجود = لقطة بالكبير للعرض بس كل تالت لقطة مقبولة (الجلد برّه المربعات)
      if (WEAR.card === 'wear' && r && r.w.kind !== 'mul' && eye.cue?.have?.mul && w.got.length % 3 === 0) w.disp.push(await Promise.resolve(env.grab(eye, o, { mul: true })).catch(() => null));
      if (s.w !== w || w.sealing) return; if (r && r.up + r.low > 0 && r.low / (r.up + r.low) < WEAR.lowWarn) w.low++; w.pend = false; take(s, w, g, r || (w.loose ? 0 : null), env);
    }).catch(() => {}).finally(() => { w.pend = false; });   // أي حاجة ترمي جوه: التصوير يكمّل في الخطوة الجاية
    return true;
  },
  max: 2,   // ضيوف من كل موبايل (حد الحَكَم في PROTO 7: ≤ 2 من كل مرسل و≤ 4 في الغرفة، في الخاص بس)
  addGuest(sig, eye) { if (!sig || guests.length >= wearScan.max) return false; guests = [...guests, { id: 'g' + ++gid, name: 'ضيف ' + gid, guest: true, sig }]; sync(eye); return true; },
  dropGuest(id, eye) { guests = guests.filter(g => g.id !== id); sync(eye); },
  wipe(eye) { guests = []; gid = 0; t0 = 0; sync(eye); },   // غرفة جديدة = «بنجهّز…» من الأول
};
// الكارت: الجملة والزرار. st = { pre: لقطة اتاخدت قبل ما الموديلات تتركّب (cols فيها null)، low: لقطات النص الفوقاني }، tries: كام تصوير ورا بعض من غير ألوان
// مفيش ألوان والموديلات كانت جاهزة (light هيكله ضعيف، أو نور وحش): أول مرة «صوّر تاني» بس، ومن تاني مرة مخرج «كمّل من غير ألوان»
// = البصمة القديمة من غير pal خالص (validPal = false: في الخاص العين بتعامله «شبه الكل» = مش متأكد، وفي العام زي 0.9.2). «كمّل كده» (cols = 0) مش «مبدئي»
export const stOf = w => ({ pre: w.cols.some(c => c === null), low: w.low, loose: !!w.loose });
export function cardOf(L, st, tries = 1) {
  if (st.pre) return { note: 'مبدئي: صوّر تاني لما اللعبة تجهز.', yes: 'تمام', bare: false };
  if (!L?.length) return tries >= 2 || st.loose ? { note: 'برضه مش باين: صوّر في نور أحسن، أو كمّل من غير ألوان.', yes: 'كمّل من غير ألوان', bare: true } : { note: 'الكاميرا ماشافتش لبسه كويس: صوّر تاني.', yes: null, bare: false };
  return { note: st.low >= Math.ceil(WEAR.shots * 2 / 3) ? 'اتصوّر النص الفوقاني بس.' : 'دي الألوان اللي الكاميرا شافتها.', yes: 'تمام', bare: false };
}
export const bareSig = sig => { if (!sig) return sig; const { pal, palv, ...b } = sig; return b; };
// الضيوف للعين (ج-عين بيقراهم من det.guests). أرقام بس
// guestPals(): [{ id, pal }] للضيوف اللي ليهم ألوان (pal زي بصمة اللاعب بالظبط، ومن غير ألوان = مش في القايمة). وeye.guests نفس القايمة ومعاها sig
export const guestPals = () => guests.filter(g => g.sig?.pal?.all?.length).map(g => ({ id: g.id, pal: g.sig.pal }));
const sync = eye => { if (eye) eye.guests = guests.filter(g => g.sig?.pal?.all?.length).map(g => ({ id: g.id, guest: true, pal: g.sig.pal, sig: g.sig })); };
function take(s, w, g, r, env) {
  w.bad = 0; if (w.U) w.U.keep.hidden = true; tell(w.U, ''); w.got.push(g); w.cols.push(r); const bar = $('scbar'); if (bar) bar.style.height = w.got.length / WEAR.shots * 100 + '%';
  if (w.got.length >= WEAR.shots) finish(s, w, env);
}

async function finish(s, w, env) {
  w.sealing = true; env.ok?.(); const old = env.average(w.got); let sig = old, note = '';
  try { sig = await env.seal(old, w.cols.filter(Boolean), w.disp.filter(Boolean)); } catch { sig = old; }
  const st = stOf(w); w.cols = w.disp = [];   // st قبل التصفير. عينات البكسلات مابتفضلش في الذاكرة والكارت مستني
  if (s.w !== w) return; stat.scans++; const L = sig?.pal?.rgb, U = w.U;   // s.w اتصفّر = التصوير اتقفل (رجوع، أو غرفة اتقفلت) وإحنا مستنيين seal
  s.empty = !st.pre && !L?.length ? (s.empty || 0) + 1 : 0; const ex = w.card = cardOf(L, st, s.empty);
  if (!U) return s.done(sig);
  const t = $('scok-t'), n = el('bdi'); n.textContent = w.name; t.replaceChildren('ألوان لبس ', n);
  U.ok.querySelector('.sws').replaceChildren(...(L || []).map(q => { const i = el('i'); i.style.background = rgb(q); i.style.flexGrow = String(Math.max(.4, q[3] * 4)); return i; }));
  U.ok.querySelector('.sws').setAttribute('aria-label', L?.length ? `${L.length} ألوان من لبسه` : 'مفيش ألوان');
  const was = U.ok.querySelector('.was'); was.children[1].style.background = old?.up ? okl(old.up) : ''; was.children[2].style.background = old?.low ? okl(old.low) : old?.up ? okl(old.up) : '';   // «قبل»: الكارت بتاع 0.9.2 من نفس اللقطات
  const yes = $('scok-y'); U.ok.querySelector('small').textContent = ex.note;
  yes.hidden = !ex.yes; yes.textContent = ex.yes || 'تمام'; U.ok.hidden = false; tell(U, ''); (ex.yes ? yes : $('scok-n')).focus?.({ preventScroll: true });
  yes.onclick = () => { if (s.w !== w) return; s.done(ex.bare ? bareSig(sig) : sig); };
  $('scok-n').onclick = () => { if (s.w !== w) return; stat.again++; U.ok.hidden = true; const bar = $('scbar'); if (bar) bar.style.height = 0; s.w = null; s.last = 0; };   // من الأول: start تاني في الخطوة الجاية
}
