// هـ1 للزمن: زي h1.js بالظبط، من غير القياس المتعدد (last.views)، فالطلقة بتحسب زي اللعبة: view واحد وسماح واحد. SLOW=4 python3 .claude/slot.py timing node tests/whostatic.mjs run --who=/tests/who/h1t.js
import * as H from './h1.js';
let W = null;
export async function install(env) { await H.install(env); W = await import('/js/eye/who.js'); W.last.views = false; console.log('# who/h1t (زمن)'); }
export const shot = H.shot, enroll = H.enroll, before = H.before;
export function after(r, c, env) { const d = W.last.d; W.last.d = null; return d ? { w: { ms: d.ms, n: d.n, k: d.k } } : {}; }
