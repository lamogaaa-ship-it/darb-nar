// اللي بيوصل للاعب من صاحب الغرفة: شكل كل رسالة قبل ما حد يفتحها (net.js apply والشاشات). دوال صافية من غير DOM ولا شبكة.
// صاحب غرفة بنسخة معدّلة أو معطوبة مايقدرش يوقّع حد: رسالة ناقصة أو بنوع غلط بتتشال وبتتعدّ، والباقي بيكمّل.
// بنفحص الحقول اللي الشاشات بتفتحها بس (الإجباري)، والباقي بيعدّي زي ما هو، عشان حقل جديد مايتكسرش بنسخة أحدث (نفس PROTO).
import { isNum, plain } from './limits.js';

const str = (v, n = 64) => typeof v === 'string' && v.length <= n;
const id = v => typeof v === 'string' && v.length > 0 && v.length <= 16;
const num = isNum, bool = v => typeof v === 'boolean', arr = Array.isArray;   // num = محدود بس (Infinity وNaN مرفوضين). السقف بالاسم للحقول اللي ليها سقف معروف (sec وms تحت)، مفيش حد عام: أرقام حقيقية (dev، أوقات، k) بتعدّي مليون
const opt = f => v => v === undefined || v === null || f(v);
const obj = v => !!v && typeof v === 'object' && !arr(v);
const rows = (f, max = 16) => v => arr(v) && v.length <= max && v.every(f);
const shape = spec => m => obj(m) && Object.keys(spec).every(k => spec[k](m[k]));
const int = (lo, hi) => v => Number.isInteger(v) && v >= lo && v <= hi;
const ms = v => isNum(v) && v >= 0 && v <= 3600000, sec = v => isNum(v) && v >= 0 && v <= 3600;   // المدد: مللي أو ثواني لحد ساعة (المؤقّتات والعدّاد على الشاشة)

// لاعب في القايمة (view): الحقول اللي بتتعرض وبتتحسب
const player = shape({ id, name: str, hp: num, kills: num, deaths: num, alive: bool, team: int(0, 1), sh: opt(num), slot: opt(int(0, 99)), kit: opt(obj), gun: opt(v => str(v, 16)), ready: opt(bool), away: opt(bool), mark: opt(v => str(v, 8)), rec: opt(bool), st: opt(obj), shield: opt(ms) });
const players = rows(player, 12);
const one = list => v => typeof v === 'string' && list.includes(v);
const room = { mid: opt(int(0, 1e6)), mode: opt(one(['ffa', 'teams'])), duel: opt(bool), place: opt(one(['private', 'public'])), rules: opt(obj) };
const state = { ...room, players };

// الأنواع اللي جاية من صاحب الغرفة. نوع مش هنا (حقل جديد في نسخة أحدث) بيعدّي زي ما هو
export const FROM_HOST = {
  lobby: shape({ ...state, phase: opt(one(['lobby', 'play'])), cams: opt(rows(obj, 4)) }), sync: shape({ ...state, phase: one(['lobby', 'play']), wait: opt(ms), len: opt(sec), goal: opt(num), cams: opt(rows(obj, 4)) }),
  start: shape({ ...state, wait: ms, len: sec, goal: num }), end: shape({ ...state, abort: opt(v => str(v, 12)) }),
  hp: shape({ id, hp: num, sh: opt(num), from: opt(id), dmg: opt(num), sdmg: opt(num), zone: opt(str), part: opt(str), w: opt(str), heal: opt(bool), pop: opt(bool) }),
  kill: shape({ from: id, to: id, kills: num, streak: opt(num), wait: opt(ms), w: opt(str), zone: opt(str), part: opt(str), dist: opt(num), medals: opt(rows(v => str(v, 16), 8)), hits: opt(arr) }),
  spawn: shape({ id, hp: opt(num), sh: opt(num), shield: opt(ms), kit: opt(obj) }), revived: shape({ id, by: id, hp: num, sh: num, shield: ms }),
  away: shape({ id, on: bool, shield: opt(ms) }), left: shape({ id }), sig: shape({ of: id, by: id, sig: obj }), kit: shape({ id, kit: obj }), ready: shape({ id, on: bool }), gun: shape({ id, w: str }), rec: shape({ id, on: bool }),
  smoke: shape({ id, ms }), flash: shape({ id, from: opt(id), power: num, ms }), near: shape({ id, target: id, miss: num, side: num, hd: opt(num) }), seen: shape({ id, n: num, lock: opt(num) }),
  sway: shape({ l: rows(r => arr(r) && r.length === 6 && r.every((v, i) => i === 1 ? v === null || num(v) : num(v)), 12) }), radar: shape({ l: rows(r => arr(r) && r.length === 2 && id(r[0]) && num(r[1]), 12) }),
  mark: shape({ id, hd: num, kind: str }), streak: shape({ id, kind: str, ms: opt(ms), target: opt(id) }), arm: shape({ id, kind: str, on: bool }), toss: shape({ id, kind: str, hd: opt(num), d: opt(num) }),
  boom: shape({ id, kind: str, ids: rows(id, 12), hd: opt(num), d: opt(num) }), shot: shape({ id, w: str, hd: opt(num) }),
  open: shape({ id: v => str(v, 8), by: id, on: bool, ms: opt(ms), why: opt(str) }), taken: shape({ id: v => str(v, 8), by: id, what: str }),
  drop: shape({ id: v => str(v, 8) }), beam: shape({ slot: num, id }),
  // KEEP_SIG: مين بيصوّر مين دلوقتي، ومين غيّر لبسه
  scanning: shape({ by: id, of: id, on: bool }), sigdrop: shape({ of: id }),
  // PROTO 7 (js/rules/two.js): مين شايفني [slot, el, az|null, d, a 0..2, ms]، رفض 'see'/'mem' للضارب، وألوان الضيف. حَكَم 6 مابيبعتهمش
  nope: shape({ k: opt(num), target: opt(id), why: v => str(v, 8), lock: opt(v => str(v, 4)) }), guest: shape({ by: id, g: int(0, 3), pal: opt(obj) }),
};
// أنواع بتتولّد عندنا بس (الوصلة قطعت، رجعت، الغرفة اتقفلت، مستنيين صاحب الغرفة، صحيت من النوم): ماينفعش تيجي من الشبكة
export const LOCAL = ['lost', 'cut', 'again', 'wait', 'hold'];
// true لو الرسالة تعدّي. غير كده بتتشال
export const MAX_HOST_MSG = 24000;   // start مع 8 لاعبين وإحصائياتهم أكبر من حد رسايل اللاعبين، بس مش أكتر من ده
const small = m => { try { return JSON.stringify(m).length <= MAX_HOST_MSG; } catch { return false; } };
export const heardOk = m => !!m && typeof m === 'object' && !arr(m) && typeof m.t === 'string' && m.t.length <= 12 && !LOCAL.includes(m.t) && plain(m) && small(m) && (!Object.hasOwn(FROM_HOST, m.t) || FROM_HOST[m.t](m));
// أول رد من صاحب الغرفة: معرّفي ومفتاحي. باظ = الدخول فشل برسالة، مش لاعب بمعرّف غريب
export const welcomeOk = m => !!m && id(m.id) && (m.key === undefined || typeof m.key === 'string' && m.key.length <= 32);
