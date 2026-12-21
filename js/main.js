import * as THREE from 'three';
import { byId, SIDEARM } from './weapons.js';
import { sfx, unlock, buzz } from './audio.js';
import { GunView, preload, warmRare } from './gun.js';
import { RECOIL } from './viewmodel/recoil.js';
import { Steps } from './viewmodel/sway.js';
import { LOOK } from './viewmodel/look.js';
import { COLORS } from './fx/colors.js';
import { Cine, CREW } from './cine/index.js';
import { LookGallery } from './cine/gallery.js';
import { Drones } from './drones.js';
import { Detector, average } from './detect.js';
import { EYE2 } from './eye/flags.js';
import { Room, PROTO, Known, warmIn } from './net.js';
import { Camera } from './camera.js';
import { Motion } from './motion.js';
import { Compass, arrow, behind } from './heading.js';
import { LENS } from './lens.js';
import { score } from './look.js';
import { FX } from './fx.js';
import { Feel } from './fx/feel.js';
import { platform } from './platform.js';
import { inviteURL } from './rules/invite.js';
import { Gallery } from './fx/gallery.js';
import { BOXES, DROPS, FLASH, FRAG, GIFTS, SMOKE, STOCK, TEAMS, VESTS, blast, dazzle } from './gear.js';
import { Throw } from './fx/throw.js';
import { Anchors } from './anchors.js';
import { enterPlay, leavePlay, onturn } from './ui/screen.js';
import { cards } from './ui/cards.js';
import { combat } from './ui/combat.js';
import { gunSVG, icon, installIcons } from './ui/icons.js';
import { bindControls } from './ui/controls.js';
import { settings } from './ui/settings.js';
import { hud } from './ui/hud.js';
import { wheel } from './ui/wheel.js';
import { reticle } from './ui/reticle.js';
import { hints } from './ui/hints.js';
import { loadout } from './ui/loadout.js';
import { Armory } from './ui/armory.js';
import { hall } from './ui/hall.js';
import { menu } from './ui/home.js';
import { loading } from './ui/loading.js';
import { eyeFiles } from './ui/eyefiles.js';
import { placeUI } from './ui/place.js';
import { lobby } from './ui/lobby.js';
import { nameOf as cleanName } from './rules/limits.js';

const $ = id => document.getElementById(id), body = document.body, video = $('cam'), Q = new URLSearchParams(location.search);
const store = { get: (k, d) => { try { return localStorage.getItem('dn-' + k) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('dn-' + k, v); } catch { } } };
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), alpha: true, antialias: true, powerPreference: 'high-performance' });
renderer.autoClear = false; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
// الكاميرا والتلوين جوه #gl (js/cine)، وهو الوحيد اللي بيكتب على #cam. المؤثرات بتبعتله النفضة والموجة، وهو بياخد منها إذن أي نور كبير
const cine = new Cine(renderer, { video, pose: t => worldAt(t), look: Q.get('look') || store.get('look'), permit: () => fx.lens?.light(), nudge: (...k) => fx.lens?.kick(...k) }), looks = new LookGallery(cine); cine.onlook = id => store.set('look', id); cine.onrec = on => room?.send({ t: 'rec', on }); // التسجيل (js/cine/clip.js، مقفول افتراضيًا): «بيسجّل» عند الكل
const gun = new GunView(renderer), eye = new Detector(video), cam = new Camera(video, store), mo = new Motion(), quat = mo.quat, fx = new FX(renderer, { cine }), gallery = new Gallery(fx); let drones = null, room = null;
for (const o of [gun.flash, ...gun.shells]) o.material.visible = false; body.dataset.q = 2; installIcons(); // الألوان بتتطبّق من settings.palette (js/fx/colors.js). النار والفوارغ بقوا في fx.muzzle، والنور على السلاح زي ما هو
// اللي بيترسم على الجسم: سلاح الخصم وقطعه ولوحة «هيئة الخصم». ملفاتهم بتتحمّل أول ما اللوحة تتفتح بس، أو لو مفتاح في LOOK اتفتح
let held = null, armor = null, closet = null, dressing = null; const worn = k => !!closet && (closet.on || LOOK[k]); // فيه حاجة بتترسم الفريم ده؟
const dress = () => dressing ||= Promise.all(['held', 'armor', 'closet'].map(f => import(`./viewmodel/${f}.js`))).then(([{ Held }, { Armor }, { Closet }]) => { const env = gun.env; /* مش scene.environment: cine بيسلّفها إضاءة المكان وقت اللعب */ held = new Held(renderer, env); armor = new Armor(renderer, env); closet = new Closet(armor, held); size(); }).catch(e => { dressing = null; throw e; });
if (LOOK.held || LOOK.armor) dress().catch(e => console.warn('look', e));
{ const b = document.createElement('button'); b.id = 'labkit'; b.textContent = 'هيئة الخصم'; $('labui').lastElementChild.append(b); b.onclick = async () => { b.disabled = true; try { await dress(); if (S.mode === 'lab') closet.open(); } catch { toast('اللوحة ماحملتش. شوف النت وجرّب تاني'); } b.disabled = false; }; }
const compass = new Compass(mo); eye.heading = () => compass.heading(); eye.drift = (t, to) => mo.drift(t, to); if (Q.get('cue') === '1') EYE2.cue = true; if (Q.get('pixel') === '0') EYE2.pixel = false; // ?cue=1 بيفتح القصّات في «اختبار الكشف» بس: الماتش بياخد المفتاح زي ما هو في الملف (eye.crops)، فمفيش لاعب بياخد ميزة من الرابط. ?pixel=0: الحكم بالبكسل مقفول للجلسة دي بس (للمقارنة على الموبايل)، قبل eye.load، والـworker بياخد القرار في رسالة load
// نوع المكان للعين (EYE2.place، js/detect.js): الواقعين معاه عشان الطلقة على واقف ميت ماتروحش لغيره. وميل الموبايل وقت اللقطة، لحراسة «رجلي أنا»
// القصّات في الماتش: 'duel' = مكان خاص فيه خصم واحد بس (HIT_PLAN ض2)
eye.room = () => S.mode === 'duel' && room ? { place: room.place, down: ghosts } : null;
eye.tilt = t => { if (!mo.on || !mo.log.length) return null; const f = new THREE.Vector3(0, 0, -1).applyQuaternion(mo.at(t, new THREE.Quaternion())); return Math.asin(Math.max(-1, Math.min(1, f.y))) * 180 / Math.PI; };
const over = $('over').getContext('2d');

// ---------- حالة اللاعب ----------
const S = { screen: 'home', mode: '', main: loadout.v.main, cur: null, ammo: {}, hp: 100, med: 1, alive: true, live: false, next: 0, hold: false, reloading: 0, heat: 0, bloom: 0, ads: false, zoom: 1, lastHurt: 0, overheated: false };
const W = () => byId[S.cur];
function show(n) { S.screen = n; body.dataset.screen = n; }
// ---------- اللي بيتحمّل مع الغرفة ----------
// تقرير الضرب (js/eye/report.js وjs/ui/shotreport.js) وكارت الماتش (js/ui/matchcard.js) واتجاهات الماتش (js/ui/dirs.js) مش لازمين برّه الغرفة: roomKit() بيجيبهم مع دخولها (connect)، مش مع فتح الصفحة.
// لحد ما report يوصل: كل طلقة بتتسجّل خام في early (نفس اللي اتبعت ووقته)، وبتتحسب عليه أول ما ييجي. فمفيش طلقة بتضيع، والأرقام هي هي. وسقفها 4000 زي المسجّل في report.js (CAP): الأقدم بيقع
const early = { q: [], t0: 0, clear() { this.q.length = 0; this.t0 = performance.now(); }, add(h, why, w, at) { if (this.q.length >= 4000) this.q.shift(); this.q.push([[h && { ...h }, why, w, at], performance.now()]); }, judge() { }, summary: () => null, button: () => null };
let report = early, shotReport = null, matchCard = null, dirs = null, kitGo = null;
function roomKit() {
  return kitGo ||= Promise.all([import('./eye/report.js'), import('./ui/shotreport.js'), import('./ui/dirs.js'), import('./ui/matchcard.js')]).then(([R, U, D, M]) => {
    const r = R.report; if (early.t0) r.clear(early.t0); for (const [a, t] of early.q.splice(0)) r.add(...a, t); report = r; shotReport = U.shotReport; matchCard = M.matchCard;
    dirs = D.dirs; dirs.bind({ heading, on: () => S.mode === 'duel' && S.alive && S.live, teams: () => room?.mode === 'teams', allowed: () => room?.rules?.compass !== false, send: m => room?.send(m), sound: () => sfx.beep(true) });
  }, e => { kitGo = null; console.warn('room kit', e); });
}
let tt; function toast(m, ms = 2400) { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), ms); }
// الإحماء (PLAY 4): الهوية بتتقفل عندي لوحدي (eye.aim.who/ally)، والشارة رمادي لحد ما تتقفل. محلي تمامًا، مفيش حاجة بتتبعت. بيقعد في مكان البانر، وصغير
let warm = null;
function warmStart(ms) { warmOff(); if (!(ms > 0)) return; warm = { until: performance.now() + ms, tot: Math.ceil(ms / 1000), known: new Known(), list: null, ids: [], sec: -1, n: -1, hold: 0 }; banner('إحماء: بص حواليك', true); $('banner').classList.add('warm'); $('banner').style.setProperty('--wp', 1); warm.hold = 0; }
function warmOff() { if (!warm) return; warm = null; banner(''); }
// الـids بتتحسب لما قايمة الغرفة تتغيّر بس، والنص لما الثانية أو العدّاد يتغيّروا بس. لو بانر تاني ظهر (banner بتحط hold) نستناه يخلص وبعدها نرجّع بانر الإحماء
function warmStep(now) {
  if (!warm) return; if (now >= warm.until || !room?.list) return warmOff();
  const a = eye.aim, id = a?.who?.id ?? a?.ally?.id ?? null; warm.known.feed(id && id !== room.id ? id : null, now);
  if (warm.list !== room.list) { warm.list = room.list; warm.ids = room.list.filter(p => p.id !== room.id).map(p => p.id); warm.n = -1; }
  if (now < warm.hold) return; const b = $('banner'), back = warm.hold > 0; if (back) { warm.hold = 0; b.className = 'stay warm'; warm.sec = -1; }
  const sec = Math.ceil((warm.until - now) / 1000), n = warm.known.count(warm.ids); if (!back && sec === warm.sec && n === warm.n) return;
  warm.sec = sec; warm.n = n; b.textContent = `إحماء: بص حواليك · ${sec}\nاتعرّف على ${n} من ${warm.ids.length}`; b.style.setProperty('--wp', Math.max(0, (sec - 1) / warm.tot)); /* شريط الإحماء: بيوصل لثانية بعد دي في ثانية خطي (CSS) */
}
function banner(m, stay) { const b = $('banner'); b.className = ''; b.textContent = m; void b.offsetWidth; if (m) b.className = stay ? 'stay' : 'on'; lootUI?.duck(m ? stay ? Infinity : 1600 : 0); if (warm) warm.hold = performance.now() + (!m ? 1 : stay ? 1600 : 1700); } // كبسولة الإنزال بتستخبى تحت البانر
const busy = on => on ? loading.show() : loading.hide(), busyText = t => loading.title(t);

