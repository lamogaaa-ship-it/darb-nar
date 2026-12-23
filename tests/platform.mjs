// platform.js في التطبيق (من غير متصفح ولا محاكي): زرار رجوع أندرويد. node tests/platform.mjs
// Capacitor مزيّف بيتحط قبل ما platform.js يتحمّل، لأنه بيقرا window.Capacitor مرة واحدة عند التحميل.
let bad = 0, total = 0; const check = (n, ok, v) => { total++; if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const calls = [], listeners = {};
globalThis.Capacitor = { isNativePlatform: () => true, getPlatform: () => globalThis.__os || 'android', Plugins: {
  App: { addListener: async (n, f) => { listeners[n] = f; return { remove() { } }; }, minimizeApp: async () => calls.push('minimize'), exitApp: async () => calls.push('EXIT') },
  DarbNative: { addListener: async () => ({}), keys: async () => { } } } };
const { platform } = await import('../js/platform.js');
const press = () => listeners.backButton?.();
let n = 0, handled = true;
check('1) onBack بيسجّل مستمع backButton على أندرويد', platform.onBack(() => { n++; return handled; }) === true && typeof listeners.backButton === 'function');
press(); check('2) الدالة اتنادت وقفلت حاجة: مفيش تصغير', n === 1 && calls.length === 0, calls);
handled = false; press(); await 0; check('3) رجّعت false (الرئيسية): minimizeApp، مش exitApp', n === 2 && calls.join() === 'minimize', calls);
handled = undefined; calls.length = 0; press(); check('4) رجّعت undefined (قفلت من غير ما ترجّع حاجة): مفيش تصغير', calls.length === 0);
calls.length = 0; listeners.backButton = null; platform.onBack(() => { throw new Error('x'); }); press(); check('5) الدالة رمت استثناء: مفيش تصغير ولا انهيار', calls.length === 0);
calls.length = 0; platform.onBack(); press(); check('6) من غير دالة: الزرار بيصغّر التطبيق', calls.join() === 'minimize', calls);
calls.length = 0; check('7) exitApp عمره ما اتنادى', !calls.includes('EXIT'));
console.log(`\n${total - bad}/${total} نجحوا${bad ? '، ' + bad + ' وقعوا' : ''}`); process.exit(bad ? 1 : 0);
