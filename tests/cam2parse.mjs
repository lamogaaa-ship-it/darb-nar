// ?cam2= في الرابط (js/camera.js cam2Parse): قايمة مسموحة بس. node tests/cam2parse.mjs
globalThis.location = { search: '' };
const { cam2Parse } = await import(new URL('../js/camera.js', import.meta.url)); let bad = 0;
const base = () => ({ hd: false, fast: false, crisp: false, expo: false }), ok = (n, c, v) => { console.log(c ? 'OK  ' : 'FAIL', n, JSON.stringify(v)); if (!c) bad++; };
const T = (s, want, from = base()) => { const r = cam2Parse(s, from); ok(`cam2=${s}`, Object.entries(want).every(([k, v]) => r[k] === v), r); };
T('hd,fast', { hd: true, fast: true, crisp: false });
T('1', { hd: true, fast: true, crisp: true, expo: true });
T('hd=1,fast=true,crisp=on', { hd: true, fast: true, crisp: true });
T('crisp=texel', { crisp: true });
T('hd=0', { hd: false }, { ...base(), hd: true });
T('hd=false,crisp=off', { hd: false, crisp: false }, { ...base(), hd: true, crisp: true });
T('hd=yes,fast=2', { hd: false, fast: false });
T('crisp=<script>', { crisp: false });
T('hd=texel', { hd: false });
T('crisp=<script>', { crisp: true }, { ...base(), crisp: true });
T('HD=1', { hd: false });
T('hd=TRUE', { hd: true });
T('', { hd: false });
// خصائص Object.prototype (المراجعة): المفتاح يفضل على قيمته، والنوع دايمًا boolean أو 'texel'... لأ: boolean بس (texel بيتحول true)
for (const [s, k] of [['hd=constructor', 'hd'], ['hd=__proto__', 'hd'], ['crisp=constructor', 'crisp'], ['crisp=hasownproperty', 'crisp'], ['fast=tostring', 'fast'], ['hd=valueof', 'hd']]) { const r = cam2Parse(s, base()); ok(`cam2=${s}: ${k} يفضل false وboolean`, r[k] === false && Object.values(r).every(v => typeof v === 'boolean'), Object.fromEntries(Object.entries(r).map(([a, b]) => [a, typeof b]))); }
T('hd=1,hd=0', { hd: false }); // المتكرر: آخر واحد بيكسب
console.log(bad ? 'FAIL ' + bad : 'ALL OK'); process.exit(+!!bad);