// ---------- الكاميرا والحركة ----------
let yaw0 = null, drag = { x: 0, y: 0 };
const camera = () => { fx.load(); if (cine.tame(fx.scenes)) fx.warm(); cine.warm(); return cam.start(); };
const steps = new Steps(); // مشي اللاعب، لتمايل السلاح بس
async function motion() { if (await mo.ask()) { steps.start(); compass.start(); } else toast('من غير إذن الحركة هتلف بصباعك على الشاشة'); }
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
const armory = new Armory(gun, () => menu.tilt); for (const i of ['show', 'ld-stage']) armory.bind($(i));
loadout.onshow = (id, dir) => { armory.dir = dir; return armory.show(byId[id]).then(() => loadout.arrived(id)).catch(e => console.warn(e)).finally(() => { hall.start(); eyeFiles.auto(); }); };
// الأصوات تستنى طول ما ملفات العين بتنزل، عشان ماتاكلش من سرعة النت. لحد ما توصل فيه الصوت المتولّد
const sounds = sfx.load; sfx.load = async ids => { await eyeFiles.idle; return sounds.call(sfx, ids); };
// في الماتش السلاح والسترة من الحَكَم (suit)، والتغيير بيتبعت ويتلبس مع الرجوع الجاي
const sendKit = () => room?.send({ t: 'kit', ...loadout.v }); loadout.on(v => { if (S.mode !== 'duel') S.main = v.main; sendKit(); }); setTimeout(() => eyeFiles.auto(), 6000);
// البصمات عمرها ماتش واحد (EYE_PLAN): العين مابيفضلش فيها لبس حد بعد end أو الخروج. net.js بيمسح اللي عنده لوحده
const forget = () => { warmOff(); eye.people = []; eye.aim = null; eye.roster = []; eye.me = null; eye.tracks = []; ghosts = []; };
function home() {
  matchCard?.hide();
  hints.stop(); warm = null; reticle.clear(); gallery.close(); closet?.close(); looks.close(); cine.clear(); leavePlay(); S.mode = ''; S.live = false; letGo(); body.dataset.mode = ''; clearGear(); setAds(false); body.classList.remove('scoped'); banner(''); room?.close(); room = null; eye.drop(); lobby.hide(); scanning?.done(null); if (drones) drones.run = false;
  lootOff(); cam.stop(); eyeFiles.hold(false); report.clear(); eye.people = []; eye.aim = null; eye.roster = []; eye.me = null; $('room').hidden = true; menu.invite('');
  if (Q.get('r')) { Q.delete('r'); history.replaceState(null, '', location.pathname + (Q.toString() ? '?' + Q : '')); } show('home'); loadout.show(true);
  forget(); body.classList.remove('dazed');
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
// رقم الضرر وعلامته وصوته: js/fx/feel.js. المكان من fx.hitAt (نقطة الحكم بالبكسل تتبعت ليها هي بس)
const feel = new Feel({ fx, sfx, buzz, phone: () => reticle.mark('phone'), nudge: id => cards.nudge(id) }); fx.card = id => cards.box(id);
const mid = () => ({ x: innerWidth / 2, y: innerHeight / 2 });
const muzzleAt = () => gun.point('muzzle') || { x: innerWidth * .6, y: innerHeight * .7 };
// الوقفة على شكل السلاح بس. معدل الضرب والحساب والكشف ماشيين عادي
const felled = o => { const a = muzzleAt(), c = o.at || mid(); S.stop = performance.now() + fx.kill({ dir: { x: c.x - a.x, y: c.y - a.y }, ...o }); cine.pulse(); buzz([35, 30, 70]); };
// طلقة عدّت جنب خصم ظاهر: صفير عنده وبس، من غير أي ضرر. المسافة تقريبية من نقط الرسم (الراس حوالي 11 سم)
function passedBy() {
  const x = innerWidth / 2, y = innerHeight / 2;
  for (const v of seenNow) { if (v.status !== 'enemy' || v.lost || v.fade < .4 || P(v.id)?.alive === false) continue; const b = v.box, miss = Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h)) * .11 / Math.max(1, v.pts.head.r); if (miss < .6) return { id: v.id, miss: +miss.toFixed(2), side: x > b.x + b.w / 2 ? -1 : 1 }; }
  return null;
}
const heading = () => { const h = eye.heading?.(); return h?.ok ? +h.deg.toFixed(1) : null; }, foeDir = hd => room?.rules?.compass === false ? null : arrow(hd, heading()); // اتجاه البوصلة، أو null لو مش موثوق. وfoeDir: الضارب فين على شاشتي من اتجاه كاميرته
function shoot(now) {
  const w = W(); if (!S.live || !S.alive || S.reloading || now < S.next || S.overheated) return;
  if (S.ammo[w.id] <= 0) { sfx.dry(); S.next = now + 250; S.hold = false; reload(); return; }
  S.next = now + 60000 / w.rpm; S.ammo[w.id]--; ammoUI(); gun.fire(); cine.kick(w.id); if (!body.classList.contains('scoped')) { const a = muzzleAt(); fx.muzzle({ ...a, w, size: innerHeight * (S.ads ? .17 : .32), port: gun.point('port') }); fx.tracer({ from: a, to: mid(), w }); } sfx.gun(w.id); buzz(RECOIL[w.id].buzz);
  if (S.smoke > now) { unhide(); if (S.mode === 'duel') room.send({ t: 'unsmoke' }); }
  const spread = w.spread * (S.ads ? .45 : 1) * (1 + S.bloom); S.bloom = Math.min(w.bloom.max, S.bloom + w.bloom.add);
  if (w.heat) { S.heat += w.heat; if (S.heat >= 1) { S.overheated = true; toast(w.name + ' سخن، استنى يبرد'); setTimeout(() => { S.overheated = false; S.heat = 0; }, 2200); } }
  if (S.mode === 'solo') { const h = drones.shoot(w, spread); if (h) { const at = fx.hitAt(null, h.who); feel.land({ zone: h.zone, at, w, dmg: h.dmg, size: h.size, foe: h.who }); if (h.down) felled({ weapon: w.id, at, foe: h.who }); } }
  else if (S.mode === 'duel') {
    const sharp = eye.cue?.on; // الحكم بالبكسل (EYE2.pixel) جاهز: كل الطلقات عليه، في أي وضع
    const first = sharp ? null : eye.shoot(w, spread), hd = heading(), last = S.ammo[w.id] === 0, ads = S.ads, blind = !first && (!eye.map || now - eye.at > eye.fresh); room.send({ t: 'shot', w: w.id, hd });
    const pass = first ? null : passedBy(), verdict = h => {
      const by = h ? null : pass; if (by) { room.send({ t: 'near', target: by.id, miss: by.miss, hd, side: by.side }); reticle.mark('near', by.side); }
      let why = null; // تقرير الضرب (js/eye/report.js): نفس سبب العلامة، و'near' و'ghost' و'blind' للتقرير بس
      if (h?.who && hidden[h.who.id] > now) reticle.why(why = P(h.who.id)?.away ? 'away' : 'smoke');
      else if (h?.who) { const f = P(h.who.id), off = f?.alive === false ? 'down' : f?.safeUntil > performance.now() ? 'safe' : null; if (off === 'safe') reticle.why('safe'); why = off;   // الحَكَم هيرفضها: مفيش رقم (feel.fire)، والتقرير بالسبب. الـhit بتتبعت برضه والحكم عنده
        const m = { t: 'hit', target: h.who.id, w: w.id, zone: h.zone, part: h.part, n: h.hits, dist: +h.dist.toFixed(1), hd, last, ads, ...h.lock === 'place' && { lock: 'place' } }; feel.fire(P(h.who.id), m, fx.hitAt(mid(), h.who.id)); room.send(m); }
      else if (by) why = 'near'; else if (ghostOf(eye.aim?.o)) why = 'ghost';
      else reticle.why(why = h ? h.why || (h.status === 'none' ? 'unscanned' : h.status) : 'none');
      report.add(h, why === 'none' && blind ? 'blind' : why, w.id, now);
    };
    // مالقاش حد والقصّات مفتوحة: الحكم بييجي بعد كشف أو اتنين على لقطة لحظة الضغط نفسها
    if (first || !(sharp || eye.crops()) || !eye.cue?.fire(w, spread, h => { if (S.live && S.alive && room && S.mode === 'duel') verdict(h); })) verdict(first);
  }
  if (!S.ammo[w.id]) setTimeout(reload, 220);
}

