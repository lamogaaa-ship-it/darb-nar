import * as THREE from 'three';
import { byId, SIDEARM } from './weapons.js';
import { sfx, unlock, buzz } from './audio.js';
import { GunView, preload } from './gun.js';
import { RECOIL } from './viewmodel/recoil.js';
import { Steps } from './viewmodel/sway.js';
import { LOOK } from './viewmodel/look.js';
import { COLORS } from './fx/colors.js';
import { RoomLight } from './viewmodel/light.js';
import { Drones } from './drones.js';
import { Detector, average, similar } from './detect.js';
import { EYE2 } from './eye/flags.js';
import { Room } from './net.js';
import { Camera } from './camera.js';
import { Motion } from './motion.js';
import { LENS } from './lens.js';
import { score } from './look.js';
import { FX } from './fx.js';
import { platform } from './platform.js';
import { inviteURL } from './rules/invite.js';
import { Gallery } from './fx/gallery.js';
import { FRAG, FLASH, SMOKE, STOCK, TEAMS, blast, dazzle } from './gear.js';
import { Throw } from './fx/throw.js';
import { Anchors } from './anchors.js';
import { enterPlay, leavePlay, onturn } from './ui/screen.js';
import { cards } from './ui/cards.js';
import { combat } from './ui/combat.js';
import { gunSVG, installIcons } from './ui/icons.js';
import { bindControls } from './ui/controls.js';
import { settings } from './ui/settings.js';
import { hud } from './ui/hud.js';
import { wheel } from './ui/wheel.js';
import { reticle } from './ui/reticle.js';
import { hints } from './ui/hints.js';
import { shotReport } from './ui/shotreport.js';
import { loadout } from './ui/loadout.js';
import { menu } from './ui/home.js';
import { loading } from './ui/loading.js';
import { eyeFiles } from './ui/eyefiles.js';

const $ = id => document.getElementById(id), body = document.body, video = $('cam'), Q = new URLSearchParams(location.search);
const store = { get: (k, d) => { try { return localStorage.getItem('dn-' + k) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('dn-' + k, v); } catch { } } };
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), alpha: true, antialias: true, powerPreference: 'high-performance' });
renderer.autoClear = false; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
const gun = new GunView(renderer), eye = new Detector(video), cam = new Camera(video, store), mo = new Motion(), quat = mo.quat, fx = new FX(renderer), gallery = new Gallery(fx), ambient = new RoomLight(video); let drones = null, room = null;
for (const o of [gun.flash, ...gun.shells]) o.material.visible = false; body.dataset.q = 2; installIcons(); // الألوان بتتطبّق من settings.palette (js/fx/colors.js). النار والفوارغ بقوا في fx.muzzle، والنور على السلاح زي ما هو
// اللي بيترسم على الجسم: سلاح الخصم وقطعه ولوحة «هيئة الخصم». ملفاتهم بتتحمّل أول ما اللوحة تتفتح بس، أو لو مفتاح في LOOK اتفتح
let held = null, armor = null, closet = null, dressing = null; const worn = k => !!closet && (closet.on || LOOK[k]); // فيه حاجة بتترسم الفريم ده؟
const dress = () => dressing ||= Promise.all(['held', 'armor', 'closet'].map(f => import(`./viewmodel/${f}.js`))).then(([{ Held }, { Armor }, { Closet }]) => { const env = gun.scene.environment; held = new Held(renderer, env); armor = new Armor(renderer, env); closet = new Closet(armor, held); size(); }).catch(e => { dressing = null; throw e; });
if (LOOK.held || LOOK.armor) dress().catch(e => console.warn('look', e));
{ const b = document.createElement('button'); b.id = 'labkit'; b.textContent = 'هيئة الخصم'; $('labui').lastElementChild.append(b); b.onclick = async () => { b.disabled = true; try { await dress(); if (S.mode === 'lab') closet.open(); } catch { toast('اللوحة ماحملتش. شوف النت وجرّب تاني'); } b.disabled = false; }; }
eye.drift = (t, to) => mo.drift(t, to); const CUE = EYE2.cue; if (Q.get('cue') === '1') EYE2.cue = true; // الرابط بيفتح القصّات في «اختبار الكشف» بس. الماتش بياخد المفتاح اللي في الملف (CUE)، فمفيش لاعب بياخد ميزة من الرابط
const over = $('over').getContext('2d');

// ---------- حالة اللاعب ----------
const S = { screen: 'home', mode: '', main: loadout.v.main, cur: null, ammo: {}, hp: 100, med: 1, alive: true, live: false, next: 0, hold: false, reloading: 0, heat: 0, bloom: 0, ads: false, zoom: 1, lastHurt: 0, overheated: false };
const W = () => byId[S.cur];
function show(n) { S.screen = n; body.dataset.screen = n; }
let tt; function toast(m, ms = 2400) { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), ms); }
function banner(m, stay) { const b = $('banner'); b.className = ''; b.textContent = m; void b.offsetWidth; if (m) b.className = stay ? 'stay' : 'on'; }
const busy = on => on ? loading.show() : loading.hide(), busyText = t => loading.title(t);

// ---------- الكاميرا والحركة ----------
let yaw0 = null, drag = { x: 0, y: 0 };
const camera = () => { fx.load(); return cam.start(); };
const steps = new Steps(); // مشي اللاعب، لتمايل السلاح بس
async function motion() { if (await mo.ask()) steps.start(); else toast('من غير إذن الحركة هتلف بصباعك على الشاشة'); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { S.hold = false; $('fire').classList.remove('on'); return; } if (S.mode || cam.want) { cam.revive(); eye.check(); } });
addEventListener('pageshow', e => { if (e.persisted && cam.want) cam.revive(true); });
addEventListener('pointerup', () => { if (cam.want && video.paused) cam.play(); }); // توفير الطاقة على iPhone بيوقف الفيديو لحد أول لمسة
for (const ev of ['gesturestart', 'dblclick']) document.addEventListener(ev, e => e.preventDefault()); // Safari بيتجاهل منع الزووم في الـviewport

// التحذير مرة واحدة، وكل الأذونات بتتطلب من نفس اللمسة
let pending = null;
async function permit(fn) { unlock(); enterPlay(); if (store.get('warned')) { await motion(); fn(); } else { pending = fn; show('warn'); } }
$('okwarn').onclick = async () => { const f = pending; if (!f) return; pending = null; store.set('warned', 1); unlock(); enterPlay(); await motion(); f(); }; // إذن الحركة الأول وبعده الكاميرا، عشان السؤالين مايخبطوش في بعض

// ---------- الرئيسية ----------
// السلاح اللي بيتعرض في الرئيسية والتجهيز (js/ui/loadout.js). على WiFi مؤكدة بس: ملفات العين بتبدأ تنزل في الخلفية بعد ما يوصل، أو بعد 6 ثواني
loadout.go = show; loadout.onpick = menu.onopen = () => { unlock(); sfx.swap(); };
loadout.onshow = id => gun.set(byId[id], true).then(() => loadout.arrived(id)).catch(e => console.warn(e)).finally(() => eyeFiles.auto());
// الأصوات تستنى طول ما ملفات العين بتنزل، عشان ماتاكلش من سرعة النت. لحد ما توصل فيه الصوت المتولّد
const sounds = sfx.load; sfx.load = async ids => { await eyeFiles.idle; return sounds.call(sfx, ids); };
loadout.on(v => { S.main = v.main; }); setTimeout(() => eyeFiles.auto(), 6000);
// السلاح جوه مكانه بالظبط: gun.js بيحطه في نص النص اليمين من الرسم، فالرسم بيتوسّع ناحية الشمال بعرض المكان
let spotKey = null;
function showcase(dt) {
  const r = loadout.spot(); if (!r) return; if (spotKey !== r) { spotKey = r; gun.resize(r.w * 2, r.h); }
  gun.update(dt); gun.hold.rotation.x += menu.tilt.x; gun.hold.rotation.y += menu.tilt.y; renderer.setViewport(r.x - r.w, innerHeight - r.y - r.h, r.w * 2, r.h); gun.render(); renderer.setViewport(0, 0, innerWidth, innerHeight);
}
function home() {
  hints.stop(); reticle.clear(); gallery.close(); closet?.close(); leavePlay(); S.mode = ''; S.live = false; letGo(); body.dataset.mode = ''; clearGear(); setAds(false); body.classList.remove('scoped'); banner(''); room?.close(); room = null; if (drones) drones.run = false;
  cam.stop(); eyeFiles.hold(false); eye.people = []; eye.aim = null; eye.roster = []; eye.me = null; $('room').hidden = true; menu.invite('');
  if (Q.get('r')) { Q.delete('r'); history.replaceState(null, '', location.pathname + (Q.toString() ? '?' + Q : '')); } show('home'); loadout.show(true);
}
document.querySelectorAll('[data-home]').forEach(b => b.onclick = home); $('dhome').onclick = home; $('quit').onclick = home;

