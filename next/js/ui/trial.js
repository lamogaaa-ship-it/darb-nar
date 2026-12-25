// لوحة التجربة (سبرنت العين، نسخة /next/ بس). بتتحمّل من js/ui/trialboot.js لو NEXT === true، ومن غير كده الملف ده ولا css/trial.css مابيتطلبوش أصلًا.
// الغرض: إسلام يجرّب 8 حالات × 10 طلقات على موبايله ويبعتلنا رقم مش إحساس. أرقام ونص بس: مفيش صورة ولا فريم، ومفيش حاجة بتتبعت على الشبكة (النسخ للـclipboard بيد اللاعب).
//   mountTrial(ctx)   ctx من main.js: { eye, cam, mo, S, place(), ref(), roster(), shot }. مفيش nameOf: اللوحة مابتقراش أسماء اللاعبين. roster() أسماؤهم عشان تتشال من أي نص خارجي (safeLine) مش عشان تتعرض. بتحط ctx.shot، وmain.js بينده عليها بعد حكم كل طلقة: shot(h, why, weaponId, at, ok?)
//                     h نتيجة eye.shoot (أو null)، why سبب إنها ماتحسبتش (null = اتحسبت)، ok اختياري: «اختبار الكشف» بيقول اتحسبت لو لقت شخص. قراية بس: مفيش تغيير في الحكم.
//   buildText(D, env) نص «انسخ النتيجة» (pure، للاختبار).
// التخزين: localStorage 'dn.next.trial' (النتايج لحد «امسح») و'dn.next.keys' (مفاتيح العين والكاميرا، المرحلة 2).
import { VERSION } from './version.js';
import { EYE2, EYE_CODE, EYE_TRY, eyeWant, eyeScope } from '../eye/flags.js';
import { NEXT_EYE, NEXT_CAM } from '../next.js';
import { CAM2 } from '../camera.js';
import * as CAMM from '../camera.js';   // camRead() لو مسار الكاميرا دخل (قراية حيّة للتعريض وفريمات الكاميرا المقاسة)؛ لو لسه: مش موجودة والنداء بـ?.

export const TOTAL = 10, KEY = 'dn.next.trial', KEYS = 'dn.next.keys';
// الحالات الـ8 بالترتيب اللي إسلام اشتكى بيه. ask: بعد الـ10 سؤال «اتحسبت صح؟»
export const CASES = [
  { id: 'face', name: 'وش بس', how: 'خلّي صاحبك يطلّع وشه بس من ورا الباب واضرب 10 طلقات عليه' },
  { id: 'hand', name: 'إيد وموبايل من ورا ساتر', how: 'صاحبك يطلّع إيده ماسكة الموبايل من ورا الكنبة أو الباب والباقي مستخبي، واضرب على إيده 10 طلقات' },
  { id: 'legs', name: 'رجلين بس', how: 'صاحبك يخلّي رجليه بس باينة من تحت الستارة أو الساتر، واضرب عليهم 10 طلقات' },
  { id: 'half', name: 'واقف ورا حاجة ونصه باين', ask: 'cover', how: 'صاحبك ورا عمود أو كنبة ونص جسمه باين: 5 طلقات على الباين و5 على الساتر جنبه. بعد الـ10 هنسألك كام واحدة على الساتر اتحسبت' },
  { id: 'twin', name: 'اتنين لابسين زي بعض', ask: 'twin', how: 'اتنين من اللاعبين لابسين نفس اللبس واقفين جنب بعض. اضرب 10 طلقات على واحد بس، وبعدها قولنا لو فيه طلقة اتحسبت على التاني' },
  { id: 'idle', name: 'حد مش بيلعب بنفس لون لاعب', how: 'واحد مش في الماتش لابس زي لون صاحبك. اضرب عليه 10 طلقات: المفروض ماتتحسبش على حد (أي طلقة اتحسبت = غلط)' },
  { id: 'spin', name: 'لف سريع وضرب', ask: 'off', how: 'لف ناحيته واضرب: اللي على جسمه تتحسب، واللي جنبه لأ. 10 طلقات، وبعدها هنسألك كام واحدة اتحسبت وهي مش عليه' },
  { id: 'far', name: 'بعيد 8 متر', how: 'صاحبك على 8 متر (حوالي 11 خطوة) واضرب 10 طلقات عليه' },
];
// «ask»: بعد الـ10 سؤال واحد. cover: كام طلقة على الساتر اتحسبت (المفروض صفر). off: كام طلقة اتحسبت وهي مش على جسمه (المفروض صفر). twin: كله صح ولا فيه طلقة اتحسبت على التاني. idle: من غير سؤال، أي طلقة اتحسبت = غلط
// سبب عدم الاحتساب بكلمتين (مفاتيح report.js + أسباب الحكم الجديد)
export const REASON = { none: 'مفيش حد', lost: 'ضاع من الكاميرا', far: 'بعيد', dark: 'ضلمة', ally: 'زميلك', stranger: 'مش من اللاعبين', mirror: 'صورتك إنت', unsure: 'مش متأكد مين', blind: 'العين مش شايفة', smoke: 'دخان', away: 'النت قاطع', unscanned: 'مش متصوّر', down: 'واقع', ghost: 'شبح', safe: 'محمي', near: 'قريبة بس', weak: 'ماسك ضعيف', hold: 'مش ثابتة' };
const ZN = { head: 'الراس', body: 'الجسم', limb: 'الأطراف' };
const reason = k => REASON[k] || safeLine(k, [], 16) || 'غير معروف';
const bump = (o, k) => { o[k] = (o[k] || 0) + 1; };
// خصوصية: مفيش اسم لاعب ولا id بيتخزّن ولا بيتنسخ. اللاعبين بتسميات محلية «لاعب أ، ب…» بترتيب أول ظهور جوه التشغيلة، والاسم الحقيقي مابيتقراش أصلًا
const LETTERS = 'أبجدهوزح', SAFE = /^(لاعب [أ-ي0-9]{1,2}|الراس|الجسم|الأطراف)$/;

