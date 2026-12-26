import*as b from"three";export const W=.52,D=.38,BOT=-.19,SEAM=.06,TOP=.19,HINGE=[SEAM,-D/2-.005],NOZ=[[-.17,-.115],[.17,-.115],[-.17,.115],[.17,.115]];const F=BOT-.02;class G{constructor(){this.p=[],this.n=[],this.k=[],this.l=[]}tri(t,h,o,s,u,v){for(const n of[t,h,o])this.p.push(n[0],n[1],n[2]),this.n.push(s[0],s[1],s[2]),this.k.push(u),this.l.push(v)}poly(t,h,o,s){const[u,v,n]=t,a=[v[0]-u[0],v[1]-u[1],v[2]-u[2]],f=[n[0]-u[0],n[1]-u[1],n[2]-u[2]];let l=[a[1]*f[2]-a[2]*f[1],a[2]*f[0]-a[0]*f[2],a[0]*f[1]-a[1]*f[0]];const p=Math.hypot(...l)||1;l=l.map(e=>e/p);const m=t.reduce((e,x)=>e+x[0],0)/t.length-s[0],r=t.reduce((e,x)=>e+x[1],0)/t.length-s[1],i=t.reduce((e,x)=>e+x[2],0)/t.length-s[2];l[0]*m+l[1]*r+l[2]*i<0&&(t=t.slice().reverse(),l=l.map(e=>-e));for(let e=1;e+1<t.length;e++)this.tri(t[0],t[e],t[e+1],l,h,o)}box(t,h,o,s,u=0,v={}){const[n,a,f]=t,[l,p,m]=h,r=(i,e,x,A,y,d)=>[n+i*(l-A),a+e*(p-y),f+x*(m-d)];for(const i of[1,-1])this.poly([r(i,-1,-1,0,o,o),r(i,1,-1,0,o,o),r(i,1,1,0,o,o),r(i,-1,1,0,o,o)],v[i>0?"px":"nx"]??s,u,t),this.poly([r(-1,i,-1,o,0,o),r(1,i,-1,o,0,o),r(1,i,1,o,0,o),r(-1,i,1,o,0,o)],v[i>0?"py":"ny"]??s,u,t),this.poly([r(-1,-1,i,o,o,0),r(1,-1,i,o,o,0),r(1,1,i,o,o,0),r(-1,1,i,o,o,0)],v[i>0?"pz":"nz"]??s,u,t);if(!(o<=0)){for(const i of[1,-1])for(const e of[1,-1])this.poly([r(i,e,-1,0,o,o),r(i,e,1,0,o,o),r(i,e,1,o,0,o),r(i,e,-1,o,0,o)],s,u,t),this.poly([r(-1,i,e,o,0,o),r(1,i,e,o,0,o),r(1,i,e,o,o,0),r(-1,i,e,o,o,0)],s,u,t),this.poly([r(i,-1,e,0,o,o),r(i,1,e,0,o,o),r(i,1,e,o,o,0),r(i,-1,e,o,o,0)],s,u,t);for(const i of[1,-1])for(const e of[1,-1])for(const x of[1,-1])this.poly([r(i,e,x,0,o,o),r(i,e,x,o,0,o),r(i,e,x,o,o,0)],s,u,t)}}cyl(t,h,o,s,u,v=0,n=10,a=!1){const f=(p,m)=>{const r=Math.cos(p)*h,i=Math.sin(p)*h;return s==="x"?[t[0]+m,t[1]+r,t[2]+i]:[t[0]+r,t[1]+m,t[2]+i]},l=p=>s==="x"?[0,Math.cos(p),Math.sin(p)]:[Math.cos(p),0,Math.sin(p)];for(let p=0;p<n;p++){const m=p/n*6.2832,r=(p+1)/n*6.2832,i=f(m,-o/2),e=f(r,-o/2),x=f(r,o/2),A=f(m,o/2),y=l(m),d=l(r),z=[e[0]-i[0],e[1]-i[1],e[2]-i[2]],L=[x[0]-i[0],x[1]-i[1],x[2]-i[2]],O=[z[1]*L[2]-z[2]*L[1],z[2]*L[0]-z[0]*L[2],z[0]*L[1]-z[1]*L[0]],M=O[0]*y[0]+O[1]*y[1]+O[2]*y[2]>0?[[i,y],[e,d],[x,d],[i,y],[x,d],[A,y]]:[[i,y],[x,d],[e,d],[i,y],[A,y],[x,d]];for(const[g,w]of M)this.p.push(...g),this.n.push(...w),this.k.push(u),this.l.push(v);if(!a){const g=w=>{const k=s==="x"?[t[0]+w*o/2,t[1],t[2]]:[t[0],t[1]+w*o/2,t[2]];this.poly([k,f(m,w*o/2),f(r,w*o/2)],u,v,t)};g(1),g(-1)}}}build(){const t=new b.BufferGeometry;return t.setAttribute("position",new b.Float32BufferAttribute(this.p,3)),t.setAttribute("normal",new b.Float32BufferAttribute(this.n,3)),t.setAttribute("aPart",new b.Float32BufferAttribute(this.k,1)),t.setAttribute("aLid",new b.Float32BufferAttribute(this.l,1)),t.computeBoundingSphere(),t}}export function crateGeo(){const c=new G,t=(SEAM-BOT)/2,h=BOT+t,o=W/2-.02,s=D/2-.02;c.box([0,h,0],[o,t,s],.022,0,0,{py:4});for(const n of[BOT+.055,SEAM-.075])c.box([0,n,0],[o+.008,.011,s+.008],.014,0);c.box([0,SEAM-.026,0],[o+.0045,.0075,s+.0045],.016,3),c.box([0,SEAM-.004,0],[o+.003,.004,s+.003],.012,1);for(const n of[-1,1])for(const a of[-1,1])c.box([n*(o-.015),BOT+.035,a*(s-.015)],[.038,.038,.038],.012,2);for(const n of[-1,1])c.box([0,BOT-.008,n*.058],[o-.03,.011,.024],.008,1);for(const n of[-1,1]){c.box([n*.13,SEAM-.03,s+.009],[.034,.03,.007],.006,2),c.box([n*.13,SEAM-.012,s+.017],[.02,.04,.008],.006,2),c.box([n*.13,SEAM-.058,s+.02],[.024,.006,.007],.004,1),c.cyl([n*.13,HINGE[0],HINGE[1]-.008],.015,.09,"x",2),c.box([n*(o+.028),BOT+.12,0],[.008,.012,.075],.005,1);for(const a of[-1,1])c.box([n*(o+.016),BOT+.12,a*.07],[.014,.013,.012],.004,1)}c.box([0,BOT+.085,s+.007],[.055,.022,.006],.006,1),c.box([0,BOT+.085,s+.013],[.036,.009,.004],.003,5);for(const[n,a]of NOZ)c.cyl([n,F+.012,a],.024,.026,"y",2,0,10,!0),c.cyl([n,F+.02,a],.016,.012,"y",1,0,8);const u=(TOP-SEAM)/2,v=SEAM+u*.85;c.box([0,v,0],[o+.004,u*.85,s+.004],.024,0,1,{ny:4}),c.box([0,TOP-.012,0],[o-.065,.01,s-.055],.01,0,1);for(const n of[-.05,.05])c.box([0,TOP-.001,n],[o-.09,.005,.011],.004,1,1);for(const n of[-1,1])for(const a of[-1,1])c.box([n*(o-.013),SEAM+.045,a*(s-.013)],[.038,.036,.038],.012,2,1);for(const n of[-1,1])c.box([n*.13,SEAM+.028,s+.011],[.024,.013,.008],.005,2,1);return c.build()}export function flameGeo(){const c=[],t=[];for(const[u,v]of NOZ)for(const[n,a]of[[1,0],[0,1]]){const f=[[u-n*.045,F,v-a*.045,0,0],[u+n*.045,F,v+a*.045,1,0],[u+n*.045,F-.26,v+a*.045,1,1],[u-n*.045,F-.26,v-a*.045,0,1]];for(const l of[0,1,2,0,2,3])c.push(f[l][0],f[l][1],f[l][2]),t.push(f[l][3],f[l][4])}const s=new b.BufferGeometry;return s.setAttribute("position",new b.Float32BufferAttribute(c,3)),s.setAttribute("uv",new b.Float32BufferAttribute(t,2)),s.computeBoundingSphere(),s}export const CRATE_V=`
attribute float aPart, aLid; uniform float uLid, uLidY;
varying vec3 vN, vW, vO, vON; varying float vPart, vLid;
void main() {
  vec3 p = position, n = normal;
  if (aLid > .5) { p.y -= ${HINGE[0].toFixed(4)}; p.z -= ${HINGE[1].toFixed(4)}; float c = cos(uLid), s = sin(uLid); p = vec3(p.x, p.y * c + p.z * s, -p.y * s + p.z * c); n = vec3(n.x, n.y * c + n.z * s, -n.y * s + n.z * c); p.y += ${HINGE[0].toFixed(4)} + uLidY; p.z += ${HINGE[1].toFixed(4)}; }
  vO = position; vON = normal; vPart = aPart; vLid = aLid; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * w;
}`,CRATE_F=`
uniform vec3 uCol, uHot, uKey, uAmb; uniform float uA, uGlow, uFill, uLeak, uOpen, uLamp, uCut, uGray, uDim, uQ;
varying vec3 vN, vW, vO, vON; varying float vPart, vLid;
float h3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main() {
  int id = int(vPart + .5); vec3 n = normalize(vN), V = normalize(cameraPosition - vW), L = normalize(vec3(-.45, .85, .35)), H = normalize(L + V);
  vec3 on = abs(vON); float edge = 1. - smoothstep(.86, .97, max(on.x, max(on.y, on.z))), nz = uQ > .5 ? vn(vO * 34.) * .6 + vn(vO * 110.) * .4 : .5;   // الجودة الخفيفة: من غير ملمس الدهان
  float dif = max(dot(n, L), 0.), hemi = .5 + .5 * n.y, fr = pow(1. - max(dot(n, V), 0.), 3.), ao = mix(.62, 1., smoothstep(${BOT.toFixed(3)}, ${(BOT+.14).toFixed(3)}, vO.y));
  vec3 amb = uAmb * mix(vec3(.55, .5, .46), vec3(.95, 1., 1.05), hemi);
  vec3 c; float sp = 0., ks = 0.;
  if (id == 0) { vec3 paint = vec3(.25, .285, .235) * (.9 + .2 * nz); c = mix(paint, vec3(.52, .52, .5) * (.8 + .3 * nz), edge * .6 * smoothstep(.25, .75, nz + .2)); sp = 18.; ks = .16 + .25 * edge; }
  else if (id == 1) { c = vec3(.065, .068, .072) * (.9 + .2 * nz); sp = 10.; ks = .1; }
  else if (id == 2) { c = vec3(.46, .47, .48) * (.75 + .35 * nz); sp = 46.; ks = .7; }
  vec3 col;
  if (id <= 2) {
    col = c * (amb + uKey * dif * .95) * ao + uKey * pow(max(dot(n, H), 0.), sp) * ks + uCol * fr * .16 * (1. - uGray);
    float seam = exp(-pow((vO.y - ${SEAM.toFixed(3)}) * 48., 2.)) * uLeak; col += uHot * seam * .55 * (1. - uGray);   // النور اللي بيهرب من فتحة الغطا على الصندوق نفسه
  } else if (id == 3) {
    float a = abs(atan(vO.x, vO.z)) / 3.14159, full = step(a, uFill) * step(.001, uFill), head = exp(-pow((a - uFill) * 26., 2.)) * step(.001, uFill) * step(uFill, .995);
    col = uCol * (.3 + .75 * uGlow) * (1. - .45 * uDim) + uHot * (full * .95 + head * 1.4);
    col = mix(col, vec3(1., .36, .1) * 1.3, uCut);
  } else if (id == 4) {   // جوه: النور أقوى في النص. وجوه الغطا بطانة غامقة بينعكس عليها النور
    float mid = 1. - .55 * min(1., length(vO.xz / vec2(${(W/2).toFixed(3)}, ${(D/2).toFixed(3)})));
    col = vLid > .5 ? vec3(.07, .075, .08) * (uAmb + uKey * .3) + (uHot * .4 + uCol * .3) * (.12 + .32 * uOpen + .25 * uLeak) * mid : (uHot * (.2 + 1.05 * uOpen) + uCol * (.3 + .6 * uLeak)) * mid;
    if (vLid < .5) {   // مشربية: شبكة نجوم بتمان أركان (مربع ومربع لافف 45) فوق النور، والنور طالع من بينها. الخط على قد البكسل (fwidth) فمابيرعشش
      vec2 g = vO.xz * 15., a = abs(fract(g) - .5); float st = min(max(a.x, a.y), (a.x + a.y) * .7071), e = max(a.x, a.y), w = fwidth(st) * 1.2 + .02;
      float ln = max(1. - smoothstep(w, w * 2., abs(st - .3)), 1. - smoothstep(w, w * 2., .5 - e));
      col *= 1. - .78 * ln;
    }
  }
  else col = uCol * (.35 + 1.15 * uLamp) + uHot * uLamp * .4;
  if (id >= 3) col = mix(col, vec3(dot(col, vec3(.3, .5, .2))) * .32, uGray);
  gl_FragColor = vec4(col, uA);
}`,FLAME_V="varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",FLAME_F=`
uniform float uThrust, uT, uA; varying vec2 vUv;
void main() {
  float x = vUv.x * 2. - 1., y = vUv.y, len = .25 + .75 * uThrust * (.92 + .08 * sin(uT * 18. + vUv.x * 3.)), body = smoothstep(len, len * .2, y);
  float core = exp(-x * x * 26.) * smoothstep(len * .55, 0., y), halo = exp(-x * x * 5.) * body;
  vec3 c = vec3(.85, .92, 1.) * core * 1.4 + vec3(1., .55, .2) * halo * .75;
  float ink = exp(-x * x * 3.) * smoothstep(len * 1.15, len * .15, y) * .4;
  gl_FragColor = vec4(c * uThrust * uA, ink * uThrust * uA);
}`;
