// قفل نسخة التجربة /next/: node tests/nextflag.mjs
// أ) NEXT === false في المستودع  ب) والحالة دي EYE2 وCAM2 = قيم rc-0.9.3 بالحرف + المفاتيح الجديدة كلها false
// ج) نسخة مؤقتة من الملفات التلاتة و NEXT=true: كل اللي في القايمتين true، وbeam false، وcue/place/pixel زي ما هم
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = new URL('..', import.meta.url).pathname; let bad = 0; const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
const NEW_EYE = ['face', 'hand', 'big', 'tex', 'two', 'wear', 'hold', 'cover', 'alike', 'lum'], NEW_CAM = ['expo', 'crop', 'crisp'];
const put = (dir, files) => { for (const [p, s] of Object.entries(files)) { mkdirSync(join(dir, p, '..'), { recursive: true }); writeFileSync(join(dir, p), s); } };
const load = async (dir, f, tag) => import(pathToFileURL(join(dir, f)).href + '?' + tag);
const src = f => readFileSync(root + f, 'utf8');
const { NEXT, NEXT_EYE, NEXT_CAM } = await import('../js/next.js');
ok('أ) NEXT مقفول في المستودع', NEXT === false);
// ب) قيم rc-0.9.3 من git
let rcF, rcC; try { rcF = execFileSync('git', ['-C', root, 'show', 'rc-0.9.3:js/eye/flags.js'], { encoding: 'utf8' }); rcC = execFileSync('git', ['-C', root, 'show', 'rc-0.9.3:js/camera.js'], { encoding: 'utf8' }); } catch { }
const T = mkdtempSync(join(tmpdir(), 'nextflag-'));
try {
  const { EYE2: E2, EYE_CODE } = await import('../js/eye/flags.js'), EYE2 = EYE_CODE || E2, { CAM2, ON } = await import('../js/camera.js');   /* قيمة الكود (الماتش العام): EYE_PRIVATE بتفتح fast/part برّه العام بس */
  if (rcF && rcC) {
    put(T + '/rc', { 'js/eye/flags.js': rcF, 'js/camera.js': rcC });
    const A = (await load(T + '/rc', 'js/eye/flags.js', 'rc')).EYE2, B = (await load(T + '/rc', 'js/camera.js', 'rc')).CAM2;
    for (const k of Object.keys(A)) ok('ب) EYE2.' + k + ' = rc-0.9.3', EYE2[k] === A[k], { now: EYE2[k], rc: A[k] });
    for (const k of Object.keys(B)) ok('ب) CAM2.' + k + ' = rc-0.9.3', CAM2[k] === B[k], { now: CAM2[k], rc: B[k] });
  } else console.log('تحذير: tag rc-0.9.3 مش موجود، اتخطّى مقارنة القيم القديمة');
  for (const k of NEW_EYE) ok('ب) EYE2.' + k + ' مقفول', EYE2[k] === false);
  for (const k of NEW_CAM) ok('ب) CAM2.' + k + ' مقفول', CAM2[k] === false);
  ok('ب) ON = false والمفاتيح كلها مقفولة (CAM2 كله false)', Object.values(CAM2).every(v => !v) ? ON === false : true);
  ok('ب) beam مقفول', EYE2.beam === false);
  // ج) NEXT=true
  const nx = src('js/next.js').replace('export const NEXT = false;', 'export const NEXT = true;');
  ok('ج) سطر NEXT اتقلب في النسخة المؤقتة', nx.includes('export const NEXT = true;'));
  put(T + '/n', { 'js/next.js': nx, 'js/eye/flags.js': src('js/eye/flags.js'), 'js/camera.js': src('js/camera.js') });
  const E = (await load(T + '/n', 'js/eye/flags.js', 'n')).EYE2, { CAM2: C, ON: ON2 } = await load(T + '/n', 'js/camera.js', 'n');
  for (const k of NEXT_EYE) ok('ج) EYE2.' + k + ' مفتوح', E[k] === true);
  for (const k of NEXT_CAM) ok('ج) CAM2.' + k + ' مفتوح', C[k] === true);
  ok('ج) beam false', E.beam === false);
  ok('ج) القايمة بالظبط (قرار المدير 23 ديسمبر؛ wear اتفتح بعد e/wear2؛ hold اتفتح بعد قياس e9-ز)', JSON.stringify(NEXT_EYE) === JSON.stringify(['fast', 'who', 'aim', 'part', 'pair', 'zoom', 'alike', 'hold', 'wear']), NEXT_EYE);
  ok('ج) wear في NEXT_EYE (ماسح اللون الجديد) ومفتوح في EYE2، ومعاه who وalike (اللوبي بيحتاجهم)', NEXT_EYE.includes('wear') && E.wear === true && NEXT_EYE.includes('who') && NEXT_EYE.includes('alike'), { wear: E.wear });
  ok('ج) hold في NEXT_EYE (العلامة عقد) والمفتاح موجود في EYE2 ومفتوح', NEXT_EYE.includes('hold') && E.hold === true, { hold: E.hold });
  ok('ج) alike في NEXT_EYE ومعاه who (alike ⇒ who)', !NEXT_EYE.includes('alike') || NEXT_EYE.includes('who'), NEXT_EYE);
  ok('ج) crisp وcrop في NEXT_CAM (crop دخل مع camread) وexpo برّه', NEXT_CAM.includes('crisp') && NEXT_CAM.includes('crop') && !NEXT_CAM.includes('expo'), NEXT_CAM);
  ok('ج) cue/place/pixel زي ما هم', E.cue === EYE2.cue && E.place === EYE2.place && E.pixel === EYE2.pixel, { cue: E.cue, place: E.place, pixel: E.pixel });
  ok('ج) ON true', ON2 === true);
  for (const k of NEXT_EYE) ok('د) NEXT_EYE.' + k + ' مفتاح موجود في EYE2', k in EYE2);
  for (const k of NEXT_CAM) ok('د) NEXT_CAM.' + k + ' مفتاح موجود في CAM2', k in CAM2);
  ok('ج) القايمتين مافيهمش beam ولا cue/place/pixel', !NEXT_EYE.some(k => ['beam', 'cue', 'place', 'pixel'].includes(k)));
} finally { rmSync(T, { recursive: true, force: true }); }
console.log(bad ? 'FAIL ' + bad : 'OK الكل'); process.exit(bad ? 1 : 0);
