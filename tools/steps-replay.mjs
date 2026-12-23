// بيقرا ملف steps-*.json(.gz) اللي بيتبعت من steps.html (أو نص «انسخ الملف المختصر» بتاع معمل 3) وبيعيد عدّ الخطوات بكذا نسخة من العدّاد جنب بعض.
//   node tools/steps-replay.mjs <ملف...>
// الأعمدة: 0.9.2 (Steps اللي اللعبة المنشورة بتعدّ بيه، 32429fe) · أ (Walk على c4c35a1، الكاشف اللي في معمل 3 الأول) · ب (Walk على f7788a0، «كاشف ب») · الفرع (الكود اللي في الشجرة دي).
// النسخ القديمة بتتجاب بـgit show في فولدر مؤقت، فلازم يتشغّل من جوه المستودع. الأرقام اللي في الملف نفسه (cur/new) هي اللي الصفحة عدّتها وقت التسجيل على الموبايل.
// سطر «تشخيص» تحت كل تسجيل بالفرع: لفّ الرسغ بالمحور، أسباب الرفض، خطوات الاحتياطي (fb).
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { execFileSync } from 'node:child_process'; import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { Steps } from '../js/loot/steps.js'; import { Walk, diagnose, diagLine } from '../js/loot/walk.js';
export function replay(C, r, o) {
  const s = new C(o); let n = 0, ti = 0; const touch = r.touch || [];
  for (let i = 0; i < r.t.length; i++) {
    while (ti < touch.length && touch[ti] <= r.t[i]) { const tt = 1e4 + touch[ti++]; s.touch?.(tt); }
    const g = r.g && r.g[i * 3] !== null && r.g[i * 3] !== undefined ? { alpha: r.g[i * 3] / 10, beta: r.g[i * 3 + 1] / 10, gamma: r.g[i * 3 + 2] / 10 } : null;
    n += s.push(1e4 + r.t[i], r.a[i * 3] / 100, r.a[i * 3 + 1] / 100, r.a[i * 3 + 2] / 100, g);
  }
  return { n, s };
}
// .json أو .json.gz أو .txt (ملف الآيفون)، أو نص «انسخ الملف كنص»/«الملف المختصر» (DARBSTEPS1: أو DARBSTEPS1Z: base64 مضغوط) ملصوق في أي ملف، حتى لو الشات قسّمه سطور أو كتب حاجة بعده
export const load = f => { const b = readFileSync(f); if (b[0] === 0x1f && b[1] === 0x8b) return JSON.parse(gunzipSync(b).toString()); const s = b.toString().trim(), i = s.indexOf('DARBSTEPS1');
  if (i >= 0) { const r = s.slice(i); if (r.startsWith('DARBSTEPS1Z:')) return JSON.parse(gunzipSync(Buffer.from(r.slice(12).match(/^[A-Za-z0-9+/=\s]*/)[0].replace(/\s+/g, ''), 'base64')).toString());
    const j = r.slice(11), e = j.lastIndexOf('}'); return JSON.parse(j.slice(0, e + 1)); } return JSON.parse(s); };
// النسخ: [اسم، commit، الكلاس]. null = الكود اللي في الشجرة دي
export const REVS = [['0.9.2', '32429fe', 'Steps'], ['أ c4c35a1', 'c4c35a1', 'Walk'], ['ب f7788a0', 'f7788a0', 'Walk'], ['الفرع', null, 'Walk']];
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export async function versions(revs = REVS) {
  const out = []; let d = null;
  for (const [name, rev, cls] of revs) {
    if (!rev) { out.push({ name, C: cls === 'Steps' ? Steps : Walk, diagnose, diagLine }); continue; }
    try { d ||= mkdtempSync(join(tmpdir(), 'steps-replay-')); const dir = join(d, rev); mkdirSync(dir, { recursive: true });
      for (const f of ['steps.js', 'walk.js']) { try { writeFileSync(join(dir, f), execFileSync('git', ['show', `${rev}:js/loot/${f}`], { cwd: root, maxBuffer: 1 << 24, stdio: ['ignore', 'pipe', 'ignore'] })); } catch { if (f === 'steps.js') throw new Error('مفيش steps.js'); } }
      const m = await import(pathToFileURL(join(dir, cls === 'Steps' ? 'steps.js' : 'walk.js')).href); out.push({ name, C: m[cls], diagnose: m.diagnose, diagLine: m.diagLine });
    } catch (e) { out.push({ name, C: null, err: String(e.message || e).split('\n')[0] }); } }
  return out;
}
// جدول التسجيلات: سطر لكل تسجيل بكل النسخ، وسطر تشخيص بالفرع
export function table(j, V) {
  const L = [`${j.phone || '?'} ${j.os || ''} · ${j.browser || ''} · ${j.sensor?.hz} هرتز · جايرو ${j.sensor?.gyro ? 'أيوه' : 'لأ'}${j.dec > 1 ? ` · مختصر: قراية من كل ${j.dec}` : ''} · نسخة ${j.build || '?'} · كاشف ${j.det || 'أ (الملف مافيهوش det)'}${j.game ? ` · اللعبة بتستعمل ${j.game === 'new' ? 'الجديد' : 'الحالي'}` : ''}`], rows = [];
  for (const r of j.recs) { const c = V.map(v => v.C ? replay(v.C, r).n : null), fb = V.map(v => v.C && v.name !== '0.9.2' ? replay(v.C, r).s.fbn || 0 : 0);
    rows.push({ id: r.id, truth: r.truth, c });
    L.push(`  ${String(r.id).padEnd(6)} حقيقي ${String(r.truth).padStart(2)} · ${V.map((v, i) => `${v.name} ${c[i] === null ? '؟' : String(c[i]).padStart(2)}${fb[i] ? ` (fb ${fb[i]})` : ''}`).join(' · ')} · في الملف ${r.cur}/${r.new} · ${r.secs} ث`);
    const me = V[V.length - 1]; if (me.diagnose) L.push(me.diagLine(me.diagnose(r))); }
  for (const v of V) if (v.err) L.push(`  (${v.name}: ماتقريتش: ${v.err})`);
  return { text: L.join('\n'), rows };
}
if (process.argv[1]?.endsWith('steps-replay.mjs')) { const V = await versions(); for (const f of process.argv.slice(2)) console.log(`${f}:\n${table(load(f), V).text}`); }