// ---------- السلاح ----------
function arm() { S.ammo = { [S.main]: byId[S.main].mag, [SIDEARM]: byId[SIDEARM].mag }; S.reloading = 0; S.heat = 0; S.overheated = false; equip(S.main); }
function equip(id) { S.cur = id; if (S.mode === 'duel') room?.send({ t: 'gun', w: id }); sfx.use(id); S.reloading = 0; setAds(false); gun.set(byId[id]); const o = id === S.main ? SIDEARM : S.main; $('swp').innerHTML = gunSVG(o, 'gi') + `<span>${byId[o].name}</span>`; ammoUI(); if (S.held) setAds(true); }
function ammoUI() { const w = W(); if (!w) return; $('ammo').textContent = S.reloading ? '..' : S.ammo[w.id]; $('magz').textContent = S.reloading ? 'بيعمّر' : w.mag; $('fire').classList.toggle('low', S.ammo[w.id] <= w.mag * .25); reticle.mag(S.reloading ? 0 : S.ammo[w.id] / w.mag, !!S.reloading); }
function reload() { const w = W(); if (!w || S.reloading || S.ammo[w.id] === w.mag || !S.alive) return; setAds(false); const full = !S.ammo[w.id], sec = full ? w.reloadFull : w.reload; S.reloading = S.relTotal = sec; gun.reload(sec, full); if (!gun.cued) { sfx.cue(w.id, 'magOut'); setTimeout(() => S.cur === w.id && S.reloading && sfx.cue(w.id, 'magIn'), sec * 620); setTimeout(() => S.cur === w.id && S.reloading && sfx.cue(w.id, w.id === 'hoga' ? 'pump' : 'bolt'), sec * 860); } ammoUI(); }
gun.oncue = (name, id) => sfx.cue(id, name); // أصوات الخزنة والأجزاء ماشية مع الحركة نفسها
function setAds(on) { S.ads = on && !S.reloading && S.alive; gun.adsTo = S.ads ? 1 : 0; $('aim').classList.toggle('on', S.ads); hud.ads(S.ads); }
// on: true/false = الصباع نازل أو اترفع (باستمرار)، ومن غير قيمة = بدّل. طول ما الصباع نازل التصويب بيرجع لوحده بعد التعمير والتبديل
function aimTo(on) { S.held = on === true; setAds(on ?? !S.ads); }
// تأكيد الإصابة: الصورة من fx والصوت من هنا. at على الشاشة، key رقم اللاعب
function landed(o) { fx.hit(o); o.shield ? sfx.shield() : o.zone === 'head' ? sfx.head() : sfx.hit(); }
const mid = () => ({ x: innerWidth / 2, y: innerHeight / 2 }), mv = new THREE.Vector3();
const onScreen = (p, c) => { mv.copy(p).project(c); return mv.z < 1 ? { x: (mv.x * .5 + .5) * innerWidth, y: (.5 - mv.y * .5) * innerHeight } : null; };
const muzzleAt = () => gun.point('muzzle') || { x: innerWidth * .6, y: innerHeight * .7 };
// الوقفة على شكل السلاح بس. معدل الضرب والحساب والكشف ماشيين عادي
const felled = o => { const a = muzzleAt(), c = o.at || mid(); S.stop = performance.now() + fx.kill({ dir: { x: c.x - a.x, y: c.y - a.y }, ...o }); buzz([35, 30, 70]); };
// طلقة عدّت جنب خصم ظاهر: صفير عنده وبس، من غير أي ضرر. المسافة تقريبية من نقط الرسم (الراس حوالي 11 سم)
function passedBy() {
  const x = innerWidth / 2, y = innerHeight / 2;
  for (const v of seenNow) { if (v.status !== 'enemy' || v.lost || v.fade < .4 || P(v.id)?.alive === false) continue; const b = v.box, miss = Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h)) * .11 / Math.max(1, v.pts.head.r); if (miss < .6) return { id: v.id, miss: +miss.toFixed(2), side: x > b.x + b.w / 2 ? -1 : 1 }; }
  return null;
}
const heading = () => { const h = eye.heading?.(); return h?.ok ? +h.deg.toFixed(1) : null; }; // اتجاه البوصلة، أو null لو مش موثوق
function shoot(now) {
  const w = W(); if (!S.live || !S.alive || S.reloading || now < S.next || S.overheated) return;
  if (S.ammo[w.id] <= 0) { sfx.dry(); S.next = now + 250; S.hold = false; reload(); return; }
  S.next = now + 60000 / w.rpm; S.ammo[w.id]--; ammoUI(); gun.fire(); if (!body.classList.contains('scoped')) { const a = muzzleAt(); fx.muzzle({ ...a, w, size: innerHeight * (S.ads ? .17 : .32), port: gun.point('port') }); fx.tracer({ from: a, to: mid(), w }); } sfx.gun(w.id); buzz(RECOIL[w.id].buzz);
  if (S.smoke > now) { unhide(); if (S.mode === 'duel') room.send({ t: 'unsmoke' }); }
  const spread = w.spread * (S.ads ? .45 : 1) * (1 + S.bloom); S.bloom = Math.min(w.bloom.max, S.bloom + w.bloom.add);
  if (w.heat) { S.heat += w.heat; if (S.heat >= 1) { S.overheated = true; toast(w.name + ' سخن، استنى يبرد'); setTimeout(() => { S.overheated = false; S.heat = 0; }, 2200); } }
  if (S.mode === 'solo') { const h = drones.shoot(w, spread); if (h) { const at = onScreen(h.at, drones.cam); landed({ zone: h.zone, at, w, dmg: h.dmg, size: h.size }); if (h.down) felled({ weapon: w.id, at }); } }
  else if (S.mode === 'duel') {
    const first = eye.shoot(w, spread), hd = heading(), last = S.ammo[w.id] === 0, ads = S.ads; room.send({ t: 'shot', w: w.id, hd });
    const pass = first ? null : passedBy(), verdict = h => {
      const by = h ? null : pass; if (by) { room.send({ t: 'near', target: by.id, miss: by.miss, hd, side: by.side }); reticle.mark('near', by.side); }
      if (h?.who && hidden[h.who.id] > now) reticle.why('smoke');
      else if (h?.who) { room.send({ t: 'hit', target: h.who.id, w: w.id, zone: h.zone, part: h.part, n: h.hits, dist: +h.dist.toFixed(1), hd, last, ads }); }
      else if (!by && !ghostOf(eye.aim?.o)) reticle.why(h ? h.why || (h.status === 'none' ? 'unscanned' : h.status) : 'none');
    };
    // مالقاش حد والقصّات مفتوحة: الحكم بييجي بعد كشف أو اتنين على لقطة لحظة الضغط نفسها
    if (first || !CUE || !eye.cue?.fire(w, spread, h => { if (S.live && S.alive && room && S.mode === 'duel') verdict(h); })) verdict(first);
  }
  if (!S.ammo[w.id]) setTimeout(reload, 220);
}