// ---------- القنابل ----------
// hidden: مين جوه الدخان لحد إمتى. seen: آخر مكان شفنا فيه كل لاعب (بالمتر، في عالم ثابت مع لفّة الموبايل)
const hidden = {}, seen = {}, theirGun = {}, v3 = () => new THREE.Vector3();
// kit: المعدّة اللي مع القنبلة، 'smoke' أو 'flash'. زرار #smk بتاعها. الاختيار من الواجهة (dn-kit)
const KIT = { smoke: SMOKE, flash: FLASH }; const myKit = () => KIT[Q.get('kit')] ? Q.get('kit') : settings.v.kit; S.kit = myKit(); $('fog').style.background = 'none'; // الضباب بقى في fx.smoke
function stock() { const g = STOCK[S.mode] || { frag: 0, smoke: 0, flash: 0 }; S.frag = g.frag; S.smk = g[S.kit]; gearUI(); }
const gearUI = () => { for (const [id, n] of [['frag', S.frag], ['smk', S.smk]]) { $(id).lastElementChild.textContent = n; $(id).classList.toggle('no', !n); } $('smk').firstChild.data = KIT[S.kit].name; const one = k => S.mode === 'duel' && k !== S.kit ? undefined : S.smk; wheel.counts({ frag: S.frag, smoke: one('smoke'), flash: one('flash'), med: S.med }); }; // الدخان والفلاش من نفس العدد. في الماتش المعدّة اللي دخلت بيها بس (الحَكَم بيرفض التانية)، وفي التدريب بتختار من العجلة
function unhide() { S.smoke = 0; fx.smoke({ self: true, ms: 0 }); $('fog').classList.remove('on'); if (drones) drones.blind = 0; }
const anchors = new Anchors(); let seenNow = []; // اللاعبين الظاهرين بنقط منعّمة، للرسم بس
// سلاح اللاعب اللي قدامنا. null = من غير سلاح (واقع أو جوه الدخان)
const gunOf = id => { const c = closet?.gunOf(id); if (c !== undefined) return c; const p = playerOf(id); return !p || p.down ? null : id === 'lab' ? S.main : p.gun || 'kaser'; };
// التجهيز كمعلومة على الشارة وجنب دمي، من kit وhelm اللي الحَكَم بيبعتهم
const VEST_N = { light: 1, mid: 2, heavy: 3 }, gearOf = (p, o) => { o.vest = VEST_N[p?.kit?.vest] || 0; o.helm = p?.kit ? !!p.helm : null; return o; };
// القطع المرسومة (LOOK.armor بس): من تجهيزه (p.kit وp.helm)، وفي «اختبار الكشف» متوسطة بخوذة. null = من غير قطع (واقع أو جوه الدخان)
const WORN = { vest: 2, helmet: true }, kits = {};
const kitOf = id => { const c = closet?.kitOf(id); if (c !== undefined) return c; const p = playerOf(id); if (!p || p.down) return null; const k = kits[id] ||= {}; const n = P(id); k.vest = VEST_N[n?.kit?.vest] ?? WORN.vest; k.helmet = n?.kit ? !!n.helm : WORN.helmet; k.color = p.ally ? COLORS.mate : COLORS.foe; return k; };
const vitals = () => combat.vitals(gearOf(P(room?.id), { sh: S.sh, max: S.shMax }));
function clearGear() { dirs?.clear(); $('tag').textContent = ''; anchors.clear(); held?.clear(); armor?.clear(); seenNow = []; cards.clear(); combat.reset(); unhide(); fx.clear(); sfx.heart(false); sfx.muffle(0); for (const o of [hidden, seen, masked]) for (const k in o) delete o[k]; }
// هزة الصورة جوه fx.explosion حسب البعد، وهنا الصوت والاهتزاز
function shake(near = 1) { sfx.blast(Math.max(.35, near)); if (near > .25) buzz(near > .6 ? [120, 40, 80] : 60); }
const ready = () => S.live && S.alive;
// رمية قدام بلمسة سريعة: على اللي تحت العلامة لو فيه حد، وإلا على بعد ثابت
function ahead(far) { aimCam(fx.cam); const dir = v3().set(0, 0, -1).applyQuaternion(fx.cam.quaternion), solo = S.mode === 'solo', near = solo ? drones.nearest(dir) : eye.look(); if (near && solo) return near.g.position.clone(); const to = dir.multiplyScalar(near ? near.dist : far); to.y -= near ? .4 : .9; return to; }
// مكان الوقوع بالنسبة لي: بعد بالمتر، واتجاه بوصلة (null لو مفيش بوصلة)
const spotOf = to => { const h = heading(), f = v3().set(0, 0, -1).applyQuaternion(fx.cam.quaternion); return { hd: h == null ? null : h + (Math.atan2(to.x, -to.z) - Math.atan2(f.x, -f.z)) * 180 / Math.PI, d: +Math.hypot(to.x, to.z).toFixed(1) }; };
const closeTo = p => { const now = performance.now(); return Object.entries(seen).filter(([, s]) => now - s.t < 1500).map(([target, s]) => ({ target, d: +s.p.distanceTo(p).toFixed(2) })); };
// to من السحب. quick (أو الكيبورد) = رمية قدام
// sfx.pin() هنا وفي kit: بيتشال لما sfx.nade تتركّب، لأن gun.onnade بيبعت pin وthrow وlever في لحظتهم من الحركة نفسها
function frag({ to, from, quick = true } = {}) {
  if (!ready() || S.frag < 1) return; S.frag--; gearUI(); sfx.pin(); buzz(30); gun.throwing?.(.5, 'frag'); const mode = S.mode, land = quick || !to ? ahead(FRAG.far) : to, at = spotOf(land); if (mode === 'duel') room.send({ t: 'toss', kind: 'frag', ...at });
  fx.toss(land, 'frag', p => { if (S.mode !== mode) return; shake(fx.explosion({ pos: p })); if (mode === 'solo') { if (drones.run) drones.blast(p, 5.5, 190, (who, dmg) => feel.land({ dmg, foe: who, at: fx.hitAt(null, who), w: 'frag' })); return; }
    // ضرر الماتش: كل خصم شفناه في آخر ثانية ونص، على بعد كام متر من الانفجار
    room?.send({ t: 'boom', kind: 'frag', at, hits: closeTo(p).filter(h => blast(h.d) > 0) }); }, from);
}
function kit({ to, from, quick = true } = {}) {
  if (!ready() || S.smk < 1) return; const mode = S.mode;
  if (S.kit === 'smoke') { if (S.smoke > performance.now()) return; S.smk--; gearUI(); sfx.pin(); gun.throwing?.(.4, 'smoke'); if (mode === 'duel') room.send({ t: 'smoke' }); else { hide(SMOKE.ms); drones.blind = SMOKE.ms / 1000; } return; }
  S.smk--; gearUI(); sfx.pin(); buzz(30); gun.throwing?.(.5, 'flash'); const land = quick || !to ? ahead(FLASH.far) : to, at = spotOf(land); if (mode === 'duel') room.send({ t: 'toss', kind: 'flash', ...at });
  fx.toss(land, 'flash', p => { if (S.mode !== mode) return; fx.burstFlash(p); const d = p.length(); if (d < 3) fx.flash(dazzle(d), FLASH.ms, sfx.flashbang); else sfx.blast(.5); if (mode === 'solo') drones.stun(p, dazzle, FLASH.ms); else room?.send({ t: 'boom', kind: 'flash', at, hits: closeTo(p).filter(h => dazzle(h.d) > 0) }); }, from); // اللي رماه بيتأثر لو وقعت جنبه بس
}
function hide(ms) { S.smoke = performance.now() + ms; $('fog').classList.add('on'); fx.smoke({ self: true, ms }); sfx.hiss(); }
// الناس اللي شايفينهم دلوقتي: مكانهم للانفجار، والسحابة على اللي جوه الدخان
function spot(now) {
  if (S.mode === 'cam') return crew.spot(now); // المصوّر: كل اللاعبين من البصمات، من غير «أنا» ولا زمايل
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
gun.thrower = nades; gun.onmodels = make => fx.setNade(make); gun.onnade = (name, kind) => sfx.nade?.(name, kind); // القنبلة في إيدي وفي الهوا. name: pin أو throw أو lever
// زرار المعدّات الواحد وعجلته: اللي اتختار بيترمي بالسحب من نفس الزرار
const useGear = (k, o) => { unlock(); if (k === 'med') medUse(); else if (k === 'frag') frag(o); else { S.kit = k; kit(o); } };
wheel.bind({ use: useGear, can: k => { unlock(); return ready() && (k !== 'med' || S.hp < 100); }, pick: k => { if (KIT[k]) { S.kit = k; settings.set('kit', k); gearUI(); sendKit(); } }, thrower: nades });
if (!KIT[Q.get('kit')]) settings.on('kit', k => { if (S.mode === 'duel') return sendKit(); S.kit = k; if (S.mode) gearUI(); }); // في الماتش: بتتلبس مع الرجوع الجاي (suit)
const letGo = () => { pads.release(); nades.cancel(); wheel.cancel(); S.hold = S.held = false; };
onturn(on => { if (on) letGo(); });
// التدريب بيقف فعلًا. الماتش بيكمّل
hud.onpause = on => { letGo(); setAds(false); if (S.mode === 'solo' && S.alive && (on ? S.live : S.paused)) { S.live = !on; S.paused = on; } };
const medUI = () => { $('med').lastElementChild.textContent = S.med; $('med').classList.toggle('no', S.med < 1); wheel.counts({ med: S.med }); };
addEventListener('keydown', e => { if (S.screen !== 'hud' || e.repeat) return; const k = e.code; if (k === 'Space') S.hold = true, shoot(performance.now()); if (k === 'KeyR') reload(); if (k === 'KeyQ') equip(S.cur === S.main ? SIDEARM : S.main); if (k === 'KeyF') setAds(!S.ads); if (k === 'KeyG') frag(); if (k === 'KeyH') kit(); });
addEventListener('keyup', e => { if (e.code === 'Space') S.hold = false; });
let dg = null; $('hud').style.pointerEvents = 'auto';
$('hud').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b && b.id !== 'aim') return; dg = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => { if (!dg || dg.id !== e.pointerId || mo.on) return; const k = .0045 * settings.v.sens / S.zoom; /* حساسية التصويب من الإعدادات (1 = زي الأول بالظبط) */ drag.x += (e.clientX - dg.x) * k; drag.y = Math.max(-1.2, Math.min(1.2, drag.y + (e.clientY - dg.y) * k)); dg.x = e.clientX; dg.y = e.clientY; });
addEventListener('pointerup', e => { if (dg?.id === e.pointerId) dg = null; }); addEventListener('contextmenu', e => e.preventDefault());
// تعمير بالحركة: نزّل الموبايل لتحت وارفعه
let dipped = 0; function dip(now) { if (!mo.on || !S.live || !settings.v.dip) return; const f = new THREE.Vector3(0, 0, -1).applyQuaternion(quat); if (f.y < -.86) dipped = now; else if (dipped && f.y > -.5) { if (now - dipped < 900) reload(); dipped = 0; } }

