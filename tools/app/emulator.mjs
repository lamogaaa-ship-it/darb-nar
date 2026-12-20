// تجربة الـAPK على Android emulator من .toolchain: من غير شاشة ولا صوت، وبعيد عن أي موبايل حقيقي.
// الاستخدام: node tools/app/emulator.mjs [ملف APK] [فولدر اللقطات]
// CAM=صورة.png بتبقى هي اللي الكاميرا شايفاها (العروسة المرسومة بالكود مثلًا، عشان الكشف يلاقي «شخص»). NET=0 بيلغي تجربة الغرفة.
// KEEP=1 بيسيب الـemulator شغال عشان التجربة اللي بعدها تبدأ على طول. اقفله بعدها بنفس الأمر من غير KEEP.
// بيفتح التطبيق، وبيلمس الشاشة زي اللاعب، وبيقرا النتيجة من DevTools بتاع الـWebView.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, readdirSync, openSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const HOME = dirname(spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim());
const T = join(HOME, '.toolchain'), SDK = join(T, 'sdk'), PKG = 'com.darbnar.game', PORT = 5590, ADBP = 5137, DEV = `emulator-${PORT}`;
const apk = resolve(process.argv[2] || join(HOME, 'builds', readdirSync(join(HOME, 'builds')).filter(f => f.endsWith('.apk')).sort().at(-1))), OUT = resolve(process.argv[3] || join(T, 'shots')); mkdirSync(OUT, { recursive: true });
const env = {
  ...process.env, JAVA_HOME: join(T, 'jdk/Contents/Home'), ANDROID_HOME: SDK, ANDROID_SDK_ROOT: SDK, ANDROID_USER_HOME: join(T, 'home/android'), ANDROID_EMULATOR_HOME: join(T, 'home/android'), ANDROID_AVD_HOME: join(T, 'home/avd'),
  // adb خاص بينا: بورت تاني، ومابيدوّرش على USB ولا Wi‑Fi ولا emulators تانية
  ANDROID_ADB_SERVER_PORT: String(ADBP), ADB_LOCAL_TRANSPORT_MAX_PORT: '5553', ADB_MDNS_AUTO_CONNECT: '0', ADB_MDNS: '0', ADB_USB: '0',
};
const ADB = join(SDK, 'platform-tools/adb'), sleep = ms => new Promise(r => setTimeout(r, ms));
const adb = (...a) => { const r = spawnSync(ADB, ['-s', DEV, ...a], { env, encoding: 'utf8', maxBuffer: 64e6, timeout: 180000 }); return (r.stdout || '') + (r.status ? r.stderr || '' : ''); };
const sh = c => adb('shell', c);
const until = async (fn, ms, what) => { const end = Date.now() + ms; for (; ;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('وقت خلص: ' + what); await sleep(300); } };
const res = []; let fails = 0;
const ok = (name, pass, info = '') => { if (!pass) fails++; res.push({ name, pass: !!pass, info }); console.log((pass ? 'نجح  ' : 'فشل  ') + name + (info !== '' ? ': ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); };
const shot = n => { const r = spawnSync(ADB, ['-s', DEV, 'exec-out', 'screencap', '-p'], { env, maxBuffer: 64e6 }); writeFileSync(join(OUT, n + '.png'), r.stdout); };

// ---------- الجهاز ----------
const avd = join(T, 'home/avd/darb.avd'); mkdirSync(avd, { recursive: true }); mkdirSync(join(T, 'home/android'), { recursive: true });
writeFileSync(join(T, 'home/avd/darb.ini'), `avd.ini.encoding=UTF-8\npath=${avd}\ntarget=android-36\n`);
if (!existsSync(join(avd, 'config.ini'))) writeFileSync(join(avd, 'config.ini'), Object.entries({
  AvdId: 'darb', 'avd.ini.displayname': 'darb', 'PlayStore.enabled': 'false', 'abi.type': 'arm64-v8a', 'hw.cpu.arch': 'arm64', 'hw.cpu.ncore': 4, 'hw.ramSize': 3072, 'disk.dataPartition.size': '4G',
  'image.sysdir.1': 'system-images/android-36/google_apis/arm64-v8a/', 'tag.id': 'google_apis', 'hw.lcd.width': 1080, 'hw.lcd.height': 2400, 'hw.lcd.density': 420, 'hw.gpu.enabled': 'yes', 'hw.gpu.mode': 'host',
  'hw.camera.front': 'none', 'hw.audioInput': 'no', 'hw.audioOutput': 'no', 'hw.keyboard': 'yes', 'hw.sensors.orientation': 'yes', 'hw.gyroscope': 'yes', 'hw.accelerometer': 'yes',
}).map(([k, v]) => `${k}=${v}`).join('\n') + '\n');
spawnSync(ADB, ['--one-device', 'none', 'start-server'], { env, stdio: 'ignore' });
let dead = false, emu = null;
if (sh('getprop sys.boot_completed').trim() !== '1') { // لو سايبينه شغال من مرة قبل كده (KEEP=1) بنكمّل عليه
  const log = openSync(join(OUT, 'emulator.log'), 'w');
  emu = spawn(join(SDK, 'emulator/emulator'), ['-avd', 'darb', '-port', PORT, '-no-window', '-no-audio', '-no-boot-anim', '-no-snapshot', '-no-metrics', '-gpu', 'host', '-camera-back', process.env.CAM ? 'imagefile:' + resolve(process.env.CAM) : 'virtualscene'], { env, stdio: ['ignore', log, log], detached: !!process.env.KEEP });
  emu.on('exit', c => { dead = true; if (!closing) console.error('الـemulator وقف بدري، كود ' + c); });
}
let closing = false, ws;
const close = async () => { closing = true; try { ws?.close(); } catch { } if (process.env.KEEP) { emu?.unref(); return; } if (!dead) { adb('emu', 'kill'); for (let i = 0; i < 60 && !dead && sh('echo 1').trim() === '1'; i++) await sleep(250); if (emu && !dead) { await sleep(3000); if (!dead) emu.kill(); } } spawnSync(ADB, ['kill-server'], { env }); };

// ---------- DevTools ----------
let id = 0; const wait = new Map(), reqs = [], logs = [], errs = [];
async function attach() {
  try { ws?.close(); } catch { }
  const pid = await until(() => sh(`pidof ${PKG}`).trim().split(/\s+/)[0], 30000, 'التطبيق يفتح');
  await until(() => sh('cat /proc/net/unix').includes(`webview_devtools_remote_${pid}`), 30000, 'DevTools');
  adb('forward', 'tcp:9377', `localabstract:webview_devtools_remote_${pid}`);
  const t = await until(async () => { try { return (await (await fetch('http://127.0.0.1:9377/json')).json()).find(x => x.type === 'page'); } catch { } }, 30000, 'الصفحة');
  ws = new WebSocket(`ws://127.0.0.1:9377/devtools/page/${t.id}`); await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w?.no(new Error(m.error.message)) : w?.ok(m.result); return; }
    if (m.method === 'Network.requestWillBeSent') reqs.push(m.params.request.url);
    if (m.method === 'Network.webSocketCreated') reqs.push(m.params.url);
    if (m.method === 'Runtime.consoleAPICalled') logs.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300));
    if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Target.attachedToTarget') { const s = m.params.sessionId; for (const c of ['Network.enable', 'Runtime.enable', 'Runtime.runIfWaitingForDebugger']) ws.send(JSON.stringify({ id: ++id, method: c, sessionId: s })); }
  };
  for (const d of ['Network', 'Runtime', 'Page']) await cdp(d + '.enable'); await cdp('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
}
const cdp = (method, params = {}) => new Promise((ok, no) => { const n = ++id; wait.set(n, { ok, no }); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async x => { const r = await cdp('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true, userGesture: false }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
// لمسة حقيقية على الشاشة، مش click من الكود
const tap = async sel => { const p = await until(() => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return 0;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return r.width?[(r.x+r.width/2)*devicePixelRatio,(r.y+r.height/2)*devicePixelRatio]:0})()`), 10000, sel); sh(`input tap ${Math.round(p[0])} ${Math.round(p[1])}`); };
// لمسة ونستنى أثرها. لو ضاعت بنعيدها مرة واحدة، وعدد اللي ضاع بيتكتب في النتيجة
let lost = 0; const tapTo = async (sel, cond, ms, what) => { await tap(sel); try { await until(() => ev(cond), 4000, what); } catch { if (await ev(cond)) return; lost++; await tap(sel); await until(() => ev(cond), ms, what); } };
// اختبار الكشف والشكر بقوا جوه الإعدادات من 0.8
const menu = async () => { await tapTo('#go-set', '!document.getElementById("settings").hidden', 8000, 'الإعدادات'); await sleep(400); };
const ui = () => { sh('uiautomator dump /data/local/tmp/ui.xml'); return sh('cat /data/local/tmp/ui.xml'); };
const press = (x, re) => { const m = [...x.matchAll(/<node [^>]*>/g)].map(a => a[0]).find(n => re.test(n)), b = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(m || ''); if (b) sh(`input tap ${(+b[1] + +b[3]) / 2} ${(+b[2] + +b[4]) / 2}`); return !!b; };
const top = () => /topResumedActivity=.*? ([\w.]+\/[\w.$]+)/.exec(sh('dumpsys activity activities'))?.[1] || '';
const size = () => ev('({w:innerWidth,h:innerHeight,type:screen.orientation.type,angle:screen.orientation.angle,portrait:matchMedia("(orientation: portrait)").matches})');

try {
  await until(() => dead ? (() => { throw new Error('الـemulator مافتحش. شوف emulator.log'); })() : sh('getprop sys.boot_completed').trim() === '1', 360000, 'الـemulator يفتح');
  sh('settings put system accelerometer_rotation 1; settings put global window_animation_scale 0; settings put secure immersive_mode_confirmations confirmed; input keyevent 82');
  console.log('الجهاز:', sh('getprop ro.build.version.release').trim(), 'WebView', /versionName=(\S+)/.exec(sh('dumpsys package com.google.android.webview'))?.[1]);
  adb('emu', 'sensor', 'set', 'acceleration', '9.81:0:0'); adb('uninstall', PKG); const ins = adb('install', '-r', apk); ok('التسطيب', /Success/.test(ins), ins.trim().split('\n').at(-1));
  adb('logcat', '-c'); sh(`am start -W -n ${PKG}/.MainActivity`); await attach();
  // إعادة تحميل بعد ما التسجيل اشتغل، عشان نمسك كل الطلبات من الأول
  await ev(`location.href='/?debug'`).catch(() => { }); await until(() => ev('!!window.__dn && document.readyState==="complete"').catch(() => 0), 60000, 'الرئيسية'); await sleep(1500);
  ok('الرئيسية بتفتح', await ev('document.body.dataset.screen') === 'home', await ev('({platform:Capacitor.getPlatform(),origin:location.origin,secure:isSecureContext,ver:document.getElementById("ver").textContent})'));
  ok('الإضافات بأسامي platform.js', await ev(`['ScreenOrientation','Haptics','KeepAwake','Share','App'].every(n=>!!Capacitor.Plugins[n])`)); let z = await size(); ok('بالعرض من أول ما يفتح', !z.portrait, z); shot('1-home');

  // ---------- التدريب ----------
  await tap('#go-solo'); await until(() => ev('document.body.dataset.screen==="warn"'), 8000, 'شاشة التحذير'); shot('2-warn'); await tap('#okwarn');
  const dlg = await until(() => { const x = ui(); return /permission_allow_foreground_only_button|permission_allow_button/.test(x) && x; }, 20000, 'سؤال الكاميرا'); shot('3-permission'); ok('سؤال إذن الكاميرا ظهر', true);
  press(dlg, /permission_allow_foreground_only_button|permission_allow_button/);
  await until(() => ev('document.body.dataset.screen==="hud" && __dn.S.mode==="solo"'), 60000, 'التدريب'); await until(() => ev('document.getElementById("cam").videoWidth>0'), 20000, 'صورة الكاميرا'); await sleep(2500); shot('4-training');
  ok('التدريب شغّال والكاميرا مفتوحة', true, await ev('(()=>{const v=document.getElementById("cam"),t=v.srcObject.getVideoTracks()[0];return {w:v.videoWidth,h:v.videoHeight,label:t.label,state:t.readyState}})()'));
  ok('الحركة واصلة (deviceorientation)', await ev('__dn.mo.on'), await ev('({asked:!!__dn.mo.asked,n:__dn.mo.log.length})'));
  const a0 = await ev('__dn.S.ammo[__dn.S.cur]'); await tap('#fire'); await sleep(600); ok('الضرب بلمسة حقيقية', await ev('__dn.S.ammo[__dn.S.cur]') < a0, `${a0} ← ${await ev('__dn.S.ammo[__dn.S.cur]')}`);
  ok('الشاشة ماتطفيش وقت اللعب', /KEEP_SCREEN_ON/.test(sh(`dumpsys window windows | grep -A40 ${PKG}/`)), await ev('Capacitor.Plugins.KeepAwake.isKeptAwake()'));

  // ---------- الاتجاه ----------
  for (const [i, v] of [[1, '0:9.81:0'], [2, '-9.81:0:0'], [3, '0:-9.81:0'], [4, '9.81:0:0']]) { adb('emu', 'sensor', 'set', 'acceleration', v); await sleep(1500); const s = await size(); ok(`لف الموبايل ${i}/4 وقت اللعب: لسه بالعرض`, !s.portrait, s.type); }
  shot('5-rotated');

  // ---------- الهزة ----------
  const before = errs.length; ok('الهزة من platform', await ev(`import('/js/platform.js').then(async({platform:p})=>{const r=[p.buzz(10),p.buzz(20),p.buzz([40,30,60])];await new Promise(a=>setTimeout(a,400));return r.every(Boolean)})`));
  ok('الهزة مابترميش error', await ev(`Promise.all([Capacitor.Plugins.Haptics.impact({style:'HEAVY'}),Capacitor.Plugins.Haptics.vibrate({duration:60})]).then(()=>true)`) && errs.length === before, (sh(`dumpsys vibrator_manager | grep -c ${PKG}`).trim() || '0') + ' سطر باسم التطبيق في vibrator_manager');

  // ---------- الكشف ----------
  await tap('#pause'); await sleep(400); await tap('#quit'); await until(() => ev('document.body.dataset.screen==="home"'), 8000, 'رجوع'); await sleep(500);
  for (const [i, v] of [[1, '0:9.81:0'], [2, '-9.81:0:0']]) { adb('emu', 'sensor', 'set', 'acceleration', v); await sleep(1500); const s = await size(); ok(`بعد الخروج من اللعب ${i}/2: لسه بالعرض`, !s.portrait, s.type); }
  await menu(); await tapTo('#go-lab', 'document.body.dataset.screen!=="home" || document.getElementById("load").classList.contains("on")', 8000, 'زرار اختبار الكشف'); await until(() => ev('document.body.dataset.screen==="hud" && __dn.S.mode==="lab" && !!__dn.eye.info'), 120000, 'الكشف'); await until(() => ev('__dn.eye.at>0'), 30000, 'أول نتيجة كشف'); await sleep(2500);
  const again = ui(); ok('إذن الكاميرا ماتسألش تاني', !/permission_allow/.test(again));
  if (process.env.CAM) { const seen = await until(() => ev('__dn.eye.people.length'), 15000, 'شخص في الكاميرا').catch(() => 0); ok('الكشف شاف العروسة من الكاميرا نفسها', seen > 0, seen + ' شخص'); }
  const info = await ev('__dn.eye.info'); ok('الكشف شغّال جوه الـWebView', info.ok, info); ok('زمن كشف الكاميرا على الـemulator (مش مقياس لموبايل)', true, await ev('Math.round(__dn.eye.ms)+"ms"')); shot('6-lab');
  ok('كارت الشاشة', true, await ev(`(()=>{const g=document.createElement('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)})()`));
  await tap('#pause'); await sleep(400); await tap('#quit'); await sleep(800); ok('الشاشة ترجع تطفي عادي بعد اللعب', (await ev('Capacitor.Plugins.KeepAwake.isKeptAwake()')).isKeptAwake === false);

  // ---------- النت: لحد هنا ماينفعش أي طلب يطلع برّه ----------
  // android-webview-video-poster عنوان داخلي في WebView لصورة الفيديو الفاضية، مش نت
  const out = u => !/^(https:\/\/localhost\/|data:|blob:|android-webview-video-poster:)/.test(u); const ext = [...new Set(reqs.filter(out))];
  ok('مفيش أي طلب برّه التطبيق (رئيسية، تدريب، كشف)', !ext.length, ext.length ? ext : `${reqs.length} طلب، كلهم localhost`);
  ok('الموديل والـwasm من جوه التطبيق', ['.wasm', 'pose_landmarker_lite.task'].every(s => reqs.some(u => u.startsWith('https://localhost/') && u.includes(s))));

  // ---------- الروابط ----------
  await menu(); await tap('#go-credits'); await sleep(800); shot('7-credits'); await tap('#crlist a'); await sleep(3500); const t1 = top(); ok('رابط الشكر بيفتح برّه التطبيق', t1 && !t1.startsWith(PKG), t1); ok('التطبيق فضل مكانه', await ev('location.origin') === 'https://localhost');
  sh(`am start -n ${PKG}/.MainActivity`); await sleep(1200); await tap('#crback').catch(() => { });
  const patched = await ev(`import('/js/platform.js').then(m=>!!m.platform.onInvite)`);
  if (patched) {
    sh(`am start -a android.intent.action.VIEW -d darbnar://r/12345`); await sleep(1500); ok('darbnar://r/12345 والتطبيق مفتوح', await ev('document.getElementById("rc").value') === '12345'); shot('8-invite');
    await cdp('Page.reload'); await until(() => ev('document.readyState==="complete" && typeof Capacitor==="object"').catch(() => 0), 30000, 'تحميل');
    sh(`am force-stop ${PKG}`); sh(`am start -W -a android.intent.action.VIEW -d darbnar://r/54321`); await attach(); await until(() => ev('document.readyState==="complete"'), 30000, 'فتح من الرابط'); await sleep(2500); ok('darbnar://r/54321 والتطبيق مقفول', await ev('document.getElementById("rc").value') === '54321');
  } else console.log('تخطّي   رابط الدعوة: docs/patches/app-platform.patch مش متطبّق في النسخة دي');

  // ---------- غرفة حقيقية على PeerJS ----------
  if (process.env.NET !== '0') {
    await ev(`localStorage.setItem('dn-nick','emulator')`); await tapTo('#go-duel', '!document.getElementById("play").hidden', 8000, 'كارت اللعب'); await tap('#mk');
    const made = await until(() => ev('document.getElementById("code").textContent||(document.getElementById("toast").classList.contains("on")&&!document.getElementById("toast").textContent.includes("مستنيك")&&document.getElementById("toast").textContent)'), 90000, 'الغرفة'); const isCode = /^\d{5}$/.test(made); ok('عمل غرفة على PeerJS', isCode, isCode ? 'رقم من 5' : made); await sleep(800); shot('9-room');
    if (isCode && patched) {
      // المربع الظاهر على الشاشة لازم يبقى نفس مربع الموقع المنشور + رقم الغرفة
      const site = await ev(`import('/js/rules/invite.js').then(m=>{const u=m.SITE+'?r='+document.getElementById('code').textContent,q=qrcode(0,'M');q.addData(u);q.make();const d=document.createElement('div');d.innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true});const p=e=>e.querySelector('path')?.getAttribute('d');return p(d)&&p(d)===p(document.getElementById('qr'))?u:'المربع مختلف عن '+u})`); ok('رابط الدعوة هو الموقع المنشور', /^https:\/\/(?!localhost)/.test(site), site);
      await tap('#share'); await sleep(2500); const t2 = top(); ok('المشاركة بتفتح قايمة الموبايل', /resolver|chooser/i.test(t2), t2); shot('10-share'); sh('input keyevent 4');
    }
    // لاعب من الرابط على Chromium بيدخل نفس الغرفة: WEB=عنوان نسخة الويب
    if (isCode && process.env.WEB) {
      const { open } = await import('../../tests/lib.mjs'), { b, c } = await open('chromium');
      try {
        await c.addInitScript(`try { localStorage.setItem('dn-nick', 'web') } catch { }`); const w = await c.newPage(); await w.goto(`${process.env.WEB}/?debug&r=${made}`); await w.tap('#go-duel'); await w.tap('#jf button');
        const both = await until(async () => await ev('document.getElementById("plist").children.length===2') && await w.evaluate(() => document.getElementById('plist').children.length === 2), 90000, 'الاتنين في الغرفة').catch(() => false);
        ok('لاعب من الرابط دخل غرفة التطبيق', both, await ev('[...document.querySelectorAll("#plist div > span")].map(e=>e.textContent).join(" + ")')); shot('12-crossplay');
      } finally { await b.close(); }
    }
    ok('اللي طلع على النت في الغرفة', true, [...new Set(reqs.filter(out).map(u => { try { return new URL(u).host; } catch { return u.slice(0, 60); } }))].join(', '));
  }
  // ---------- رفض الكاميرا مرتين (بالعربي) ----------
  sh(`pm revoke ${PKG} android.permission.CAMERA; pm clear-permission-flags ${PKG} android.permission.CAMERA user-set user-fixed; cmd locale set-app-locales ${PKG} --locales ar`); sh(`am force-stop ${PKG}`); sh(`am start -W -n ${PKG}/.MainActivity`); await attach(); await until(() => ev('document.readyState==="complete"'), 30000, 'فتح بعد السحب'); await sleep(2000);
  for (const n of [1, 2]) { await menu(); await tap('#go-lab'); const x = await until(() => { const u = ui(); return /permission_deny/.test(u) && u; }, 15000, 'سؤال الكاميرا ' + n); press(x, /permission_deny(_and_dont_ask_again)?_button/); await sleep(2500); if (n === 1) await until(() => ev('document.body.dataset.screen==="home"'), 8000, 'رجوع للرئيسية بعد الرفض'); }
  const dl = await until(() => { const u = ui(); return u.includes('الكاميرا مقفولة') && u; }, 10000, 'رسالة الكاميرا المقفولة').catch(() => ''); shot('11-denied'); ok('بعد رفضين: رسالة عربي بزرار الإعدادات', dl.includes('افتح الإعدادات'));
  press(dl, /text="افتح الإعدادات"/); await sleep(2500); ok('الزرار بيفتح إعدادات التطبيق', /settings/i.test(top()), top());
  ok('لمسات ضاعت واتعادت', !lost, lost); ok('مفيش errors في الصفحة', !errs.length, errs.slice(0, 5)); const crash = adb('logcat', '-d', '-b', 'crash'); ok('مفيش crash', !crash.includes(PKG), crash.slice(0, 400));
} catch (e) { ok('التجربة وقفت', false, e.message); shot('error'); } finally {
  writeFileSync(join(OUT, 'result.json'), JSON.stringify({ res, logs, errs, hosts: [...new Set(reqs.map(u => u.split('/').slice(0, 3).join('/')))] }, null, 2)); writeFileSync(join(OUT, 'logcat.txt'), adb('logcat', '-d')); await close();
}
console.log(`\n${res.length - fails} من ${res.length} نجحوا. اللقطات في ${OUT}`); process.exit(fails ? 1 : 0);