// ---------- القنابل ----------
// hidden: مين جوه الدخان لحد إمتى. seen: آخر مكان شفنا فيه كل لاعب (بالمتر، في عالم ثابت مع لفّة الموبايل)
const hidden = {}, seen = {}, theirGun = {}, v3 = () => new THREE.Vector3();
// kit: المعدّة اللي مع القنبلة، 'smoke' أو 'flash'. زرار #smk بتاعها. الاختيار من الواجهة (dn-kit)
const KIT = { smoke: SMOKE, flash: FLASH }; S.kit = KIT[Q.get('kit')] ? Q.get('kit') : settings.v.kit; $('fog').style.background = 'none'; // الضباب بقى في fx.smoke
function stock() { const g = STOCK[S.mode] || { frag: 0, smoke: 0, flash: 0 }; S.frag = g.frag; S.smk = g[S.kit]; gearUI(); }
const gearUI = () => { for (const [id, n] of [['frag', S.frag], ['smk', S.smk]]) { $(id).lastElementChild.textContent = n; $(id).classList.toggle('no', !n); } $('smk').firstChild.data = KIT[S.kit].name; wheel.counts({ frag: S.frag, smoke: S.smk, flash: S.smk, med: S.med }); }; // الدخان والفلاش من نفس العدد: معدّة واحدة بتختارها من العجلة
function unhide() { S.smoke = 0; fx.smoke({ self: true, ms: 0 }); $('fog').classList.remove('on'); if (drones) drones.blind = 0; }
const anchors = new Anchors(); let seenNow = []; // اللاعبين الظاهرين بنقط منعّمة، للرسم بس
// سلاح اللاعب اللي قدامنا. null = من غير سلاح (واقع أو جوه الدخان)
const gunOf = id => { const c = closet?.gunOf(id); if (c !== undefined) return c; const p = playerOf(id); return !p || p.down ? null : id === 'lab' ? S.main : p.gun || 'kaser'; };
// التجهيز كمعلومة على الشارة وجنب دمي. بييجي مع PROTO 6 (kit وhelm)، ومن غيره العلامتين مابيبانوش
const VEST_N = { light: 1, mid: 2, heavy: 3 }, gearOf = (p, o) => { o.vest = VEST_N[p?.kit?.vest] || 0; o.helm = p?.kit ? !!p.helm : null; return o; };
// القطع المرسومة (LOOK.armor بس): من تجهيزه لما الشبكة تبعته (p.kit)، ولحد ساعتها متوسطة بخوذة للكل. null = من غير قطع (واقع أو جوه الدخان)
const WORN = { vest: 2, helmet: true }, kits = {};
const kitOf = id => { const c = closet?.kitOf(id); if (c !== undefined) return c; const p = playerOf(id); if (!p || p.down) return null; const k = kits[id] ||= {}; Object.assign(k, WORN, P(id)?.kit); k.color = p.ally ? COLORS.mate : COLORS.foe; return k; };
function clearGear() { $('tag').textContent = ''; anchors.clear(); held?.clear(); armor?.clear(); seenNow = []; cards.clear(); combat.reset(); unhide(); fx.clear(); sfx.heart(false); sfx.muffle(0); for (const o of [hidden, seen]) for (const k in o) delete o[k]; }
// هزة الصورة جوه fx.explosion حسب البعد، وهنا الصوت والاهتزاز
function shake(near = 1) { sfx.blast(Math.max(.35, near)); if (near > .25) buzz(near > .6 ? [120, 40, 80] : 60); }
const ready = () => S.live && S.alive;
// رمية قدام بلمسة سريعة: على اللي تحت العلامة لو فيه حد، وإلا على بعد ثابت
function ahead(far) { aimCam(fx.cam); const dir = v3().set(0, 0, -1).applyQuaternion(fx.cam.quaternion), solo = S.mode === 'solo', near = solo ? drones.nearest(dir) : eye.look(); if (near && solo) return near.g.position.clone(); const to = dir.multiplyScalar(near ? near.dist : far); to.y -= near ? .4 : .9; return to; }
const closeTo = p => { const now = performance.now(); return Object.entries(seen).filter(([, s]) => now - s.t < 1500).map(([target, s]) => ({ target, d: +s.p.distanceTo(p).toFixed(2) })); };
// to من السحب. quick (أو الكيبورد) = رمية قدام
function frag({ to, from, quick = true } = {}) {
  if (!ready() || S.frag < 1) return; S.frag--; gearUI(); sfx.pin(); buzz(30); gun.throwing?.(.5, 'frag'); const mode = S.mode; if (mode === 'duel') room.send({ t: 'nade' });
  fx.toss(quick || !to ? ahead(FRAG.far) : to, 'frag', p => { if (S.mode !== mode) return; shake(fx.explosion({ pos: p })); if (mode === 'solo') { if (drones.run && drones.blast(p, 5.5, 190)) landed({ zone: 'body' }); return; }
    // ضرر الماتش: كل خصم شفناه في آخر ثانية ونص، على بعد كام متر من الانفجار
    room?.send({ t: 'boom', hits: closeTo(p).filter(h => blast(h.d) > 0) }); }, from);
}
function kit({ to, from, quick = true } = {}) {
  if (!ready() || S.smk < 1) return; const mode = S.mode;
  if (S.kit === 'smoke') { if (S.smoke > performance.now()) return; S.smk--; gearUI(); sfx.pin(); gun.throwing?.(.4, 'smoke'); if (mode === 'duel') room.send({ t: 'smoke' }); else { hide(SMOKE.ms); drones.blind = SMOKE.ms / 1000; } return; }
  S.smk--; gearUI(); sfx.pin(); buzz(30); gun.throwing?.(.5, 'flash');
  fx.toss(quick || !to ? ahead(FLASH.far) : to, 'flash', p => { if (S.mode !== mode) return; fx.burstFlash(p); const d = p.length(); if (d < 3) { fx.flash(dazzle(d)); sfx.flashbang(); } else sfx.blast(.5); if (mode === 'solo') drones.stun(p, dazzle, FLASH.ms); }, from); // اللي رماه بيتأثر لو وقعت جنبه بس
}
function hide(ms) { S.smoke = performance.now() + ms; $('fog').classList.add('on'); fx.smoke({ self: true, ms }); sfx.hiss(); }
// الناس اللي شايفينهم دلوقتي: مكانهم للانفجار، والسحابة على اللي جوه الدخان
function spot(now) {
  if (S.mode === 'lab') { const c = eye.people.length && eye.people.reduce((a, b) => Math.abs(a.sh.x - 128) < Math.abs(b.sh.x - 128) ? a : b); anchors.see(eye.people, eye.at, worldAt(eye.at), o => o === c ? { id: 'lab', conf: 1 } : null); return; }
  if (S.mode !== 'duel') return; const q = worldAt(eye.at); anchors.see(eye.people, eye.at, q, o => { const r = eye.identify(o), p = r.who || r.ally; return p ? { id: p.id, ally: !!r.ally, conf: r.score } : ghostOf(o); }); for (const o of eye.people) { const r = eye.identify(o), who = r.who || r.ally; if (!who) continue; const p = v3().copy(eye.spot(o)).applyQuaternion(q); if (r.who) seen[who.id] = { p, t: now }; if (hidden[who.id] > now) fx.place(who.id, p); }
}

// أزرار اللعب: كل زرار بإصبعه (js/ui/controls.js)
const medUse = () => { if (S.med < 1 || S.hp >= 100 || !S.alive || !S.live) return; if (S.mode === 'duel') { S.med = 0; medUI(); room.send({ t: 'heal' }); } else { S.med--; medUI(); setHp(S.hp + 50); sfx.heal(); } };
const pads = bindControls({
  fire: { down: () => { unlock(); S.hold = true; shoot(performance.now()); }, up: () => { S.hold = false; } },
  aim: on => { unlock(); aimTo(on); }, look: () => !mo.on, reload: () => { unlock(); reload(); }, swap: () => { unlock(); if (!S.alive) return; sfx.swap(); equip(S.cur === S.main ? SIDEARM : S.main); },
  med: () => { unlock(); medUse(); } });
