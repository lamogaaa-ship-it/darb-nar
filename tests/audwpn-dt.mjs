// audwpn: dt شاذ (سالب، 0، NaN، 700ms) على حسابات السلاح (Recoil، Sway، Toss، Hang، Shoulder.update، Scope.update): كل الناتج لازم يفضل رقم محدود.
// node tests/audwpn-dt.mjs   (من غير AUDWPN_OPEN=1 بيعدّي ويطبع «مفتوح: N»)
import '../tools/three-node.mjs';
const THREE = await import('three');
const [{ Recoil, RECOIL }, { Sway }, { Toss }, { Hang }] = await Promise.all(['viewmodel/recoil', 'viewmodel/sway', 'viewmodel/toss', 'viewmodel/kit'].map(m => import('../js/' + m + '.js')));
const bad = [], fin = (o, p = '') => { for (const k in o) { const v = o[k]; if (typeof v === 'number' && !Number.isFinite(v)) return p + k; if (Array.isArray(v) && typeof v[0] === 'number') for (const x of v) if (!Number.isFinite(x)) return p + k; } return null; };
const DTS = [.016, 0, -.016, NaN, .7, 1e9];   // Recoil.step بيقصّ dt على 1 ثانية (كان بيعلّق حلقة ceil(dt*240))
for (const dt of DTS) {
  const R = new Recoil(), S = new Sway(), T = new Toss(new THREE.Scene());
  for (let i = 0; i < 300; i++) {
    if (i % 7 === 0) R.fire('kaser'); R.step(i % 2 ? dt : .016); S.motion(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i * .01, 0)), i % 2 ? dt : .016, .5); S.update(i % 2 ? dt : .016, 'kaser', 0, false);
    T.update(i % 2 ? dt : .016, i < 100 ? 'frag' : null, false, true);
  }
  const bR = fin(R), bS = fin(S), bT = fin(T) || (Number.isFinite(T.k) ? null : 'k');
  if (bR) bad.push(`Recoil dt=${dt}: ${bR}`); if (bS) bad.push(`Sway dt=${dt}: ${bS}`); if (bT) bad.push(`Toss dt=${dt}: ${bT}`);
}
// Toss: مدد الرمية الحقيقية (main.js: .4 و.5) والصفر وNaN/سالب/Infinity: الحالة لازم تخلص
for (const sec of [0, .4, .5, .6, NaN, -1, Infinity]) { const T = new Toss(new THREE.Scene()); T.update(.016, 'frag'); for (let i = 0; i < 40; i++) T.update(.05, 'frag'); T.go(sec, 'frag', false); for (let i = 0; i < 200; i++) T.update(.016, null); if (T.state !== '' || !Number.isFinite(T.k)) bad.push(`Toss.go(${sec}) عالقة: state=${T.state} k=${T.k}`); }
// Hang: dt كبير
{ const g = new THREE.Object3D(), p = new THREE.Object3D(); p.add(g); const H = new Hang(g, .1); for (const dt of DTS) for (let i = 0; i < 20; i++) { p.position.x += .01; H.update(dt); } if (![H.tip.x, H.tip.y, H.tip.z, g.quaternion.x, g.quaternion.w].every(Number.isFinite)) bad.push('Hang NaN'); }
// Recoil.step(1e9/Infinity) بيرجع بسرعة (قبل التقصير كان بيلف ملياردات)
{ const t0 = Date.now(), R = new Recoil(); R.fire('kaser'); for (const dt of [1e9, Infinity, 1e300]) R.step(dt); { const T = new Toss(new THREE.Scene()); T.update(.016, 'frag'); T.update(Infinity, 'frag'); T.update(NaN, 'frag'); if (!Number.isFinite(T.k) || !Number.isFinite(T.t)) bad.push('Toss.update(Infinity/NaN) سمّم k/t'); } if (Date.now() - t0 > 500 || !Number.isFinite(R.k) || !Number.isFinite(R.up)) bad.push(`Recoil.step(1e9): ${Date.now() - t0}ms k=${R.k}`); }
// Frames.step مع dist/dt = NaN: الجسم مايتسمّمش (العضم كلها أرقام)
{ const { Frames } = await import('../js/viewmodel/frames.js'), F = new Frames(), cam = new THREE.PerspectiveCamera(60, 16 / 9); cam.updateMatrixWorld();
  const pt = (x, y) => ({ x, y, v: 1 }), mk = dist => ({ id: 'a', dist, pts: { head: pt(480, 110), shL: pt(440, 190), shR: pt(520, 190), elL: pt(420, 260), elR: pt(540, 260), wrL: pt(410, 320), wrR: pt(550, 320), hipL: pt(450, 330), hipR: pt(510, 330) } });
  const chk = () => { const b = F.get('a'); for (const f of [b.chest, b.head, b.armL, b.armR]) if (![f.p.x, f.p.y, f.p.z, f.q.x, f.q.w].every(Number.isFinite)) return false; return Number.isFinite(b.dist) && Number.isFinite(b.k); };
  try { F.step(mk(3), cam, 960, 540, .016); F.step(mk(NaN), cam, 960, 540, .016); if (!chk()) bad.push('Frames dist=NaN بعد فريم عادي'); F.step(mk(3), cam, 960, 540, NaN); if (!chk()) bad.push('Frames dt=NaN'); F.clear(); F.step(mk(NaN), cam, 960, 540, .016); F.step(mk(3), cam, 960, 540, .016); if (!chk()) bad.push('Frames dist=NaN في أول فريم'); }
  catch (e) { bad.push('Frames.step رمى: ' + String(e.message).slice(0, 80)); } }
if (process.env.AUDWPN_OPEN !== '1') { console.log(`مفتوح: ${bad.length}`); for (const b of bad) console.log(' -', b); process.exit(0); }
console.log(bad.length ? 'FAIL ' + bad.length + '\n' + bad.join('\n') : 'PASS audwpn-dt'); process.exit(bad.length ? 1 : 0);
