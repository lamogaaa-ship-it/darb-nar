// glguard: ضياع WebGL ورجوعه. الخطأ الأصلي (devchaos a2، متقطّع تحت حمل الماك): «Cannot read properties of null (reading 'trim') at WebGLProgram.getUniforms».
// السبب: loseContext() (أو ضياع الـGPU الحقيقي) بيخلّي gl.isContextLost() = true فورًا، لكن حدث webglcontextlost بيتبعت بعدها بمهمة (task). في الفاصل ده three
// لسه شايف _isContextLost=false فبيكمّل render/compile، وgl.getProgramInfoLog بيرجّع null فبيقع في .trim(). الاختبار هنا حتمي: بيضيّع السياق وينده الرسم في نفس المهمة، فمفيش حظ ولا حمل.
// الاستعمال (متصفح، slot heavy): node tests/glguard.mjs http://127.0.0.1:8752   (CPU throttle ×4 + 10 دورات، وبعدها الماتش بيرسم السلاح بكسل)
import { open } from './lib.mjs';
const url = process.argv[2] || 'http://127.0.0.1:8752', found = [];
const check = (n, ok, v) => { if (!ok) found.push(n); console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const { b, c } = await open('chromium'); const p = await c.newPage(); p.setDefaultTimeout(60000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
await p.addInitScript(`localStorage.setItem('dn-nick', 'سلمى'); localStorage.setItem('dn-gun', 'kaser');`);
await p.goto(`${url}/?debug`); await p.waitForFunction(() => window.__dn && __dn.gun.gun); await p.waitForTimeout(1500);
const cdp = await c.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await p.evaluate(() => { const gl = __dn.gun.r.getContext(); window.__ext = gl.getExtension('WEBGL_lose_context'); window.__ev = { lost: 0, restored: 0 }; const cv = __dn.gun.r.domElement; cv.addEventListener('webglcontextlost', () => window.__ev.lost++); cv.addEventListener('webglcontextrestored', () => window.__ev.restored++); });
const N = 10; const errs = [];
for (let i = 0; i < N; i++) {
  // نفس المهمة: ضيّع السياق وابدأ رسم/compile/initTexture بخامة جديدة (program جديد: بيعدّي على onFirstUse). لازم مايرميش
  const r = await p.evaluate(i => { const { THREE } = __dn, R = __dn.gun.r, out = [], mk = k => new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ fragmentShader: `void main(){gl_FragColor=vec4(${(i + 1) / 20}, ${k}.0, 0.3, 1.0);}`, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}' }));
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(); const m = mk(0); sc.add(m); window.__ext.loseContext(); const lostNow = R.getContext().isContextLost(), before = window.__ev.lost;
    for (const [n, f] of [['render', () => R.render(sc, cam)], ['compile', () => R.compile(mk(1), cam)], ['compileAsync', () => R.compileAsync(sc, cam)], ['initTexture', () => R.initTexture(new THREE.Texture(document.createElement('canvas')))], ['gun.render', () => __dn.gun.render()]]) { try { const v = f(); if (v?.catch) v.catch(e => out.push(n + ' (async): ' + e.message)); } catch (e) { out.push(n + ': ' + e.message); } }
    return { lostNow, eventBefore: before, out, skipped: R.glSkipped }; }, i);
  if (!r.lostNow) errs.push('الدورة ' + i + ': loseContext مااتنفّذش فورًا'); if (r.out.length) errs.push(`الدورة ${i}: ${r.out.join(' | ')}`);
  await p.waitForFunction(n => window.__ev.lost >= n, i + 1, { timeout: 20000 }); await p.evaluate(() => window.__ext.restoreContext()); await p.waitForFunction(n => window.__ev.restored >= n, i + 1, { timeout: 20000 }); await p.waitForTimeout(250);
}
check(`${N} دورات ضياع+رسم في نفس المهمة (CPU ×4): مفيش استثناء من three`, !errs.length, [...new Set(errs.map(e => e.replace(/^الدورة \d+: /, '')))].slice(0, 6)); check('الحارس اشتغل (glSkipped > 0)', (await p.evaluate(() => __dn.gun.r.glSkipped)) >= N, await p.evaluate(() => __dn.gun.r.glSkipped)); check('مفيش أخطاء صفحة (unhandled)', !p.errs.length, p.errs.slice(0, 3));
await p.waitForTimeout(800); const f0 = await p.evaluate(() => __dn.gun.r.info.render.frame); await p.waitForTimeout(1200); const f1 = await p.evaluate(() => __dn.gun.r.info.render.frame);
check('بعد آخر رجوع: الرسم شغّال (frame بيزيد)', f1 > f0, { f0, f1 });
// الماتش بعد الرجوع: السلاح بيترسم فعلًا (بكسل مش شفاف في منطقة السلاح)، وcalls > 0
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live && __dn.S.screen === 'hud' && __dn.gun.gun); await p.waitForTimeout(1500);
const px = await p.evaluate(() => { const R = __dn.gun.r, gl = R.getContext(), cv = R.domElement, W = cv.width, H = cv.height; R.setRenderTarget(null); R.clear(); __dn.gun.update(.016); __dn.gun.render(); const w = Math.floor(W * .35), h = Math.floor(H * .45), a = new Uint8Array(w * h * 4); gl.readPixels(Math.floor(W * .55), 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); let n = 0; for (let i = 3; i < a.length; i += 4) if (a[i] > 20) n++; return { n, of: w * h, calls: R.info.render.calls, lost: gl.isContextLost() }; });
check('الماتش بعد الرجوع: السلاح ظاهر (بكسل مش شفاف في منطقته)', px.n > px.of * .02 && px.calls > 0 && !px.lost, px);
check('مفيش أخطاء صفحة بعد الماتش', !p.errs.length, p.errs.slice(0, 3));
await b.close(); console.log(found.length ? 'FAIL\n - ' + found.join('\n - ') : 'PASS glguard'); process.exit(found.length ? 1 : 0);