function setHp(v) { S.hp = Math.max(0, Math.min(100, Math.round(v))); combat.count(S.hp); wheel.hurt(S.hp); $('hpbar').style.width = S.hp + '%'; $('hpbar').style.background = S.hp < 35 ? '#ff3d1c' : '#fff'; const lowHp = S.hp < 30 && S.hp > 0; fx.low = lowHp ? .45 + (30 - S.hp) / 30 * .55 : 0; sfx.heart(lowHp, 1 + (30 - S.hp) / 30); sfx.muffle(lowHp ? (30 - S.hp) / 30 * .45 : 0); }
// dir: زاوية على الشاشة، أو null لحد ما البوصلة تيجي
function hurt(o = {}) { fx.hurt(o); o.shield ? sfx.shield(true) : sfx.hurt(); buzz([70, 30, 50]); }
// تجهيزي زي ما الحَكَم لبّسهولي: السلاح وأقصى درع وسرعة التصويب
function suit() { const p = P(room.id), v = VESTS[p?.kit?.vest] || VESTS.mid; S.main = p?.kit?.main || S.main; S.kit = KIT[p?.kit?.kit] ? p.kit.kit : S.kit; gun.kit({ ads: v.ads, sway: v.sway }); S.shMax = v.sh; S.sh = p?.sh ?? v.sh; }
function enterHud(mode) { S.rare = null; if (mode === 'duel') suit(); else { S.main = loadout.v.main; S.kit = myKit(); gun.kit({ ads: 1, sway: 1 }); } S.mode = body.dataset.mode = mode; $('feed').innerHTML = ''; $('sub').textContent = ''; $('clock').textContent = ''; $('score').textContent = ''; $('radar').innerHTML = ''; S.alive = true; S.med = mode === 'solo' ? 2 : 1; medUI(); stock(); clearGear(); setHp(100); $('hurt').classList.remove('low'); banner(''); letGo(); S.paused = false; reticle.clear(); show('hud'); if (mode !== 'lab') arm(); }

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
function soloEnd() { hints.stop(); shotReport?.hide(); cine.clear(); const best = Math.max(drones.score, +store.get('best', 0)); menu.best(best); $('dtitle').textContent = drones.score >= best && best > 0 ? 'أعلى نتيجة ليك' : 'وقعت'; $('dbig').textContent = drones.score; $('dlist').innerHTML = `<li><span>الموجة</span><b>${drones.wave}</b></li><li><span>حدّايات وقّعتها</span><b>${drones.kills}</b></li><li><span>أحسن نتيجة</span><b>${best}</b></li>`; $('again').onclick = solo; $('again').textContent = 'تاني'; show('done'); }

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
document.addEventListener('pointerdown', e => { if (EYE2.cue === true && S.mode === 'lab' && S.screen === 'hud' && eye.map && !e.target.closest?.('button,#labui,#sheet,#closet,#fxgal')) labShot(); });
function labDraw() {
  const a = eye.aim, per = eye.people.length; $('labtxt').innerHTML = [['أشخاص', per], ['العلامة على', a ? ZN[a.zone] : 'مفيش'], ['المسافة', a ? a.dist.toFixed(1) + ' م' : '-'], ['تشابه اللبس', labSig && a ? Math.round(a.score * 100) + '%' : '-'], ['النتيجة', !a ? '-' : !labSig ? 'صوّره الأول' : a.status === 'enemy' ? 'هو ده' : 'حد غريب'], ['سرعة الكشف', `${Math.round(eye.ms)} مللي · ${Math.round(eye.fps)}/ث`], ...EYE2.cue === true ? [['آخر طلقة', labHits.t || 'المس الصورة'], ['عادي · قصّة · محدش', labHits.n.join(' · ')]] : []].map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
}
function overlay() {
  const c = over.canvas, w = innerWidth, h = innerHeight; if (c.width !== w) { c.width = w; c.height = h; } over.clearRect(0, 0, w, h); if (S.mode !== 'lab' && S.screen !== 'scan' || !video.videoWidth || !eye.map) return;
  const k = Math.max(w / video.videoWidth, h / video.videoHeight) * S.zoom, X = (o, x) => w / 2 + (o.m.sx + x * o.m.k - o.m.vw / 2) * k, Y = (o, y) => h / 2 + (o.m.sy + y * o.m.k - o.m.vh / 2) * k;
  for (const o of eye.people) { const hot = eye.aim?.o === o; over.lineCap = 'round'; for (const [a, b, r] of o.caps) { over.strokeStyle = hot ? '#ff5a1f77' : '#ffffff44'; over.lineWidth = r * 2 * o.m.k * k; over.beginPath(); over.moveTo(X(o, a.x), Y(o, a.y)); over.lineTo(X(o, b.x), Y(o, b.y)); over.stroke(); } over.strokeStyle = hot ? '#ffc42e' : '#fff'; over.lineWidth = 3; over.beginPath(); over.arc(X(o, o.head.x), Y(o, o.head.y), o.head.r * o.m.k * k, 0, 7); over.stroke(); }
}
// تصوير اللبس: 12 لقطة سليمة على حوالي ثانيتين
let scanning = null;
function scan(name, id) { return new Promise(ok => { $('scname').textContent = name; $('scbar').style.height = 0; show('scan'); scanning = { id, got: [], last: 0, done: v => { scanning = null; ok(v); } }; }); }
$('sccancel').onclick = () => scanning?.done(null);
function scanStep(now) { const s = scanning; if (!s || now - s.last < 130) return; const o = eye.people.filter(p => p.torso > 26).sort((a, b) => Math.abs((a.sh.x + a.hip.x) / 2 - eye.c.width / 2) - Math.abs((b.sh.x + b.hip.x) / 2 - eye.c.width / 2))[0]; if (!o) return; const g = o.sig; if (!g.up) return; s.last = now; s.got.push(g); $('scbar').style.height = s.got.length / 12 * 100 + '%'; if (s.got.length >= 12) { sfx.head(); buzz(60); s.done(average(s.got)); } }

