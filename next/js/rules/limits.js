// حدود أي حاجة جاية من لاعب: نوعها ومداها وطولها. دوال صافية من غير DOM ولا شبكة.
export const isNum = v => typeof v === 'number' && Number.isFinite(v);
export const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
// رقم داخل مدى. لو مش رقم: القيمة الافتراضية (null لو عايز تعرف إنه باظ)
export const num = (v, lo, hi, d = null) => isNum(v) ? clamp(v, lo, hi) : d;
export const int = (v, lo, hi, d = null) => isNum(v) ? clamp(Math.trunc(v), lo, hi) : d;
export const text = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
// اسم لاعب. الدالة دي لوحدها اللي بتقصّ: خانة الكتابة والشبكة والحَكَم.
// 16 حرف زي ما العين بتعدّهم (الإيموجي المركّب حرف واحد ومابيتقصّش من النص)، و128 بايت بالكتير، من غير سطور ولا حروف مخفية بتقلب اتجاه الكلام
export const NAME_MAX = 16, NAME_BYTES = 128, NAME_UNITS = 64;   // NAME_UNITS: حد str(v, 64) في guest.js عند الضيف. 128 بايت ممكن توصل 68 code unit بتشكيل مكرر، فاللوبي كله كان بيتشال
const HIDDEN = /[\p{Cc}\p{Zl}\p{Zp}\p{Cs}\u061c\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/gu;
const GLYPH = /\p{Regional_Indicator}{2}|.(?:[\p{M}\u{1f3fb}-\u{1f3ff}\u{e0020}-\u{e007f}]|\u200d.)*/gsu;   // بديل Segmenter للمتصفحات القديمة: العلم حرفين، والإيموجي بلونه وتشكيله ووصلاته
const bytes = s => { let n = 0; for (const c of s) { const k = c.codePointAt(0); n += k < 128 ? 1 : k < 2048 ? 2 : k < 65536 ? 3 : 4; } return n; };
// حرف بيتشاف فعلًا: مش مسافة ولا وصلة ولا تشكيل لوحده ولا حشو فاضي (U+3164، U+2800)
const SEEN = /[^\p{Z}\p{C}\p{M}\p{Default_Ignorable_Code_Point}\u2800]/u;
export const glyphs = (s, seg = globalThis.Intl?.Segmenter) => seg ? Array.from(new seg('ar', { granularity: 'grapheme' }).segment(s), x => x.segment) : s.match(GLYPH) || [];
export function nameOf(v, seg) {
  let out = '', n = 0, left = NAME_BYTES;
  for (const c of glyphs(text(v, 400).replace(HIDDEN, ' ').replace(/\s+/g, ' ').trim(), seg)) { const b = bytes(c); if (b > 32) continue; if (n === NAME_MAX || b > left || out.length + c.length > NAME_UNITS) break; out += c; n++; left -= b; }   // حرف واحد أكبر من 32 بايت (تشكيل فوق بعضه) بيتشال
  out = out.replace(/^[\p{M}\u{1f3fb}-\u{1f3ff}]+/u, '');   // تشكيل يتيم في أول الاسم (بعد القص أو من الأصل)
  return SEEN.test(out) ? out.trim() : '';   // اسم مابيبانش = من غير اسم
}
export const oneOf = (v, list, d = null) => typeof v === 'string' && list.includes(v) ? v : d;
export const flag = v => v === true ? true : v === false ? false : null;
// اتجاه البوصلة 0..360 أو null
export const heading = v => isNum(v) ? Math.round((((v % 360) + 360) % 360) * 10) / 10 : null;
// قايمة معرّفات: نصوص قصيرة من غير تكرار، والمقبول بس
export const idList = (v, max, ok = () => true) => {
  if (!Array.isArray(v)) return [];
  const out = new Set();
  for (const x of v.slice(0, max * 4)) { if (typeof x === 'string' && x.length <= 16 && ok(x)) out.add(x); if (out.size >= max) break; }
  return [...out];
};
// نافذة منزلقة: أقصى max رسالة في per مللي لكل مفتاح. state كائن عادي بيتحفظ مع اللاعب.
export function allow(state, key, now, max, per = 1000) {
  const a = state[key] || (state[key] = []);
  if (a.length && now < a[a.length - 1]) a.length = 0;           // الساعة رجعت لورا
  while (a.length && now - a[0] >= per) a.shift();
  if (a.length >= max) return false;
  a.push(now); return true;
}
// شكل الرسالة الأول: كائن عادي، t نص قصير، وحجم معقول. البصمة (sig) أكبر حاجة مسموحة.
export const MAX_MSG = 1200, MAX_SIG = 12000, MAX_UP = 4000;   // up: نبضة اللاعب (كام رسالة مع بعض)
// أرقام ونصوص وقوايم وكائنات عادية بس. أي بيانات خام (صورة، كادر، Blob، ArrayBuffer) مرفوضة حتى لو صغيرة.
export const plain = (v, d = 0) => {
  if (v === null || v === undefined) return true;
  const t = typeof v; if (t === 'boolean') return true; if (t === 'number') return Number.isFinite(v); if (t === 'string') return v.length <= 400;
  if (t !== 'object' || d > 4) return false;
  if (Array.isArray(v)) return v.length <= 400 && v.every(x => plain(x, d + 1));
  const pr = Object.getPrototypeOf(v); if (pr !== Object.prototype && pr !== null) return false;
  const k = Object.keys(v); return k.length <= 40 && k.every(x => plain(v[x], d + 1));
};
export function sane(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.t !== 'string' || m.t.length > 12) return false;
  if (Object.keys(m).length > 16 || !plain(m)) return false;
  try { return JSON.stringify(m).length <= (m.t === 'sig' ? MAX_SIG : m.t === 'up' ? MAX_UP : MAX_MSG); } catch { return false; }
}
// ضيف محلي (واقف صوّرته «مش بيلعب») دخل يلعب: يتشال من الضيوف، وإلا العين تقول عليه «مش معانا». الشبه نفس حساب تحذير اللوبي «لبسكم شبه بعض» (js/ui/lobby.js same وSAME).
// noteGuest: مين دخل الغرفة لحد وقت تصوير الضيف (room.met)، حتى لو كان برّه ساعتها: الراجع لمكانه بصماته القديمة بتترجع معاه. guestPlays: الضيوف اللي شبه البصمة دي. mine = أنا اللي صوّرت اللاعب دلوقتي. غير كده لازم يكون دخل بعد الضيف: رجوع النت بيعيد كل البصمات القديمة، ومايصحش تمسح ضيف لابس زي لاعب قديم
const GUEST_SAME = .6, metBy = new WeakMap();
export const noteGuest = (g, met) => { if (g) metBy.set(g, new Set(met)); };
export const guestPlays = (guests, id, sig, alike, mine) => guests.filter(g => (mine || metBy.get(g)?.has(id) === false) && Math.max(alike(g.sig?.pal, sig?.pal), alike(sig?.pal, g.sig?.pal)) >= GUEST_SAME);
