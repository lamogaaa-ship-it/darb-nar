// لقطات مراجعة: بيرسم أي glb (خام أو جاهز) في Chromium بنفس three بتاع اللعبة، ويطلّع contact sheet.
// node tools/assets/review.mjs job.json   (شكل الـjob مشروح تحت)
// { out, w, h, cols, shots: [{ glb (خام) | gun | low | throw:true, t, clip, label, cam:{ pos, at, up, fov } | { fit:'side'|'top'|'front'|'back'|'persp' }, hide:[أسماء], only:[أسماء], raw } ] }
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import path from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH = '0';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { chromium } = await import('playwright').catch(() => createRequire(path.resolve(root, '../../../tests/x.js'))('playwright'));
const jobs = process.argv.slice(2).map(f => JSON.parse(readFileSync(f)));
const b = await chromium.launch({ channel: 'chromium', args: ['--mute-audio', '--use-angle=metal', '--enable-gpu'] });
const types = { '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.html': 'text/html' };
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on('pageerror', e => console.error('page:', e.message)); p.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && console.error(m.text()));
  await p.route('http://review/**', r => {
    const u = new URL(r.request().url()), f = u.pathname === '/abs' ? u.searchParams.get('f') : path.join(root, u.pathname);
    if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body: '<script type="importmap">{"imports":{"three":"/vendor/three.module.min.js"}}</script><body></body>' });
    try { r.fulfill({ body: readFileSync(f), contentType: types[path.extname(f)] || 'application/octet-stream' }); } catch { r.fulfill({ status: 404, body: '' }); }
  });
  await p.goto('http://review/');
  for (const job of jobs) {
    const url = await p.evaluate(draw, job);
    writeFileSync(job.out, Buffer.from(url.split(',')[1], 'base64')); console.log(job.out);
  }
} finally { await b.close(); }

async function draw(job) {
  const THREE = await import('three'), { GLTFLoader } = await import('/vendor/GLTFLoader.js'), { MeshoptDecoder } = await import('/vendor/meshopt_decoder.module.js'), { RoomEnvironment } = await import('/vendor/RoomEnvironment.js');
  const W = job.w || 480, H = job.h || 300, C = job.cols || 5, R = Math.ceil(job.shots.length / C);
  const K = window.__K ||= (() => { const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); const pm = new THREE.PMREMGenerator(r); return { r, env: pm.fromScene(new RoomEnvironment(), .04).texture, glb: {} }; })();
  K.r.setSize(W, H, false);
  const sheet = document.createElement('canvas'); sheet.width = W * C; sheet.height = H * R; const x = sheet.getContext('2d');
  for (const [i, s] of job.shots.entries()) {
    const key = s.glb || s.gun || s.low || 'throw';
    const g = await (K.glb[key] ||= s.glb ? new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/abs?f=' + encodeURIComponent(s.glb)) : (async () => { const V = await import('/js/viewmodel/rig.js'); if (s.low) return { scene: await V.loadLow(s.low), animations: [] }; if (s.gun) { const { GUNS } = await import('/js/viewmodel/manifest.js'); if (!GUNS[s.gun]) Object.assign(GUNS, (await import('/js/viewmodel/manifest-rare.js')).RARE); } const r = s.gun ? await V.loadRig(s.gun) : await V.loadThrow(); return { scene: r.root, animations: Object.values(r.clips) }; })());
    const scene = new THREE.Scene(); scene.background = new THREE.Color(s.bg || '#8b949b'); scene.environment = K.env; scene.environmentIntensity = .9;
    const sun = new THREE.DirectionalLight('#fff1dc', 2.6); sun.position.set(-1.5, 2.5, 1.5); scene.add(sun, g.scene); g.scene.position.set(...(s.at || [0, 0, 0])); g.scene.rotation.set(...(s.rot || [0, 0, 0]));
    const mx = g.mx ||= new THREE.AnimationMixer(g.scene); mx.stopAllAction();
    const clip = s.clip ? g.animations.find(a => a.name === s.clip) : g.animations[0];
    if (clip) { mx.clipAction(clip).reset().play(); mx.setTime(0); mx.setTime(Math.min(s.t ?? 0, clip.duration - 1e-4)); }
    g.scene.traverse(o => { if (o.isMesh) { const n = o.name + '|' + (o.parent?.name || '') + '|' + o.material.name; o.visible = !(s.hide || []).some(k => n.includes(k)) && (!s.only || s.only.some(k => n.includes(k))); o.frustumCulled = false; if (s.wire) o.material.wireframe = true; } });
    g.scene.updateMatrixWorld(true);
    const cam = new THREE.PerspectiveCamera(40, W / H, .001, 10000), c = s.cam || { fit: 'side' };
    const memo = c.key && (window.__M ||= {})[c.key];
    if (memo) { cam.position.copy(memo.p); cam.quaternion.copy(memo.q); cam.near = memo.n; cam.far = memo.f; }
    else if (c.fit) {
      const bb = new THREE.Box3(), v = new THREE.Vector3(); g.scene.traverse(o => { if (o.isMesh && o.visible && (!c.on || c.on.some(k => (o.name + '|' + o.material.name).includes(k)))) { const P = o.geometry.attributes.position; for (let j = 0; j < P.count; j += 3) { v.fromBufferAttribute(P, j); if (o.isSkinnedMesh) o.applyBoneTransform(j, v); bb.expandByPoint(v.applyMatrix4(o.matrixWorld)); } } });
      const ce = bb.getCenter(new THREE.Vector3()), r = bb.getSize(v).length() / 2, d = { side: [1, 0, 0], left: [-1, 0, 0], top: [0, 1, 0.001], front: [0, 0, -1], back: [0, .15, 1], persp: [.8, .5, .8], perspL: [-.8, .5, .8] }[c.fit] || c.fit;
      cam.position.set(...d).normalize().multiplyScalar(r / Math.sin(20 * Math.PI / 180) / (c.zoom || 1) * .8).add(ce); cam.near = r / 100; cam.far = r * 20; cam.lookAt(ce); if (c.key) window.__M[c.key] = { p: cam.position.clone(), q: cam.quaternion.clone(), n: cam.near, f: cam.far };
    } else { cam.position.set(...c.pos); if (c.up) cam.up.set(...c.up); cam.fov = c.fov || 46; cam.near = c.near || .01; cam.lookAt(...c.at); }
    cam.updateProjectionMatrix(); K.r.render(scene, cam); scene.remove(g.scene);
    x.drawImage(K.r.domElement, i % C * W, (i / C | 0) * H); x.fillStyle = '#000a'; x.fillRect(i % C * W, (i / C | 0) * H, 11 + (s.label || '').length * 8, 18); x.fillStyle = '#fff'; x.font = '13px monospace'; x.fillText(s.label || '', i % C * W + 4, (i / C | 0) * H + 13);
  }
  return sheet.toDataURL(job.out.endsWith('.png') ? 'image/png' : 'image/jpeg', .88);
}