// ---------- اللعب مع صحابك ----------
const nick = () => { const n = cleanName($('nick').value); if (!n) { toast('اكتب اسمك الأول'); $('nick').focus(); return null; } store.set('nick', n); return n; };
const NETERR = { version: 'حدّث اللعبة: صاحبك على نسخة أجدد', older: 'صاحبك على نسخة قديمة. خليه يحدّث اللعبة', full: 'الغرفة مليانة', playing: 'الماتش شغّال، استنى يخلص', gone: 'مكانك في الغرفة راح', timeout: 'الغرفة مش بترد. اتأكد من الرقم والنت', 'peer-unavailable': 'مفيش غرفة بالرقم ده', 'browser-incompatible': 'المتصفح ده مش بيدعم اللعب مع صحابك' };
async function connect(make) {
  const n = nick(), back = () => { const c = $('rc').value; home(); menu.play(); $('rc').value = c; }; if (!n) return; show('lobby'); if (!await eyes()) return back(); busyText('بندخل الغرفة'); busy(true); const r = new Room(net); room = r; r.light.calm = settings.calm; roomKit();
  loading.leave(() => { r.close(); if (room === r) back(); });
  try { await preload([S.main, SIDEARM]); if (room !== r) return; await make(r, n); } catch (e) { r.close(); if (room !== r) return; room = null; busy(false); back(); toast(NETERR[e.type] || NETERR[e.message === 'version' && !(e.v > PROTO) ? 'older' : e.message] || 'النت مش واصل، جرّب تاني', 3800); return; }
  if (room !== r) return r.close(); busy(false); $('room').hidden = false; invite(r.code); sendKit(); show('lobby'); lobbyUI(); eye.early();   // الحكم بالبكسل: الموديلات بتنزل وتتركّب في اللوبي، عشان التركيب مايوقّفش العين في الماتش
}
const enter = make => { if (nick()) permit(() => connect(make)); };
$('mk').onclick = () => enter(async (r, n) => { await r.host(n, menu.mark); if (menu.mode === 'teams' || menu.mode === 'duel') r.send({ t: 'mode', mode: menu.mode }); }); $('jf').onsubmit = e => { e.preventDefault(); const c = $('rc').value.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, ''); if (c.length !== 5) return toast('رقم الغرفة 5 أرقام'); document.activeElement.blur(); enter((r, n) => r.join(c, n, menu.mark)); };
function invite(code) { const u = new URL(inviteURL(code, { loc: location, ps: Q.get('ps') || '', app: platform.app })); lobby.link(u.href, async () => { try { if (!await platform.share({ title: 'ضرب نار', text: 'تعالى نلعب ضرب نار', url: u.href })) { await navigator.clipboard.writeText(u.href); toast('الرابط اتنسخ'); } } catch { toast('رقم الغرفة ' + code); } }); }
const lobbyUI = () => { if (!room?.list) return; if (scanning?.id && !P(scanning.id)) { toast('اللاعب خرج من الغرفة'); scanning.done(null); } lobby.draw(room); roster(); };
// تصوير لاعب من كارته. لو الماتش بدأ أو الغرفة اتقفلت وإنت بتصوّر: مابيرجّعش للوبي
async function snap(p) { const r = room, s = await scan(p.name, p.id); if (room !== r) return; if (S.screen === 'scan') { show('lobby'); lobbyUI(); } if (s) r.send({ t: 'sig', target: p.id, sig: s }); }
const TICK = { in: () => sfx.beep(true), out: () => sfx.beep(false), ready: () => sfx.hit(), kit: () => sfx.swap(), team: () => sfx.swap(), tap: () => sfx.swap() };
lobby.bind({ north: () => compass, send: m => { unlock(); room?.send(m); }, scan: snap, toast, sound: k => { if (S.screen === 'lobby') TICK[k]?.(); } });
// كارت الخصم: كل اللي فوق راسه من الحَكَم. null = مفيش كارت (مش في الغرفة، أو في الدخان، أو أنا في الدخان)
const cardMem = {}, LABCARD = { name: 'صاحبك', hp: 100, sh: 50, gun: 'kaser', ally: false, down: false, back: 0 }, cardOpt = { aim: null, ppd: 10, muzzle: id => worn('held') ? held.point(id, 'muzzle') : null };
function playerOf(id) {
  const now = performance.now(), c = cardMem[id] ||= {}; if (S.mode === 'lab') return id === 'lab' ? Object.assign(c, LABCARD) : null;
  const p = P(id); if (!p || id === room?.id) return undefined; if (hidden[id] > now || S.smoke > now || masked[id] > now) return null; // undefined: مش في الغرفة (قنبلته تتشال). null: جوه الدخان (تستخبى وترجع)
  c.name = p.name; c.hp = p.alive === false ? 0 : p.hp; c.sh = p.sh; c.shMax = VESTS[p.kit?.vest]?.sh; c.gun = theirGun[id] || p.gun; c.ally = room.mode === 'teams' && p.team === P(room.id)?.team; c.down = p.alive === false ? p.backAt || true : false; c.back = warm ? 0 : p.safeUntil; c.warm = !!warm && !warm.known.has(id); return gearOf(p, c);
}
const cardOf = id => S.alive ? playerOf(id) : null; // وإنت واقع: كارت الوقعة لوحده، وسلاح الخصم يفضل باين
// الواقعين في قايمة لوحدهم للرسم بس (الشبح). حكم الضرب بيشوف الأحياء بس، زي 0.4 بالظبط
let ghosts = [];
function ghostOf(o) { let s = .8, g = null; if (o) for (const p of ghosts) { const v = score(o.sig, p.sig); if (v > s) { s = v; g = p; } } return g && { id: g.id, name: g.name, ally: g.ally, conf: 1 / (1 + Math.exp(-s)) }; }
function roster() { if (!room?.list) return; const me = room.list.find(p => p.id === room.id); eye.me = me ? { sig: room.sigOf(me) } : null; ghosts = S.mode !== 'duel' ? [] : room.list.filter(p => p.id !== room.id && p.alive === false).map(p => ({ id: p.id, name: p.name, sig: room.sigOf(p), ally: room.mode === 'teams' && p.team === me?.team })); eye.roster = room.list.filter(p => p.id !== room.id && (S.mode !== 'duel' || p.alive !== false)).map(p => ({ id: p.id, name: p.name, sig: room.sigOf(p), ally: room.mode === 'teams' && p.team === me?.team })); }
const chip = t => { const i = document.createElement('i'); i.style.background = TEAMS[t].color; return i; }, sumOf = (L, t) => L.filter(p => p.team === t).reduce((s, p) => s + p.kills, 0);
const nameOf = id => room?.list?.find(p => p.id === id)?.name || 'لاعب', P = id => room?.list?.find(p => p.id === id);
let endAt = 0;
function board() { const T = room.mode === 'teams', my = P(room.id); hud.score({ rows: T ? [0, 1].map(t => ({ name: TEAMS[t].name, n: sumOf(room.list, t), color: TEAMS[t].color, me: my?.team === t })) : [...room.list].sort((a, b) => b.kills - a.kills).map(p => ({ name: p.name, n: p.kills, me: p.id === room.id })) }); const el = $('score'); el.innerHTML = ''; if (room.mode === 'teams') for (const t of [0, 1]) { const d = document.createElement('div'); d.append(chip(t), `${TEAMS[t].name} ${sumOf(room.list, t)}`); if (P(room.id)?.team === t) d.className = 'me'; el.append(d); } else for (const p of [...room.list].sort((a, b) => b.kills - a.kills)) { const d = document.createElement('div'); d.textContent = `${p.name} ${p.kills}`; if (p.id === room.id) d.className = 'me'; el.append(d); } }
function feed(t) { const li = document.createElement('li'); li.className = 'glass'; li.textContent = t; $('feed').append(li); while ($('feed').children.length > 3) $('feed').firstChild.remove(); }
addEventListener('pagehide', e => { if (!e.persisted) room?.bye(); }); // قفل الصفحة: الباقي يعرف على طول بدل ما يستنى الرجوع
const linked = () => S.mode === 'duel' && !!room && (room.isHost || !!room.up); // مقطوع وقت العدّ التنازلي: العدّاد مايفتحش الضرب، وsync هي اللي بتفتحه
// بعد القطع: الأرقام المطلقة من الحَكَم، والمدد الباقية بتتحسب من دلوقتي
function resync(m) {
  const now = performance.now(), my = P(room.id); warmStart(warmIn(m)); rareSync(m.rare, my); endAt = now + m.wait + m.len * 1000; seeKey = ''; for (const p of room.list) { theirGun[p.id] = p.gun; p.backAt = p.alive ? 0 : now + (p.wait || 0); p.safeUntil = now + (p.shield || 0); if (p.away) hidden[p.id] = Infinity; else if (p.smoke) hidden[p.id] = now + p.smoke; else delete hidden[p.id]; }
  const up = my.alive && !S.alive; if (!my.alive && S.alive) { S.alive = false; fx.death(true); } if (up) return net({ t: 'spawn', id: my.id, hp: my.hp, sh: my.sh, kit: my.kit, shield: my.shield || 0 }), setTimeout(() => { if (linked()) S.live = true; }, m.wait);
  setHp(my.hp); S.sh = my.sh; vitals(); roster(); board(); setTimeout(() => { if (linked()) S.live = true; }, m.wait);
}
// مكان رمية خصم في عالمي: من آخر مكان شفته فيه، في اتجاه رميته لو البوصلتين شغّالين، وإلا ناحيتي. null = مش باين، فالصوت بس
function landing(id, m) {
  const s = seen[id], now = performance.now(); if (!s || now - s.t > 3000 || m.d == null) return null; const h = heading(); aimCam(fx.cam);
  if (m.hd == null || h == null) { const p = s.p.clone(), k = Math.max(1.5, p.length() - m.d) / Math.max(.1, p.length()); p.multiplyScalar(Math.min(1, k)); p.y = -1.3; return p; }
  const f = v3().set(0, 0, -1).applyQuaternion(fx.cam.quaternion), yaw = Math.atan2(f.x, -f.z) + (m.hd - h) * Math.PI / 180, p = s.p.clone(); p.x += Math.sin(yaw) * m.d; p.z -= Math.cos(yaw) * m.d; p.y = -1.3; return p;
}
const lands = {}, bodyWord = { scout: 'كشّاف', armor: 'درع كامل', raid: 'غارة' };
// ---------- الإنزال (PLAY_PLAN 5.1، ورا rules.loot) ----------
// مقفول = ولا ملف بيتحمّل (js/loot/drop.js وjs/ui/loot.js وcss/loot.css وjs/fx/loot.js بـimport ديناميكي)، ولا حساس حركة زيادة، ولا رسالة. بيتحمّلوا أول ما rules.loot يتفتح في اللوبي، أو مع start. المنطق في drop.js، والرسم في fx.loot، والواجهة في lootUI
let loot = null, lootUI = null, lootGo = null, lootLive = false; const lootQ = [], masked = {};   // masked: تمويه من الصندوق، id → لحد إمتى. شارته بتستخبى عندي
const LOOT_T = new Set(['drop', 'open', 'taken', 'hp', 'start', 'end', 'lost']);
function lootLoad() {
  return lootGo ||= Promise.all([import('./loot/drop.js'), import('./ui/loot.js'), fx.lootFX()]).then(([{ Loot }, U]) => {
    loot = new Loot({ send: m => room?.send(m), me: () => room?.id, heading: () => compass.heading() }); lootUI = U.lootUI; loot.on('taken', gift); loot.on('drop', e => { if (BOXES[e.tier]?.has.some(x => byId[x]?.rare)) warmRare(); });   // صندوق ممكن يطلّع سلاح نادر: ملفاته تنزل من دلوقتي
    lootUI.bind(loot, { feed, toast, name: nameOf, can: () => S.mode === 'duel' && S.live && S.alive, aim: DROPS.aim, cone: DROPS.cone });
    if (lootLive) lootStart(); for (const m of lootQ.splice(0)) loot.hear(m);
  }).catch(e => { lootGo = null; lootQ.length = 0; console.warn('loot', e); });
}
// الماتش بدأ أو رجعنا: اللوت شغّال ولا لأ حسب قواعد الماتش نفسه
function lootRules(on) { lootLive = !!on; if (!on) return lootOff(); if (loot) lootStart(); else lootLoad(); }
function lootStart() { fx.loot.bind(loot); if (mo.on) loot.listen(); }
function lootOff() { lootLive = false; lootQ.length = 0; if (!loot) return; loot.reset(); loot.stop(); lootUI.clear(); fx.loot.bind(null); }
// اللي اتاخد من الصندوق عندي: نفس اللي الحَكَم ادّاهولي في give() (js/rules/loot.js). الدرع بييجي في رسالة hp، والقوى المؤقتة عند الحَكَم
function gift(e) {
  if (!e.mine) { if (e.what === 'mask' && e.ms) masked[e.by] = performance.now() + e.ms; return; }
  if (byId[e.what]?.rare) takeRare(e.what);
  else if (e.what === 'ammo') { for (const id in S.ammo) S.ammo[id] = byId[id].mag; ammoUI(); } else if (e.what === 'med') { S.med = Math.min(3, S.med + GIFTS.med); medUI(); } else if (e.what === 'nades') { S.frag += GIFTS.frag; S.smk += GIFTS.tac; gearUI(); }
  sfx.swap(); buzz([30, 40, 30]);
}
// سلاح نادر من الصندوق (weapons.js LOOT_GUNS): بيبدّل الأساسي بخزنة مليانة لحد ما أقع أو الماتش يخلص. الحَكَم ادّاهولي (p.rare) فبيقبل رسالة gun بيه، وبيحسب ضربي بأرقامه
async function takeRare(id) {
  const w = byId[id]; S.rare = id; await gun.ready(w); if (S.rare !== id || S.mode !== 'duel' || !S.alive) return;
  S.main = id; S.ammo[id] = w.mag; equip(id);
}
// رجعت بعد قطع: السلاح النادر زي ما الحَكَم شايله (sync.rare). من غيره = مش معايا (صاحب غرفة قديم عمره ما بيدّيه، فمفيش فرق)
function rareSync(v, my) {
  const r = typeof v === 'string' && byId[v]?.rare ? v : null; if (r === S.rare) return;
  if (r) { if (my?.alive) takeRare(r); return; }
  const was = S.cur; dropRare(); if (S.alive && byId[was]?.rare) equip(S.main);
}
// وقعت: النادر راح (الحَكَم بيشيله هو كمان). الرجوع أو الإنعاش بيطلع بالأساسي بتاع التجهيز
function dropRare() { if (!S.rare) return; S.rare = null; if (byId[S.main]?.rare) S.main = P(room?.id)?.kit?.main || loadout.v.main; }
function net(m) {
  if (!room) return; const me = room.id; if (crew?.on && crew.net(m)) return; // المصوّر (js/cine/crew.js): الماتش كله عنده، واللوبي والقطع هنا
  if (m.t === 'lobby' && m.rules?.loot === true) lootLoad();   // تحميل بس: الربط والحساس مع start
  if (m.t === 'start' || m.t === 'sync' && m.phase === 'play') lootRules((m.rules || room.rules)?.loot === true); else if (m.t === 'end' || m.t === 'lost' || m.t === 'sync') lootOff();
  if (lootLive && LOOT_T.has(m.t)) loot ? loot.hear(m) : m.t !== 'hp' && lootQ.push(m);
  // النت قطع: اللعب بيقف والشاشة زي ما هي، وnet.js بيحاول يرجع لوحده لحد 20 ثانية. sync = رجعنا لنفس المكان
  if (m.t === 'cut') { S.live = false; letGo(); S.mode === 'duel' ? banner('النت قطع، بنرجّعك', true) : lobbyUI(); }
  if (m.t === 'again') toast('رجعت للغرفة');   // مكانه راح وهو نايم، فدخل من الأول
  if (m.t === 'sync') { warm = null; banner(''); if (S.mode !== 'duel') { if (m.phase === 'play') return net({ ...m, t: 'start' }); lobbyUI(); } else if (m.phase !== 'play') return net({ ...m, t: 'end' }); else resync(m); }
  if (m.t === 'away') { const p = P(m.id); if (S.mode === 'duel') { feed(nameOf(m.id) + (m.on ? ' النت قطع عنده' : ' رجع')); if (m.on) { hidden[m.id] = Infinity; fx.uncloud(m.id); } else delete hidden[m.id]; if (p && m.shield) p.safeUntil = performance.now() + m.shield; } else lobbyUI(); }
  if (m.t === 'sig') S.mode === 'duel' ? roster() : lobbyUI();
  if ((m.t === 'lobby' || m.t === 'kit' || m.t === 'ready' || m.t === 'rec') && S.mode !== 'duel') lobbyUI();
  if (m.t === 'lost') { const t = S.mode === 'duel' ? 'الماتش اتقفل' : 'الغرفة اتقفلت'; home(); toast(m.why === 'bye' ? `صاحب الغرفة خرج، ${t}` : NETERR[m.why] || `صاحب الغرفة مش بيرد، ${t}`, 3800); }
  if (m.t === 'left' && S.mode === 'duel') { feed(nameOf(m.id) + ' خرج'); room.list = room.list.filter(p => p.id !== m.id); roster(); board(); }
  if (m.t === 'start') { report.clear(); matchCard?.hide(); scanning?.done(null); enterHud('duel'); warmStart(warmIn(m)); S.live = false; vitals(); seeKey = ''; { const t = performance.now(); for (const p of room.list) { p.backAt = 0; p.safeUntil = t + (Number.isFinite(p.shield) && p.shield >= 0 ? Math.min(p.shield, 40000) : (m.wait || 0) + 1000); } } /* حماية أول الماتش من الحَكَم، ومن صاحب غرفة قديم: wait + ثانية */ for (const k in theirGun) delete theirGun[k]; roster(); board(); endAt = performance.now() + m.wait + m.len * 1000; $('sub').textContent = `${m.mode === 'teams' ? 'أول فريق' : 'أول واحد'} يوصل ${m.goal}`; [3, 2, 1].forEach((n, i) => m.wait - 3000 + i * 1000 >= 0 && setTimeout(() => { if (linked()) { banner(n); sfx.beep(); } }, m.wait - 3000 + i * 1000)); setTimeout(() => { if (linked()) { banner('اضرب!'); sfx.beep(1); S.live = true; hints.start(); } }, m.wait); }
  if (m.t === 'hp') { const p = P(m.id); if (p) { p.hp = m.hp; if (m.sh != null) p.sh = m.sh; } if (worn('armor') && m.id !== me && !m.heal) armor.hit(m.id, m.part || m.zone); if (m.pop) { if (worn('armor') && m.id !== me) armor.drop(m.id, 'helmet'); if (m.id === me || m.from === me) feed(m.id === me ? 'خوذتك طارت' : 'خوذة ' + nameOf(m.id) + ' طارت'); } if (m.id === me) { setHp(m.hp); S.sh = m.sh ?? S.sh; vitals(); if (m.heal) { if (!m.regen) sfx.heal(); } else { hurt({ dir: foeDir(m.hd), zone: m.zone, part: m.part, shield: m.sdmg > 0 && !m.dmg, power: .7 + (m.dmg || 0) / 45 }); combat.hit({ zone: m.zone, part: m.part, shield: m.sdmg > 0 && !(m.dmg > 0) }); if (m.w === 'frag') { aimCam(fx.cam); shake(fx.explosion({ pos: v3().set(0, -.9, -2.6).applyQuaternion(fx.cam.quaternion), near: Math.max(.5, ((m.dmg || 0) + (m.sdmg || 0)) / 90) })); } } } else if (m.from === me) { feel.judge(m, eye.aim?.who?.id === m.id && m.w !== 'frag' ? mid() : null); $('tag').dataset.t = performance.now(); } }
  if (m.t === 'gun') theirGun[m.id] = m.w;
  if (m.t === 'shot' && m.id !== me) { if (worn('held')) held.fire(m.id); cards.fire(m.id); sfx.gun(m.w, { own: false, dist: 12, pan: 0 }); }
  if (m.t === 'near' && m.target === me) { sfx.whizz(m.side); fx.nearMiss?.(foeDir(m.hd)); buzz(20); }
  if (m.t === 'seen') S.seenBy = m.n;
  if (m.t === 'radar' && S.alive) dirs?.radar(m.l);
  if (m.t === 'mark' && S.mode === 'duel' && dirs?.mark(m.id, m.hd, m.kind, nameOf(m.id))) { feed(nameOf(m.id) + (m.kind === 'help' ? ' محتاج مساعدة' : m.kind === 'go' ? ' بينادي' : ' علّم خصم')); sfx.beep(); }
  if (m.t === 'rec' || m.t === 'start' || m.t === 'sync' || m.t === 'left') for (const n of hud.rec([...room.list.filter(p => p.rec && p.id !== me), ...(room.crew || []).filter(c => c.rec)].map(p => p.name), m.t === 'start')) if (S.mode === 'duel') feed(n + ' بدأ يسجّل');
  if (worn('held') && m.t === 'arm') held.arm(m.id, fx.arming(m.id, m.kind, m.on)); // القنبلة بإيد والسلاح في التانية
  if (m.t === 'toss' && m.id !== me) { feed(nameOf(m.id) + (m.kind === 'flash' ? ' رمى فلاش' : ' رمى قنبلة')); sfx.pin(); const to = lands[m.id + m.kind] = landing(m.id, m); if (to) fx.toss(to, m.kind, null, m.id); if (worn('held')) held.arm(m.id, fx.arming(m.id, m.kind, false)); }
  if (m.t === 'boom' && m.id !== me) { const at = lands[m.id + m.kind]; delete lands[m.id + m.kind]; if (!m.ids.includes(me)) { if (at && m.kind === 'frag') shake(fx.explosion({ pos: at })); else if (at) fx.burstFlash(at), sfx.blast(.4); else sfx.blast(.35); } }
  if (m.t === 'streak') { const t = nameOf(m.id) + ': ' + bodyWord[m.kind]; if (m.id === me) combat.streak(P(me)?.streak || 0, m.kind); feed(m.target === me ? 'غارة جاية عليك، استخبى في دخان' : t); if (m.target === me) { sfx.hiss(); buzz([60, 60, 60]); } }
  if (m.t === 'revived') { const p = P(m.id); if (p) { p.backAt = 0; p.safeUntil = performance.now() + m.shield; } feed(m.id === me ? nameOf(m.by) + ' قوّمك' : nameOf(m.by) + ' قوّم ' + nameOf(m.id)); if (m.id === me) { S.alive = true; setHp(m.hp); S.sh = m.sh; combat.alive(); vitals(); seeKey = ''; arm(); sfx.respawn(); fx.death(false); } else fx.respawn(m.id, m.shield); roster(); }
  // التصويب والقنبلة مع كل نبضة مش مع التغيير: لو استخبى ورجع، سلاحه بيتركّب من جديد ومحتاج يعرفهم
  if (worn('held') && m.t === 'sway') for (const p of room.list) { const a = p.id !== me && room.aim(p.id), k = pose[p.id] ||= {}; if (!a) continue; held.aim(p.id, { pitch: a.pt * Math.PI / 180, roll: a.rl * Math.PI / 180, yaw: null }); held.act(p.id, 'ads', a.ads && !a.reload); held.arm(p.id, fx.arms.get(p.id)); if (a.reload && !k.reload) held.act(p.id, 'reload'); k.reload = a.reload; }
  // العمى بيعدّي على حد الوميض المشترك جوه fx.flash (js/fx/lens.js)
  if (m.t === 'flash') { if (m.id === me) fx.flash(m.power, m.ms, () => { sfx.flashbang(); buzz(60); }); else if (m.from === me) feed(nameOf(m.id) + ' مش شايف'); }
  if (m.t === 'smoke') { const now = performance.now(); if (m.id === me) m.ms ? hide(m.ms) : unhide(); else { hidden[m.id] = now + m.ms; if (m.ms) { fx.cloud(m.id, m.ms); sfx.hiss(); } else fx.uncloud(m.id); } }
  if (m.t === 'kill') { cine.moment(m, me); const a = P(m.from), b = P(m.to); if (a) a.kills = m.kills; if (b) { b.alive = false; b.deaths++; b.hp = 0; b.backAt = performance.now() + (m.wait || 4000); } combat.feed({ from: m.from, to: m.to, w: m.w, zone: m.zone, fromName: nameOf(m.from), toName: nameOf(m.to), me }); if (m.to !== me) { if (worn('armor') && m.zone === 'head') armor.drop(m.to, 'helmet'); fx.ghost(m.to, true); } if (m.from === me) { felled({ weapon: m.w, key: m.to, at: eye.aim?.who?.id === m.to && m.w !== 'frag' ? mid() : undefined }); sfx.killShot(m.w); combat.kill({ w: m.w, name: nameOf(m.to), dist: m.dist, zone: m.zone, medals: m.medals, streak: m.streak }); combat.streak(m.streak); } fx.uncloud(m.to); delete seen[m.to]; delete hidden[m.to]; if (m.to === me) { dropRare(); unhide(); letGo(); S.alive = false; setAds(false); sfx.dead(); buzz(300); hints.stop(); banner(''); fx.death(true); combat.death({ by: nameOf(m.from), w: m.w, dist: m.dist, left: m.left, hits: m.hits, hd: room.rules?.compass === false ? null : behind(m.hd), facing: heading(), wait: m.wait, zone: m.zone }); } roster(); board(); }
  if (m.t === 'end') { forget(); body.classList.remove('dazed'); }
  if (m.t === 'spawn' && m.id === me) { suit(); vitals(); } // لبسي الجديد قبل ما العدد والدم يترسموا
  if (m.t === 'spawn') { const p = P(m.id); if (p) { p.alive = true; p.hp = m.hp ?? 100; p.sh = m.sh ?? p.sh; p.backAt = 0; p.safeUntil = performance.now() + (m.shield ?? 2000); } if (m.id === me) { S.alive = true; S.med = 1; medUI(); stock(); setHp(m.hp ?? 100); S.sh = m.sh ?? 50; combat.alive(); hints.start(); vitals(); seeKey = ''; arm(); sfx.respawn(); fx.death(false); banner('رجعت'); } else fx.respawn(m.id, m.shield || 2000); roster(); }
  if (m.t === 'end') { hints.stop(); const info = `${innerWidth}x${innerHeight}، الكشف ${Math.round(eye.ms) || 0} مللي و${Math.round(eye.fps) || 0} في الثانية`, ms = Math.round(eye.ms) || 0, tell = () => { report.judge(m.players?.find?.(p => p?.id === me)?.st); shotReport.show(report.summary(), { mode: m.mode === 'teams' ? 'فرق' : 'كل واحد لنفسه', info }) && report.button($('rep'), { mode: m.mode, eye: eye.info?.where, ms }); report.clear(); }; shotReport ? tell() : roomKit().then(() => shotReport && tell()); S.live = false; letGo(); const L = [...m.players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths), win = L[0]; const T = m.mode === 'teams', mine = L.find(p => p.id === me), ts = [0, 1].map(t => sumOf(L, t)); clearGear(); $('dtitle').textContent = T ? ts[0] === ts[1] ? 'تعادل' : ts[mine?.team] > ts[1 - mine?.team] ? 'فريقك كسب' : `الفريق ال${TEAMS[ts[0] > ts[1] ? 0 : 1].name} كسب` : L[1] && L[1].kills === win?.kills ? 'تعادل' : win?.id === me ? 'كسبت' : `${win?.name} كسب`; $('dbig').textContent = T ? `${ts[mine?.team ?? 0]} - ${ts[1 - (mine?.team ?? 0)]}` : mine?.kills ?? 0; menu.ended({ title: $('dtitle').textContent, big: $('dbig').textContent, won: T ? ts[mine?.team] > ts[1 - mine?.team] : win?.id === me && L[1]?.kills !== win.kills }); $('dlist').innerHTML = ''; for (const p of L) { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = p.name; if (T) a.prepend(chip(p.team)); b.textContent = `${p.kills} قتلة، ${p.deaths} وقعة`; li.append(a, b); $('dlist').append(li); } cine.clear(); S.mode = body.dataset.mode = ''; banner(''); body.classList.remove('scoped'); $('again').textContent = 'ارجع للغرفة'; $('again').onclick = () => { if (!room) return home(); matchCard?.hide(); show('lobby'); lobbyUI(); }; show('done'); const r0 = room, card = () => { if (room === r0 && S.screen === 'done') matchCard.show(m.players, me, { title: $('dtitle').textContent }); }; matchCard ? card() : roomKit().then(() => matchCard && card()); }   // الكارت بيتحمّل متأخر: لو اللاعب خرج أو رجع للغرفة قبلها، مابيظهرش
}

