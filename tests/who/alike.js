// مسار ج-عين (EYE2.alike وEYE2.tex): زي h2.js (ألوان اللاعب والاعتقاد، وأرقام القرار w جنب كل طلقة)، وزيادة للإعادة offline (tests/who/alike.mjs):
//   w.olock: قفل look.js ('look' متأكد / 'place' الأعلى) على نفس الطلقة، وw.c[].tx مسافة الخامة للمرشحين القريبين (EYE2.tex مفتوح هنا عشان تتسجّل)
//   ol: نفس القفل للطلقات اللي من غير ألوان (رجوع 0.8)، عشان قاعدة «مفيش قرعة» تتقاس مش تتقدّر
// والخامة وقت التصوير بتتحسب هنا (texPal على نفس اللقطات) لحد ما مسار د يحط سطر texPal في seal.
// node tests/whostatic.mjs run --who=/tests/who/alike.js --tag=alike-full [--persons=0-17]   (من الطابور: slot.py heavy)
import * as H from './h2.js';
let W = null, T = null, lock = null;
export async function install(env) {
  await H.install(env); env.EYE2.tex = true; env.EYE2.alike = false; W = await import('/js/eye/who.js'); T = await import('/js/eye/tex.js');
  const was = env.det.which.bind(env.det); env.det.which = (o, S, room) => { const v = was(o, S, room); lock = v?.lock ?? null; return v; };
  console.log('# who/alike متركّب (tex بيتسجّل، والقرار نفسه زي h2: alike مقفول، والإعادة offline)');
}
export const shot = H.shot;
export async function enroll(shots, env) {
  const sig = await H.enroll(shots, env); if (!sig?.pal) return sig; const G = (await Promise.all(shots.map(s => s.x))).filter(Boolean);
  sig.pal.tx = T.texPal(G.map(g => W.pick(g.w, g.map, g.B.box, g.B, 0, 0, W.WHO.cap, W.WHO.need)), sig.pal); return sig;
}
export function before(c, env) { lock = null; H.before(c, env); }
export function after(r, c, env) { const o = H.after(r, c, env), ol = lock; lock = null; return o.w ? o : { ...o, ol }; }
