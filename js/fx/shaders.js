// كل الـshaders. الناتج دايمًا premultiplied: add=1 نور بيتجمع فوق الكاميرا، add=0 لون بيغطّيها.
// الكاميرا الحقيقية ساعات بتبقى بيضا، فالنور لوحده مابيبانش: أغلب المؤثرات add أقل من 1.
export const MAXSEG = 13;
// smoothstep الأصلية نتيجتها مش مضمونة لو الحدود معكوسة، وإحنا بنعكسها كتير
const SS = 'float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }';

export const QUAD_V = `
precision highp float; precision highp int; ${SS}
in vec3 position;
in vec4 aBox, aKind, aUv, aCol;          // مركز وحجم بالبكسل | لفّة، add، نوع، معامل | uv أو معاملات | لون
uniform vec2 uRes;
out vec2 vC, vHalf; out vec4 vCol; flat out vec4 vK, vU; out vec2 vT;
void main() {
  vec2 q = position.xy, h = aBox.zw * .5, p = q * h; float c = cos(aKind.x), s = sin(aKind.x);
  p = vec2(p.x * c - p.y * s, p.x * s + p.y * c) + aBox.xy;
  vC = q; vHalf = h; vCol = aCol; vK = aKind; vU = aUv; vT = aUv.xy + (q * .5 + .5) * aUv.zw;
  gl_Position = vec4(p.x / uRes.x * 2. - 1., 1. - p.y / uRes.y * 2., 0., 1.);
}`;

