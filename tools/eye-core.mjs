// نواة الإعادة المشتركة (مكتب القياس): rule() بتقول سطر القرار، وverdict/model بيعيدوا الحكم من خام hit-game بأي مفاتيح وثوابت. نفس pixel.js بالظبط (متحقق: صفر اختلاف).
import { pathToFileURL } from 'url';
import { resolve } from 'path';
export const ROOT = resolve(new URL('..', import.meta.url).pathname), PX = await import(pathToFileURL(ROOT + '/js/eye/pixel.js')), P0 = JSON.parse(JSON.stringify(PX.PIX));
// نسخة rule() بتقول سطر القرار وبتاخد الثوابت صراحة. التحقق: نفس pixel.js rule على كل الطلقات (check)
export function rule(sel, mul, pose, deep, u, z, P, on) {
  if (mul !== null && u > 0) mul += (Math.max(mul, sel) - mul) * u;
  if (z > 0 && mul !== null) { const [v, l] = rule(sel, mul, pose, deep, 0, 0, P, on); return v === 'hit' && !(sel >= P.two[0] * z && mul >= P.both + (P.two[1] - P.both) * z) ? ['miss', 'dark'] : [v, l]; }
  if (mul === null) return sel >= P.lone ? ['hit', 'lone'] : sel < P.no && deep ? ['cover', ''] : ['miss', ''];
  if (sel >= P.both && mul >= P.both || mul >= P.lone) return ['hit', 'both'];
  if (sel < P.no && mul < P.no) return [deep ? 'cover' : 'miss', ''];
  if (sel >= P.lone && deep && mul >= P.never) return ['hit', 'lone+deep'];
  if (on.pair && P.pair && Math.max(sel, mul) >= P.pair[0] && Math.min(sel, mul) >= P.pair[1]) return ['hit', 'pair'];
  return pose && mul >= P.yes ? ['hit', 'pose'] : ['miss', ''];
}
export const at = v => v ? v[1] : null;
// on: { pair, zoom, aim }، P: ثوابت، fz: أقل قيمة من fine بتتحسب (zoom)، one: حد ماسك واحد للمكان المتوقع
export function verdict(r, on, P = P0, fz = 0) {
  const h = r.h[0], raw = h[3], rec = h[0] === 'hit' ? 'hit' : h[0] === 'cover' ? 'cover' : 'miss'; if (!raw?.box) return [rec, 'نتيجة اللعبة (مفيش صندوق)', true];
  const F = on.zoom ? raw.fine : null, fv = v => v != null && v >= fz ? v : 0, sel = Math.max(at(raw.sel) ?? 0, F ? fv(at(F.sel)) : 0), mul = raw.mul ? Math.max(at(raw.mul), F?.mul ? fv(at(F.mul)) : 0) : null;
  const u = raw.u || 0, z = PX.darkOf(raw.luma, u, (raw.box[3] - raw.box[1]) / 720); let [v, l] = rule(sel, mul, raw.wide != null, raw.deep != null, u, z, P, on);
  if (v === 'miss' && on.aim && z < P.odark && (sel >= P.one || mul !== null && mul >= P.one)) [v, l] = ['hit', 'aim'];
  return [v, l, false, { sel, mul, z }];
}
// التسجيل كان بمفاتيح REC (ppza). الطلقة اللي اللعبة سجّلتها غير اللي النموذج بيقوله بمفاتيح التسجيل (جسم غريب، مهلة، مفيش صندوق) بتتثبّت على المسجّل في أي إعادة (anchored)
export const REC = { pair: true, zoom: true, aim: true }; export const rec = r => r.h[0][0] === 'hit'; export const anchored = r => { const w = verdict(r, REC, P0, 0); return w[2] || (w[0] === 'hit') !== rec(r); };
export const model = (r, on, P, fz) => anchored(r) ? (rec(r) ? 'hit' : 'miss') : verdict(r, on, P, fz)[0];
