// الخط السينمائي: الكاميرا بتترسم جوه #gl، وفوقها المؤثرات والسلاح، وفي الآخر تلوين واحد على الصورة كلها.
// كل فريم: begin() ← fx.back() ← سلاح الخصم ← السلاح ← fx.front() ← end(). العين بتقرا <video> الخام زي ما هي.
// q = 2: الصورة كلها بتتنسخ وتتلوّن. q = 1: الكاميرا بتتلوّن وهي بتترسم، وطبقة أطراف وحبيبات على الكل (من غير نسخ).
// q = 0، أو الكاميرا لسه ماجابتش كادر فعلي: الـ<video> اللي تحت بيبان زي زمان بـfilter وtransform. الفيديو عمره ما بيتخفي، والـshader بيظهر فوقه بنعومة (uShow)، فالتبديل من غير سواد ولا قفزة.
// الوميض: أي حاجة هنا بتغيّر سطوع الشاشة إما بإذن fx.lens.light() (النبضة)، أو بطيئة وفي اتجاه واحد لحد ما تخلص (الشكل، التعريض، الظهور). الفحص: tests/cine.mjs ‏ONLY=flash
// التسجيل (س3، js/cine/clip.js ورا مفتاح CLIP تحت): cine.canvas هو نفسه #gl وفيه الناتج النهائي لما cine.mode > 0، فـcaptureStream() عليه كفاية.
// المفاتيح مقفولة = clip مابيتحمّلش، وthis.clip فاضي (moment وonrec مابيعملوش حاجة).
import * as THREE from 'three';
import { LOOKS, IDS, BASE, N, bake, soft } from './looks.js';
import { Gov } from './gov.js';
import { CAM1_F, CAM1T_F, CAM2_F, FILM1_F, GRADE_F, TILE_F, PLATE_F } from './shaders.js';
import { quad } from './quad.js';
import { RoomMap } from './room.js';
import { ON as CAM2_ON, CAM2 } from '../camera.js';
import { RECOIL } from '../viewmodel/recoil.js';

// مفاتيح التسجيل (CINE_PLAN 4.1 لـ4.3 و4.6). كلها false = clip.js مابيتحمّلش، ومفيش MediaRecorder ولا captureStream ولا زرار ولا ملف زيادة في أول فتحة.
// rec: «سجّل» و«صورة» و«لقطاتك». back: آخر 15 ثانية (q2 بس) و«احفظ اللقطة» والقتلات المميزة. mp4: mp4 حتى برّه Safari (للتجربة على Android).
// للتجربة: ‎?clip=1 (rec وback)، أو ‎?clip=rec,back,mp4. مايتفتحش افتراضيًا غير بعد التجربة على iPhone وAndroid (4.7)
export const CLIP = { rec: false, back: false, mp4: false };
try { const s = new URLSearchParams(location.search).get('clip'); if (s) for (const k of Object.keys(CLIP)) if (s === '1' ? k !== 'mp4' : s.split(',').includes(k)) CLIP[k] = true; } catch { }
const CLIP_ON = CLIP.rec || CLIP.back;
// وضع المصوّر (CINE_PLAN 4.4، js/cine/crew.js): موبايل زيادة بيدخل الغرفة مصوّر مش لاعب. مقفول = crew.js مابيتحمّلش ومفيش زرار. للتجربة: ‎?cam=1
export const CREW = (() => { try { return new URLSearchParams(location.search).get('cam') === '1'; } catch { return false; } })();
const U = value => ({ value }), V2 = (x = 0, y = 0) => U(new THREE.Vector2(x, y)), _s = new THREE.Vector2(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), ID = new THREE.Quaternion();
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const TW = 192, TH = 108;             // مقاس صورة المعرض
const PUSH = 65;                     // سرعة الزنبرك في js/fx/lens.js لكل بكسل عايزينه في القمة، على 60 فريم (على 30 القمة أقل بحوالي الربع)
const SWAP = .6, FADE = .45;         // ثواني: النقلة بين شكلين، وظهور الكاميرا من الـshader. أكتر من نص ثانية للشكل عشان اللي بيقلّب بسرعة مايعملش وميض

