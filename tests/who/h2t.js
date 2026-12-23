// هـ2 للزمن: زي h1t.js (من غير القياس المتعدد)، والقرار بالاعتقاد. w.ms = ألوان الطلقة + الاعتقاد + القرار. SLOW=4 python3 .claude/slot.py timing node tests/whostatic.mjs run --who=/tests/who/h2t.js
import * as H from './h2.js';
let W = null;
export async function install(env) { await H.install(env); W = await import('/js/eye/who.js'); W.last.views = false; console.log('# who/h2t (زمن)'); }
export const shot = H.shot, enroll = H.enroll, before = H.before;
export function after(r, c, env) { const d = W.last.d; W.last.d = null; return d ? { w: { ms: d.ms, n: d.n, k: d.k } } : {}; }