// ---------- اللفة الرئيسية ----------
// الطيارات لازم تثبت مكانها فوق صورة الكاميرا، فزاوية المشهد بتتحسب من العدسة والجزء الظاهر من الفيديو
function worldFov(w, h) { const vw = video.videoWidth || (w < h ? 720 : 1280), vh = video.videoHeight || (w < h ? 1280 : 720), k = Math.max(w / vw, h / vh), f = Math.max(vw, vh) / 2 / Math.tan(LENS / 2) * k; return 2 * Math.atan(h / 2 / f) * 180 / Math.PI; }
// عالم ثابت مع لفّة الموبايل، بيستخدمه التدريب والمؤثرات
function turn() { if (!mo.on) return null; if (yaw0 == null) { const f = v3().set(0, 0, -1).applyQuaternion(quat); yaw0 = Math.atan2(f.x, -f.z); } return yq.setFromAxisAngle(up, yaw0); }
function aimCam(c) { const t = turn(); if (t) c.quaternion.copy(t).multiply(quat); else if (S.mode === 'solo') c.quaternion.setFromEuler(de.set(drag.y, drag.x, 0)); else c.quaternion.identity(); c.zoom = S.zoom; c.updateProjectionMatrix(); c.updateMatrixWorld(); }
function worldAt(t) { const y = turn(), q = new THREE.Quaternion(); return y && mo.log.length ? q.copy(y).multiply(mo.at(t, new THREE.Quaternion())) : q; }
function size() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); armory.wiped(); cine.resize(w, h); gun.resize(w, h); drones?.resize(w, h, worldFov(w, h)); fx.resize(w, h, worldFov(w, h)); held?.resize(w, h); armor?.resize(w, h); } addEventListener('resize', size); video.addEventListener('resize', size); video.addEventListener('loadedmetadata', size);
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
    const w = W(), z = S.ads && w && S.mode !== 'lab' ? w.zoom : 1; S.zoom += (z - S.zoom) * Math.min(1, dt * gun.adsRate); if (Math.abs(z - S.zoom) < .005) S.zoom = z; eye.zoom = S.zoom;
    cine.zoom = S.zoom; cine.scope = body.classList.toggle('scoped', !!(w?.scope && S.ads && gun.ads > .6)); $('scope').style.display = gun.lens ? 'none' : ''; { const { level, tint } = cine.light; gun.light(level, tint); cine.relight(gun.scene, gun.sun); if (worn('held')) held.light(level, tint); if (worn('armor')) armor.light(level, tint); } if (w) $('cross').style.setProperty('--g', 8 + (w.spread * (S.ads ? .4 : 1) * (1 + S.bloom)) * 420 + 'px');
  } else if (S.screen === 'home' || S.screen === 'loadout') { gun.light(); if (S.zoom !== 1) S.zoom = eye.zoom = 1; } else if (S.zoom !== 1) S.zoom = eye.zoom = 1;
  const watch = S.mode === 'duel' || S.mode === 'lab' || S.mode === 'cam' || S.screen === 'scan';
  if (watch) eye.step(now); else if (!watch && over.canvas.dataset.c !== '0') { over.clearRect(0, 0, 9999, 9999); over.canvas.dataset.c = 0; } if (watch) over.canvas.dataset.c = 1;
  const lounge = loadout.stage(), still = lounge && !armory.due(now); if (!still) renderer.clear(); // القوايم: الفريم اللي مش محتاج رسم بيسيب الصورة القديمة
  if (S.screen === 'hud' && S.mode === 'cam') crew.frame(now, dt); // المصوّر: الكاميرا والمؤثرات والشارات، من غير سلاح ولا HUD لاعب
  else if (S.screen === 'hud') { const w = innerWidth, h = innerHeight; aimCam(fx.cam); if (S.mode === 'duel' || S.mode === 'lab') { anchors.fresh = eye.fresh > 400 ? eye.fresh : 0; seenNow = anchors.visible(now, fx.cam, w, h, dt); if (closet?.on) seenNow = closet.people(seenNow, fx.cam, w, h, dt); if (warm) warmStep(now); cardOpt.aim = !eye.aim ? null : S.mode === 'lab' ? 'lab' : eye.aim.who?.id ?? eye.aim.ally?.id ?? null; cardOpt.ppd = h / fx.cam.fov * S.zoom; cards.update(closet?.on ? [] : seenNow, cardOf, now, cardOpt); if (worn('armor')) armor.update(seenNow, kitOf, dt, fx.cam); if (worn('held')) held.update(seenNow, gunOf, dt, fx.cam, worn('armor') ? armor : null); } fx.frame({ now, dt, visible: gallery.people(seenNow, now, w, h), w, h, cam: fx.cam, playerOf }); cine.plate(gallery.on && !gallery.real ? gallery.canvas : null, gallery.size); cine.begin({ now, dt, cam: fx.cam }); } else cine.begin({ now, dt, on: false });
  if (S.mode === 'solo' && drones && S.screen === 'hud') {
    aimCam(drones.cam); if (!S.paused) drones.update(dt); drones.render(); radar();
  }
  const foes = S.screen === 'hud' && (S.mode === 'duel' || S.mode === 'lab'); if (foes && worn('armor')) armor.render(); // القطع، ثم القنابل الطايرة بنفس العمق، ثم المؤثرات، ثم السلاح
  if (S.screen === 'hud' && fx.busy) { aimCam(fx.cam); fx.update(dt); fx.render(); }
  if (S.smoke && S.smoke < now) unhide();
  if (S.screen === 'hud') { fx.back(); if (foes && worn('held')) held.render(worn('armor') && armor.busy); }
  if (lounge) { if (!still) { hall.tilt(menu.tilt.y, menu.tilt.x); armory.frame(dt, now, lounge); } } else armory.rest();
  if (S.screen === 'hud' && S.mode !== 'lab' && S.alive) { gun.motion({ q: mo.on ? quat : null, dt, walk: steps.walk }); gun.update(now < S.stop ? 0 : dt); gun.render(); } else gun.stow();
  if (S.screen === 'hud') fx.front();
  cine.end(); // آخر رسمة في الفريم: التلوين على الصورة كلها، وCSS الـ<video>
  if (S.mode === 'duel' && S.screen === 'hud') { const s = Math.max(0, Math.min(180, Math.ceil((endAt - now) / 1000))); $('clock').textContent = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; }
  if (S.mode === 'duel' && S.screen === 'hud') { tellPose(dt); dirs?.frame(now); lootUI?.frame(now); body.classList.toggle('dazed', fx.lens.blind > .35); }
  if (!window.__hold) requestAnimationFrame(frame);
}
// مين من الخصوم شايفه الموبايل ده: بيتبلّغ للحَكَم لما القايمة تتغير (العميل نفسه بيحدّها بمرتين في الثانية)
let seeKey = '';
// ميل ولفّة موبايلي وحالتي، والقنبلة اللي بجهّزها. pt لفوق، rl مع عقارب الساعة من ناحيتي. net.js بيبعت آخر قيمة 10 في الثانية
const pose = {}, qWas = new THREE.Quaternion(), pf = v3(), pr = v3(), pu = v3(); let armed = null, armT = 0;
function tellPose(dt) {
  if (!room || !S.live) return; const k = nades.a?.shown && S.alive ? nades.a.kind : null; armT -= dt; if (k !== armed || k && armT <= 0) { if (armed && armed !== k) room.send({ t: 'arm', kind: armed, on: false }); if (k) room.send({ t: 'arm', kind: k, on: true }); armed = k; armT = 3; } // بيتأكّد كل 3 ثواني: عند الباقي بتختفي لوحدها بعد 9، وكمان لو النت قطع ورجع
  if (!S.alive) return; const D = 180 / Math.PI, f = pf.set(0, 0, -1).applyQuaternion(quat), r = pr.set(1, 0, 0).applyQuaternion(quat), u = pu.set(0, 1, 0).applyQuaternion(quat), v = dt > 0 ? qWas.angleTo(quat) * D / dt : 0; qWas.copy(quat);
  room.send({ t: 'sway', hd: heading(), pt: mo.on ? Math.asin(Math.max(-1, Math.min(1, f.y))) * D : 0, rl: mo.on ? Math.atan2(-r.y, u.y) * D : 0, a: Math.min(99, v / 4), s: (S.ads ? 1 : 0) + (S.reloading ? 2 : 0) });
}
function tellSee() { if (S.mode !== 'duel' || !S.live || !room) return; const ids = S.alive ? eye.people.map(o => eye.identify(o).who?.id).filter(Boolean) : [], k = ids.sort().join(); if (k !== seeKey) { seeKey = k; room.send({ t: 'see', ids }); } }
eye.onresult = now => { if (S.screen === 'done') return forget(); spot(now); tellSee(); if (S.screen === 'scan') scanStep(now); overlay(); if (S.mode === 'lab') labDraw(); aimUI(); };
// موبايل بيصوّر في اللوبي وشايف ناس أكتر من اللاعبين: اقتراح «مكان فيه ناس» عنده هو (مفيش رسالة ولا تغيير لوحده)
const onEye = eye.onresult; eye.onresult = now => { onEye(now); if (S.screen === 'scan' && room?.list && placeUI.crowd(eye.people, room)) lobby.draw(room); };
function radar() { const t = drones.threats().slice(0, 6), el = $('radar'), rx = innerWidth * .34, ry = innerHeight * .33; while (el.children.length < t.length) el.append(document.createElement('i')); [...el.children].forEach((n, i) => { const x = t[i]; n.style.display = x ? '' : 'none'; if (x) { n.className = x.hot ? 'hot' : ''; n.style.transform = `translate(${Math.sin(x.a) * rx}px,${-Math.cos(x.a) * ry}px) rotate(${x.a}rad)`; } }); }
const now2 = () => performance.now();
let helpAt = 0; // العلامة على زميل واقع: نداء كل نص ثانية، والحَكَم بيقوّمه بعد 3 ثواني
function aimUI() { const a = eye.aim, d = S.mode === 'duel' && a && !a.who && !a.ally ? ghostOf(a.o) : null, help = d?.ally && S.alive && S.live && room?.rules.revive; if (help && now2() - helpAt > 480) { helpAt = now2(); room.send({ t: 'revive', target: d.id }); } reticle.aim(a, { live: S.mode === 'duel', note: help ? 'ثبّت عليه عشان يقوم' : d ? d.name + ' واقع' : a?.who && hidden[a.who.id] > now2() ? P(a.who.id)?.away ? 'النت قطع عنده' : 'جوه الدخان' : '' }); }