settings.on('view', v => { gun.view = v; }); settings.on('sway', v => { gun.sway = v; });
// القنبلة والمعدّة: سحب من الزرار = تصويب بمسار، لمسة سريعة = رمية قدام. الدخان بيقع تحت رجلك فمالوش تصويب
const nades = new Throw(fx, { hand: () => gun.hand?.() }); nades.bind($('frag'), 'frag', { can: () => { unlock(); return ready() && S.frag > 0; }, throw: frag }); nades.bind($('smk'), () => S.kit, { can: () => { unlock(); return ready() && S.smk > 0; }, aim: () => S.kit !== 'smoke', throw: kit });
// زرار المعدّات الواحد وعجلته: اللي اتختار بيترمي بالسحب من نفس الزرار
const useGear = (k, o) => { unlock(); if (k === 'med') medUse(); else if (k === 'frag') frag(o); else { S.kit = k; kit(o); } };
wheel.bind({ use: useGear, can: k => { unlock(); return ready() && (k !== 'med' || S.hp < 100); }, pick: k => { if (KIT[k]) { S.kit = k; settings.set('kit', k); gearUI(); } }, thrower: nades });
if (!KIT[Q.get('kit')]) settings.on('kit', k => { S.kit = k; if (S.mode) gearUI(); });
const letGo = () => { pads.release(); nades.cancel(); wheel.cancel(); S.hold = S.held = false; };
onturn(on => { if (on) letGo(); });
// التدريب بيقف فعلًا. الماتش بيكمّل
hud.onpause = on => { letGo(); setAds(false); if (S.mode === 'solo' && S.alive && (on ? S.live : S.paused)) { S.live = !on; S.paused = on; } };
const medUI = () => { $('med').lastElementChild.textContent = S.med; $('med').classList.toggle('no', S.med < 1); wheel.counts({ med: S.med }); };
addEventListener('keydown', e => { if (S.screen !== 'hud' || e.repeat) return; const k = e.code; if (k === 'Space') S.hold = true, shoot(performance.now()); if (k === 'KeyR') reload(); if (k === 'KeyQ') equip(S.cur === S.main ? SIDEARM : S.main); if (k === 'KeyF') setAds(!S.ads); if (k === 'KeyG') frag(); if (k === 'KeyH') kit(); });
addEventListener('keyup', e => { if (e.code === 'Space') S.hold = false; });
let dg = null; $('hud').style.pointerEvents = 'auto';
$('hud').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b && b.id !== 'aim') return; dg = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => { if (!dg || dg.id !== e.pointerId || mo.on) return; const k = .0045 / S.zoom; drag.x += (e.clientX - dg.x) * k; drag.y = Math.max(-1.2, Math.min(1.2, drag.y + (e.clientY - dg.y) * k)); dg.x = e.clientX; dg.y = e.clientY; });
addEventListener('pointerup', e => { if (dg?.id === e.pointerId) dg = null; }); addEventListener('contextmenu', e => e.preventDefault());
// تعمير بالحركة: نزّل الموبايل لتحت وارفعه
let dipped = 0; function dip(now) { if (!mo.on || !S.live || !settings.v.dip) return; const f = new THREE.Vector3(0, 0, -1).applyQuaternion(quat); if (f.y < -.86) dipped = now; else if (dipped && f.y > -.5) { if (now - dipped < 900) reload(); dipped = 0; } }

function setHp(v) { S.hp = Math.max(0, Math.min(100, Math.round(v))); $('hp').textContent = S.hp; wheel.hurt(S.hp); $('hpbar').style.width = S.hp + '%'; $('hpbar').style.background = S.hp < 35 ? '#ff3d1c' : '#fff'; const lowHp = S.hp < 30 && S.hp > 0; fx.low = lowHp ? .45 + (30 - S.hp) / 30 * .55 : 0; sfx.heart(lowHp, 1 + (30 - S.hp) / 30); sfx.muffle(lowHp ? (30 - S.hp) / 30 * .45 : 0); }
// dir: زاوية على الشاشة، أو null لحد ما البوصلة تيجي
function hurt(o = {}) { fx.hurt(o); o.shield ? sfx.shield() : sfx.hurt(); buzz([70, 30, 50]); }
function enterHud(mode) { S.mode = body.dataset.mode = mode; $('feed').innerHTML = ''; $('sub').textContent = ''; $('clock').textContent = ''; $('score').textContent = ''; $('radar').innerHTML = ''; S.alive = true; S.med = mode === 'solo' ? 2 : 1; medUI(); stock(); clearGear(); setHp(100); $('hurt').classList.remove('low'); banner(''); letGo(); S.paused = false; reticle.clear(); show('hud'); if (mode !== 'lab') arm(); }

// ---------- التدريب ----------
$('go-solo').onclick = () => permit(solo);
async function solo() {
  eyeFiles.hold(true); let ok; if (!await loading.run('بنجهّز السلاح', async () => { ok = await camera(); await preload([S.main, SIDEARM]); })) return home(); if (!ok) toast('الكاميرا مقفولة، هتلعب على خلفية سادة', 3500);
  drones ||= new Drones(renderer); size(); yaw0 = null; drag = { x: 0, y: 0 }; enterHud('solo'); S.live = true; hints.start(); let combo = 0;
  drones.start(m => {
    if (m.t === 'wave') { banner(m.boss ? 'الزعيم وصل' : 'موجة ' + m.n); }
    if (m.t === 'clear') { if (m.n) setHp(S.hp + 20); if (m.n % 2 === 0) { S.med = Math.min(3, S.med + 1); medUI(); } S.frag = Math.min(3, S.frag + 1); if (m.n % 3 === 0) S.smk = Math.min(2, S.smk + 1); gearUI(); }
    if (m.t === 'down' && m.zone === 'head') banner('في العين!');
    if (m.t === 'hurt' && S.alive) { hurt({ dir: m.dir, power: .7 + m.dmg / 40 }); setHp(S.hp - m.dmg); if (!S.hp) { fx.death(true); letGo(); S.alive = false; S.live = false; drones.run = false; sfx.dead(); banner('وقعت', true); setTimeout(() => S.mode === 'solo' && soloEnd(), 1500); } }
    $('clock').textContent = drones.score; hud.note('موجة ' + drones.wave);
  }); $('clock').textContent = 0; hud.note('موجة 1'); $('sub').textContent = mo.on ? 'لف حواليك' : 'لف بالموبايل أو بصباعك';
}
function soloEnd() { hints.stop(); shotReport.hide(); const best = Math.max(drones.score, +store.get('best', 0)); menu.best(best); $('dtitle').textContent = drones.score >= best && best > 0 ? 'أعلى نتيجة ليك' : 'وقعت'; $('dbig').textContent = drones.score; $('dlist').innerHTML = `<li><span>الموجة</span><b>${drones.wave}</b></li><li><span>حدّايات وقّعتها</span><b>${drones.kills}</b></li><li><span>أحسن نتيجة</span><b>${best}</b></li>`; $('again').onclick = solo; $('again').textContent = 'تاني'; show('done'); }

