// بيقرا ملف steps-*.json(.gz) اللي بيتبعت من steps.html وبيعيد عدّ الخطوات بالعدّادين.  node tools/steps-replay.mjs <ملف...>
// الأرقام اللي في الملف نفسه (cur/new) هي اللي الصفحة عدّتها وقت التسجيل. العمود التالت هو العدّ دلوقتي بالكود اللي في الفرع.
import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
import { Steps } from '../js/loot/steps.js'; import { Walk } from '../js/loot/walk.js';
export function replay(C, r, o) {
  const s = new C(o); let n = 0, ti = 0;
  for (let i = 0; i < r.t.length; i++) {
    while (ti < r.touch.length && r.touch[ti] <= r.t[i]) { const tt = 1e4 + r.touch[ti++]; s.touch?.(tt); }
    const g = r.g && r.g[i * 3] !== null ? { alpha: r.g[i * 3] / 10, beta: r.g[i * 3 + 1] / 10, gamma: r.g[i * 3 + 2] / 10 } : null;
    n += s.push(1e4 + r.t[i], r.a[i * 3] / 100, r.a[i * 3 + 1] / 100, r.a[i * 3 + 2] / 100, g);
  }
  return { n, s };
}
export const load = f => { const b = readFileSync(f); return JSON.parse((f.endsWith('.gz') ? gunzipSync(b) : b).toString()); };
if (process.argv[1]?.endsWith('steps-replay.mjs')) for (const f of process.argv.slice(2)) {
  const j = load(f); console.log(`${f}: ${j.phone || '?'} ${j.os || ''} · ${j.browser || ''} · ${j.sensor?.hz} هرتز · جايرو ${j.sensor?.gyro ? 'أيوه' : 'لأ'}`);
  for (const r of j.recs) { const a = replay(Steps, r).n, b = replay(Walk, r); console.log(`  ${r.id.padEnd(6)} حقيقي ${String(r.truth).padStart(2)} · حالي ${String(a).padStart(2)} · مقترح ${String(b.n).padStart(2)} (نطّات ${b.s.cand}) · في الملف ${r.cur}/${r.new} · ${r.secs} ث`); }
}