export const QUAD_F = `
precision highp float; precision highp int; ${SS}
in vec2 vC, vHalf, vT; in vec4 vCol; flat in vec4 vK, vU; out vec4 o;
uniform sampler2D uAtlas, uGlyph, uNoise; uniform float uReady;
float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
float hex(vec2 p) { p = abs(p); return max(p.x * .8660254 + p.y * .5, p.y); }
void main() {
  int k = int(vK.z + .5); float p = vK.w, a = 0.; vec3 c = vCol.rgb; vec2 q = vC, px = vC * vHalf;
  if (k == 0) {                                   // صورة من الـatlas
    vec4 t = uReady > .5 ? texture(uAtlas, vT) : vec4(exp(-dot(q, q) * 5.));
    o = vec4(t.rgb * c, t.a * (1. - vK.y)) * vCol.a; return;
  } else if (k == 1) {                            // حلقة: p سُمك، U.x عدد الفتحات، U.y لفّتها، U.z عرضها، U.w ذيل جوه
    float r = length(q), w = max(p, 1.6 / vHalf.x), d = abs(r - 1. + w) / w; a = pow(clamp(1. - d, 0., 1.), .55) * 1.1;
    if (vU.x > .5) { float g = abs(fract(atan(q.y, q.x) / 6.2831853 * vU.x + vU.y) - .5) * 2.; a *= ss(vU.z, vU.z + .05, g); }
    a = min(1., a) + step(r, 1. - w) * pow(r, 5.) * vU.w;
  } else if (k == 2) {                            // خط نور: راسه يمين وديله بيسحب
    float t = q.x * .5 + .5, w = mix(.12, 1., ss(0., .8, t)) * (1. - ss(.9, 1., t) * .75), d = abs(q.y) / w;
    a = exp(-d * d * 3.5) * mix(pow(t, 1.4), 1., p) * ss(1., .96, t); c = mix(c, vec3(1.), exp(-d * d * 16.) * .85 * t);
  } else if (k == 3) {                            // شظية نور
    vec2 A = vec2(.96, vU.x), B = vec2(-.7, .55 + vU.y), C = vec2(-.55, -.6 + vU.z); vec2 e1 = B - A, e2 = C - B, e3 = A - C;
    float d = min(min((e1.x * (q.y - A.y) - e1.y * (q.x - A.x)) / length(e1), (e2.x * (q.y - B.y) - e2.y * (q.x - B.x)) / length(e2)), (e3.x * (q.y - C.y) - e3.y * (q.x - C.x)) / length(e3));
    d *= min(vHalf.x, vHalf.y); float edge = 1. - ss(0., 1.8, d - .6); a = ss(0., 1., d) * mix(p, 1., edge); c = mix(c, vec3(1.), edge * .6);
  } else if (k == 4) {                            // قوس اتجاه الضربة: أسنان حامية لبرّه. U.x نص الزاوية، U.y عدد الأسنان، U.z قوة
    float r = length(q) , t = atan(q.y, q.x) / vU.x, g = abs(t); if (g > 1.) discard;
    float tooth = abs(fract(t * vU.y * .5 + .5) - .5) * 2., fall = 1. - g * g, hi = p + .03 + .15 * fall * (.35 + .65 * tooth) * vU.z, lo = p - .012 * fall;
    float aa = 1.5 / vHalf.x; a = ss(lo - aa, lo + aa, r) * ss(hi + aa, hi - aa, r) * (.35 + .65 * fall);
    c = mix(vec3(1., .92, .7), c, ss(lo, lo + .07, r));
  } else if (k == 5) {                            // قطعة شرخ زجاج: قلب غامق وحرف منوّر. p سُمك القلب
    float t = q.x * .5 + .5, w = mix(1., vU.x, t) * vHalf.y, d = px.y; float core = ss(w * p + .7, w * p - .3, abs(d)), lit = ss(w, w * .2, abs(d - w * .35));
    a = max(core * .75, lit * .8); c = mix(c, vec3(.05, .07, .09), core * (1. - lit * .35));
  } else if (k == 6) {                            // فارغ نحاس
    float d = seg(px, vec2(-vHalf.x + vHalf.y, 0.), vec2(vHalf.x - vHalf.y, 0.)) - vHalf.y * .92; a = ss(.6, -.6, d);
    float s = q.y; c *= .45 + .9 * exp(-pow((s + .35) * 3., 2.)) + .25 * step(q.x, -.62); c += vec3(1., .95, .8) * exp(-pow((s + .4) * 7., 2.)) * .7;
  } else if (k == 7) {                            // مسدس: U.x فتحات عند الأركان
    float r = hex(q) / .97, w = max(p, 1.6 / vHalf.x); a = clamp(1.2 * (1. - abs(r - 1. + w) / w), 0., 1.); if (vU.x > 0.) { float g = abs(fract(atan(q.y, q.x) / 1.04719755 + .5) - .5) * 2.; a *= ss(vU.x, vU.x - .08, g); }
  } else if (k == 8) { vec4 t = texture(uGlyph, vT); o = vec4(t.rgb * c, t.a) * vCol.a; return;   // رقم
  } else if (k == 9) { a = exp(-dot(q, q) * 4.5) - .011; a = max(a, 0.);                              // نور ناعم
  } else if (k == 11) {                           // كتلة دخان: U.x بذرة، U.y وقت، U.z تآكل 0..1، U.w سخونة جوه. النور من فوق
    float r = length(q); if (r > 1.) discard; vec2 n0 = q * .2 + vU.x * vec2(.371, .713), sc = vec2(q.x * cos(vK.x) - q.y * sin(vK.x), q.x * sin(vK.x) + q.y * cos(vK.x));
    float m = texture(uNoise, n0 + vU.y * vec2(.013, -.021)).r * .62 + texture(uNoise, n0 * 2.4 - vU.y * vec2(.027, .016)).g * .38, d = (1. - r) * 1.35 + (m - .5) * 1.7 - vU.z * 1.5;
    a = ss(.02, .62, d) * ss(1., .74, r); c *= mix(.42, 1.16, clamp(.56 - sc.y * .34 - sc.x * .12 + (m - .5) * 1.9, 0., 1.)); if (vU.w > 0.) c = mix(c, mix(vec3(1., .28, .04), vec3(1., .82, .4), ss(.5, .8, m)), clamp(vU.w * ss(.36, .66, m) * ss(.95, .3, r), 0., 1.));
  } else if (k == 12) {                           // ضباب على الشاشة كلها: p كثافة، U.x قد إيه النص مفتوح، U.y وقت
    vec2 u = px / vHalf.y; float m = texture(uNoise, u * .17 + vU.y * vec2(.016, .006)).r * .6 + texture(uNoise, u * .41 - vU.y * vec2(.024, -.011)).g * .4, r = length(u * vec2(.6, .95));
    a = p * clamp(.2 + ss(vU.x, vU.x + .85, r + (m - .5) * 1.3) * .8, 0., 1.); c *= mix(.66, 1.1, clamp((m - .5) * 2.2 + .55, 0., 1.));
  } else if (k == 13) {                           // شرطة صريحة بحرف غامق: بتبان في الشمس. p سُمك الحرف
    float d = seg(px, vec2(-vHalf.x + vHalf.y, 0.), vec2(vHalf.x - vHalf.y, 0.)) - vHalf.y + .7; a = ss(.7, -.7, d); c = mix(vec3(.09, .07, .055), c, ss(-p + .7, -p - .7, d));
  } else {                                        // سنّة: مثلث ضيق راسه يمين
    float t = q.x * .5 + .5, w = (1. - t) * mix(1., .4, p); a = ss(w + 1.4 / vHalf.y, w, abs(q.y)) * ss(0., .06, t);
  }
  a = clamp(a, 0., 1.) * vCol.a; o = vec4(c * a, a * (1. - vK.y));
}`;