// فلتر النص الخارجي (camRead، الحَكَم، اختبار الحدّة، dn.next.sharp) قبل ما يدخل «انسخ» أو التخزين: حروف عربي ولاتيني وأرقام ومسافة و . , : / × % ° ( ) + - = | · بس، ≤ 320 حرف، أي حاجة شبه معرّف (16+ حرف/رقم متصل: hex أو base64 أو deviceId) تتشال، واسم كاميرا («... Camera»)، وأسماء اللاعبين (ban) بتتشال
const CAMLABEL = /(?:[A-Za-z]+\s+){0,4}(?:camera|webcam|cam)\b(?:\s*\([^)]*\))?/gi;   // كلمات حروف بس قبل «Camera»: الأرقام اللي جنبها ماتتاكلش
export function safeLine(x, ban = [], max = 320) {
  let t = String(x ?? '').replace(/<(script|style)[\s\S]*?(<\/\1>|$)/gi, ' ').replace(/<[^>]*>/g, ' ').replace(CAMLABEL, ' ');
  for (const n of ban || []) { const w = String(n || '').trim(); if (w.length >= 2) t = t.split(w).join(' '); }
  t = t.replace(/[^\u0600-\u06FFA-Za-z0-9 .,:/×%°()+\-=|·\n]/g, ' ').replace(/[A-Za-z0-9+/=_-]{16,}/g, ' ').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
  return t.slice(0, max);
}

// ---------- المفاتيح (المرحلة 2) ----------
// كل مفتاح عين (EYE2) وكاميرا (CAM2) من نوع true/false. اللاعب بيقفل ويفتح كل واحد للمقارنة على نفس الموبايل، ومحفوظ في dn.next.keys.
// العين: بنحطه في eyeWant، فـeyeRoom/eyeScope الموجودين هما اللي بيطبّقوه في التدريب والغرفة الخاصة بس (أي ماتش تاني بيرجّع قيمة الكود). الكاميرا: CAM2 بتتقري وقت فتح الكاميرا، فبتتطبّق لما تتفتح من جديد
export const HINT = { cue: 'العين بتتقاد', beam: 'الشعاع', sense: 'بنشّن على مين', place: 'نوع المكان', pixel: 'الحكم بالبكسل', fast: 'العين السريعة', who: 'ألوان اللاعب', aim: 'ضرب متسامح', part: 'الجزء الصغير', pair: 'ماسكين مع بعض', zoom: 'قصّة مكبّرة', face: 'كاشف الوش', hand: 'كاشف الإيد', big: 'كاشف أكبر', tex: 'خامة اللبس', two: 'الحكم من الطرفين', wear: 'ماسح اللون الجديد', hold: 'العلامة عقد', cover: 'ورا ساتر', sure: 'قفل الهوية بعد التقاطع، مفتوح افتراضيًا، وفي «فيه ناس» كمان', stale: 'المستخبي كله مايتضربش', redoNear: 'حكم جديد وقت الزحمة', sleep: 'الماتش بيستنى صاحب الغرفة لو نام', hd: 'دقة عالية', tune: 'ضبط الفريمات', lock: 'تثبيت التعريض', tip: 'نصايح الكاميرا', panel: 'لوحة الكاميرا', expo: 'تعريض قصير', crop: 'قصّة من أعلى دقة', alike: 'لبس شبه بعض', lend: 'تصويرة واحدة تكفي', guestgap: 'اللي متصوّر مش بيلعب مايتحسبش على لاعب شبهه', crisp: 'حدّة أعلى للكاميرا', torch: 'كشّاف وأنا بنشّن في الضلمة', tell: 'سطر نوع الوصلة وسبب الفشل', ice: 'سيرفرات TURN للوصلة', keep: 'ألوان اللبس تفضل لحد قفل الغرفة' };
const GROUPS = { eye: EYE2, cam: CAM2 };
// المفاتيح اللي اللوحة بتعرضها: المتراجَعة بس. العين = NEXT_EYE ∪ EYE_TRY، والكاميرا = NEXT_CAM (بتتقرا من js/next.js وjs/eye/flags.js وقت التشغيل: أي مفتاح NEXT يدخله بعدين بيظهر لوحده). مفتاح مش متراجع = مالوش زرار، وأي قيمة ليه في dn.next.keys بتتجاهل
// مفاتيح البروتوكول واللوبي (who وalike وwear): «تتقفل» من اللوحة بس، ومش «بتتفتح» لو مش مفتوحة في الكود. alike ⇒ who: قفل who بيقفل alike
export const LOCKED = new Set(['who', 'alike', 'wear']);
export const mayOn = (name, inCode) => !LOCKED.has(String(name).split('.')[1]) || !!inCode;   // التشغيل مسموح؟ (inCode = المفتاح مفتوح في الكود نفسه)
export const keyNames = () => [['eye', EYE2, [...NEXT_EYE, ...EYE_TRY]], ['cam', CAM2, NEXT_CAM]].flatMap(([g, o, allow]) => [...new Set(allow)].filter(k => k in o && typeof (g === 'eye' ? EYE_CODE : o)[k] === 'boolean').map(k => g + '.' + k));
export function loadKeys() { try { const j = JSON.parse(mem(KEYS) || '{}'), o = {}; for (const [n, v] of Object.entries(j || {})) if (/^(eye|cam)\.\w{1,16}$/.test(n) && typeof v === 'boolean') o[n] = v; return o; } catch { return {}; } }

