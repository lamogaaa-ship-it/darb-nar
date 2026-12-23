// رابط الدعوة: عنوان الموقع المنشور، مش عنوان الصفحة اللي مفتوحة. جوه التطبيق الصفحة على
// https://localhost أو capacitor://localhost فالرابط ده مش بيفتح عند صاحبك.
export const SITE = 'https://lamogaaa-ship-it.github.io/darb-nar/next/';
const DEV = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
// loc: { protocol, hostname, origin, pathname }، ps: قيمة ?ps= (سيرفر تجربة محلي)، app: platform.app
export function inviteURL(code, { loc = {}, ps = '', app = false } = {}) {
  const dev = !app && loc.protocol === 'http:' && DEV.test(loc.hostname || '');       // لعب على سيرفر محلي في البيت
  const u = new URL(dev ? (loc.origin || '') + (loc.pathname || '/') : SITE);
  u.search = ''; u.hash = ''; u.searchParams.set('r', String(code));
  if (ps && dev) u.searchParams.set('ps', ps);
  return u.href;
}
