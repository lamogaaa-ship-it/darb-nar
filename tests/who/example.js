// قالب لطريقة تسمية جديدة (--who=/tests/who/example.js). بيمرّ على الطريقة القديمة زي ما هي، وبيعدّ المناداة بس: يثبت إن التوصيلة شغّالة.
// الطريقة الجديدة (هـ1) تبدّل identify أو which أو Cue.prototype.who جوه install، وتبدّل enroll لو البصمة مش شكل look.js.
let calls = 0;
export async function install({ det }) {
  const was = det.which.bind(det); det.which = (o, S, room) => { calls++; return was(o, S, room); };   // مثال: كل «أنهي لاعب» في المكان الخاص
  console.log('# who/example: متركّب');
}
// enroll(shots, env): shots = [{ people, o, sig }]. من غيرها بيتحط average(sig) بتاع look.js
// before(cfg, env): قبل كل طلقة. cfg = { role: 'target' | 'stranger', N, place, ids, me }
export function before(cfg) { if (calls < 0) console.log(cfg); }
