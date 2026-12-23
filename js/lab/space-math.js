// حساب معمل المكان (space.html، WHO_PLAN 12 م0): أرقام بس، من غير DOM، عشان يتختبر في node (tests/space.mjs).
// المكان {p:[x,y,z], q:[x,y,z,w]} بالمتر، زي ARCore وARKit: Y لفوق (عكس الجاذبية)، والكاميرا بتبص ناحية -Z.
// «العلامة»: X يمين الصورة، Z لتحت الصورة، Y طالع من الورقة.

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const qconj = q => [-q[0], -q[1], -q[2], q[3]];
export const qmul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
// لفّ متجه بـquaternion
export const qrot = (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
// الزاوية بين اتجاهين بالدرجات
export const qangle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * 180 / Math.PI;
export const yawQ = th => [0, Math.sin(th / 2), 0, Math.cos(th / 2)];

// «الخريطة المشتركة» من مكان العلامة: الأصل نص العلامة، وY لفوق بالجاذبية (مش من ميل العلامة، لأن الجاذبية أدق بكتير)،
// والاتجاه الأفقي من العلامة: لو نايمة على ترابيزة أو الأرض فمن ناحية «تحت الصورة» (Z)، ولو واقفة على حيطة أو شاشة فمن الناحية اللي طالعة منها (Y).
// الموبايلين بيشوفوا نفس العلامة في نفس الوضع، فبيختاروا نفس الطريقة. tilt: ميل العلامة عن الأفقي بالدرجات (قريب من 45 = خطر الاتنين يختلفوا).
export function frameOf(o) {
  const n = qrot(o.q, [0, 1, 0]), flat = Math.abs(n[1]) >= Math.SQRT1_2, a = flat ? qrot(o.q, [0, 0, 1]) : n;
  const th = Math.atan2(a[0], a[2]), tilt = Math.acos(Math.min(1, Math.abs(n[1]))) * 180 / Math.PI;
  return { p: o.p.slice(), q: yawQ(th), flat, tilt, yaw: th * 180 / Math.PI };
}
// نقطة واتجاه من خريطة الموبايل للخريطة المشتركة (f من frameOf)
export const toShared = (f, p) => qrot(qconj(f.q), sub(p, f.p));
export const toSharedQ = (f, q) => qmul(qconj(f.q), q);
// انحراف العلامة: العلامة شايفها دلوقتي، والأصل المتثبّت من قبل. cm بالسنتي، وdeg فرق الاتجاه الأفقي
export function driftOf(origin, now) {
  const a = frameOf(origin), b = frameOf(now); let d = b.yaw - a.yaw; d = ((d + 540) % 360) - 180;
  return { cm: dist(origin.p, now.p) * 100, deg: Math.abs(d) };
}

export const median = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const quantile = (a, k) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * k, lo = Math.floor(i); return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo); };
// متوسط اتجاهات (بعد ما كلهم يبقوا في نفس نص الكرة)
export function qmean(list) {
  const r = list.at(-1), s = [0, 0, 0, 0]; for (const q of list) { const k = q[0] * r[0] + q[1] * r[1] + q[2] * r[2] + q[3] * r[3] < 0 ? -1 : 1; for (let i = 0; i < 4; i++) s[i] += k * q[i]; }
  const n = Math.hypot(...s) || 1; return s.map(v => v / n);
}

// البوابة (WHO_PLAN 12.5 م0): الوسيط 15 سم أو أقل، و90% تحت 30 سم. errs بالمتر (الفرق المطلق بين المحسوب والشريط)
export const GATE = { median: .15, under: .30, share: .9 };
export function gateOf(errs) {
  const a = errs.filter(Number.isFinite).map(Math.abs), med = median(a), under = a.length ? a.filter(v => v < GATE.under).length / a.length : NaN;
  return { n: a.length, median: med, p90: quantile(a, .9), under, ok: a.length > 0 && med <= GATE.median && under >= GATE.share };
}

// صف من الأرقام بس للملف والنص: بيقرّب لـمللي (0.001 م) ويشيل أي حاجة مش رقم
export const mm = v => Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null;
export const vmm = a => Array.isArray(a) ? a.map(mm) : null;