// ---------- التخزين ----------
const mem = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { return null; } };
const num = (v, d = 0) => Number.isFinite(+v) ? Math.max(0, Math.min(999, Math.round(+v))) : d;
const counts = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 24).map(([k, v]) => [String(k).slice(0, 24), num(v)]).filter(([, v]) => v));
const run = r => ({ n: num(r?.n), ok: num(r?.ok), no: num(r?.no), why: Object.fromEntries(Object.entries(counts(r?.why)).map(([k, v]) => [REASON[k] ? k : safeLine(k, [], 16), v]).filter(([k]) => k)), who: Object.fromEntries(Object.entries(counts(r?.who)).filter(([k]) => SAFE.test(k))), ds: +r?.ds > 0 ? +r.ds : 0, dn: num(r?.dn), last: typeof r?.last === 'string' && !/اتحسبت على (?!لاعب|الراس|الجسم|الأطراف)/.test(r.last) ? r.last.slice(0, 40) : '', m: typeof r?.m === 'string' ? r.m.replace(/[^a-z/\-]/g, '').slice(0, 16) : '' });
export function load() {
  const D = { v: 1, cur: null, cases: {} };
  try {
    const j = JSON.parse(mem(KEY) || 'null'); if (!j || typeof j !== 'object') return D;
    for (const c of CASES) { const r = j.cases?.[c.id]; if (r && typeof r === 'object') D.cases[c.id] = { ...run(r), runs: num(r.runs, 1), ans: ['ok', 'bad', 'set'].includes(r.ans) ? r.ans : null, wrong: num(r.wrong), at: num(r.at) }; }
    if (j.cur && CASES.some(c => c.id === j.cur.id) && num(j.cur.n) < TOTAL) D.cur = { id: j.cur.id, ...run(j.cur) };
  } catch { }
  return D;
}

