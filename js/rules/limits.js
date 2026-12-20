// حدود أي حاجة جاية من لاعب: نوعها ومداها وطولها. دوال صافية من غير DOM ولا شبكة.
export const isNum = v => typeof v === 'number' && Number.isFinite(v);
export const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
// رقم داخل مدى. لو مش رقم: القيمة الافتراضية (null لو عايز تعرف إنه باظ)
export const num = (v, lo, hi, d = null) => isNum(v) ? clamp(v, lo, hi) : d;
export const int = (v, lo, hi, d = null) => isNum(v) ? clamp(Math.trunc(v), lo, hi) : d;
export const text = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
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
const plain = (v, d = 0) => {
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