// CAM2 مقفول (الافتراضي): ولا CamTune ولا ملفه بيتحمّل. tick بترجع على طول زي ما كانت بتعمل جوه CamTune، وlog فاضي
const IDLE = { log: [], tick() { }, reset() { } };

const SOFT = Object.fromEntries(IDS.map(id => [id, soft(LOOKS[id])]));
function table(look) {
  const t = new THREE.Data3DTexture(bake(look), N, N, N); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
// حبيبات الفيلم: ضوضاء متنعّمة شعرة، 128×128 بتتكرر من غير حرف
function noise(M = 128) {
  const a = Float32Array.from({ length: M * M }, () => Math.random() + Math.random() + Math.random() - 1.5), d = new Uint8Array(M * M), at = (x, y) => a[(y + M) % M * M + (x + M) % M];
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) d[y * M + x] = clamp(127.5 + 95 * (at(x, y) * .62 + (at(x + 1, y) + at(x - 1, y) + at(x, y + 1) + at(x, y - 1)) * .22), 0, 255);
  const t = new THREE.DataTexture(d, M, M, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

export class Cine {
  // pose(t) ← لفّة الموبايل في العالم الثابت وقت t (main.js: worldAt). permit() ← إذن النور الكبير (fx.lens.light). nudge(x, y, لفّة, زووم) ← زنبرك الصورة (fx.lens.kick)
  constructor(renderer, { video, pose = () => ID, look, permit, nudge } = {}) {
    this.r = renderer; this.v = video; this.pose = pose; this.canvas = renderer.domElement; this.mode = 0; this.zoom = 1; this.w = this.h = 1; this.calm = false; this.grain = 1; this.tables = {}; this.stats = { ms: 0 }; this.permit = permit || (() => this.pulsed > .54); this.css = {}; this.nudge = nudge; this.way = 1; this.power = U(1);
    this.tex = new THREE.VideoTexture(video); this.tex.flipY = false; this.shot = null; const show = this.show1 = U(0);
    const res = this.res = V2(1, 1), vid = U(this.tex), fit = this.fit = { uVid: vid, uFit: V2(1, 1), uOff: V2(), uRot: V2(1, 0), uScale: U(1) };
    const E = this.E = { uWb: U(new THREE.Vector3(1, 1, 1)), uGain: U(1) }, L = this.L = { uLut: U(null), uLutB: U(null), uLutK: U(1), uMute: U(0), uDim: U(1), uPulse: U(0) }, B = this.B = { uWarp: U(new THREE.Vector4()), uDir: V2(.7, .2), uWide: U(1), uAmt: U(0), uBlur: U(0), uEdge: U(0) }, F = this.F = { uNoise: U(noise()), uJit: V2(), uVig: U(0), uGrain: U(0), uPx: U(1) };
    this.S = { uScene: U(null), uMove: V2(), uPix: V2(), uSoft: U(.5) }; this.C = { uStep: V2(), uSharp: U(.5), uFloor: U(.01), uClean: U(0) };
    this.cam2 = quad(CAM2_F, { uRes: res, ...fit, ...E, ...this.C }); this.cam1 = quad(CAM1_F, { uRes: res, uShow: show, ...fit, ...B, ...E, ...L }); this.texel1 = () => this.cam1t ||= quad(CAM1T_F, { uRes: res, uShow: show, ...fit, ...B, ...E, ...L }); /* q=1 بحدّة (CAM2.crisp): بيتعمل أول مرة بس */ this.film = quad(FILM1_F, { uRes: res, ...F }, 'mul'); this.final = quad(GRADE_F, { uRes: res, uShow: show, ...this.S, ...B, ...L, ...F });
    this.plateQ = quad(PLATE_F, { uRes: res, uTex: U(null) }, 'over'); this.topQ = null; this.tileQ = quad(TILE_F, { uRes: V2(TW, TH), uVid: vid, uFit: V2(), uOff: V2(), uRot: V2(1, 0), uScale: U(1), uLut: U(null), uLutB: L.uLutB, uLutK: U(1), ...E, uMute: U(0), uDim: U(1), uPulse: U(0), uVig: U(0) });
    this.room = new RoomMap(renderer, video, this.tex); this.camq = IDLE; if (CAM2_ON) import('./cam.js').then(({ CamTune }) => { this.camq = new CamTune(video); }).catch(e => console.warn('cam2', e)); if (CLIP_ON) import('./clip.js').then(({ Clip }) => { this.clip ||= new Clip(this, CLIP); }).catch(e => console.warn('clip', e)); this.def = {}; this.show = 0; this.id = LOOKS[look] ? look : BASE; this.snap(); this.reset();
    renderer.domElement.addEventListener('webglcontextlost', () => this.stale());
  }
  // الـcontext ضاع: اللي على كارت الشاشة راح معاه، بس three بتسيب على كل texture سامع dispose من الجيل القديم. لو clear() ندهته بعد الرجوع بيمسح حاجة مش بتاعة الـcontext الجديد
  // (WebKit: INVALID_OPERATION: delete: object does not belong to this context). فبنشيله، والجديد بيتسجّل لوحده أول ما الحاجة تترسم تاني. _listeners من three 0.170 (vendor)
  stale() { for (const o of [this.shot, this.tex, this.tileRT, this.tileRT?.texture, this.plateQ.u.uTex.value, this.topQ?.u.uTex.value, this.F.uNoise.value, ...Object.values(this.tables)]) if (o?._listeners) delete o._listeners.dispose; }
  // وقت «بنجهّز السلاح»: كل الـshaders والجداول الخمسة (جدول في كل لفة، عشان الشاشة ماتقفش)، فمفيش حاجة بتتحسب وسط اللعب
  warm() { return this.warming ||= this.prep(); }
  // تسخين الرسم قبل «اضرب!» (js/cine/warm.js، s24): السلاحين والقنبلة على كل حالة هتتشاف، حتة حتة بين الفريمات. main.js بيندهها مع دخول اللوبي، والملف بيتحمّل ساعتها
  prime(o) { return (this.priming ||= import('./warm.js').then(({ Prime }) => this.primer = new Prime(this), e => { this.priming = null; throw e; })).then(p => p.bind(o)).catch(e => console.warn('prime', e)); }
  async prep() { this.L.uLut.value = this.L.uLutB.value = this.lut(this.cur); for (const p of [this.cam2, this.cam1, this.film, this.final, this.plateQ, this.tileQ, this.room.small, ...CAM2.crisp ? [this.texel1()] : []]) p.warm(this.r); for (const id of IDS) if (!this.tables[id]) { await new Promise(r => setTimeout(r)); this.lut(id); } return true; }
  reset() { this.zoom = 1; this.over = null; this.x = this.y = this.rot = this.punch = 0; this.mix = { mute: 0, dim: 1, edge: 0 }; this.goal = { mute: 0, dim: 1, edge: 0 }; this.pulsed = 9; this.beat = 0; this.has = false; this.split(0); this.warp(null); }
  resize(w, h) { this.w = w; this.h = h; this.res.value.set(w, h); }

  // ---------- الشكل ----------
  // الاختيار بيتسجّل على طول، والصورة بتتنقل في SWAP ثانية. اختيار وسط النقلة بيستنى لما تخلص، فأسرع تقليب = نقلة كاملة ورا نقلة
  get look() { return this.id; }
  set look(id) { if (!LOOKS[id]) id = BASE; if (id === this.id) return; this.id = id; this.onlook?.(id); }
  lut(id) { if (!this.tables[id]) this.r.initTexture(this.tables[id] = table(LOOKS[id])); return this.tables[id]; }
  snap() { this.from = this.cur = this.id; this.k = 1; this.turn(0); }
  turn(dt) {
    const L = this.L; if (this.k < 1) this.k = Math.min(1, this.k + dt / SWAP); else if (this.id !== this.cur) { this.from = this.cur; this.cur = this.id; this.k = 0; } if (this.warming) { L.uLut.value = this.lut(this.cur); L.uLutB.value = this.lut(this.from); }
    const e = L.uLutK.value = this.k * this.k * (3 - 2 * this.k), a = LOOKS[this.from], b = LOOKS[this.cur], d = this.def; d.vig = a.vig + (b.vig - a.vig) * e; d.grain = a.grain + (b.grain - a.grain) * e; d.sharp = a.sharp + (b.sharp - a.sharp) * e; this.soft = SOFT[this.from] + (SOFT[this.cur] - SOFT[this.from]) * e;
  }

  // ---------- الكاميرا: كلها قيم بتفضل لحد ما تتغيّر، وبتتحط كل فريم من صاحبها ----------
  shake(x = 0, y = 0, rot = 0, punch = 0) { this.x = x; this.y = y; this.rot = rot; this.punch = punch; }             // بكسل ودرجات. التكبير اللي بيخبّي الحواف بيتحسب لوحده
  // هزّة الطلقة على الصورة: الأرقام من RECOIL[id].cam وبس (بكسل من شاشة ارتفاعها 390)، والزنبرك في fx.lens. الجنب واللفّة بيعكسوا كل طلقة. وميض أقل: ربع الهزّة ومن غير زووم
  kick(id) { const c = RECOIL[id]?.cam; if (!c || !this.nudge) return; const k = (this.calm ? .25 : 1) * PUSH, px = k * this.h / 390, s = this.way = -this.way; this.nudge(c.x * s * px, c.y * px, c.roll * s * k, this.calm ? 0 : c.zoom); }
  split(v = 0, { x = .7, y = .2, blur = 0 } = {}) { const B = this.B; B.uAmt.value = v; B.uBlur.value = blur; if (v) B.uDir.value.set(x, y); }   // انفصال الألوان بالبكسل
  warp(o) { const B = this.B; if (!o?.k) { B.uWarp.value.w = 0; return; } B.uWarp.value.set(o.x, o.y, o.r, o.k); B.uWide.value = o.wide || Math.max(12, o.r * .24); } // موجة انفجار: مركز ونص قطر وقوة بالبكسل
  mute(v = 0, dim = 1) { this.goal.mute = clamp(v); this.goal.dim = dim; }                                                // ألوان بتبهت (دم قليل، موت)
  set scope(v) { this.goal.edge = clamp(+v); }                                                                              // حافة عدسة السكوب
  // نبضة تباين مع القتلة. نور كبير زي غيره: بإذن، ومؤثر القتلة في نفس اللحظة معاه نور واحد. ممنوع = مفيش نبضة، ولا بتتأجّل. نور المكان نفسه بيتغيّر (باب بيتفتح) = ممنوع برضه
  pulse(v = 1) { if (!this.mode || this.room.restless(this.now) || !this.permit()) return false; this.pulsed = 0; this.beat = this.calm ? v * .3 : v; return true; }
  // لوحة فوق الكاميرا وتحت المؤثرات (عروسة المعرض). null = مفيش. stamp بيتغيّر لما الرسمة تتغيّر
  plate(c, stamp = '') { if (!c) { this.over = null; return; } const k = c.width + 'x' + c.height + stamp; if (this.over !== c || this.stamp !== k) { this.plateQ.u.uTex.value?.dispose(); const t = new THREE.CanvasTexture(c); t.flipY = false; t.premultiplyAlpha = true; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.plateQ.u.uTex.value = t; this.over = c; this.stamp = k; } }

  // نهاية الماتش والرجوع للرئيسية: مفيش أي حاجة من الكاميرا تفضل، لا أرقام ولا صور ولا نسخ على كارت الشاشة. أي قراية لسه جارية بتترمي
  clear() { this.clip?.stop(); this.top(null); this.camq.reset(); this.reset(); this.room.restore(); this.room.clear(); this.show = 0; this.mode = 0; this.shot?.dispose(); this.shot = this.S.uScene.value = null; this.tex.dispose(); this.tileRT?.dispose(); this.tileRT = null; this.tiling = 0; if (this.tileBuf) { this.tileBuf.fill(0); this.tileBuf = this.tileOut = null; } }

  // المؤثرات: الشكل بيكبّر الفرق بين الغامق والفاتح، فالنور المضاف (وهج، شرر) بيترسم أقل بنفس النسبة (power) ويطلع بعد التلوين زي ما اتصمم، وحد الوميض مايتكسرش.
  // المعتم (دخان، تراب، شاشة الموت) زي ما هو: لو اتغمّق هو كمان وميض القنبلة على خلفية فاتحة بيزيد، ولو شفّ الخصم بيبان من ورا الدخان. الجودة 1 و0 مابيلوّنوش المرسوم أصلًا فالقوة 1
  // بتتنده بعد fx.load() وقت التحميل. بترجّع true لو الـshaders اتغيّرت ومحتاجة تتجهّز (fx.warm)
  tame(scenes) {
    let n = 0; for (const s of scenes) s.traverse(({ material: m }) => { if (!m?.isRawShaderMaterial || m.uniforms.uPower) return; n++; m.uniforms.uPower = this.power; });
    for (const s of scenes) s.traverse(({ material: m }) => { if (!m?.isRawShaderMaterial || /uPower/.test(m.fragmentShader)) return; m.fragmentShader = m.fragmentShader.replace('void main()', 'void fx()') + '\nuniform float uPower; void main() { fx(); o.rgb *= mix(uPower, 1., clamp(o.a, 0., 1.)); }'; m.needsUpdate = true; n++; }); return n > 0;
  }

  // ---------- للسلاح ----------
  env() { return this.room.env.texture; }                                   // PMREM. نفس الـtexture طول اللعب ومحتواها بيتغيّر
  sun() { const r = this.room; return { dir: r.dir, color: r.color, k: r.k }; } // dir في العالم الثابت، k من 0 (مفيش نور واضح) لـ1
  get light() { return this.room; }                                         // level وtint زي RoomLight
  // مشهد السلاح ياخد انعكاسات المكان وأقوى نور فيه. الجودة الكاملة بس (الخريطة مابتتبنيش غير فيها)، وبيرجع لإضاءته مع clear()
  relight(scene, light, share) { if (this.mode === 2) this.room.relight(scene, light, this.at || ID, share); }

  // لوحة فوق الصورة كلها بعد التلوين (شارات المصوّر وشريط البث): بتتنسخ لكارت الشاشة كل فريم طول ما هي متحطوطة، فمحطوطة بس وقت التسجيل أو الصورة. null = مفيش
  // المقاس اتغيّر (لفّة الشاشة): texture جديدة، لأن three بيحجز مساحتها مرة واحدة وأي رفع بمقاس تاني بيكتب جزء منها بس
  top(c) { if (!c) { this.topC = null; return; } if (!this.topQ) this.topQ = quad(PLATE_F, { uRes: this.res, uTex: U(null) }, 'over'); const u = this.topQ.u.uTex; if (u.value?.image !== c || u.value.w !== c.width || u.value.h !== c.height) { u.value?.dispose(); const t = u.value = new THREE.CanvasTexture(c); t.w = c.width; t.h = c.height; t.flipY = false; t.premultiplyAlpha = true; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } else u.value.needsUpdate = true; this.topC = c; }
  // «سجّل» من غير مفتاح CLIP (المصوّر): clip.js بيتحمّل مرة واحدة، «سجّل» و«صورة» بس من غير آخر 15 ثانية
  recorder() { return this.clipGo ||= this.clip ? Promise.resolve(this.clip) : import('./clip.js').then(({ Clip }) => this.clip ||= new Clip(this, { rec: true, back: false })); }

  // ---------- التسجيل (main.js) ----------
  // كل قتلة في الماتش (m زي رسالة kill، me = أنا). القتلات المميزة بتاعتي بتتحفظ لوحدها. onrec(on): main.js بيبعت rec للغرفة
  moment(m, me) { this.clip?.kill(m, me); }

  // ---------- كل فريم ----------
  // on: شاشة فيها كاميرا (اللعب). cam: كاميرا المشهد بعد aimCam. بترجّع true لو الكاميرا اترسمت جوه #gl
  begin({ now, dt, cam, on = true }) {
    this.power.value = 1; this.now = now; const t0 = performance.now(), v = this.v, b = document.body, q = clamp(+(b.dataset.q ?? 2), 0, 2), R = this.room; this.calm = b.classList.contains('calm') || !!(this.motion ||= matchMedia('(prefers-reduced-motion: reduce)')).matches; this.on = on; this.at = this.pose(now);
    this.camq.tick(now, dt, q, on); // الدقة والإعدادات ومساعد النور (js/cine/cam.js). كل مفاتيح CAM2 مقفولة = بترجع على طول
    if (!on) { this.show = this.mode = 0; this.has = false; if (this.k < 1 || this.cur !== this.id) this.snap(); return false; } // برّه اللعب: مفيش أي قراية من الكاميرا
    const fed = q > 0 && !R.lost && v.readyState > 1 && v.videoWidth > 0; if (fed) { this.warm(); this.vw = v.videoWidth; this.vh = v.videoHeight; } R.step(now, dt, fed, fed && q > 1, this.pose);
    this.turn(dt); const g = this.goal, m = this.mix, k = 1 - Math.exp(-dt * 4); m.mute += (g.mute - m.mute) * k; m.dim += (g.dim - m.dim) * k; m.edge += (g.edge - m.edge) * Math.min(1, dt * 12); this.pulsed += dt;
    const live = fed && R.awake; if (live) this.held = q; this.show = R.lost ? 0 : clamp(this.show + (live ? dt : -dt) / FADE); this.mode = this.show > 0 ? this.held : 0; if (!this.mode) return false;
    const { w, h, L, F, C, def, fit, vw, vh } = this, f = Math.max(w / vw, h / vh) * this.zoom, a = this.rot * Math.PI / 180, px = this.r.getPixelRatio(), dk = R.dark; this.show1.value = this.show * this.show * (3 - 2 * this.show);
    fit.uFit.value.set(vw * f, vh * f); fit.uOff.value.set(this.x, this.y); fit.uRot.value.set(Math.cos(a), Math.sin(a)); fit.uScale.value = this.cover();
    this.E.uGain.value = R.gain; this.E.uWb.value.copy(R.wb); L.uMute.value = m.mute; L.uDim.value = m.dim; L.uPulse.value = this.pulsed < .5 ? 2.4 * this.beat * (1 - this.pulsed / .5) ** 2 : 0; this.B.uEdge.value = m.edge * 9;
    F.uVig.value = def.vig; F.uGrain.value = def.grain * this.grain * (1 + dk * .4) * (1 - .6 * (this.camq.x?.noise || 0)); F.uPx.value = Math.max(1, px * .75); if (!this.calm && now - (this.grainAt || 0) > 41) { this.grainAt = now; F.uJit.value.set(Math.random(), Math.random()); }
    // CAM2.crisp في الضلمة: التنضيف كان بيعتبر أي تفصيلة تحت ~20 من 255 ضوضاء ويمسحها بنسبة لحد 85% (MTF دور 4 على q=2: ‏0.17 قصاد 0.57 للـ<video>). معالج الموبايل بينضّف قبلنا،
    // فالحد بقى ~5 من 255 (وأقله .012، عشان ضوضاء الـISO العالي ماتتحدّش وترعش)، والتنضيف لحد .45، والحدّة بتقل 30% بس في الضلمة. المفتاح مقفول = الأرقام القديمة بالحرف
    const cr = !!CAM2.crisp, tx = cr, sh = def.sharp * (1 - dk * (cr ? .3 : .7)), fl = cr ? .012 + dk * .008 : .008 + dk * .035;
    if (!tx && Gov.last?.px1) Gov.last.fit1(null); // texel اتقفل: الدقة الافتراضية (k من غير زووم السكوب، عشان الـcanvas مايتغيّرش مقاسه كل فريم)
    if (this.mode === 2) { this.power.value = this.soft; C.uStep.value.set(Math.max(1 / vw, 1 / (vw * f * px)), Math.max(1 / vh, 1 / (vh * f * px))); C.uSharp.value = sh; C.uFloor.value = fl; C.uClean.value = cr ? .25 + dk * .2 : .25 + dk * .6; this.swing(cam, dt); this.cam2.draw(this.r); }
    else if (tx) { const k = Math.round(w / Math.max(w / vw, h / vh)) / w + 1e-6; Gov.last?.fit1(k >= 1.3 && k <= 1.7 ? k : null); /* عرض الرسم رقم صحيح = عرض الكاميرا المعروض (من غير سطر مكرّر)، و1e-6 عشان floor مايشيلش بكسل */ this.texel1().draw(this.r); } /* بكسل رسم = بكسل كاميرا. برّه 1.3..1.7 الدقة الافتراضية 1.6 */ else this.cam1.draw(this.r); // q=1 من غير crisp: CAM1_F زي 0.9 بالحرف
    if (this.over) this.plateQ.draw(this.r); this.stats.ms = performance.now() - t0; return true;
  }
  // آخر حاجة في الفريم. الـCSS بيتكتب هنا مش في الأول: أي قراية innerWidth بعد كتابته بتجبر المتصفح يحسب الصفحة من جديد في نص الفريم
  // التسجيل بعد الرسمة الأخيرة: الصورة لسه في الـcanvas
  end() {
    const r = this.r, t0 = performance.now(); this.style(this.on);
    if (this.mode) {
      if (this.mode === 1) this.film.draw(r);
      else {
        r.getDrawingBufferSize(_s); let t = this.shot; if (!t || t.image.width !== _s.x || t.image.height !== _s.y) { t?.dispose(); t = this.shot = new THREE.FramebufferTexture(_s.x, _s.y); t.minFilter = t.magFilter = THREE.LinearFilter; this.S.uScene.value = t; }
        this.S.uPix.value.set(this.w / _s.x, this.h / _s.y); this.S.uSoft.value = clamp(.25 * r.getPixelRatio(), .2, .5); r.copyFramebufferToTexture(t); r.clear(); this.final.draw(r);
      }
      this.stats.ms += performance.now() - t0;
    }
    if (this.topC && this.on) this.topQ.draw(r);
    this.clip?.frame();
  }
  // سرعة اللفّة بالبكسل: تمويه خفيف للمرسوم بس، لأن كادر الكاميرا متموّه لوحده
  swing(cam, dt) {
    const M = this.S.uMove.value; if (cam && this.has && dt > 0) { const k = this.h / 2 / Math.tan(cam.fov * Math.PI / 360) * cam.zoom, v = _v.set(0, 0, -1).applyQuaternion(this.was).applyQuaternion(_q.copy(cam.quaternion).invert()), s = v.z < -.5 ? .0075 / dt : 0, x = k * v.x / -v.z * s, y = -k * v.y / -v.z * s, l = Math.hypot(x, y), c = l > 1.2 ? Math.min(1, 5 / l) * (l - 1.2) / l : 0; M.lerp(_s.set(x * c, y * c), .5); } else M.set(0, 0);
    if (cam) { (this.was ||= new THREE.Quaternion()).copy(cam.quaternion); this.has = true; }
  }
  // تكبير بسيط يخبّي حواف الصورة وقت النفضة
  cover() { return 1 + this.punch + Math.abs(this.x) * 2.2 / this.w + Math.abs(this.y) * 2.2 / this.h + Math.abs(this.rot) * .03; }
  // الـ<video> اللي تحت: CSS طول ما هو باين (الجودة الخفيفة، ولحد ما الـshader يظهر كله)، وبعد كده من غير أي CSS. محدش تاني يكتب على #cam.
  // بمقاسه الأصلي ومصفوفة واحدة: object-fit بيقرّب مكانه لأقرب بكسل، والزووم 4 كان بيطلّعها بكسلين عن العلامة
  // الفلتر بنفس ترتيب الدوال لكل الأشكال: لو الترتيب اختلف المتصفح بينط من شكل لشكل بدل ما يتنقل
  style(on) {
    const v = this.v, s = v.style, c = this.css, low = on && this.show < 1, fresh = low && !this.low, m = this.goal, vw = v.videoWidth, vh = v.videoHeight, set = (k, x) => { if (c[k] !== x) { c[k] = x; s[k] = x; } }; let t = '', filter = ''; this.low = low;
    if (low && vw) { const f = Math.max(this.w / vw, this.h / vh) * this.zoom * this.cover(), a = this.rot * Math.PI / 180, C = Math.cos(a) * f, S = Math.sin(a) * f; t = `matrix(${C.toFixed(6)},${S.toFixed(6)},${(-S).toFixed(6)},${C.toFixed(6)},${(this.w / 2 + this.x - (C * vw - S * vh) / 2).toFixed(3)},${(this.h / 2 + this.y - (S * vw + C * vh) / 2).toFixed(3)})`; }
    if (low) { const [B, K, A, P, H] = LOOKS[this.cur].css, up = Math.round(Math.pow(Math.max(1, this.room.gain), .4) * 10) / 10; filter = `brightness(${(B * up * m.dim).toFixed(2)}) contrast(${K}) saturate(${(A * (1 - m.mute)).toFixed(2)}) sepia(${P}) hue-rotate(${H}deg)`; }
    set('inset', t && '0 auto auto 0'); set('width', t && vw + 'px'); set('height', t && vh + 'px'); set('transformOrigin', t && '0 0'); set('transform', t); set('transition', low && !fresh ? `filter ${SWAP}s linear` : ''); set('filter', filter); // أول فريم بيبان فيه: الفلتر على طول، وإلا بيبان خام لحظة
  }
  // خمس صور صغيرة من كادر الكاميرا دلوقتي، واحدة لكل شكل (المعرض). كله في مساحة واحدة ثابتة: الصور بتبص عليها، فمفيش تخصيص ولا نسخ كل مرة
  async tiles() {
    if (!this.mode || this.tiling || this.room.lost) return null; const me = this.tiling = this.epoch = (this.epoch || 0) + 1, { r } = this, n = IDS.length, gl = r.getContext(), was = r.getRenderTarget(), { vw, vh } = this, f = Math.max(TW / vw, TH / vh), T = this.tileQ.u, rt = this.tileRT ||= new THREE.WebGLRenderTarget(TW, TH * n, { depthBuffer: false });
    if (!this.tileBuf) { const B = this.tileBuf = new Uint8Array(TW * TH * n * 4); this.tileOut = IDS.map((id, i) => ({ id, name: LOOKS[id].name, image: new ImageData(new Uint8ClampedArray(B.buffer, i * TW * TH * 4, TW * TH * 4), TW, TH) })); } const buf = this.tileBuf, out = this.tileOut;
    try { T.uFit.value.set(vw * f, vh * f); for (let i = 0; i < n; i++) { T.uLut.value = this.lut(IDS[i]); T.uVig.value = LOOKS[IDS[i]].vig; rt.viewport.set(0, i * TH, TW, TH); r.setRenderTarget(rt); this.tileQ.draw(r); } r.setRenderTarget(was); const got = r.readRenderTargetPixelsAsync(rt, 0, 0, TW, TH * n, buf); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); await got; if (this.tiling !== me || this.room.lost) { buf.fill(0); return null; } return out; }
    finally { if (r.getRenderTarget() === rt) r.setRenderTarget(was); if (this.tiling === me) this.tiling = 0; }
  }
}
export { LOOKS, IDS };