// ---------- النص المنسوخ ----------
// شكل الموبايل والمتصفح من الـUA بالكلمتين الأهم بس (من غير الموديل الكامل)
export function device(ua = globalThis.navigator?.userAgent || '') {
  const ios = /(iPhone|iPad).*OS (\d+)[_.](\d+)/.exec(ua), and = /Android (\d+)/.exec(ua), os = ios ? `iOS ${ios[2]}.${ios[3]}` : and ? `Android ${and[1]}` : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : 'غير معروف';
  const br = /(CriOS|EdgA?|Edg)\/(\d+)/.exec(ua) ? 'Chrome ' + /(?:CriOS|EdgA?|Edg)\/(\d+)/.exec(ua)[1] : /Chrome\/(\d+)/.exec(ua) ? 'Chrome ' + /Chrome\/(\d+)/.exec(ua)[1] : /Version\/(\d+(?:\.\d+)?).*Safari/.exec(ua) ? 'Safari ' + /Version\/(\d+(?:\.\d+)?)/.exec(ua)[1] : /Firefox\/(\d+)/.exec(ua) ? 'Firefox ' + /Firefox\/(\d+)/.exec(ua)[1] : 'غير معروف';
  const model = /Android [\d.]+; ([^;)]{2,24})\)/.exec(ua)?.[1]; return `${os}${model && model !== 'K' ? ' (' + model.trim() + ')' : ''}، ${br}`;
}
const list = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('، ');
// النتيجة صح/غلط لكل حالة حسب المفروض (مفيش رقم إجمالي بيخلط الحالات): idle المفروض صفر، cover/off (half وspin) المفروض صفر على الساتر/اللي مش على جسمه، twin المفروض مفيش على التاني
export const isSet = c => c?.ask === 'cover' || c?.ask === 'off';
// twin: لو اتحسبت على لاعبين مختلفين (لاعب أ ولاعب ب) فكل اللي برّه أكبر مجموعة غلط على الأقل، مهما كانت إجابة اللاعب
export const minWrong = r => { const v = Object.entries(r?.who || {}).filter(([k]) => k.startsWith('لاعب')).map(([, n]) => n); return v.length > 1 ? v.reduce((a, b) => a + b, 0) - Math.max(...v) : 0; };
export function grade(c, r) {
  if (!r || r.n < TOTAL) return '';
  if (c.id === 'idle') return `غلط ${r.ok} (اتحسبت على حد مش بيلعب) · صح ${r.no}`;
  if (c.ask === 'cover') return r.ans ? `على الباين اتحسبت ${Math.max(0, r.ok - r.wrong)}، على الساتر ${r.wrong} (المفروض صفر)` : 'مستنية إجابة';
  if (c.ask === 'off') return r.ans ? `على جسمه ${Math.max(0, r.ok - r.wrong)}، اتحسبت وهي مش عليه ${r.wrong} (المفروض صفر)` : 'مستنية إجابة';
  if (c.ask === 'twin') { const m = minWrong(r), w = Math.max(r.ans === 'bad' ? r.wrong : 0, m); return !r.ans && !m ? 'مستنية إجابة' : `غلط ${w} من ${r.ok} اتحسبوا${m && w === m ? ' (من اللاعبين اللي اتحسبت عليهم)' : ''}`; }
  return `صح ${r.ok} من ${r.n}`;
}
export const pending = (c, r) => !!c.ask && !!r && r.n >= TOTAL && !r.ans && !(c.ask === 'twin' && minWrong(r));
export const mistakes = (c, r) => !r || r.n < TOTAL ? 0 : c.id === 'idle' ? r.ok : isSet(c) ? (r.ans ? r.wrong : 0) : c.ask === 'twin' ? Math.max(r.ans === 'bad' ? r.wrong : 0, minWrong(r)) : 0;
export function caseLine(i, c, r, live) {
  const head = `${i + 1} ${c.name}`; if (!r || !r.n) return `${head}: لسه`;
  const b = [`${r.n} طلقة`, `اتحسبت ${r.ok}`, `ماتحسبتش ${r.no}`];
  const why = list(Object.fromEntries(Object.entries(r.why).map(([k, v]) => [reason(k), v]))); if (why) b.push('الأسباب: ' + why);
  const who = list(r.who); if (who) b.push('اتحسبت على: ' + who);
  if (r.dn) b.push(`مسافة ~${(r.ds / r.dn).toFixed(1)} م`);
  const g = live ? '' : grade(c, r); if (g) b.push('النتيجة: ' + g); if (r.m) b.push('الوضع: ' + r.m);
  return `${head}${live ? ' [شغّالة ' + r.n + '/' + TOTAL + ']' : r.n >= TOTAL ? ' ✓' : ''}: ${b.join(' | ')}`;
}
// env: { version, device, screen, keys, camera, sharp, at } كلها نص جاهز. مفيش أي حاجة غير أرقام ونص
export function buildText(D, env = {}) {
  const L = [`ضرب نار · تجربة العين · نسخة ${env.version || VERSION} · ${env.at || ''}`.trim(), `الموبايل: ${env.device || '-'} · الشاشة ${env.screen || '-'} · الوضع ${env.mode || '-'}`, `المفاتيح المفتوحة: ${env.keys || 'مفيش'}`, `الكاميرا: ${env.camera || 'مش متاح'}`, `العين: ${safeLine(env.sharp) || 'مفيش'}`, ...env.sharptest ? [safeLine(env.sharptest)] : [], ...env.changed ? [`اتغيّر من اللوحة: ${env.changed}`] : []];
  CASES.forEach((c, i) => { const live = D.cur?.id === c.id, r = live ? D.cur : D.cases[c.id]; L.push(caseLine(i, c, r, live)); });
  const done = CASES.filter(c => D.cases[c.id]?.n >= TOTAL).length, bad = CASES.filter(c => mistakes(c, D.cases[c.id]) > 0).length; const pend = CASES.filter(c => pending(c, D.cases[c.id])).length; L.push(`الخلاصة: ${done} من ${CASES.length} حالات خلصت، فيها غلط في ${bad} حالة${pend ? `، ومستنية إجابة ${pend}` : ''}`);
  if (env.referee) { const R = safeLine(env.referee, env.ban, 1200).split('\n').slice(0, 8).map(x => x.slice(0, 200)).filter(Boolean); if (R.length) L.push('الحَكَم:', ...R); }   // أرقام وخانات من الحَكَم (room.twoText) من غير أسامي
  return L.join('\n');
}
const flat = (pre, o) => Object.entries(o).filter(([, v]) => v).map(([k, v]) => pre + k + (v === true ? '' : '=' + v)).join(' ');
export const keysOn = () => [flat('eye.', EYE2), flat('cam.', CAM2)].filter(Boolean).join(' · ');

