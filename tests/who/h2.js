// هـ2 (WHO_PLAN 4 و5): نفس h1.js (ألوان اللاعب وتسجيل أرقام القرار w)، والقرار من الاعتقاد (js/eye/belief.js) زي اللعبة. node tests/whostatic.mjs run --who=/tests/who/h2.js
// صور ثابتة: كل طلقة على صورة جديدة، فالاعتقاد بيتمسح قبل كل طلقة (مفيش تاريخ)، والضربة المعلّقة بتبقى «مش متأكد» على طول (BEL.hang = 0، مفيش دليل جاي).
import * as H from './h1.js';
export async function install(env) { await H.install(env); (await import('/js/eye/belief.js')).BEL.hang = 0; console.log('# who/h2 متركّب'); }
export const shot = H.shot, enroll = H.enroll;
export function before(c, env) { H.before(); env.det.belief?.wipe(); }
export const after = H.after;