// ---------- اختبار الكشف ----------
$('go-lab').onclick = () => permit(lab);
let labSig = null;
async function eyes() {
  const r = await loading.eye({ camera: () => cam.start(), load: () => eye.load(Q.get('eye')) }); if (r === 'ok') fx.load();   // المؤثرات بعد العين، عشان ماتاكلش من سرعة النت وهو مستني
  if (r === 'camera') toast('لازم تسمح بالكاميرا عشان نشوف صاحبك', 4000); if (r === 'broken') toast('كشف الأشخاص ماشتغلش على المتصفح ده. جرّب Chrome أو Safari محدّث', 5000); return r === 'ok';
}
async function lab() { if (!await eyes()) return home(); labSig = null; labHits.n.fill(0); labHits.t = ''; eye.roster = []; eye.me = null; enterHud('lab'); cam.lenses().then(L => $('lablens').hidden = L.length < 2); $('sub').textContent = 'وجّه العلامة على حد'; }
$('labscan').onclick = async () => { const s = await scan('صاحبك'); show('hud'); if (s) { labSig = s; eye.roster = [{ id: 'lab', name: 'صاحبك', sig: s }]; toast('اتحفظ. وجّه على حد تاني وشوف هيفرّق ولا لأ', 3500); } };
$('lablens').onclick = async () => { const n = await cam.nextLens(); size(); if (n) toast(n); };
$('labclr').onclick = () => { labSig = null; eye.roster = []; toast('اتمسح'); };
const ZN = { head: 'الراس', body: 'الجسم', limb: 'دراع أو رجل' };
// طلقة تجربة (?cue=1 بس): المس الصورة، والسطر بيقول الكشف العادي اللي لقاها ولا القصّة
const labHits = { n: [0, 0, 0], t: '' };
function labShot() {
  const w = byId[S.main], t0 = performance.now(), say = h => { const k = !h ? 2 : h.cue ? 1 : 0; labHits.n[k]++; labHits.t = ['الكشف العادي', 'القصّة', 'محدش'][k] + (h ? `: ${ZN[h.zone]}، ${h.dist.toFixed(1)} م${labSig ? h.who ? '، هو' : '، مش هو' : ''}` : '') + (k ? `، ${Math.round(performance.now() - t0)} مللي` : ''); labDraw(); }, h = eye.shoot(w, w.spread);
  if (h || !eye.cue?.fire(w, w.spread, h => S.mode === 'lab' && say(h))) say(h);
}
document.addEventListener('pointerdown', e => { if (EYE2.cue && S.mode === 'lab' && S.screen === 'hud' && eye.map && !e.target.closest?.('button,#labui,#sheet,#closet,#fxgal')) labShot(); });
function labDraw() {
  const a = eye.aim, per = eye.people.length; $('labtxt').innerHTML = [['أشخاص', per], ['العلامة على', a ? ZN[a.zone] : 'مفيش'], ['المسافة', a ? a.dist.toFixed(1) + ' م' : '-'], ['تشابه اللبس', labSig && a ? Math.round(a.score * 100) + '%' : '-'], ['النتيجة', !a ? '-' : !labSig ? 'صوّره الأول' : a.status === 'enemy' ? 'هو ده' : 'حد غريب'], ['سرعة الكشف', `${Math.round(eye.ms)} مللي · ${Math.round(eye.fps)}/ث`], ...EYE2.cue ? [['آخر طلقة', labHits.t || 'المس الصورة'], ['عادي · قصّة · محدش', labHits.n.join(' · ')]] : []].map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
}
function overlay() {
  const c = over.canvas, w = innerWidth, h = innerHeight; if (c.width !== w) { c.width = w; c.height = h; } over.clearRect(0, 0, w, h); if (S.mode !== 'lab' && S.screen !== 'scan' || !video.videoWidth || !eye.map) return;
  const k = Math.max(w / video.videoWidth, h / video.videoHeight) * S.zoom, X = (o, x) => w / 2 + (o.m.sx + x * o.m.k - o.m.vw / 2) * k, Y = (o, y) => h / 2 + (o.m.sy + y * o.m.k - o.m.vh / 2) * k;
  for (const o of eye.people) { const hot = eye.aim?.o === o; over.lineCap = 'round'; for (const [a, b, r] of o.caps) { over.strokeStyle = hot ? '#ff5a1f77' : '#ffffff44'; over.lineWidth = r * 2 * o.m.k * k; over.beginPath(); over.moveTo(X(o, a.x), Y(o, a.y)); over.lineTo(X(o, b.x), Y(o, b.y)); over.stroke(); } over.strokeStyle = hot ? '#ffc42e' : '#fff'; over.lineWidth = 3; over.beginPath(); over.arc(X(o, o.head.x), Y(o, o.head.y), o.head.r * o.m.k * k, 0, 7); over.stroke(); }
}
// تصوير اللبس: 12 لقطة سليمة على حوالي ثانيتين
let scanning = null;
function scan(name) { return new Promise(ok => { $('scname').textContent = name; $('scbar').style.height = 0; show('scan'); scanning = { got: [], last: 0, done: v => { scanning = null; ok(v); } }; }); }
$('sccancel').onclick = () => scanning?.done(null);
function scanStep(now) { const s = scanning; if (!s || now - s.last < 130) return; const o = eye.people.filter(p => p.torso > 26).sort((a, b) => Math.abs((a.sh.x + a.hip.x) / 2 - eye.c.width / 2) - Math.abs((b.sh.x + b.hip.x) / 2 - eye.c.width / 2))[0]; if (!o) return; const g = o.sig; if (!g.up) return; s.last = now; s.got.push(g); $('scbar').style.height = s.got.length / 12 * 100 + '%'; if (s.got.length >= 12) { sfx.head(); buzz(60); s.done(average(s.got)); } }

