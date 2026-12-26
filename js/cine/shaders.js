export const FULL_V=`
in vec3 position; uniform vec2 uRes; out vec2 vP;
void main() { vP = vec2(position.x * .5 + .5, .5 - position.y * .5) * uRes; gl_Position = vec4(position.xy, 0., 1.); }`;const e="precision highp float; precision highp int; precision highp sampler3D; in vec2 vP; out vec4 o; uniform vec2 uRes;",u=`uniform sampler2D uVid; uniform vec2 uFit, uOff, uRot; uniform float uScale;
vec2 fit(vec2 p) { p -= uRes * .5 + uOff; p = vec2(uRot.x * p.x + uRot.y * p.y, uRot.x * p.y - uRot.y * p.x); return .5 + p / uScale / uFit; }`,t="uniform vec3 uWb; uniform float uGain; vec3 expo(vec3 c) { c = c * c * uWb; return sqrt(c * uGain / (1. + c * (uGain - 1.))); }",o=`uniform sampler3D uLut, uLutB; uniform float uLutK, uMute, uDim, uPulse;
vec3 look(vec3 c) {
  vec3 t = clamp(c, 0., 1.) * (31. / 32.) + .5 / 32.; c = textureLod(uLut, t, 0.).rgb; if (uLutK < 1.) c = mix(textureLod(uLutB, t, 0.).rgb, c, uLutK);
  c += uPulse * c * (1. - c) * (c * 2. - 1.); float y = dot(c, vec3(.2126, .7152, .0722)); return mix(c, vec3(y), uMute) * uDim;
}`,i=`uniform vec4 uWarp; uniform vec2 uDir; uniform float uWide, uAmt, uBlur, uEdge;
vec3 bend(vec2 p, vec3 v, out vec2 P) {
  P = p; float lift = 0.;
  if (uWarp.w != 0.) { vec2 d = p - uWarp.xy; float r = length(d) + .01, e = (r - uWarp.z) / uWide, f = exp(-e * e); P -= d / r * uWarp.w * f; lift = clamp(f * (.5 - .5 * e) * uWarp.w * .0035, -.02, .03); v = tap(P); } // النور على حرف الموجة محدود: الحلقة بتعدّي على الشاشة كلها مع كل قنبلة، وكانت لوحدها بتعدّي 3 وميضات على حيطة فاتحة
  vec2 c = (p - uRes * .5) / uRes.y, s = uDir * uAmt + c * (uAmt * 1.1 + dot(c, c) * uEdge) + (P - p) * .12;
  if (dot(s, s) > .01) { v.r = tap(P + s).r; v.b = tap(P - s).b; }
  if (uBlur > 0.) { vec3 b = v; for (int i = 1; i < 6; i++) { float k = float(i) / 5.; b += tap(uRes * .5 + (p - uRes * .5) * (1. - k * .09 * uBlur) + s * (k - .5)); } v = mix(v, b / 6., min(1., uBlur * 1.4)); }
  return v + lift;
}`,c=`uniform sampler2D uNoise; uniform vec2 uJit; uniform float uVig, uGrain, uPx;
float vig() { vec2 e = vP / uRes - .5; float f = dot(e, e) * 2.; return 1. - uVig * f * f; }
float grain(float y) { return (texture(uNoise, gl_FragCoord.xy / (128. * uPx) + uJit).r - .5) * uGrain * (1.15 - .75 * y); }`;export const CAM2_F=`${e} ${u} ${t} uniform vec2 uStep; uniform float uSharp, uFloor, uClean;
void main() {
  vec2 u = fit(vP); vec3 c = texture(uVid, u).rgb, a = (texture(uVid, u + vec2(uStep.x, 0.)).rgb + texture(uVid, u - vec2(uStep.x, 0.)).rgb + texture(uVid, u + vec2(0., uStep.y)).rgb + texture(uVid, u - vec2(0., uStep.y)).rgb) * .25, d = c - a;
  float e = smoothstep(uFloor * .6, uFloor * 1.8, abs(dot(d, vec3(.3, .6, .1)))); o = vec4(expo(max(c + clamp(d * uSharp, -.07, .07) * e - d * uClean * (1. - e), 0.)), 0.);
}`,CAM1_F=`${e} ${u} uniform float uShow; vec3 tap(vec2 p) { return texture(uVid, fit(p)).rgb; } ${i} ${t} ${o}
void main() { vec2 P; o = vec4(look(expo(bend(vP, tap(vP), P))), 1.) * uShow; }`,CAM1T_F=`${e} ${u} uniform float uShow; vec3 tap(vec2 p) { ivec2 S = textureSize(uVid, 0); return texelFetch(uVid, clamp(ivec2(fit(p) * vec2(S)), ivec2(0), S - 1), 0).rgb; } ${i} ${t} ${o}
void main() { vec2 P; o = vec4(look(expo(bend(vP, tap(vP), P))), 1.) * uShow; }`,FILM1_F=`${e} ${c} void main() { o = vec4(vec3(.5 * vig() * (1. + grain(.4) * 2.)), 1.); }`,GRADE_F=`${e} uniform sampler2D uScene; uniform vec2 uMove, uPix; uniform float uSoft, uShow;
vec2 at(vec2 p) { return vec2(p.x, uRes.y - p.y) / uRes; } vec3 tap(vec2 p) { return texture(uScene, at(p)).rgb; } ${i} ${o} ${c}
void main() {
  vec4 m = texture(uScene, at(vP)); vec3 c = m.rgb; vec2 P;
  c = bend(vP, c, P);
  if (m.a > .02) { vec2 k = uPix * .55, j = vec2(k.x, -k.y); c = mix(c, (tap(P + uMove * .4 + k) + tap(P - uMove * .4 - k) + tap(P + uMove + j) + tap(P - uMove - j)) * .25, min(1., m.a) * uSoft); }
  c = look(c) * vig(); o = vec4(c + grain(c.g), 1.) * mix(min(1., m.a), 1., uShow);
}`,SMALL_F=`${e} uniform sampler2D uVid; void main() { vec2 q = 1. / uRes / 4.; vec3 s = vec3(0.); for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) s += texture(uVid, (gl_FragCoord.xy - .5) / uRes + (vec2(x, y) + .5) * q).rgb; o = vec4(s / 16., 1.); }`,TILE_F=`${e} ${u} ${t} ${o} uniform float uVig; void main() { vec2 e = vP / uRes - .5; float f = dot(e, e) * 2.; o = vec4(look(expo(texture(uVid, fit(vec2(vP.x, uRes.y - vP.y))).rgb)) * (1. - uVig * f * f), 1.); }`,PLATE_F=`${e} uniform sampler2D uTex; void main() { o = texture(uTex, vP / uRes); }`;
