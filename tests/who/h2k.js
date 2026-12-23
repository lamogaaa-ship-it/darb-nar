// هـ7 «لو اللعبة عارفة إن اللاعب هنا» (حد أعلى، مش رقم اللعبة): زي h2.js، وقبل كل طلقة على لاعب (role=target) الاعتقاد بيفتكر إن اللاعب ده كان باين على العلامة من ثانية (آخر مكان)، وجيرو ثابت.
// ده بيقيس قد إيه هـ7 بيرجّع من «الحكم بالبكسل ماشافش شخص» لما الاستمرار شغّال، على الصور الثابتة اللي مالهاش تاريخ. الهوية هنا متاخدة من الإجابة: أرقام «اتحسب على لاعب غلط» من الوضع ده مش بتتقرا.
import * as H from './h2.js';
let Bel = null;
export async function install(env) { await H.install(env); Bel = (await import('/js/eye/belief.js')).Belief; console.log('# who/h2k: اللعبة عارفة إن اللاعب هنا (حد أعلى)'); }
export const shot = H.shot, enroll = H.enroll, after = H.after;
export function before(c, env, s) {
  H.before(c, env, s); const det = env.det; if (c.role !== 'target' || !s?.q) return; const B = det.belief ||= new Bel();
  det.drift = () => ({ x: 0, y: 0, z: -1 }); const v = det.v, t = performance.now() - 1000, id = det.roster.find(r => r.id === s.q)?.id; if (!id) return;
  B.mem.set(id, { x: v.videoWidth / 2, y: v.videoHeight / 2, size: v.videoHeight * .25, at: t });
}