// ---------- اللعب مع صحابك ----------
const nick = () => { const n = $('nick').value.trim(); if (!n) { toast('اكتب اسمك الأول'); $('nick').focus(); return null; } store.set('nick', n); return n; };
const NETERR = { version: 'نسخة اللعبة عند صاحبك غير نسختك. حدّث الصفحة أو التطبيق', full: 'الغرفة مليانة', playing: 'الماتش شغّال، استنى يخلص', timeout: 'الغرفة مش بترد. اتأكد من الرقم والنت', 'peer-unavailable': 'مفيش غرفة بالرقم ده', 'browser-incompatible': 'المتصفح ده مش بيدعم اللعب مع صحابك' };
async function connect(make) {
  const n = nick(), back = () => { const c = $('rc').value; home(); menu.play(); $('rc').value = c; }; if (!n) return; show('lobby'); if (!await eyes()) return back(); busyText('بندخل الغرفة'); busy(true); const r = new Room(net); room = r;
  try { await preload([S.main, SIDEARM]); await make(r, n); } catch (e) { r.close(); room = null; busy(false); back(); toast(NETERR[e.type] || NETERR[e.message] || 'النت مش واصل، جرّب تاني', 3800); return; }
  busy(false); $('room').hidden = false; invite(r.code); show('lobby'); lobbyUI();
}
const enter = make => { if (nick()) permit(() => connect(make)); };
$('mk').onclick = () => enter((r, n) => r.host(n)); $('jf').onsubmit = e => { e.preventDefault(); const c = $('rc').value.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, ''); if (c.length !== 5) return toast('رقم الغرفة 5 أرقام'); document.activeElement.blur(); enter((r, n) => r.join(c, n)); };
function invite(code) { const u = new URL(inviteURL(code, { loc: location, ps: Q.get('ps') || '', app: platform.app })); $('code').textContent = code; const q = qrcode(0, 'M'); q.addData(u.href); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); $('share').onclick = async () => { try { if (!await platform.share({ title: 'ضرب نار', text: 'تعالى نلعب ضرب نار', url: u.href })) { await navigator.clipboard.writeText(u.href); toast('الرابط اتنسخ'); } } catch { } }; }
const paint = s => { if (!s?.up) return '<span></span>'; const c = a => a ? `oklab(${+a[0]} ${+a[1]} ${+a[2]})` : '#999'; return `<i style="background:${c(s.up)}"></i><i style="background:${c(s.low)}"></i>`; };
function lobbyUI() {
  if (!room?.list) return; const L = room.list, me = room.id, ul = $('plist'); const teams = room.mode === 'teams', full = !teams || new Set(L.map(p => p.team)).size === 2; ul.innerHTML = ''; for (const b of $('mode').children) { b.classList.toggle('on', b.dataset.m === room.mode); b.disabled = !room.isHost; } let todo = 0, close = null;
  for (const p of L) {
    const li = document.createElement('li'), sg = room.sigOf(p), mine = !!p.sigs[me]; li.innerHTML = `<span class="sw">${paint(sg)}</span><div><span></span><small></small></div><div class="act"></div>`; li.querySelector('div span').textContent = p.name + (p.id === me ? ' (إنت)' : ''); li.querySelector('small').textContent = p.id === me ? (sg ? 'لبسك متسجّل' : 'خلي صاحبك يصوّرك') : mine ? 'صوّرته' : 'لسه ماصوّرتوش';
    if (p.id !== me) { const b = document.createElement('button'); b.textContent = mine ? 'صوّره تاني' : 'صوّره'; b.className = mine ? 'ok' : ''; b.onclick = async () => { const s = await scan(p.name); show('lobby'); if (s) room?.send({ t: 'sig', target: p.id, sig: s }); }; li.lastElementChild.append(b); if (!mine) todo++; }
    if (teams) { const t = TEAMS[p.team] || TEAMS[0], b = document.createElement('button'); b.className = 'team'; b.textContent = t.name; b.style.background = t.color; b.disabled = !room.isHost && p.id !== me; b.setAttribute('aria-label', `فريق ${p.name}: ${t.name}`); b.onclick = () => room?.send({ t: 'team', target: p.id }); li.lastElementChild.prepend(b); } ul.append(li);
  }
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = room.sigOf(L[i]), b = room.sigOf(L[j]); if (a && b && similar(a, b) > .7) close = [L[i].name, L[j].name]; }
  const all = L.length > 1 && L.every(p => L.every(q => p === q || p.sigs[q.id]));
  $('tip').textContent = L.length < 2 ? 'ابعت الرابط لصاحبك، أو خليه يصوّر المربع.' : close ? `لبس ${close[0]} و${close[1]} قريب من بعض. لو حد يغيّر التيشيرت هتبقى أدق.` : todo ? 'كل واحد يصوّر لبس التانيين، عشان اللعبة تعرفكم من الغُرب.' : !full ? 'لازم كل فريق يبقى فيه واحد على الأقل. دوس على لون الفريق عشان تنقل.' : all ? 'كله جاهز.' : 'مستنيين الباقي يصوّر.'; $('start').hidden = !room.isHost; $('start').disabled = !all || !full; roster();
}
// كارت الخصم: كل اللي فوق راسه من الحَكَم. null = مفيش كارت (مش في الغرفة، أو في الدخان، أو أنا في الدخان)
const cardMem = {}, LABCARD = { name: 'صاحبك', hp: 100, sh: 50, gun: 'kaser', ally: false, down: false, back: 0 }, cardOpt = { aim: null, ppd: 10, muzzle: id => worn('held') ? held.point(id, 'muzzle') : null };
function playerOf(id) {
  const now = performance.now(), c = cardMem[id] ||= {}; if (S.mode === 'lab') return id === 'lab' ? Object.assign(c, LABCARD) : null;
  const p = P(id); if (!p || id === room?.id) return undefined; if (hidden[id] > now || S.smoke > now) return null; // undefined: مش في الغرفة (قنبلته تتشال). null: جوه الدخان (تستخبى وترجع)
  c.name = p.name; c.hp = p.alive === false ? 0 : p.hp; c.sh = p.sh; c.gun = theirGun[id] || p.gun; c.ally = room.mode === 'teams' && p.team === P(room.id)?.team; c.down = p.alive === false ? p.backAt || true : false; c.back = p.safeUntil; return gearOf(p, c);
}
const cardOf = id => S.alive ? playerOf(id) : null; // وإنت واقع: كارت الوقعة لوحده، وسلاح الخصم يفضل باين
// الواقعين في قايمة لوحدهم للرسم بس (الشبح). حكم الضرب بيشوف الأحياء بس، زي 0.4 بالظبط
let ghosts = [];
function ghostOf(o) { let s = .8, g = null; if (o) for (const p of ghosts) { const v = score(o.sig, p.sig); if (v > s) { s = v; g = p; } } return g && { id: g.id, name: g.name, ally: g.ally, conf: 1 / (1 + Math.exp(-s)) }; }
function roster() { if (!room?.list) return; const me = room.list.find(p => p.id === room.id); eye.me = me ? { sig: room.sigOf(me) } : null; ghosts = S.mode !== 'duel' ? [] : room.list.filter(p => p.id !== room.id && p.alive === false).map(p => ({ id: p.id, name: p.name, sig: room.sigOf(p), ally: room.mode === 'teams' && p.team === me?.team })); eye.roster = room.list.filter(p => p.id !== room.id && (S.mode !== 'duel' || p.alive !== false)).map(p => ({ id: p.id, name: p.name, sig: room.sigOf(p), ally: room.mode === 'teams' && p.team === me?.team })); }
$('start').onclick = () => room.send({ t: 'start' });
for (const b of $('mode').children) b.onclick = () => room?.send({ t: 'mode', mode: b.dataset.m });
const chip = t => { const i = document.createElement('i'); i.style.background = TEAMS[t].color; return i; }, sumOf = (L, t) => L.filter(p => p.team === t).reduce((s, p) => s + p.kills, 0);
const nameOf = id => room?.list?.find(p => p.id === id)?.name || 'لاعب', P = id => room?.list?.find(p => p.id === id);
let endAt = 0;
function board() { const T = room.mode === 'teams', my = P(room.id); hud.score({ rows: T ? [0, 1].map(t => ({ name: TEAMS[t].name, n: sumOf(room.list, t), color: TEAMS[t].color, me: my?.team === t })) : [...room.list].sort((a, b) => b.kills - a.kills).map(p => ({ name: p.name, n: p.kills, me: p.id === room.id })) }); const el = $('score'); el.innerHTML = ''; if (room.mode === 'teams') for (const t of [0, 1]) { const d = document.createElement('div'); d.append(chip(t), `${TEAMS[t].name} ${sumOf(room.list, t)}`); if (P(room.id)?.team === t) d.className = 'me'; el.append(d); } else for (const p of [...room.list].sort((a, b) => b.kills - a.kills)) { const d = document.createElement('div'); d.textContent = `${p.name} ${p.kills}`; if (p.id === room.id) d.className = 'me'; el.append(d); } }
function feed(t) { const li = document.createElement('li'); li.className = 'glass'; li.textContent = t; $('feed').append(li); while ($('feed').children.length > 3) $('feed').firstChild.remove(); }
function net(m) {
  if (!room) return; const me = room.id;
  if (m.t === 'lobby' && S.mode !== 'duel') lobbyUI();
  if (m.t === 'lost') { toast('صاحب الغرفة خرج، الماتش اتقفل', 3500); home(); }
  if (m.t === 'left' && S.mode === 'duel') { feed(nameOf(m.id) + ' خرج'); room.list = room.list.filter(p => p.id !== m.id); roster(); board(); }
  if (m.t === 'start') { scanning?.done(null); enterHud('duel'); S.live = false; S.sh = 50; combat.vitals(gearOf(P(me), { sh: 50 })); seeKey = ''; for (const k in theirGun) delete theirGun[k]; roster(); board(); endAt = performance.now() + m.wait + m.len * 1000; $('sub').textContent = `${m.mode === 'teams' ? 'أول فريق' : 'أول واحد'} يوصل ${m.goal}`; [3, 2, 1].forEach((n, i) => setTimeout(() => { if (S.mode === 'duel') { banner(n); sfx.beep(); } }, m.wait - 3000 + i * 1000)); setTimeout(() => { if (S.mode === 'duel') { banner('اضرب!'); sfx.beep(1); S.live = true; hints.start(); } }, m.wait); }
  if (m.t === 'hp') { const p = P(m.id); if (p) { p.hp = m.hp; if (m.sh != null) p.sh = m.sh; } if (worn('armor') && m.id !== me && !m.heal) armor.hit(m.id, m.part || m.zone); if (m.id === me) { setHp(m.hp); S.sh = m.sh ?? S.sh; combat.vitals(gearOf(p, { sh: m.sh })); if (m.heal) { if (!m.regen) sfx.heal(); } else { hurt({ dir: null, zone: m.zone, part: m.part, shield: m.sdmg > 0 && !m.dmg, power: .7 + (m.dmg || 0) / 45 }); combat.hit({ zone: m.zone, part: m.part, shield: m.sdmg > 0 && !(m.dmg > 0) }); if (m.w === 'frag') { aimCam(fx.cam); shake(fx.explosion({ pos: v3().set(0, -.9, -2.6).applyQuaternion(fx.cam.quaternion), near: Math.max(.5, ((m.dmg || 0) + (m.sdmg || 0)) / 90) })); } } } else if (m.from === me) { const at = eye.aim?.who?.id === m.id && m.w !== 'frag' ? mid() : null, o = { key: m.id, at, w: m.w }; if (m.part === 'phone' && !(m.sdmg > 0)) reticle.mark('phone'); landed({ ...o, zone: m.zone, dmg: (m.dmg || 0) + (m.sdmg || 0), shield: m.sdmg > 0 }); if (m.sdmg > 0 && !m.sh) fx.shieldBreak(o); $('tag').dataset.t = performance.now(); } }
  if (m.t === 'gun') theirGun[m.id] = m.w;
  if (m.t === 'shot' && m.id !== me) { if (worn('held')) held.fire(m.id); cards.fire(m.id); sfx.gun(m.w, { own: false, dist: 12, pan: 0 }); }
  if (m.t === 'near' && m.target === me) { sfx.whizz(m.side); fx.nearMiss?.(null); buzz(20); }
  if (m.t === 'seen') S.seenBy = m.n;
  if (m.t === 'nade' && m.id !== me) { feed(nameOf(m.id) + ' رمى قنبلة'); sfx.pin(); }
  if (m.t === 'smoke') { const now = performance.now(); if (m.id === me) m.ms ? hide(m.ms) : unhide(); else { hidden[m.id] = now + m.ms; if (m.ms) { fx.cloud(m.id, m.ms); sfx.hiss(); } else fx.uncloud(m.id); } }
  if (m.t === 'kill') { const a = P(m.from), b = P(m.to); if (a) a.kills = m.kills; if (b) { b.alive = false; b.deaths++; b.hp = 0; b.backAt = performance.now() + (m.wait || 4000); } combat.feed({ from: m.from, to: m.to, w: m.w, zone: m.zone, fromName: nameOf(m.from), toName: nameOf(m.to), me }); if (m.to !== me) { if (worn('armor') && m.zone === 'head') armor.drop(m.to, 'helmet'); fx.ghost(m.to, true); } if (m.from === me) { felled({ weapon: m.w, key: m.to, at: eye.aim?.who?.id === m.to && m.w !== 'frag' ? mid() : undefined }); sfx.killShot(m.w); combat.kill({ w: m.w, name: nameOf(m.to), dist: m.dist, zone: m.zone, medals: m.medals, streak: m.streak }); combat.streak(m.streak); } fx.uncloud(m.to); delete seen[m.to]; delete hidden[m.to]; if (m.to === me) { unhide(); letGo(); S.alive = false; setAds(false); sfx.dead(); buzz(300); hints.stop(); banner(''); fx.death(true); combat.death({ by: nameOf(m.from), w: m.w, dist: m.dist, left: m.left, hits: m.hits, hd: m.hd, facing: null, wait: m.wait, zone: m.zone }); } roster(); board(); }
  if (m.t === 'spawn') { const p = P(m.id); if (p) { p.alive = true; p.hp = m.hp ?? 100; p.sh = m.sh ?? p.sh; p.backAt = 0; p.safeUntil = performance.now() + (m.shield ?? 2000); } if (m.id === me) { S.alive = true; S.med = 1; medUI(); stock(); setHp(m.hp ?? 100); S.sh = m.sh ?? 50; combat.alive(); hints.start(); combat.vitals(gearOf(p, { sh: S.sh })); seeKey = ''; arm(); sfx.respawn(); fx.death(false); banner('رجعت'); } else fx.respawn(m.id, m.shield || 2000); roster(); }
  if (m.t === 'end') { hints.stop(); shotReport.show(typeof report === 'undefined' ? null : report.summary(), { mode: m.mode === 'teams' ? 'فرق' : 'كل واحد لنفسه', info: `${innerWidth}x${innerHeight}، الكشف ${Math.round(eye.ms) || 0} مللي و${Math.round(eye.fps) || 0} في الثانية` }); S.live = false; letGo(); const L = [...m.players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths), win = L[0]; const T = m.mode === 'teams', mine = L.find(p => p.id === me), ts = [0, 1].map(t => sumOf(L, t)); clearGear(); $('dtitle').textContent = T ? ts[0] === ts[1] ? 'تعادل' : ts[mine?.team] > ts[1 - mine?.team] ? 'فريقك كسب' : `الفريق ال${TEAMS[ts[0] > ts[1] ? 0 : 1].name} كسب` : L[1] && L[1].kills === win?.kills ? 'تعادل' : win?.id === me ? 'كسبت' : `${win?.name} كسب`; $('dbig').textContent = T ? `${ts[mine?.team ?? 0]} - ${ts[1 - (mine?.team ?? 0)]}` : mine?.kills ?? 0; menu.ended({ title: $('dtitle').textContent, big: $('dbig').textContent, won: T ? ts[mine?.team] > ts[1 - mine?.team] : win?.id === me && L[1]?.kills !== win.kills }); $('dlist').innerHTML = ''; for (const p of L) { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = p.name; if (T) a.prepend(chip(p.team)); b.textContent = `${p.kills} قتلة، ${p.deaths} وقعة`; li.append(a, b); $('dlist').append(li); } S.mode = body.dataset.mode = ''; banner(''); body.classList.remove('scoped'); $('again').textContent = 'ارجع للغرفة'; $('again').onclick = () => { if (!room) return home(); show('lobby'); lobbyUI(); }; show('done'); }
}