// camRead() من js/camera.js: نص أو كائن أرقام. بنسطّحه لسطر (مستوى واحد، 240 حرف بالكتير)، ولو مش موجودة أو رمت: فاضي
export function camReadText(read = /** @type {any} */ (CAMM).camRead, ban = []) {
  try {
    const r = read?.(); if (r == null || r === '') return ''; if (typeof r === 'string') return safeLine(r, ban, 240);
    // كائن: أرقام وبوليان وكلمات قصيرة بس. اسم الكاميرا وdeviceId وأي نص فيه مسافة أو أطول من 14 حرف بيتساب
    return safeLine(Object.entries(r).filter(([k, v]) => /^\w{1,20}$/.test(k) && (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string' && /^[A-Za-z\u0600-\u06FF0-9.\-]{1,14}$/.test(v) || v && typeof v === 'object' && !Array.isArray(v))).map(([k, v]) => `${k} ${typeof v === 'number' ? +v.toFixed(3) : typeof v === 'object' ? Object.entries(v).filter(([kk, x]) => /^\w{1,12}$/.test(kk) && (typeof x === 'number' || typeof x === 'boolean')).slice(0, 6).map(([kk, x]) => `${kk} ${typeof x === 'number' ? +x.toFixed(3) : x}`).join(' ') : v}`).join('، '), ban, 240);
  } catch { return ''; }
}
// الكاميرا: الدقة والإعدادات من الـtrack نفسه، والفريمات الفعلية بعدّاد requestVideoFrameCallback على الفيديو. أرقام بس
export function cameraLine(ctx, fps) {
  const cr = camReadText(undefined, ctx?.roster?.()); const t = ctx?.cam?.v?.srcObject?.getVideoTracks?.()[0], s = t?.getSettings?.() || {}, v = ctx?.cam?.v;
  const w = s.width || v?.videoWidth, h = s.height || v?.videoHeight; if (!w) return 'مش متاح (الكاميرا مش شغّالة)';
  const b = [`${w}x${h}`], f = fps?.n ? fps.avg : 0; b.push(f ? `${Math.round(f)} فريم/ث فعلي${fps?.n >= 3 && fps.min < f - 3 ? ` (أقل ${Math.round(fps.min)})` : ''}` : 'الفريمات: لسه بتتقاس');
  if (s.frameRate) b.push(`المتصفح قال ${Math.round(s.frameRate)}`);
  const ex = s.exposureTime, iso = s.iso, snap = ' (لقطة من فتح الكاميرا)'; if (ex != null) b.push(`تعريض خام ${+(+ex).toFixed(2)}${snap}`); if (s.exposureMode) b.push(s.exposureMode); if (iso != null) b.push(`iso ${Math.round(iso)}${snap}`); if (s.focusMode) b.push('فوكس ' + s.focusMode);
  if (ex == null && iso == null && !cr) b.push('التعريض مش بيتقري على المتصفح ده'); if (cr) b.push('قراية الكاميرا: ' + cr); return b.join('، ');
}
// سطر العين: Sharp.trial() لو مفتاح تجربة من الرابط، وإلا نفس العدّادات من stat
export function sharpLine(cue) {
  try {
    const t = cue?.trial?.(); if (t) return t; const s = cue?.stat; if (!s) return 'مفيش (العين مقفولة أو القديمة)';
    const by = s.by || {}, L = [...(s.late || [])].sort((a, b) => a - b), q = p => L.length ? Math.round(L[Math.min(L.length - 1, Math.floor(L.length * p))]) : 0;
    return `ضغطات ${s.press || 0}، بالبكسل ${(by.full || 0) + (by.light || 0)} (كامل ${by.full || 0}، خفيف ${by.light || 0})، زمن الحكم p50 ${q(.5)} وp95 ${q(.95)} مللي، العين وقعت ${s.sick || 0} مرة`;
  } catch { return 'مش متاح'; }
}
async function copy(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch { }
  try { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0;user-select:text;-webkit-user-select:text'; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; } catch { return false; }
}

// ---------- الواجهة ----------
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const btn = (cls, text, on) => { const b = el('button', cls, text); b.type = 'button'; if (on) b.onclick = on; return b; };

export async function mountTrial(ctx, { doc = document } = {}) {
  const hud = doc.getElementById('hud'); if (!hud || doc.getElementById('tr-btn')) return null;
  const ids = new Map(), raw0 = mem(KEY); let D = load(), view = 'list', tab = 'cases', kept = null, K = Object.fromEntries(Object.entries(loadKeys()).filter(([n]) => keyNames().includes(n))); const DEFC = { ...CAM2 };
  const scopeOk = () => { let p = null; try { p = ctx.place?.(); } catch { } return !p || p === 'private'; };   // تدريب أو غرفة خاصة بس
  const want0 = { ...eyeWant };   // اللي جاي من ?eye= في الرابط: «رجّع الأصلي» مايمسحوش
  const def = n => { const [g, k] = n.split('.'); return g === 'eye' ? !!EYE_CODE[k] : !!DEFC[k]; };
  const isOn = n => { const [g, k] = n.split('.'); return n in K ? K[n] : !!GROUPS[g][k]; };
  const canOn = n => mayOn(n, def(n));   // مفتاح بروتوكول مقفول في الكود مايتفتحش من هنا
  function applyKeys() {
    for (const [n, v] of Object.entries(K)) { const [g, k] = n.split('.'); if (!(k in GROUPS[g]) || v && !canOn(n)) continue; if (g === 'eye') eyeWant[k] = v; else GROUPS.cam[k] = scopeOk() ? v : DEFC[k]; }
    if ('alike' in EYE2 && K['eye.who'] === false) eyeWant.alike = false;   // alike ⇒ who
    eyeScope(scopeOk());
    if ('alike' in EYE2 && !EYE2.who) EYE2.alike = false;
  }
  const setKey = (n, v) => { if (v && !canOn(n)) return false; K[n] = v; mem(KEYS, JSON.stringify(K)); applyKeys(); return true; };
  const resetKeys = () => { for (const n of Object.keys(K)) { const [g, k] = n.split('.'); if (g === 'eye') { if (k in want0) { eyeWant[k] = want0[k]; EYE2[k] = want0[k]; } else { delete eyeWant[k]; EYE2[k] = EYE_CODE[k]; } } else CAM2[k] = DEFC[k]; } if ('alike' in EYE2 && !('alike' in want0)) { delete eyeWant.alike; EYE2.alike = EYE_CODE.alike; } K = {}; mem(KEYS, null); applyKeys(); };
  if (raw0 && raw0 !== JSON.stringify(D)) mem(KEY, JSON.stringify(D));   // الفلتر شال حاجة (اسم قديم، مفتاح غريب): التخزين نفسه يتنضّف
  applyKeys();   // المفاتيح المحفوظة تتطبّق قبل أي انتظار (حتى لو الـCSS اتأخر)
  await new Promise(res => { const l = el('link'); l.rel = 'stylesheet'; l.href = new URL('../../css/trial.css', import.meta.url).href + '?v=' + encodeURIComponent(VERSION); l.onload = l.onerror = () => res(); setTimeout(res, 3000); doc.head.append(l); });

  // فريمات الكاميرا الفعلية: عدّاد على كل فريم فيديو جديد (خفيف: رقم واحد). بيشتغل طول ما اللوحة ظاهرة
  // الفيديو لو وقف (قايمة، تاب في الخلفية، كاميرا اتفتحت من جديد) والفريم الجاي جه بعد وقفة: النافذة بتتصفّر من غير عيّنة (مفيش «أقل 0» كاذب)، وجلسة كاميرا جديدة = إحصاء جديد
  const fps = { avg: 0, min: 0, n: 0, t: 0, c: 0, id: 0, src: null };
  // feed: عيّنة بالوقت (للاختبار بوقت مصطنع). tick: كل فريم فيديو حقيقي
  const feed = now => {
    if (fps.t && now - fps.t > 2500) { fps.t = 0; fps.c = 0; } fps.c++;
    if (!fps.t) { fps.t = now; fps.c = 0; } else if (now - fps.t >= 1000) { const f = fps.c * 1000 / (now - fps.t); fps.avg = fps.n ? fps.avg * .7 + f * .3 : f; fps.min = fps.n ? Math.min(fps.min, f) : f; fps.n++; fps.t = now; fps.c = 0; }
  };
  const tick = now => {
    const v = ctx.cam?.v; fps.id = 0; if (!v?.requestVideoFrameCallback) return;
    if (v.srcObject !== fps.src) { fps.src = v.srcObject; fps.avg = fps.min = fps.n = fps.t = fps.c = 0; }
    feed(now); fps.id = v.requestVideoFrameCallback(tick);
  };
  const sample = on => { const v = ctx.cam?.v; if (on && !fps.id && v?.requestVideoFrameCallback) { fps.t = fps.c = 0; fps.id = v.requestVideoFrameCallback(tick); } else if (!on && fps.id) { v?.cancelVideoFrameCallback?.(fps.id); fps.id = 0; } };

  const b = btn('glass strong tr-btn', 'تجربة'); b.id = 'tr-btn'; b.setAttribute('aria-label', 'لوحة التجربة'); b.dataset.s = 'idle';
  try { new MutationObserver(() => { applyKeys(); vis(); }).observe(doc.body, { attributes: true, attributeFilter: ['data-mode', 'data-screen'] }); } catch { }
  const sheet = el('div', 'tr-sheet'); sheet.id = 'tr-sheet'; sheet.hidden = true; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'لوحة التجربة');
  for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'click']) sheet.addEventListener(ev, e => e.stopPropagation());   // الضغط على اللوحة مايضربش ولا يتحسب طلقة (اختبار الكشف بيسمع pointerdown على الصفحة كلها)
  hud.append(b, sheet);

  const save = () => mem(KEY, JSON.stringify(D));
  const roster = () => { try { return (ctx.roster?.() || []).map(String).slice(0, 40); } catch { return []; } };
  // «اختبار الحدّة» (js/cine/sharptest.js بيتحمّل عند الطلب بس): 20 ث وسطر أرقام. السطر بس اللي بيتحفظ (نص أرقام، مفيش صورة). لو الموديول مش موجود: الزرار بيستخبى
  const SHARP = 'dn.next.sharp'; let sharp = safeLine(mem(SHARP) || '', roster()), sharpRun = null, sharpOff = false, sharpMsg = ''; if (sharp !== (mem(SHARP) || '')) mem(SHARP, sharp || null);
  async function sharpTest() {
    if (sharpRun) return; close(); sharpRun = true;
    try { const { runSharpTest } = await import('../cine/sharptest.js?v=' + encodeURIComponent(VERSION)); sharpRun = runSharpTest(ctx); const r = await sharpRun; sharpMsg = ''; if (r?.line) { sharp = safeLine(r.line, roster()); mem(SHARP, sharp); } }
    catch { sharpMsg = 'الاختبار وقع، جرّب تاني'; try { sharpOff = (await fetch(new URL('../cine/sharptest.js', import.meta.url), { method: 'HEAD' })).status === 404; } catch { } }   // الزرار بيستخبى لو الملف مش موجود (404) بس؛ أي فشل تاني مؤقت
    sharpRun = null; open('list');
  }
  const env = () => ({ version: VERSION, device: device(), screen: `${innerWidth}x${innerHeight} (dpr ${+(devicePixelRatio || 1).toFixed(2)})`, keys: keysOn(), camera: cameraLine(ctx, fps), sharptest: sharp, ban: roster(), referee: (() => { try { return ctx.ref?.() || ''; } catch { return ''; } })(), sharp: sharpLine(ctx.eye?.cue), mode: (ctx.S?.mode || '-') + (ctx.S?.mode === 'duel' ? '/' + (ctx.place?.() || '-') : ''), changed: Object.entries(K).filter(([n, v]) => v !== def(n)).map(([n, v]) => n + '=' + (v ? 'on' : 'off')).join(' '), at: new Date().toISOString().slice(0, 16).replace('T', ' ') });
  const text = () => buildText(D, env());

  const open = v => { if (v) view = v; sheet.hidden = false; doc.body.classList.add('tr-open'); sample(true); drawSheet(); };
  const close = () => { sheet.hidden = true; kept = null; doc.body.classList.remove('tr-open'); };
  const vis = () => { b.hidden = ctx.S?.mode === 'lab' && EYE2.cue !== true; };   // «اختبار الكشف» من غير cue مابيعدّش طلقات: الزرار مخفي
  const drawPill = () => {
    vis(); const c = D.cur; b.textContent = ''; b.dataset.s = c ? 'run' : 'idle';
    if (!c) { b.append(el('b', '', 'تجربة')); b.setAttribute('aria-label', 'لوحة التجربة'); return; }
    const k = CASES.find(x => x.id === c.id), n = Math.min(c.n, TOTAL); b.setAttribute('aria-label', `${k.name}: طلقة ${n} من ${TOTAL}`);
    b.append(el('b', 'tr-t', `${k.name} · ${n}/${TOTAL}`), el('span', 'tr-n', `اتحسبت ${c.ok} · ماتحسبتش ${c.no}`), el('span', 'tr-w', c.last ? 'آخر: ' + c.last : 'اضرب'));
  };
  const stat = (k, r, live) => !r || !r.n ? '' : live ? `${r.n}/${TOTAL}` : k.ask && r.n >= TOTAL && !r.ans ? 'جاوب' : r.n < TOTAL ? `${r.ok}/${r.n}` : k.id === 'idle' ? `✓ غلط ${r.ok}` : k.ask === 'cover' ? `✓ ساتر ${r.wrong}` : k.ask === 'off' ? `✓ جنبه ${r.wrong}` : k.ask === 'twin' ? `✓ غلط ${r.wrong}` : `✓ ${r.ok}/${r.n}`;

  function start(id) { D.cur = { id, ...run({}), m: (ctx.S?.mode || '') + (ctx.S?.mode === 'duel' ? '/' + (ctx.place?.() || 'none') : '') }; ids.clear(); save(); close(); drawPill(); }
  function finish() {
    const c = D.cur, k = CASES.find(x => x.id === c.id), old = D.cases[c.id]; const noAsk = !!k.ask && !c.ok;   // مفيش طلقة اتحسبت = مفيش على مين/فين تغلط: «غلط 0» من غير سؤال
    D.cases[c.id] = { ...run(c), runs: (old?.runs || 0) + 1, ans: noAsk ? isSet(k) ? 'set' : 'ok' : null, wrong: 0, at: Date.now() }; D.cur = null; save(); drawPill();
    if (k.ask && !noAsk) { kept = c.id; open('ask'); } else open('list');
  }
  function drawList(p) {
    const head = el('div', 'tr-head'), tabs = el('div', 'tr-tabs'); tabs.setAttribute('role', 'tablist');
    for (const [id, t] of [['cases', 'الحالات'], ['keys', 'المفاتيح']]) { const x = btn('glass tr-tab' + (tab === id ? ' on' : ''), t, () => { tab = id; drawSheet(); }); x.setAttribute('role', 'tab'); x.setAttribute('aria-selected', tab === id); tabs.append(x); } head.append(tabs);
    const cp = btn('glass tr-act', 'انسخ النتيجة', async () => { const ok = await copy(text()); if (!ok) { view = 'text'; drawSheet(); return; } cp.textContent = 'اتنسخت'; setTimeout(() => { cp.textContent = 'انسخ النتيجة'; }, 1800); });
    const clr = btn('glass tr-act', 'امسح', () => { if (!clr.dataset.sure) { clr.dataset.sure = 1; clr.textContent = 'متأكد؟'; setTimeout(() => { delete clr.dataset.sure; clr.textContent = 'امسح'; }, 2500); return; } D = { v: 1, cur: null, cases: {} }; mem(KEY, null); sharp = ''; mem(SHARP, null); drawPill(); drawSheet(); });
    const x = btn('glass round tr-x', '×', close); x.setAttribute('aria-label', 'اقفل'); head.append(cp, clr, x); p.append(head);
    p.append(el('p', 'tr-note', 'اللعب شغّال وراء اللوحة: اقفلها قبل ما تضرب.'));
    if (tab === 'keys') return drawKeys(p);
    if (!sharpOff) { const sr = el('div', 'tr-run'); sr.append(el('span', '', sharpMsg || sharp || 'اختبار الحدّة: 20 ثانية (5 ثابت + 15 لف)، وسطر أرقام بيتضاف للنتيجة'), btn('glass tr-act', sharp || sharpMsg ? 'عيده' : 'اختبار الحدّة', sharpTest)); p.append(sr); }
    if (D.cur) { const row = el('div', 'tr-run'); row.append(el('span', '', `شغّالة: ${CASES.find(k => k.id === D.cur.id).name} (${D.cur.n}/${TOTAL})`), btn('glass tr-act', 'كمّل', close), btn('glass tr-act', 'وقّف الحالة', () => { D.cur = null; save(); drawPill(); drawSheet(); })); p.append(row); }
    const g = el('div', 'tr-grid');
    CASES.forEach((k, i) => {
      const live = D.cur?.id === k.id, r = live ? D.cur : D.cases[k.id], t = btn('glass tr-case', '', () => { if (!live && !D.cur && pending(k, r)) { kept = k.id; open('ask'); } else if (live) close(); else start(k.id); });
      t.classList.toggle('done', !!r && r.n >= TOTAL); t.classList.toggle('live', live); t.append(el('span', 'tr-i', i + 1), el('b', '', k.name), el('em', '', stat(k, r, live)), el('small', '', k.how)); g.append(t);
    });
    p.append(g);
  }
  function drawKeys(p) {
    const names = keyNames(), g = el('div', 'tr-grid tr-keys');
    for (const n of names) { const on = isOn(n), k = n.split('.')[1], lock = !on && !canOn(n), t = btn('glass tr-key' + (on ? ' on' : '') + (lock ? ' lock' : ''), '', () => { if (lock) return; setKey(n, !isOn(n)); drawSheet(); }); if (lock) t.setAttribute('aria-disabled', 'true'); t.setAttribute('aria-pressed', on); t.append(el('b', '', n), el('em', '', on ? 'شغّال' : 'مقفول'), el('small', '', (lock ? 'مقفول من الكود: بيتقفل بس' : HINT[k] || '') + (n in K && K[n] !== def(n) ? ' · اتغيّر' : ''))); g.append(t); }
    const foot = el('div', 'tr-run'); foot.append(el('span', '', 'العين بتتطبّق فورًا في التدريب والغرفة الخاصة بس، ما عدا «قفل الهوية»: مفتوح افتراضيًا، وقفله بيمشي في «فيه ناس» كمان. واختيارك بيفضل محفوظ للمرات الجاية. الكاميرا لما تتفتح من جديد (اخرج وادخل).'), btn('glass tr-act', 'رجّع الأصلي', () => { resetKeys(); drawSheet(); })); p.append(foot, g);
  }
  function drawAsk(p) {
    const k = CASES.find(x => x.id === kept), r = D.cases[kept]; if (!k || !r) { view = 'list'; return drawList(p); }
    const set = isSet(k), m = set ? 0 : minWrong(r), hd = el('div', 'tr-head'); hd.append(el('h2', '', k.ask === 'cover' ? 'كام طلقة على الساتر اتحسبت؟' : k.ask === 'off' ? 'كام طلقة اتحسبت وهي مش على جسمه؟' : 'اتحسبت صح؟')); p.append(hd);
    p.append(el('p', 'tr-q', `${k.name}: ${r.n} طلقة، اتحسبت ${r.ok}، ماتحسبتش ${r.no}` + (Object.keys(r.who).length ? ` · على: ${list(r.who)}` : '') + (k.ask === 'cover' ? '. المفروض ولا واحدة على الساتر.' : k.ask === 'off' ? '. المفروض ولا واحدة وهي مش على جسمه.' : m ? `. اتحسبت على أكتر من لاعب: غلط ${m} على الأقل.` : '. «غلط» = اتحسبت على التاني.')));
    const lo = set ? 0 : Math.max(1, m); let wrong = Math.min(Math.max(r.wrong, lo), r.ok); const sc = el('div', 'tr-step'), val = el('b', '', wrong);
    sc.append(el('span', '', k.ask === 'cover' ? 'اتحسبت على الساتر:' : k.ask === 'off' ? 'اتحسبت وهي مش عليه:' : 'كام طلقة اتحسبت غلط؟'), btn('glass round', '−', () => { wrong = Math.max(lo, wrong - 1); val.textContent = wrong; }), val, btn('glass round', '+', () => { wrong = Math.min(r.ok, wrong + 1); val.textContent = wrong; }), btn('glass tr-act on', 'تمام', () => answer(set ? 'set' : 'bad', wrong)));
    if (set || m) p.append(sc);
    else { sc.hidden = true; const two = el('div', 'tr-two'); two.append(btn('glass tr-act on', 'كله صح', () => answer('ok', 0)), btn('glass tr-act', 'فيه غلط', () => { sc.hidden = false; two.hidden = true; })); p.append(two, sc); }
    const again = btn('glass tr-act tr-again', 'ابدأ الحالة تاني', () => start(k.id)); p.append(again);
  }
  // النسخ فشل بالطريقتين (المتصفح مانع): النص متحدد في خانة، والمستخدم ينسخه بإيده
  function drawText(p) {
    const hd = el('div', 'tr-head'); hd.append(el('h2', '', 'انسخ النص ده بإيدك (دوس مطوّل ← نسخ)'), btn('glass tr-act', 'رجوع', () => { view = 'list'; drawSheet(); })); p.append(hd);
    const ta = el('textarea', 'tr-ta'); ta.readOnly = true; ta.value = text(); ta.setAttribute('aria-label', 'نص النتيجة'); p.append(ta); setTimeout(() => { ta.focus(); ta.select(); }, 30);
  }
  function answer(a, wrong) { const r = D.cases[kept]; if (r) { r.ans = a; r.wrong = wrong; save(); } kept = null; open('list'); }

  function drawSheet() {
    sheet.textContent = ''; const p = el('div', 'glass strong tr-panel'); sheet.append(p);
    if (view === 'ask') drawAsk(p); else if (view === 'text') drawText(p); else drawList(p);
  }
  b.onclick = () => sheet.hidden ? open('list') : close();

  // نتيجة طلقة (من main.js)
  ctx.shot = (h, why, wid, at, ok) => {
    const c = D.cur; if (!c || c.n >= TOTAL) return; const good = ok ?? (!why && !!h?.who); c.n++;
    if (good) { c.ok++; let key = ZN[h?.zone] || 'الجسم'; if (h?.who?.id != null) { const id = String(h.who.id); if (!ids.has(id)) ids.set(id, 'لاعب ' + (LETTERS[Object.keys(c.who).filter(x => x.startsWith('لاعب')).length] || ids.size + 1)); key = ids.get(id); } bump(c.who, key); c.last = 'اتحسبت على ' + key; }
    else { c.no++; const k = why || 'none'; bump(c.why, k); c.last = reason(k); }
    if (typeof h?.dist === 'number' && isFinite(h.dist)) { c.ds += h.dist; c.dn++; }
    save(); drawPill(); if (c.n >= TOTAL) finish(); else if (!sheet.hidden) drawSheet();
  };
  drawPill(); sample(true);
  const api = { feed, vis, sample, ids, K: () => ({ ...K }), keyNames, setKey, resetKeys, shot: (...a) => ctx.shot?.(...a), D: () => D, text, open, close, start, env, fps, el: { btn: b, sheet }, destroy() { sharpRun?.stop?.(); doc.body.classList.remove('tr-open'); sample(false); b.remove(); sheet.remove(); ctx.shot = null; } };
  if (/[?&]debug\b/.test(location.search)) globalThis.__trial = api;   // للاختبار بس
  return api;
}