// الجسم كبسولات من نقط الهيكل: مسافة ناعمة واحدة بتدّي الخيال والحرف والهالة من غير أي صورة
const BODY = `
uniform vec4 uSeg[${MAXSEG}]; uniform float uRad[${MAXSEG}]; uniform int uN; uniform float uSoft;
float cap(vec2 p, vec4 s) { vec2 d = s.zw - s.xy; return length(p - s.xy - d * clamp(dot(p - s.xy, d) / max(dot(d, d), .01), 0., 1.)); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float body(vec2 p, out float bone) { float d = 1e5; bone = 1e5; for (int i = 0; i < ${MAXSEG}; i++) { if (i >= uN) break; float c = cap(p, uSeg[i]); d = smin(d, c - uRad[i], uSoft); bone = min(bone, c); } return d; }
float rnd(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;

export const BODY_V = `
precision highp float; precision highp int; ${SS} in vec3 position; uniform vec2 uRes; uniform vec4 uRect; out vec2 vP;
void main() { vP = uRect.xy + (position.xy * .5 + .5) * uRect.zw; gl_Position = vec4(vP.x / uRes.x * 2. - 1., 1. - vP.y / uRes.y * 2., 0., 1.); }`;

export const BODY_F = `
precision highp float; precision highp int; ${SS} in vec2 vP; out vec4 o; uniform float uS, uT, uA, uGhost, uHitT, uHitP, uHitR, uBreak, uShell, uSweep, uCalm, uEdge, uMate, uSh, uOver, uFocus, uCrack, uFine; uniform vec2 uAt, uCtr; uniform vec3 uHitC, uTeam, uShC; uniform vec4 uRect;
${BODY}
vec2 hexc(vec2 p) { const vec2 s = vec2(1., 1.7320508); vec2 a = mod(p, s) - s * .5, b = mod(p - s * .5, s) - s * .5; return dot(a, a) < dot(b, b) ? a : b; }
float hexe(vec2 p) { p = abs(p); return .5 - max(dot(p, vec2(.5, .8660254)), p.x); }
// شرخ: المسافة لأقرب حرف بين خليتين، ورقم ثابت للحرف ده عشان الشروخ تزيد واحد ورا التاني
vec2 vor(vec2 p) {
  vec2 n = floor(p), f = fract(p), mr = vec2(0.), mg = vec2(0.); float a = 8., b = 8., id = 0.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), r = g + vec2(rnd(n + g), rnd(n + g + 17.3)) - f; float d = dot(r, r); if (d < a) { a = d; mr = r; mg = g; } }
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = mg + vec2(i, j), r = g + vec2(rnd(n + g), rnd(n + g + 17.3)) - f; if (dot(r - mr, r - mr) > .001) { float d = dot((r + mr) * .5, normalize(r - mr)); if (d < b) { b = d; id = rnd(n * 2. + mg + g); } } }
  return vec2(b, id);
}
void add(inout vec4 c, vec3 rgb, float a, float ad) { a = clamp(a, 0., 1.); c.rgb = c.rgb * (1. - a * (1. - ad)) + rgb * a; c.a = c.a * (1. - a * (1. - ad)) + a * (1. - ad); }
void main() {
  vec2 p = vP; float g = uGhost, jit = 0.;
  if (g > 0.) { float b = floor(p.y / (11. * uS)), n = rnd(vec2(b, floor(uT * 11.))); jit = step(.94, n) * (rnd(vec2(n, b)) - .5) * 26. * uS * (1. - uCalm * .8); p.x += jit; }
  float bone, d = body(p, bone), in_ = ss(1., -1., d), rim = exp(-abs(d) / (2.2 * uS + .8)), halo = exp(-max(d, 0.) / (9. * uS)) * step(0., d); vec4 c = vec4(0.);
  if (g > 0.) {                                     // الشبح: رمادي بخطوط هولوجرام وعضم نور
    float line = ss(.2, .75, .5 + .5 * sin((vP.y + uT * 26.) * 6.2831853 / max(3.5, 4.5 * uS))), up = 1. - (vP.y - uRect.y) / uRect.w, beam = exp(-pow((fract(uT * .33) * 1.3 - .15 - up) * 16., 2.)), fl = 1. - .12 * (1. - uCalm) * step(.5, fract(uT * 13.));
    add(c, vec3(.40, .45, .50), in_ * .62 * g, 0.);
    add(c, vec3(.80, .90, .97), in_ * line * .34 * g * fl, .3);
    add(c, vec3(.92, .98, 1.), in_ * beam * .6 * g, .4);
    add(c, vec3(.93, .98, 1.), exp(-pow(bone / (1.3 * uS + .6), 2.)) * .62 * g * in_, .3);
    add(c, vec3(.88, .97, 1.), rim * .85 * g * fl + halo * .16 * g, .4);
  }
  if (uEdge > 0.) {                                 // حافة الفريق، ودرع الطاقة حواليها طول ما فيه درع
    vec2 l = (vP - uCtr) / uS; float ra = length(vP - uAt), wv = uHitP * exp(-pow((ra - uHitR) / (20. * uS), 2.)), e = d - (2.5 + 5. * wv) * uS, w = .9 * uS + .55, foe = 1. - uMate, f = uFocus;
    float dash = mix(1., ss(.28, .4, abs(fract((l.x + l.y) / 15.) - .5) * 2.), uMate), k = uEdge * mix(.8, .78 + .22 * f, foe);
    add(c, vec3(.03, .03, .05), exp(-max(e, 0.) / (3.2 * uS)) * ss(-w * 2., w, e) * .42 * k, 0.);                        // ضل رفيع برّه الخط: يبان فوق السما والحيطة الفاتحة
    add(c, uTeam, exp(min(e, 0.) / ((3. + 1.5 * f) * uS)) * ss(w, -w, e) * (.3 + .12 * f) * k * foe, .25);
    add(c, mix(uTeam, vec3(1.), .18 * foe), exp(-pow(e / w, 2.)) * dash * k, .12);
    if (uSh > 0.) {
      float o = d - (9. + 8. * wv + 2.5 * uOver) * uS, sk = uEdge * uSh * mix(.4, 1., foe), in2 = ss(w, -w, o), q = sk * (.4 + .6 * max(f, wv));
      add(c, uShC, exp(-pow(o / (w * (1. + .5 * uOver)), 2.)) * (.45 + .55 * f + wv) * sk, .2);
      add(c, uShC, exp(min(o, 0.) / (6. * uS)) * in2 * .34 * q, .4);
      if (uFine > 0.) {
        vec2 hp = l / 11., cc = hexc(hp); float cell = ss(.1, .02, hexe(cc)), n = rnd(floor(hp - cc + .5)), near = exp(-ra / (46. * uS)) * ss(.0, .5, uHitP), zone = in2 * max(exp(min(o, 0.) / (13. * uS)), max(wv, near));
        add(c, uShC, zone * cell * q * uFine * (.3 + .2 * n + wv) * mix(.4, 1., foe), .35); add(c, vec3(1.), zone * wv * cell * uFine * sk * .6, .5);
        if (uCrack > 0. && foe > .5) {              // الشروخ شبكة واحدة طالعة من مكان الإصابة: نص الطريق عند التلتين، والجسم كله عند التلت
          vec2 wp = l + vec2(sin(l.y * .09), sin(l.x * .11)) * 5., v = vor(wp / 25. + 3.7); float reach = uCrack * uCrack * 215. * (.72 + .5 * v.y), far = ra / uS, t = v.x * 25. * uS, thin = mix(1.25, .5, clamp(far / max(reach, 1.), 0., 1.)), a = ss(reach, reach * .8, far) * in2 * uFine * sk * (.52 + .28 * f);
          add(c, vec3(.04, .07, .10), ss((1.6 * thin + .6) * uS + .7, .6 * uS * thin, t) * a * .55, 0.); add(c, mix(uShC, vec3(1.), .55), ss(.75 * uS * thin + .5, .15 * uS, t) * a, .2); add(c, uShC, exp(-t / (3. * uS)) * a * .22, .5);
        }
      }
    }
  }
  if (uHitP > 0.) {                                 // موجة من مكان الإصابة ماشية على الجسم
    float r = length(vP - uAt), R = uHitR, w = 13. * uS, ring = exp(-pow((r - R) / w, 2.)), k = uHitP;
    add(c, uHitC, in_ * ring * k * .85, .55); add(c, uHitC, rim * k * exp(-pow((r - R * .6) / (70. * uS), 2.)), .5); add(c, vec3(1.), in_ * exp(-r * r / (500. * uS * uS)) * k * k * .8, .6);
  }
  float sh = max(uShell, uBreak); if (sh > 0.) {    // الدرع: خلايا ماشية مع الجسم. في الكسر الخلايا بتقع واحدة واحدة
    vec2 hp = (vP - uCtr) / (15. * uS), cc = hexc(hp), id = floor(hp - cc + .5); float e = hexe(cc), cell = ss(.09, .02, e), n = rnd(id), near = exp(-length(vP - uAt) / (75. * uS)), gone = uBreak > 0. ? ss(n * .55, n * .55 + .25, 1. - uBreak) : 0.;
    float k = uBreak > 0. ? (1. - gone) : uShell * (.55 + .25 * sin(uT * 5. + n * 6.)), wide = ss(9. * uS, 2. * uS, d); vec3 tq = uShC;
    add(c, tq, wide * k * (.16 + cell * .75 + near * uBreak * .7), .4); float out_ = uBreak > 0. ? 9. + 46. * (1. - uBreak) * (1. - uBreak * .4) : 6.; add(c, mix(tq, vec3(1.), .6), exp(-abs(d - out_ * uS) / (2. * uS + .5)) * k * (uBreak > 0. ? uBreak : 1.), .4); // كسر: القشرة بتطير لبرّه
  }
  if (uSweep > 0.) {                                // الرجوع: خط نور طالع من الرجل، وتحته الجسم منوّر
    float y = uRect.y + uRect.w * (1. - uSweep * 1.15), below = ss(0., 8. * uS, vP.y - y), ln = exp(-pow((vP.y - y) / (4.5 * uS), 2.)), f = 1. - ss(.65, 1., uSweep);
    float grid = ss(.7, .95, sin(vP.y * 1.1 / uS)); add(c, vec3(1., .77, .25), in_ * below * f * (.28 + .4 * grid), .35); add(c, vec3(1., .95, .78), in_ * ln + exp(-max(d, 0.) / (26. * uS)) * ln * .6, .55); add(c, vec3(1., .85, .5), (rim + halo * .4) * below * f, .5);
  }
  o = c * uA;
}`;

// التفتّت: شبكة مثلثات على الخيال، كل واحد بيفك لوحده وبيطير. الحركة كلها في الـvertex shader
export const SHATTER_V = `
precision highp float; precision highp int; ${SS} in vec3 position; uniform vec2 uRes, uDir, uHit, uShift; uniform vec4 uRect, uGrid; uniform float uS, uT, uAlong, uSpeed, uSpread, uDrag, uGrav, uSwirl, uImplode, uStretch, uSize, uWave, uLife, uTop, uBig;
out vec3 vB; out vec2 vP; flat out vec4 vI;       // vI: عشوائي، وقت من ساعة ما فكّت، عمر، لمعة
${BODY}
void main() {
  int cell = gl_InstanceID / 2; float tri = float(gl_InstanceID - cell * 2), nx = uGrid.x; vec2 id = vec2(mod(float(cell), nx), floor(float(cell) / nx)), cs = uRect.zw / uGrid.xy;
  vec2 a = tri < .5 ? vec2(0.) : vec2(1.), b = tri < .5 ? vec2(1., 0.) : vec2(0., 1.), c = tri < .5 ? vec2(0., 1.) : vec2(1., 0.), v = position.x < -.5 ? a : position.x > .5 ? b : c, m = (a + b + c) / 3.;
  vec2 ctr = uRect.xy + (id + m) * cs, off = (v - m) * cs; float bone, d = body(ctr, bone);
  vB = position.x < -.5 ? vec3(1., 0., 0.) : position.x > .5 ? vec3(0., 1., 0.) : vec3(0., 0., 1.);
  float r1 = rnd(id + tri * 7.1 + 1.3), r2 = rnd(id * 1.7 + tri * 3.3 + 9.1), r3 = rnd(id * 2.3 + tri + 4.7);
  if (d > max(cs.x, cs.y) * .6) { gl_Position = vec4(2., 2., 2., 1.); vP = vec2(0.); vI = vec4(0.); return; }
  float wave = mix(length(ctr - uHit) / (330. * uS), (ctr.y - uRect.y) / uRect.w, uTop), t = uT - wave * uWave - r1 * .07, life = uLife * (.55 + .6 * r2); vec2 pos = ctr;
  float glint = .5;
  if (t > 0.) {
    vec2 away = ctr - uHit + (vec2(r1, r2) - .5) * 24. * uS; away = normalize(away + .001); float t2 = t;
    if (uImplode > 0.) { float k = min(1., t / .2); k = k * k; float an = k * 2.6; vec2 rel = ctr - uHit; pos = uHit + mat2(cos(an), sin(an), -sin(an), cos(an)) * rel * (1. - k * .94); t2 = max(0., t - .2); away = normalize(vec2(r1, r3) - .5 + .001); }
    float e = (1. - exp(-uDrag * t2)) / uDrag; vec2 dir = normalize(mix(away, uDir, uAlong) + (vec2(r2, r3) - .5) * uSpread + .0001);
    pos += dir * uSpeed * uS * (.35 + 1. * r3) * e + vec2(0., .5 * uGrav * uS * t2 * t2);
    if (uSwirl != 0.) { float an = uSwirl * e * (.4 + r1) * .6; vec2 rel = pos - uHit; pos = uHit + mat2(cos(an), sin(an), -sin(an), cos(an)) * rel; }
    float sp = (r1 - .5) * 22. * t2, ti = cos((6. + 14. * r2) * t + r3 * 6.), k = clamp(1. - t / life, 0., 1.); glint = mix(abs(ti), .5, uBig); ti = mix(ti, .8, uBig);             // uBig: جسم مالي الشاشة، القطع مابتلمعش وهي بتلف، وبتطير شظايا صغيرة
    off *= uSize * mix(1., 1.25, r3) * ss(0., .35, k); off.x *= mix(1., ti, ss(0., .12, t)); off *= mix(1., .2, uBig * ss(0., .1, t)); off = mat2(cos(sp), sin(sp), -sin(sp), cos(sp)) * off;
    if (uStretch > 1.) { float s = mix(1., uStretch, ss(0., .1, t)); vec2 n = vec2(-uDir.y, uDir.x); off = uDir * dot(off, uDir) * s + n * dot(off, n) / sqrt(s); }
  }
  vP = ctr + (v - m) * cs; vI = vec4(r1, t, life, glint); vec2 q = pos + off + uShift; gl_Position = vec4(q.x / uRes.x * 2. - 1., 1. - q.y / uRes.y * 2., 0., 1.);
}`;
export const SHATTER_F = `
precision highp float; precision highp int; ${SS} in vec3 vB; in vec2 vP; flat in vec4 vI; out vec4 o; uniform vec3 uCol, uHot; uniform float uT, uReal, uCalm, uBig;
${BODY}
void main() {
  float e = min(vB.x, min(vB.y, vB.z)), w = fwidth(e), edge = 1. - ss(w * .4, w * 1.8, e), t = vI.y; vec3 c; float a, ad;
  if (t <= 0.) {                                    // لسه ماسكة: الجسم بقى زجاج منوّر
    float bone, d = body(vP, bone), in_ = ss(1., -1., d), up = ss(0., .03, uReal); c = mix(uCol, uHot, vI.x * .75 + edge * .5); a = in_ * up * (.66 + .24 * vI.x + edge * .3) * mix(1., .65, uCalm); ad = .15;
  } else { float k = clamp(1. - t / vI.z, 0., 1.), hot = exp(-t * 5.); c = mix(uCol * (.72 + .28 * vI.w), uHot, clamp(hot * .7 + edge * .3 + pow(vI.w, 8.) * .6, 0., 1.)); a = (.78 + .22 * edge) * ss(0., .45, k) * (.75 + .25 * vI.w); ad = .12 + .3 * hot; a *= 1. - .3 * uBig * ss(0., .12, t); }
  if (a < .004) discard; o = vec4(c * a, a * (1. - ad));
}`;

// حواف الشاشة: ضربة باتجاهها، دم قليل، درع، راس، موت، وصفير. مستطيل واحد لكل ده
export const LENS_F = `
precision highp float; precision highp int; ${SS} in vec2 vP; out vec4 o; uniform vec2 uRes, uDir, uMiss; uniform float uT, uHurt, uHasDir, uLow, uHead, uShield, uDeath, uMissA, uFine, uBlind, uSoft;
float rnd(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(rnd(i), rnd(i + vec2(1., 0.)), f.x), mix(rnd(i + vec2(0., 1.)), rnd(i + 1.), f.x), f.y); }
float hexe(vec2 p) { const vec2 s = vec2(1., 1.7320508); vec2 a = mod(p, s) - s * .5, b = mod(p - s * .5, s) - s * .5; p = abs(dot(a, a) < dot(b, b) ? a : b); return .5 - max(dot(p, vec2(.5, .8660254)), p.x); }
void add(inout vec4 c, vec3 rgb, float a) { a = clamp(a, 0., 1.); c = c * (1. - a) + vec4(rgb, 1.) * a; }
void main() {
  vec2 q = vP / uRes * 2. - 1., n = normalize(q + .0001); float H = uRes.y * .5, r = length(q * vec2(.86, .94)), m = uFine > .5 ? ns(vP / H * 5. + vec2(0., uT * 1.6)) * .6 + ns(vP / H * 13. + vec2(0., uT * 3.)) * .4 : .5; vec4 c = vec4(0.);
  if (uDeath > 0.) { add(c, vec3(.10, .115, .13), uDeath * (.28 + .62 * ss(.35, 1.25, r))); }
  if (uLow > 0.) { float b = ss(.98 - uLow * .12, 1.36, r + (m - .5) * .22); add(c, vec3(.32, .05, .03), b * uLow * .9); add(c, vec3(1., .34, .1), uLow * ss(.6, .92, m) * ss(.85, 1.2, r) * .75); }
  if (uHurt > 0.) { float side = mix(.72, ss(-.25, .95, dot(n, uDir)), uHasDir), b = ss(.62, 1.28, r + (m - .5) * .3); add(c, mix(vec3(.75, .1, .04), vec3(1., .42, .12), ss(.4, .9, m)), b * side * uHurt); }
  if (uHead > 0.) { add(c, vec3(1., .93, .84), uHead * (.16 + .6 * ss(.45, 1.2, r))); }
  if (uShield > 0.) { float e = hexe(vP / (H * .2)), cell = ss(.1, .03, e), b = ss(.5, 1.15, r), k = rnd(floor(vP / (H * .2))); float z = b * uShield; add(c, vec3(.16, .85, .78), z * (.22 + cell * .75)); }
  if (uMissA > 0.) { float s = ss(.35, 1., dot(n, uMiss)), w = ss(.55, 1.2, r); add(c, vec3(.95, .97, 1.), s * w * uMissA * (.25 + .5 * m)); }
  // فلاش: بياض بيخف، ووراه بقعة بنفسجي في النص. مع «وميض أقل» رمادي هادي من غير بقعة
  if (uBlind > 0.) { float b = uBlind; add(c, vec3(.30, .24, .42), (1. - uSoft) * ss(0., .3, b) * exp(-dot(q, q) * 2.6) * .6); add(c, mix(vec3(1., .992, .965), vec3(.60, .61, .62), uSoft), b * (1.12 - .3 * r * (1. - b))); }
  o = c;
}`;

// الكاميرا نفسها وقت الضربة بس (أقل من نص ثانية): انفصال ألوان وزغللة. الفيديو بيروح لكارت الشاشة، مفيش قراية بكسلات
export const SPLIT_F = `
precision highp float; precision highp int; ${SS} in vec2 vP; out vec4 o; uniform sampler2D uVid; uniform vec2 uRes, uFit, uOff, uDir; uniform float uAmt, uBlur, uGray, uScale, uWide; uniform vec4 uShock;
vec2 at(vec2 p) { return .5 + ((p - uRes * .5 - uOff) / uScale) / uFit; }
void main() {
  vec2 P = vP; float lift = 0.;               // موجة الضغط: حلقة عدسة بتكبر وبتزق الصورة قدامها. uShock: مركز ونص قطر وقوة بالبكسل
  if (uShock.w > 0.) { vec2 d = vP - uShock.xy; float r = length(d) + .01, e = (r - uShock.z) / uWide, f = exp(-e * e); P -= d / r * uShock.w * f; lift = f * (.5 - .5 * e) * uShock.w * .0035; }
  vec2 c = (vP - uRes * .5) / uRes.y; vec2 s = uDir * uAmt + c * uAmt * 1.1 + (P - vP) * .12; vec3 v = vec3(texture(uVid, at(P + s)).r, texture(uVid, at(P)).g, texture(uVid, at(P - s)).b) + lift;
  if (uBlur > 0.) { vec3 b = v; for (int i = 1; i < 6; i++) { float k = float(i) / 5.; b += texture(uVid, at(uRes * .5 + (vP - uRes * .5) * (1. - k * .09 * uBlur) + s * (k - .5))).rgb; } v = mix(v, b / 6. + .05 * uBlur, min(1., uBlur * 1.4)); }
  o = vec4(mix(v, vec3(dot(v, vec3(.3, .6, .1))), uGray), 1.);
}`;
