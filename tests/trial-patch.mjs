// سطور الربط بتاعة لوحة التجربة في js/main.js (ملف المدير). الاختبار بيطبّقها في الذاكرة على الملف اللي بيتخدم، فاللوحة بتتختبر بالربط الحقيقي من غير ما الملف يتلمس.
// المدير يطبّقها مرة واحدة: node tests/trial-patch.mjs --write && node tools/preload.mjs (التاني بيجدّد بداية الصفحة: ملفات اللوحة الجديدة)  (idempotent: تشغيله مرتين مايكررش، ويفشل بوضوح لو مكان الربط اتغيّر). من غير --write: مابيعدّلش حاجة.
// كل تعديل = سطور جديدة مستقلة (ماعدا سطر labShot القصير)، ومن غير NEXT مفيش أي تحميل للوحة (trialboot.js هو اللي بيقرا NEXT).
import { readFile, writeFile } from 'node:fs/promises';
export const MAIN = [
  // 1) الاستيراد: ملف صغير بيقرا NEXT وبيعمل import ديناميكي للوحة
  { find: "import { nameOf as cleanName } from './rules/limits.js';\n", add: "import { trialBoot } from './ui/trialboot.js';   // لوحة التجربة (نسخة /next/ بس): من غير NEXT مابتتحمّلش\n" },
  // 2) نتيجة كل طلقة في الدويل: نفس h ونفس why اللي report.add واخدهم (قراية بس)
  { find: "      report.add(h, why === 'none' && blind ? 'blind' : why, w.id, now);\n    };\n", add: "      trialCtx.shot?.(h, why === 'none' && blind ? 'blind' : why, w.id, now);\n", after: "      report.add(h, why === 'none' && blind ? 'blind' : why, w.id, now);\n", tail: "    };\n" },
  // 3) نتيجة الطلقة في «اختبار الكشف»: اتحسبت = لقت شخص (h)، من غير ما تستنى who
  { find: "  if (h || !eye.cue?.fire(w, w.spread, h => S.mode === 'lab' && say(h))) say(h);\n", replace: "  if (h || !eye.cue?.fire(w, w.spread, h => S.mode === 'lab' && (say(h), trialCtx.shot?.(h, h ? null : 'none', w.id, t0, !!h)))) { say(h); trialCtx.shot?.(h, h ? null : 'none', w.id, t0, !!h); }\n" },
  // 4) آخر الملف: العقد اللي اللوحة بتقراه (eye وcam وS للقراية، place = نوع مكان الغرفة)
  { find: "requestAnimationFrame(frame);\n", add: "const trialCtx = { eye, cam, mo, S, place: () => room?.place ?? null, ref: () => room?.twoText?.() ?? null, roster: () => room?.list?.map(p => p.name) ?? [], shot: null }; trialBoot(trialCtx);   // shot(h, why, weaponId, at, ok?) بتتحط من اللوحة بس\n" },
];
const once = (src, s) => { const i = src.indexOf(s); if (i < 0 || src.indexOf(s, i + 1) >= 0) throw new Error('الربط مش لاقي المكان مرة واحدة: ' + s.slice(0, 70)); return i; };
// idempotent: كل تعديل ليه علامة (marker) فلو موجودة بيتخطّى. لو العلامة مش موجودة ومكان الربط اتغيّر: بيرمي خطأ واضح بدل ما يتخطّى بصمت
const MARK = ["import { trialBoot }", "trialCtx.shot?.(h, why === 'none'", "(say(h), trialCtx.shot?.(", "const trialCtx = {"];
export function patchMain(src) {
  for (const [i, p] of MAIN.entries()) {
    if (src.includes(MARK[i])) continue;
    if (p.after) { const k = once(src, p.after + p.tail), at = k + p.after.length; src = src.slice(0, at) + p.add + src.slice(at); }   // سطر جديد بعد سطر موجود
    else if (p.replace) { const i = once(src, p.find); src = src.slice(0, i) + p.replace + src.slice(i + p.find.length); }
    else { const i = once(src, p.find), at = i + p.find.length; src = src.slice(0, at) + p.add + src.slice(at); }   // سطر جديد بعد السطر
  }
  return src;
}
// نفس أسماء js/next.js الحقيقي (NEXT وNEXT_EYE وNEXT_CAM): الاختبار بيبدّل NEXT بس
// js/ui/trial.js وtrialboot.js ملفات جديدة بتتحمّل بـimport: لازم يكونوا في importmap بتاع index.html (اختبار audsave-node بيطلب كل ملف js). السطرين قبل سطر tutor بنفس ?v= بتاعه
export function patchIndex(src) {
  if (src.includes('"./js/ui/trial.js"')) return src;
  const m = /^(\s*)"\.\/js\/ui\/tutor\.js":"\.\/js\/ui\/tutor\.js(\?v=[^"]*)"/m.exec(src); if (!m) throw new Error('الربط مش لاقي سطر tutor.js في importmap بتاع index.html');
  const add = ['trial', 'trialboot'].map(n => `"./js/ui/${n}.js":"./js/ui/${n}.js${m[2]}",`).join('');
  return src.slice(0, m.index + m[1].length) + add + src.slice(m.index + m[1].length);
}
// جرد مفاتيح التخزين في tests/audsave-node.mjs (أي مفتاح جديد لازم يتضاف: وفي وثيقة الخصوصية): الثلاثة كلهم أرقام ونص بس على الجهاز، ومابيتبعتوش
export function patchAudsave(src) {
  if (src.includes("'dn.next.trial': 1")) return src;
  const a = "const KEYS = { 'dn-warned': 1,", b = "for (const k of ['dn-heal', 'dn-upd', 'dn-eye']) found.add(k);";
  if (src.split(a).length !== 2 || src.split(b).length !== 2) throw new Error('الربط مش لاقي جرد المفاتيح في tests/audsave-node.mjs');
  return src.replace(a, "const KEYS = { 'dn.next.trial': 1, 'dn.next.keys': 1, 'dn.next.sharp': 1, 'dn-warned': 1,").replace(b, "for (const k of ['dn-heal', 'dn-upd', 'dn-eye', 'dn.next.trial', 'dn.next.keys', 'dn.next.sharp']) found.add(k);   // مفاتيح لوحة /next/ (js/ui/trial.js): ثوابت مش نص حرفي جوه mem(...)");
}
export const NEXTJS = (on, eye = ['fast', 'who', 'aim', 'part', 'pair', 'zoom'], cam = ['hd', 'fast', 'tune', 'lock', 'tip', 'panel', 'crisp', 'crop']) => `export const NEXT = ${on};\nexport const SAFE = /[?&]safe=1\\b/.test(globalThis.location?.search ?? '');\nexport const NEXT_EYE = ${JSON.stringify(eye)};\nexport const NEXT_CAM = ${JSON.stringify(cam)};\n`;
if (process.argv[1]?.endsWith('trial-patch.mjs') && process.argv.includes('--write')) { for (const [n, fn] of [['js/main.js', patchMain], ['index.html', patchIndex], ['tests/audsave-node.mjs', patchAudsave]]) { const f = new URL('../' + n, import.meta.url); await writeFile(f, fn(await readFile(f, 'utf8'))); console.log(n + ' اتعدّل'); } }