// وضع المصوّر (CINE_PLAN 4.4، ‎?cam=1): مقفول = crew.js مابيتحمّلش ومفيش زرار. مفتوح = «ادخل مصوّر» في ورقة «العب»
let crew = null; if (CREW) import('./cine/crew.js').then(({ Crew }) => { crew = new Crew({ fx, cine, eye, anchors, sfx, S, show, home, toast, banner, lobbyUI, forget, heading, aimCam, worldAt, room: () => room, join: c => enter((r, n) => r.join(c, n, menu.mark, 'cam')) }); }).catch(e => console.warn('crew', e));
size(); loadout.show(); if (Q.get('r')) menu.invite(Q.get('r')); menu.ready();
platform.onInvite(c => { if (S.mode || room) return; Q.set('r', c); menu.invite(c); });
if (Q.has('debug')) window.__dn = { S, eye, gun, LOOK, dress, get held() { return held; }, get armor() { return armor; }, get closet() { return closet; }, cine, looks, get drones() { return drones; }, get room() { return room; }, get warm() { return warm; }, banner, frame, scan, THREE, cam, mo, compass, pc, size, fx, gallery, nades, sfx, hidden, seen, anchors, get seenNow() { return seenNow; }, get crew() { return crew; }, home, ui: { loadout, menu, armory, hall, lobby, get dirs() { return dirs; }, loading, eyeFiles, settings, hud, wheel, reticle, hints, get shotReport() { return shotReport; }, cards, combat } };
requestAnimationFrame(frame);