// ---------- اللفة الرئيسية ----------
// الطيارات لازم تثبت مكانها فوق صورة الكاميرا، فزاوية المشهد بتتحسب من العدسة والجزء الظاهر من الفيديو
function worldFov(w, h) { const vw = video.videoWidth || (w < h ? 720 : 1280), vh = video.videoHeight || (w < h ? 1280 : 720), k = Math.max(w / vw, h / vh), f = Math.max(vw, vh) / 2 / Math.tan(LENS / 2) * k; return 2 * Math.atan(h / 2 / f) * 180 / Math.PI; }
// عالم ثابت مع لفّة الموبايل، بيستخدمه التدريب والمؤثرات
function turn() { if (!mo.on) return null; if (yaw0 == null) { const f = v3().set(0, 0, -1).applyQuaternion(quat); yaw0 = Math.atan2(f.x, -f.z); } return yq.setFromAxisAngle(up, yaw0); }
function aimCam(c) { const t = turn(); if (t) c.quaternion.copy(t).multiply(quat); else if (S.mode === 'solo') c.quaternion.setFromEuler(de.set(drag.y, drag.x, 0)); else c.quaternion.identity(); c.zoom = S.zoom; c.updateProjectionMatrix(); c.updateMatrixWorld(); }
function worldAt(t) { const y = turn(), q = new THREE.Quaternion(); return y && mo.log.length ? q.copy(y).multiply(mo.at(t, new THREE.Quaternion())) : q; }
function size() { spotKey = null; const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); gun.resize(w, h); drones?.resize(w, h, worldFov(w, h)); fx.resize(w, h, worldFov(w, h)); held?.resize(w, h); armor?.resize(w, h); } addEventListener('resize', size); video.addEventListener('resize', size); video.addEventListener('loadedmetadata', size);
// لو الموبايل بيهنّج، نقلل دقة الرسم درجة درجة. لو التقليل مافرقش (30 فريم بسبب توفير الطاقة) نرجّعها ونبطّل.
const PX = Math.min(devicePixelRatio, 2), pc = { n: 0, t: 0, px: PX, was: 0, off: false };
function pace(now) {
  if (S.screen !== 'hud' || pc.off) { pc.n = 0; return; } if (!pc.n++) { pc.t = now; return; } if (pc.n < 90) return;
  const ms = (now - pc.t) / (pc.n - 1); pc.n = 0;
  if (pc.was && ms > pc.was * .93) { pc.off = true; pc.px = Math.min(PX, pc.px + .4); } else if (ms > 24 && pc.px > 1.2) { pc.was = ms; pc.px = Math.max(1, pc.px - .4); } else { pc.was = 0; return; }
  renderer.setPixelRatio(pc.px); size(); body.dataset.q = pc.px > PX - .3 ? 2 : pc.px > 1.1 ? 1 : 0;
}
const yq = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), de = new THREE.Euler(0, 0, 0, 'YXZ'); let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; mo.update(dt); pace(now);
  if (S.screen === 'hud') {
    if (S.reloading) { S.reloading = Math.max(0, S.reloading - dt); if (!S.reloading) { S.ammo[S.cur] = W().mag; ammoUI(); if (S.held) setAds(true); } else reticle.mag(1 - S.reloading / (S.relTotal || S.reloading), true); }
    if (S.hold && W()?.auto) shoot(now); S.bloom = Math.max(0, S.bloom - dt * (W()?.bloom.back || 5)); if (!S.hold) S.heat = Math.max(0, S.heat - dt * .35); dip(now);
    const w = W(), z = S.ads && w && S.mode !== 'lab' ? w.zoom : 1; S.zoom += (z - S.zoom) * Math.min(1, dt * 14); if (Math.abs(z - S.zoom) < .005) S.zoom = z; eye.zoom = S.zoom;
    video.style.transform = S.zoom > 1 ? `scale(${S.zoom.toFixed(3)})` : ''; body.classList.toggle('scoped', !!(w?.scope && S.ads && gun.ads > .6)); $('scope').style.display = gun.lens ? 'none' : ''; ambient.step(now, dt); gun.light(ambient.level, ambient.tint); if (worn('held')) held.light(ambient.level, ambient.tint); if (worn('armor')) armor.light(ambient.level, ambient.tint); if (w) $('cross').style.setProperty('--g', 8 + (w.spread * (S.ads ? .4 : 1) * (1 + S.bloom)) * 420 + 'px');
  } else if (S.screen === 'home' || S.screen === 'loadout') { gun.light(); if (S.zoom !== 1) { S.zoom = 1; eye.zoom = 1; video.style.transform = ''; } } else if (S.zoom !== 1) { S.zoom = 1; eye.zoom = 1; video.style.transform = ''; }
  const watch = S.mode === 'duel' || S.mode === 'lab' || S.screen === 'scan';
  if (watch) eye.step(now); else if (!watch && over.canvas.dataset.c !== '0') { over.clearRect(0, 0, 9999, 9999); over.canvas.dataset.c = 0; } if (watch) over.canvas.dataset.c = 1;
  renderer.clear();
  if (S.screen === 'hud') { const w = innerWidth, h = innerHeight; aimCam(fx.cam); if (S.mode === 'duel' || S.mode === 'lab') { anchors.fresh = eye.fresh > 400 ? eye.fresh : 0; seenNow = anchors.visible(now, fx.cam, w, h, dt); if (closet?.on) seenNow = closet.people(seenNow, fx.cam, w, h, dt); cardOpt.aim = !eye.aim ? null : S.mode === 'lab' ? 'lab' : eye.aim.who?.id ?? eye.aim.ally?.id ?? null; cardOpt.ppd = h / fx.cam.fov * S.zoom; cards.update(closet?.on ? [] : seenNow, cardOf, now, cardOpt); if (worn('armor')) armor.update(seenNow, kitOf, dt, fx.cam); if (worn('held')) held.update(seenNow, gunOf, dt, fx.cam, worn('armor') ? armor : null); } fx.frame({ now, dt, visible: gallery.people(seenNow, now, w, h), w, h, cam: fx.cam, playerOf }); }
  if (S.mode === 'solo' && drones && S.screen === 'hud') {
    aimCam(drones.cam); if (!S.paused) drones.update(dt); drones.render(); radar();
  }
  const foes = S.screen === 'hud' && (S.mode === 'duel' || S.mode === 'lab'); if (foes && worn('armor')) armor.render(); // القطع، ثم القنابل الطايرة بنفس العمق، ثم المؤثرات، ثم السلاح
  if (S.screen === 'hud' && fx.busy) { aimCam(fx.cam); fx.update(dt); fx.render(); }
  if (S.smoke && S.smoke < now) unhide();
  if (S.screen === 'hud') { fx.back(); if (foes && worn('held')) held.render(worn('armor') && armor.busy); }
  if (S.screen === 'home' || S.screen === 'loadout') showcase(dt);
  else if (spotKey) { spotKey = null; gun.resize(innerWidth, innerHeight); }
  if (S.screen === 'hud' && S.mode !== 'lab' && S.alive) { gun.motion({ q: mo.on ? quat : null, dt, walk: steps.walk }); gun.update(now < S.stop ? 0 : dt); gun.render(); }
  if (S.screen === 'hud') fx.front();
  if (S.mode === 'duel' && S.screen === 'hud') { const s = Math.max(0, Math.min(180, Math.ceil((endAt - now) / 1000))); $('clock').textContent = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; }
  if (!window.__hold) requestAnimationFrame(frame);
}
// مين من الخصوم شايفه الموبايل ده: بيتبلّغ للحَكَم لما القايمة تتغير (العميل نفسه بيحدّها بمرتين في الثانية)
let seeKey = '';
function tellSee() { if (S.mode !== 'duel' || !S.live || !room) return; const ids = S.alive ? eye.people.map(o => eye.identify(o).who?.id).filter(Boolean) : [], k = ids.sort().join(); if (k !== seeKey) { seeKey = k; room.send({ t: 'see', ids }); } }
eye.onresult = now => { spot(now); tellSee(); if (S.screen === 'scan') scanStep(now); overlay(); if (S.mode === 'lab') labDraw(); aimUI(); };
function radar() { const t = drones.threats().slice(0, 6), el = $('radar'), rx = innerWidth * .34, ry = innerHeight * .33; while (el.children.length < t.length) el.append(document.createElement('i')); [...el.children].forEach((n, i) => { const x = t[i]; n.style.display = x ? '' : 'none'; if (x) { n.className = x.hot ? 'hot' : ''; n.style.transform = `translate(${Math.sin(x.a) * rx}px,${-Math.cos(x.a) * ry}px) rotate(${x.a}rad)`; } }); }
const now2 = () => performance.now();
function aimUI() { const a = eye.aim, d = S.mode === 'duel' && a && !a.who && !a.ally ? ghostOf(a.o) : null; reticle.aim(a, { live: S.mode === 'duel', note: d ? d.name + ' واقع' : a?.who && hidden[a.who.id] > now2() ? 'جوه الدخان' : '' }); }

size(); loadout.show(); if (Q.get('r')) menu.invite(Q.get('r')); menu.ready();
platform.onInvite(c => { if (S.mode || room) return; Q.set('r', c); menu.invite(c); });
if (Q.has('debug')) window.__dn = { S, eye, gun, LOOK, dress, get held() { return held; }, get armor() { return armor; }, get closet() { return closet; }, get drones() { return drones; }, get room() { return room; }, frame, scan, THREE, cam, mo, pc, size, fx, gallery, nades, sfx, hidden, seen, anchors, get seenNow() { return seenNow; }, home, ui: { loadout, menu, loading, eyeFiles, settings, hud, wheel, reticle, hints, shotReport, cards, combat } };
requestAnimationFrame(frame);
