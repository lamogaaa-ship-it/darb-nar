// هـ1 (WHO_PLAN 3): ألوان اللاعب من كود اللعبة نفسه (js/eye/who.js) ورا EYE2.who. node tests/whostatic.mjs run --who=/tests/who/h1.js
// التصوير: نفس اللقطات، والألوان بـgrab على كل كادر (الحكم بالبكسل على صندوق الشخص). الطلقة: sharp.js settle بينادي who.shot لوحده لما EYE2.who مفتوح.
// after بيسجّل أرقام القرار جنب كل طلقة (w)، فـtests/who/tune.mjs بيعيد القرار بأي حدود من غير ما يعيد التشغيل، وبيطلّع حكم 0.9.2 على نفس الطلقات (old).
let W = null;
export async function install(env) { env.EYE2.who = true; W = await import('/js/eye/who.js'); W.last.views = true; console.log('# who/h1 متركّب'); }
export async function shot(o, env) { return W.grab(env.det, o); }
export async function enroll(shots, env) { if (!shots.length) return null; return W.seal(env.average(shots.map(s => s.sig)), shots.map(s => s.x)); }
export function before() { W.last.d = null; W.last.ol = undefined; }
let n = 0;
export function after(r, c, env) { if (++n % 400 === 0) console.log('# who part ' + JSON.stringify(env.cue.stat.part)); const d = W.last.d, ol = W.last.ol; W.last.d = null; if (!d) return ol !== undefined ? { ol } : {}; const { R, ...w } = d; return { ...ol !== undefined && { ol }, w: { ...w, R: Object.fromEntries(Object.entries(R).map(([k, v]) => [k, (v.self ? 's' : '') + (v.ally ? 'a' : '') + (v.down ? 'd' : '')])) } }; }
