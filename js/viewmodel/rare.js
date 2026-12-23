// أخد سلاح نادر من الصندوق: منطق المحاولة والإلغاء من غير DOM ولا شبكة، عشان يتختبر بـnode (tests/audwpn-rare.mjs). main.js takeRare بيستخدمه.
// gate(): كل ما حد بيبدأ أخد سلاح (takeRare) بنادي gate(still) فيرجّع live(). live() بتبقى false لو جه أخد أحدث بعده (حتى لنفس السلاح في ماتش بعده)،
// أو still() رجعت false (الماتش خلص أو اللاعب وقع). كده تايمر المحاولة القديم مايصحاش يعمل equip ويملّا الذخيرة تاني.
export function gate() { let tok = 0; return still => { const t = ++tok; return () => t === tok && !!still(); }; }
// بيرجّع 'gone' (اتلغى)، 'ok' (جاهز يتركّب)، أو 'fail' (التحميل فشل كل المحاولات). delays: الانتظار قبل كل محاولة إضافية
export async function until(ready, live, sleep, warn, delays = [8000, 22000]) {
  let ok = await ready();
  for (const ms of delays) { if (ok || !live()) break; warn(); await sleep(ms); if (live()) ok = await ready(); }
  return !live() ? 'gone' : ok ? 'ok' : 'fail';
}
