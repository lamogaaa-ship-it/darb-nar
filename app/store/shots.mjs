// لقطات المتجر من المحاكاة: كاميرا وهمية = العروسة المرسومة بالكود (fakeCam في tests/lib.mjs). مفيش ناس حقيقيين ولا كاميرا حقيقية.
// بالعرض 2622×1206 (viewport 1311×603 × DPR 2): مقاس مقبول عند Apple (iPhone with Dynamic Island) وعند Google Play (النسبة 2.17 < 2.3). من غير alpha (PNG من اللقطة، بيتحوّل JPEG لو حبيت).
// **لسه ماتجرّبش على واجهة مجمّدة**: الأسماء والـids من index.html يوم 22 ديسمبر 2026. بعد تجميد الواجهة: شغّله وراجع كل لقطة بعينك، وعدّل الخطوات اللي اتغيّرت.
// تشغيل: python3 tools/serve.py 8091 (في طرفية)، وبعدين من جذر المستودع، واحد في المرة:
//   python3 /Users/mac/Projects/darb-nar/.claude/slot.py heavy node app/store/shots.mjs http://127.0.0.1:8091 /مسار/فولدر/ناتج
// ?debug مطلوب (بيفتح __dn). الناتج: 01-home.png … 06-result.png. أي لقطة تفشل بتتطبع وبتتكمّل الباقي (exit 1 في الآخر لو فيه فشل).
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { open } from '../../tests/lib.mjs';

const url = process.argv[2] || 'http://127.0.0.1:8091', out = process.argv[3] || join(process.cwd(), 'store-shots');
mkdirSync(out, { recursive: true });
let bad = 0;
const { b, c } = await open('chromium', { w: 1311, h: 603, dpr: 2, ui: 'full' });
const p = await c.newPage(); p.setDefaultTimeout(60000);
const snap = async (name, fn) => {
  try { await fn(); await p.waitForTimeout(700); await p.screenshot({ path: join(out, name + '.png') }); console.log('OK  ', name); }
  catch (e) { bad++; console.log('FAIL', name, String(e.message).split('\n')[0]); }
};
await p.goto(url + '/?debug');
await p.waitForFunction(() => document.body.dataset.screen === 'home');

await snap('01-home', async () => { await p.waitForTimeout(1500); });                       // القاعة بالسلاح
await snap('04-loadout', async () => { await p.tap('#strip [data-slot="main"]'); await p.waitForTimeout(900); });   // اختيار السلاح والمعدّة
await p.reload(); await p.waitForFunction(() => document.body.dataset.screen === 'home');
await snap('05-lobby', async () => { await p.tap('#go-ffa'); await p.tap('#go'); await p.waitForFunction(() => document.body.dataset.screen === 'lobby', null, { timeout: 30000 }); await p.waitForTimeout(1500); });
await p.reload(); await p.waitForFunction(() => document.body.dataset.screen === 'home');
await snap('02-training', async () => {
  await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.mode === 'solo' && __dn.S.screen === 'hud' && document.getElementById('cam').readyState > 1);
  await p.waitForTimeout(6000);   // استنى أول موجة طيارات
});
await snap('03-hit', async () => { for (let i = 0; i < 6; i++) { await p.tap('#fire'); await p.waitForTimeout(160); } });
// 06-result: نهاية التدريب أو الماتش. لو ماوصلش من غير لعب طويل، اتخطّاه وصوّره من قسم النتيجة بعد التجميد
await snap('06-result', async () => { throw new Error('محتاج مسار نهاية ماتش: يتكتب بعد تجميد الواجهة (قسم «نهاية الماتش» في main.js)'); });
await b.close(); process.exit(bad ? 1 : 0);
