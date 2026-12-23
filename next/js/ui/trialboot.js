// بوابة لوحة التجربة (نسخة /next/ بس). ده الملف الوحيد اللي بيقرا NEXT: لو false مفيش import للوحة (js/ui/trial.js) ولا css/trial.css، والرابط الأساسي ماتأثرش.
// ctx من main.js: { eye, cam, mo, S, place(), ref(), roster(), shot }. اللوحة بتحط ctx.shot لما تتحمّل، وmain.js بينده عليها بعد حكم كل طلقة (قراية بس، من غير أي تغيير في الحكم).
import { NEXT } from '../next.js';
export function trialBoot(ctx) {
  if (NEXT !== true) return null;
  return import('./trial.js').then(m => m.mountTrial(ctx)).catch(e => { console.warn('trial', e?.message || e); });
}
