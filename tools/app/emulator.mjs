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
// API=26: أقل أندرويد مدعوم (docs/SUPPORT.md). SDK_ROOT وTC_HOME بيوجّهوا لفولدر فيه صورة النظام دي (من غير ما نكتب في .toolchain بتاع المستودع الرئيسي). SMOKE=1: يفتح ويصوّر ويقول الحالة بس (للـWebView القديم)
const T = join(HOME, '.toolchain'), SDK = process.env.SDK_ROOT ? resolve(process.env.SDK_ROOT) : join(T, 'sdk'), TH = process.env.TC_HOME ? resolve(process.env.TC_HOME) : join(T, 'home'), API = process.env.API || '36', AVD = API === '36' ? 'darb' : 'darb' + API;
const PKG = 'com.darbnar.game', PORT = API === '36' ? 5590 : 5592, ADBP = 5137 + (API === '36' ? 0 : 1), DEV = `emulator-${PORT}`;
const apk = resolve(process.argv[2] || join(HOME, 'builds', readdirSync(join(HOME, 'builds')).filter(f => f.endsWith('.apk')).sort().at(-1))), OUT = resolve(process.argv[3] || join(T, 'shots')); mkdirSync(OUT, { recursive: true });
const env = {
  ...process.env, JAVA_HOME: join(T, 'jdk/Contents/Home'), ANDROID_HOME: SDK, ANDROID_SDK_ROOT: SDK, ANDROID_USER_HOME: join(TH, 'android'), ANDROID_EMULATOR_HOME: join(TH, 'android'), ANDROID_AVD_HOME: join(TH, 'avd'),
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
const avd = join(TH, `avd/${AVD}.avd`); mkdirSync(avd, { recursive: true }); mkdirSync(join(TH, 'android'), { recursive: true });
writeFileSync(join(TH, `avd/${AVD}.ini`), `avd.ini.encoding=UTF-8\npath=${avd}\ntarget=android-${API}\n`);
if (!existsSync(join(avd, 'config.ini'))) writeFileSync(join(avd, 'config.ini'), Object.entries({
  AvdId: AVD, 'avd.ini.displayname': AVD, 'PlayStore.enabled': 'false', 'abi.type': 'arm64-v8a', 'hw.cpu.arch': 'arm64', 'hw.cpu.ncore': 4, 'hw.ramSize': 3072, 'disk.dataPartition.size': '4G',
  'image.sysdir.1': `system-images/android-${API}/google_apis/arm64-v8a/`, 'tag.id': 'google_apis', 'hw.lcd.width': 1080, 'hw.lcd.height': 2400, 'hw.lcd.density': 420, 'hw.gpu.enabled': 'yes', 'hw.gpu.mode': 'host',
  'hw.camera.front': 'none', 'hw.audioInput': 'no', 'hw.audioOutput': 'no', 'hw.keyboard': 'yes', 'hw.sensors.orientation': 'yes', 'hw.gyroscope': 'yes', 'hw.accelerometer': 'yes',
}).map(([k, v]) => `${k}=${v}`).join('\n') + '\n');
spawnSync(ADB, ['--one-device', 'none', 'start-server'], { env, stdio: 'ignore' });
let dead = false, emu = null;
if (sh('getprop sys.boot_completed').trim() !== '1') { // لو سايبينه شغال من مرة قبل كده (KEEP=1) بنكمّل عليه
  const log = openSync(join(OUT, 'emulator.log'), 'w');
  emu = spawn(join(SDK, 'emulator/emulator'), ['-avd', AVD, '-port', PORT, '-no-window', '-no-audio', '-no-boot-anim', '-no-snapshot', '-no-metrics', '-gpu', 'host', '-camera-back', process.env.CAM ? 'imagefile:' + resolve(process.env.CAM) : 'virtualscene'], { env, stdio: ['ignore', log, log], detached: !!process.env.KEEP });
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
// صوت الميديا والرنة من النظام (اللي زراير الصوت بتغيّره لما مابتروحش للعبة)
const vol = () => [3, 2].map(n => /volume is (\d+)/.exec(sh(`cmd media_session volume --stream ${n} --get`))?.[1] ?? '?').join('/');

try {
  await until(() => dead ? (() => { throw new Error('الـemulator مافتحش. شوف emulator.log'); })() : sh('getprop sys.boot_completed').trim() === '1', 360000, 'الـemulator يفتح');
  sh('settings put system accelerometer_rotation 1; settings put global window_animation_scale 0; settings put secure immersive_mode_confirmations confirmed; input keyevent 82');
  console.log('الجهاز:', sh('getprop ro.build.version.release').trim(), 'WebView', /versionName=(\S+)/.exec(sh('dumpsys package com.google.android.webview'))?.[1]);
  adb('emu', 'sensor', 'set', 'acceleration', '9.81:0:0'); adb('uninstall', PKG); const ins = adb('install', '-r', apk); ok('التسطيب', /Success/.test(ins), ins.trim().split('\n').at(-1));
  if (process.env.SMOKE) { // WebView قديم: يفتح، يستنى، يصوّر، ويقول اللي حصل بالظبط (من غير DevTools لو WebView مايدعمش)
    const wvPkg = ['com.google.android.webview', 'com.android.webview'].find(p => /versionName/.test(sh(`dumpsys package ${p}`))) || '?', wv = /versionName=(\S+)/.exec(sh(`dumpsys package ${wvPkg}`))?.[1] || '؟';
    adb('logcat', '-c'); sh(`am start -W -n ${PKG}/.MainActivity`); await sleep(20000); shot('smoke-1'); const x = ui(), alive = !!sh(`pidof ${PKG}`).trim();
    const texts = [...x.matchAll(/text="([^"]+)"/g)].map(m => m[1]).filter(s => s.trim()).slice(0, 12);
    ok('SMOKE: التطبيق حي بعد 20 ثانية (مفيش crash)', alive, { webview: wvPkg + ' ' + wv, top: top() });
    ok('SMOKE: نصوص uiautomator (WebView القديم مابيظهرش نصه لها: الحكم باللقطة smoke-1.png)', true, texts);
    let page = null; try { await attach(); page = await ev('({screen:document.body?.dataset.screen||null,ready:document.documentElement.classList.contains("ready"),noboot:document.documentElement.classList.contains("noboot"),ua:navigator.userAgent,text:document.body?.innerText.slice(0,160)})'); } catch (e) { page = { devtools: 'فشل: ' + e.message.slice(0, 120) }; }
    ok('SMOKE: حالة الصفحة', true, page); 
    const lg = adb('logcat', '-d', '-t', '400').split('\n').filter(l => /Capacitor|chromium|AndroidRuntime|WebView|FATAL/i.test(l)).slice(-25).join('\n'); writeFileSync(join(OUT, 'smoke-logcat.txt'), lg);
    writeFileSync(join(OUT, 'result.json'), JSON.stringify({ res, webview: wvPkg + ' ' + wv, android: sh('getprop ro.build.version.release').trim(), page, texts }, null, 2)); console.log(`\n${res.length - fails} من ${res.length} نجحوا. اللقطات في ${OUT}`); await close(); process.exit(fails ? 1 : 0);
  }
  adb('logcat', '-c'); sh(`am start -W -n ${PKG}/.MainActivity`); await attach();
  // إعادة تحميل بعد ما التسجيل اشتغل، عشان نمسك كل الطلبات من الأول
  await ev(`location.href='/?debug'`).catch(() => { }); await until(() => ev('!!window.__dn && document.readyState==="complete"').catch(() => 0), 60000, 'الرئيسية'); await sleep(1500);
  ok('الرئيسية بتفتح', await ev('document.body.dataset.screen') === 'home', await ev('({platform:Capacitor.getPlatform(),origin:location.origin,secure:isSecureContext,ver:document.getElementById("ver").textContent})'));
  ok('الإضافات بأسامي platform.js', await ev(`['ScreenOrientation','Haptics','KeepAwake','Share','App','DarbNative'].every(n=>!!Capacitor.Plugins[n])`)); let z = await size(); ok('بالعرض من أول ما يفتح', !z.portrait, z); shot('1-home');

  // ---------- التدريب ----------
  await tap('#go-solo'); await until(() => ev('document.body.dataset.screen==="warn"'), 8000, 'شاشة التحذير'); shot('2-warn'); await tap('#okwarn');
  // شاشة «ليه الكاميرا؟» (js/ui/prime.js) قبل طلب النظام: زرار واحد #pr-go. لو مش ظاهرة (الإذن اتدّى قبل كده) نكمّل على طول
  if (await until(() => ev('document.body.dataset.screen==="prime"'), 8000, 'شاشة ليه الكاميرا').then(() => 1, () => 0)) { shot('2b-prime'); ok('شاشة «ليه الكاميرا؟» قبل سؤال النظام', await ev(`/ليه الكاميرا/.test(document.getElementById('pr-t').textContent)`)); await tap('#pr-go'); }
  const dlg = await until(() => { const x = ui(); return /permission_allow_foreground_only_button|permission_allow_button/.test(x) && x; }, 20000, 'سؤال الكاميرا'); shot('3-permission'); ok('سؤال إذن الكاميرا ظهر', true);
  press(dlg, /permission_allow_foreground_only_button|permission_allow_button/);
  await until(() => ev('document.body.dataset.screen==="hud" && __dn.S.mode==="solo"'), 60000, 'التدريب'); await until(() => ev('document.getElementById("cam").videoWidth>0'), 20000, 'صورة الكاميرا'); await sleep(2500); shot('4-training');
  ok('التدريب شغّال والكاميرا مفتوحة', true, await ev('(()=>{const v=document.getElementById("cam"),t=v.srcObject.getVideoTracks()[0];return {w:v.videoWidth,h:v.videoHeight,label:t.label,state:t.readyState}})()'));
  ok('الحركة واصلة (deviceorientation)', await ev('__dn.mo.on'), await ev('({asked:!!__dn.mo.asked,n:__dn.mo.log.length})'));
  const a0 = await ev('__dn.S.ammo[__dn.S.cur]'); await tap('#fire'); await sleep(600); ok('الضرب بلمسة حقيقية', await ev('__dn.S.ammo[__dn.S.cur]') < a0, `${a0} ← ${await ev('__dn.S.ammo[__dn.S.cur]')}`);
  ok('الشاشة ماتطفيش وقت اللعب', /KEEP_SCREEN_ON/.test(sh(`dumpsys window windows | grep -A40 ${PKG}/`)), await ev('Capacitor.Plugins.KeepAwake.isKeptAwake()'));

  // ---------- زراير الصوت كزناد (إعداد «زراير الصوت تضرب»، أندرويد بس) ----------
  // ضغطة حقيقية من النظام (input keyevent). الطلقات من العدّاد، والصوت من النظام نفسه قبل وبعد: لما الإعداد مفتوح وإحنا بنلعب لازم مايتغيّرش
  const ammo = () => ev('__dn.S.ammo[__dn.S.cur]'), fill = () => ev('(()=>{const S=__dn.S;S.reloading=0;S.hold=false;S.ammo[S.cur]=30;S.hp=100;for(const o of __dn.drones?.list||[]){o.cool=99;o.charge=0}return S.cur})()'); // hp والحدّايات: التدريب مايخلصش وسط التجربة
  const vkey = async (k, hold = 0) => { sh(hold ? `input keyevent --duration ${hold} ${k}` : `input keyevent ${k}`); await sleep(700); };
  const sheet = on => tapTo(on ? '#pause' : '#resume', `document.getElementById("sheet").hidden===${!on}`, 4000, on ? 'الوقفة' : 'كمّل');
  const setVol = async on => { await sheet(true); await tapTo('#set', '!document.getElementById("settings").hidden', 4000, 'الإعدادات من الوقفة'); await sleep(300); const row = await ev(`(()=>{const r=document.querySelector('.st-row[data-k=vol]');return r&&{title:r.querySelector('b').textContent,on:r.querySelector('button.on')?.dataset.val}})()`); if (on != null) await tapTo(`.st-row[data-k=vol] button[data-val=${on}]`, `document.querySelector('.st-row[data-k=vol] button.on')?.dataset.val==='${on}'`, 4000, 'سطر زراير الصوت'); shot(`4b-vol-${on}`); await tapTo('#st-close', 'document.getElementById("settings").hidden', 4000, 'قفل الإعدادات'); await sheet(false); await sleep(500); return row; };
  const vrow = await setVol(null); ok('إعداد «زراير الصوت تضرب» في التطبيق، ومقفول افتراضيًا', vrow?.title === 'زراير الصوت تضرب' && vrow.on === 'false', vrow);
  await fill(); let s0 = vol(), n0 = await ammo(); await vkey(24); let s1 = vol(), n1 = await ammo(); ok('مقفول: زرار الصوت مابيضربش', n1 === n0, `${n0} ← ${n1}`); ok('مقفول: الزرار بيغيّر الصوت عادي', s1 !== s0, `${s0} ← ${s1}`); await vkey(25);
  await setVol(true); ok('اتفتح من الإعدادات واتحفظ', await ev(`JSON.parse(localStorage.getItem('dn-ui')).vol===true`));
  await fill(); s0 = vol(); n0 = await ammo(); await vkey(24); n1 = await ammo(); await vkey(25); const n2 = await ammo(); s1 = vol();
  ok('مفتوح: كل ضغطة على زرار الصوت طلقة واحدة (اللي فوق واللي تحت)', n1 === n0 - 1 && n2 === n0 - 2, `${n0} ← ${n1} ← ${n2}`); ok('مفتوح: الصوت ماتغيّرش', s1 === s0, `${s0} ← ${s1}`);
  const gun = await fill(); await sleep(300); s0 = vol(); n0 = await ammo(); await vkey(24, 1500); n1 = await ammo(); s1 = vol();
  ok(`مفتوح: الضغط المتواصل بيكمّل ضرب (${gun} أوتوماتيك، 1.5 ثانية)`, n0 - n1 >= 8, `${n0 - n1} طلقة`); ok('مفتوح: الضغط المتواصل ماغيّرش الصوت', s1 === s0, `${s0} ← ${s1}`);
  ok('الضرب وقف مع رفع الزرار', await ev('__dn.S.hold') === false && (await sleep(600), await ammo()) === n1);
  await sheet(true); await sleep(300); s0 = vol(); n0 = await ammo(); await vkey(24); s1 = vol(); ok('في الوقفة: الزرار راجع للصوت ومابيضربش', s1 !== s0 && await ammo() === n0, `${s0} ← ${s1}`); await vkey(25); await sheet(false); await sleep(400);
  // زرار مضغوط والتطبيق راح الرئيسية والرفع حصل هناك، وبعدين رجوع وضغطة: لازم تشتغل عادي (مفتوح: تضرب، مقفول: صوت). الإضافة بتفضّي held في handleOnPause.
  // الضغط الطويل بـinput keyevent --duration شغّال في الخلفية، والرئيسية في النص. kl: اللي وصل للعبة من الإضافة.
  // ملحوظة: أندرويد على الـemulator بيبعت للتطبيق رفع (ملغي) أول ما يسيب الشاشة، فالرفع الضايع اللي الإصلاح عشانه مابيحصلش هنا. التجربة بتتأكد إن الحكاية كلها سليمة
  const away = async () => {
    await ev(`(()=>{if(!window.__kl){window.__kl=[];Capacitor.Plugins.DarbNative.addListener('key',e=>__kl.push(e.down?'↓':'↑'))}__kl.length=0;return 1})()`);
    const held = spawn(ADB, ['-s', DEV, 'shell', 'input', 'keyevent', '--duration', '3000', '25'], { env, stdio: 'ignore' }), gone = new Promise(r => held.on('exit', r));
    await sleep(800); const pre = await ev('__kl.join("")'); sh('input keyevent 3'); await Promise.race([gone, sleep(8000)]); await sleep(300); const out = top();
    sh(`am start -n ${PKG}/.MainActivity`); await until(() => ev('document.visibilityState==="visible"').catch(() => false), 10000, 'الرجوع للتطبيق'); await sleep(1000);
    const wide = await until(async () => !(await size()).portrait, 6000, 'بالعرض بعد الرجوع').then(() => true, () => false);
    return { pre, wide, msg: `قبل الرئيسية: ${pre || 'ولا حاجة'}، برّه: ${out.split('/')[0]}، كله: ${await ev('__kl.join("")') || 'ولا حاجة'}` };
  };
  let r = await away(); ok('الضغط الطويل وصل للعبة قبل الرئيسية', r.pre === '↓', r.msg); ok('رجع بالعرض بعد الرئيسية وسط التدريب', r.wide, r.msg); shot('4c-back');
  await fill(); s0 = vol(); n0 = await ammo(); await vkey(24); n1 = await ammo(); s1 = vol();
  ok('مفتوح: زرار مضغوط والتطبيق راح الرئيسية، بعد الرجوع أول ضغطة بتضرب والصوت ثابت', n1 === n0 - 1 && s1 === s0, `${n0} ← ${n1}، الصوت ${s0} ← ${s1}`);
  await setVol(false); const base = vol(); r = await away(); await fill(); s0 = vol(); n0 = await ammo(); await vkey(24); n1 = await ammo(); s1 = vol();
  ok('مقفول: نفس الحكاية، أول ضغطة بعد الرجوع بتغيّر الصوت ومابتضربش', r.wide && s1 !== s0 && n1 === n0, `${n0} ← ${n1}، الصوت ${base} ← ${s0} ← ${s1}، ${r.msg}`);
  for (let i = 0, want = +base.split('/')[0]; i < 15 && +vol().split('/')[0] !== want; i++) await vkey(+vol().split('/')[0] < want ? 24 : 25); // الصوت يرجع زي ما كان
  await setVol(true);

  // ---------- الاتجاه ----------
  for (const [i, v] of [[1, '0:9.81:0'], [2, '-9.81:0:0'], [3, '0:-9.81:0'], [4, '9.81:0:0']]) { adb('emu', 'sensor', 'set', 'acceleration', v); await sleep(1500); const s = await size(); ok(`لف الموبايل ${i}/4 وقت اللعب: لسه بالعرض`, !s.portrait, s.type); }
  shot('5-rotated');

  // ---------- الهزة ----------
  const before = errs.length; ok('الهزة من platform', await ev(`import('/js/platform.js').then(async({platform:p})=>{const r=[p.buzz(10),p.buzz(20),p.buzz([40,30,60])];await new Promise(a=>setTimeout(a,400));return r.every(Boolean)})`));
  ok('الهزة مابترميش error', await ev(`Promise.all([Capacitor.Plugins.Haptics.impact({style:'HEAVY'}),Capacitor.Plugins.Haptics.vibrate({duration:60})]).then(()=>true)`) && errs.length === before, (sh(`dumpsys vibrator_manager | grep -c ${PKG}`).trim() || '0') + ' سطر باسم التطبيق في vibrator_manager');

  // ---------- الكشف ----------
  await tap('#pause'); await sleep(400); await tap('#quit'); await until(() => ev('document.body.dataset.screen==="home"'), 8000, 'رجوع'); await sleep(500);
  for (const [i, v] of [[1, '0:9.81:0'], [2, '-9.81:0:0']]) { adb('emu', 'sensor', 'set', 'acceleration', v); await sleep(1500); const s = await size(); ok(`بعد الخروج من اللعب ${i}/2: لسه بالعرض`, !s.portrait, s.type); }
  s0 = vol(); await vkey(24); s1 = vol(); ok('برّه اللعب (الرئيسية) والإعداد مفتوح: الزرار راجع للصوت', s1 !== s0, `${s0} ← ${s1}`); await vkey(25);

  // ---------- «احفظ في الصور» من «لقطاتك» (?clip=1) ----------
  // صورة الـemulator مابتشغّلش خط الصورة السينمائي (cine.mode = 0)، فالتسجيل جوه اللعب مابيبدأش هنا. بدله: كليب حقيقي من MediaRecorder بنفس نوع clip.js
  // (pick) على canvas فيه ضوضا عشان يبقى كام ميجا ويتبعت على كذا قطعة، وصورة JPEG، وبيدخلوا «لقطاتك» من clip.keep نفسه، والشاشة من ClipUI نفسه، ولمسة حقيقية على الزرار
  await ev(`location.href='/?debug&clip=1'`).catch(() => { }); await until(() => ev('!!window.__dn && document.readyState==="complete" && document.body.dataset.screen==="home" && !!__dn.cine.clip').catch(() => 0), 60000, 'الرئيسية بالتسجيل'); await sleep(1200);
  const its = await ev(`(async()=>{const {pick}=await import('/js/cine/clip.js'),k=__dn.cine.clip,c=document.createElement('canvas');c.width=1280;c.height=720;const x=c.getContext('2d'),n=document.createElement('canvas');n.width=320;n.height=180;const nx=n.getContext('2d'),im=nx.createImageData(320,180);x.imageSmoothingEnabled=false;
    const paint=()=>{for(let i=0;i<im.data.length;i+=65536)crypto.getRandomValues(im.data.subarray(i,i+65536));nx.putImageData(im,0,0);x.drawImage(n,0,0,1280,720)};paint();
    const r=new MediaRecorder(c.captureStream(30),{mimeType:pick(),videoBitsPerSecond:12e6}),parts=[];r.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};const t=setInterval(paint,40);r.start(1000);await new Promise(a=>setTimeout(a,4000));await new Promise(a=>{r.onstop=a;r.stop()});clearInterval(t);
    k.keep({kind:'clip',blob:new Blob(parts,{type:r.mimeType}),dur:4});k.keep({kind:'photo',blob:await new Promise(a=>c.toBlob(a,'image/jpeg',.92)),dur:0});
    return k.items.map(i=>({name:i.name,size:i.blob.size,type:i.blob.type,kind:i.kind}))})()`);
  ok('كليب وصورة في «لقطاتك» (clip.keep)', its.length === 2 && its[0].size > 3 << 19, its);
  await ev(`(()=>{document.body.dataset.screen='done';__dn.cine.clip.ui.shelf(__dn.cine.clip.items);[...document.querySelectorAll('#clips li')].forEach((li,n)=>li.querySelectorAll('button').forEach(b=>{if(b.textContent==='احفظ في الصور')b.id='sv'+n}));return 1})()`); await sleep(800);
  const btns = await ev(`[...document.querySelectorAll('#clips li')].map(li=>[...li.querySelectorAll('button')].map(b=>b.textContent))`); shot('13-clips');
  ok('في التطبيق: «احفظ في الصور» على كل لقطة، و«نزّل» (مالوش مكان في الـWebView) اتشال', btns.length === its.length && btns.every(b => b.length === 1 && b[0] === 'احفظ في الصور'), btns);
  for (let n = 0; n < its.length; n++) { await tap('#sv' + n); await until(() => ev(`!['احفظ في الصور','بنحفظ...'].includes(document.getElementById('sv${n}').textContent)`), 60000, 'الحفظ ' + n); }
  const said = await ev(`[...document.querySelectorAll('#clips button[id^=sv]')].map(b=>b.textContent)`); ok('الزرار قال «في الصور»', said.every(t => t === 'في الصور'), said); shot('14-saved');
  const media = ['images', 'video'].map(k => sh(`content query --uri content://media/external/${k}/media --projection _id:_display_name:_size:mime_type:relative_path`).split('\n').map(l => l.trim()).filter(l => l.startsWith('Row')).map(l => ({ k, l }))).flat();
  for (const it of its) {
    const r = media.find(m => m.l.includes('_display_name=' + it.name + ',')), id = /_id=(\d+)/.exec(r?.l || '')?.[1], head = id ? sh(`content read --uri content://media/external/${r.k}/media/${id} | head -c 4 | od -An -tx1`).trim() : '';
    ok(`في الصور: ${it.kind === 'photo' ? 'الصورة' : 'الكليب'} بنفس الاسم والحجم، في «ضرب نار»`, r && r.l.includes(`_size=${it.size},`) && r.l.includes('ضرب نار') && (it.kind === 'photo' ? /^ff d8 ff/.test(head) : /^(1a 45 df a3|00 00 00)/.test(head)), (r?.l || 'مش موجود') + ' | ' + head);
  }
  await ev(`location.href='/?debug'`).catch(() => { }); await until(() => ev('!!window.__dn && document.readyState==="complete" && document.body.dataset.screen==="home"').catch(() => 0), 60000, 'الرئيسية'); await sleep(1000);
  await menu(); await tapTo('#go-lab', 'document.body.dataset.screen!=="home" || document.getElementById("load").classList.contains("on")', 8000, 'زرار اختبار الكشف'); await until(() => ev('document.body.dataset.screen==="hud" && __dn.S.mode==="lab" && !!__dn.eye.info'), 120000, 'الكشف'); await until(() => ev('__dn.eye.at>0'), 30000, 'أول نتيجة كشف'); await sleep(2500);
  const again = ui(); ok('إذن الكاميرا ماتسألش تاني', !/permission_allow/.test(again));
  if (process.env.CAM) { const seen = await until(() => ev('__dn.eye.people.length'), 15000, 'شخص في الكاميرا').catch(() => 0); ok('الكشف شاف العروسة من الكاميرا نفسها', seen > 0, seen + ' شخص'); }
  const info = await ev('__dn.eye.info'); ok('الكشف شغّال جوه الـWebView', info.ok, info); ok('زمن كشف الكاميرا على الـemulator (مش مقياس لموبايل)', true, await ev('Math.round(__dn.eye.ms)+"ms"')); shot('6-lab');
  ok('كارت الشاشة', true, await ev(`(()=>{const g=document.createElement('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)})()`));
  await tap('#pause'); await sleep(400); await tap('#quit'); await sleep(800); ok('الشاشة ترجع تطفي عادي بعد اللعب', (await ev('Capacitor.Plugins.KeepAwake.isKeptAwake()')).isKeptAwake === false);

  // ---------- معامل القياس من الإعدادات (التطبيق بس)، ومعمل المكان (space.html، إضافة darb-space) ----------
  // ARCore على الـemulator محتاج x86 (Google مابتدعمش arm64-v8a)، والـAVD بتاعنا arm64 من غير Play Store. فالمتوقع هنا: «مش مدعوم» من غير ما حاجة تقع
  const home = () => until(() => ev('location.pathname==="/" && document.readyState==="complete" && document.body.dataset.screen==="home"').catch(() => 0), 60000, 'الرئيسية'); // «رجوع للعبة» بيفتح ./ من غير ?debug
  await menu(); const labs = await ev(`[...document.querySelectorAll('#st-labs a')].map(a=>a.getAttribute('href')+' '+a.textContent)`); shot('15-labs');
  ok('سطر «معامل القياس» في إعدادات التطبيق بـ3 روابط', labs.join() === 'torch.html الكشّاف,steps.html الخطوات,space.html المكان', labs);
  for (const pg of ['torch.html', 'steps.html']) {
    if (await ev('document.getElementById("settings").hidden')) await menu();
    await tap(`#st-labs a[href="${pg}"]`); await until(() => ev(`location.pathname==="/${pg}" && document.readyState==="complete" && !document.getElementById('back').hidden`).catch(() => 0), 20000, pg);
    await tap('#back'); await home(); await sleep(600); ok(`${pg}: «رجوع للعبة» بيرجع الرئيسية`, true);
  }
  if (await ev('!!Capacitor.Plugins.DarbSpace')) {
    const arc = sh('pm list packages com.google.ar.core').trim(); ok('إضافة darb-space موجودة', true, `ARCore على الجهاز: ${arc || 'مش متسطّب'}، ${sh('getprop ro.product.cpu.abi').trim()}`);
    await menu(); await tap('#st-labs a[href="space.html"]'); await until(() => ev('location.pathname==="/space.html" && document.readyState==="complete" && !!window.__space').catch(() => 0), 30000, 'space.html');
    const sp = await until(() => ev('window.__space.S.sup'), 20000, 'check من الإضافة').catch(() => null); await sleep(500); shot('16-space');
    const seen = await ev(`({run:!document.getElementById('run').hidden,sup:!document.getElementById('sup').hidden,say:document.getElementById('sup-say').textContent,legal:!document.getElementById('legal').hidden,web:!document.getElementById('web').hidden,old:!document.getElementById('old').hidden,back:!document.getElementById('back').hidden})`);
    ok('معمل المكان: الإضافة ردّت بحالة ARCore', sp && typeof sp.ok === 'boolean' && sp.platform === 'android', sp);
    ok('معمل المكان: الصفحة بتقول الحالة بالعربي ومفيش «في التطبيق بس»', seen.sup && !seen.web && !seen.old && seen.say.length > 10 && seen.legal && seen.back && seen.run === !!sp?.ok, seen);
    if (sp && !sp.ok) {
      const st = await ev(`Capacitor.Plugins.DarbSpace.start({marker:'',width:.18}).then(r=>({ok:true,r}),e=>({ok:false,code:e.code,msg:String(e.message||e).slice(0,160)}))`);
      ok('معمل المكان: start على موبايل مالوش ARCore بيرفض بسبب، والتطبيق شغّال', !st.ok && !!st.code && !!sh(`pidof ${PKG}`).trim(), st);
      const mk = await ev(`Capacitor.Plugins.DarbSpace.mark().then(()=>'ok',e=>e.code)`), sp2 = await ev(`Capacitor.Plugins.DarbSpace.stop().then(()=>'ok',e=>e.code)`); ok('معمل المكان: mark من غير جلسة بترفض، وstop بيعدّي', mk === 'IDLE' && sp2 === 'ok', { mk, stop: sp2 });
    }
    await tap('#back'); await home(); await sleep(800); ok('space.html: «رجوع للعبة» بيرجع الرئيسية، واللعبة شغّالة', true);
  } else ok('إضافة darb-space موجودة', false, 'الـAPK من غير darb-space');
  await ev(`location.href='/?debug'`).catch(() => { }); await until(() => ev('!!window.__dn && document.readyState==="complete" && document.body.dataset.screen==="home"').catch(() => 0), 60000, 'الرئيسية'); await sleep(800);

  // ---------- النت: لحد هنا ماينفعش أي طلب يطلع برّه ----------
  // android-webview-video-poster عنوان داخلي في WebView لصورة الفيديو الفاضية، مش نت
  // flags.json من الرابط المنشور هو الطلب الوحيد المسموح (بيانات بس، APP.md 5.2)
  const out = u => !/^(https:\/\/localhost\/|data:|blob:|android-webview-video-poster:|https:\/\/lamogaaa-ship-it\.github\.io\/darb-nar\/flags\.json$)/.test(u); const ext = [...new Set(reqs.filter(out))];
  ok('مفيش أي طلب برّه التطبيق (رئيسية، تدريب، كشف)', !ext.length, ext.length ? ext : `${reqs.length} طلب، كلهم localhost`);
  ok('الموديل والـwasm من جوه التطبيق', ['.wasm', 'pose_landmarker_lite.task'].every(s => reqs.some(u => u.startsWith('https://localhost/') && u.includes(s))));

  // ---------- الروابط ----------
  await menu(); await tap('#go-credits'); await sleep(800); shot('7-credits');
  ok('شاشة الشكر في تطبيق أندرويد: إفصاح ARCore', await ev(`document.getElementById('crlist').textContent.includes('This application runs on Google Play Services for AR (ARCore), which is provided by Google and governed by the Google Privacy Policy.')`));
  await tap('#crlist a'); await sleep(3500); const t1 = top(); ok('رابط الشكر بيفتح برّه التطبيق', t1 && !t1.startsWith(PKG), t1); ok('التطبيق فضل مكانه', await ev('location.origin') === 'https://localhost');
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
        const both = await until(async () => await ev('document.querySelectorAll("#plist li").length===2') && await w.evaluate(() => document.querySelectorAll('#plist li').length === 2), 90000, 'الاتنين في الغرفة').catch(() => false);
        ok('لاعب من الرابط دخل غرفة التطبيق', both, await ev('[...document.querySelectorAll("#plist .nm")].map(e=>e.textContent).join(" + ")')); shot('12-crossplay');
      } finally { await b.close(); }
    }
    ok('اللي طلع على النت في الغرفة', true, [...new Set(reqs.filter(out).map(u => { try { return new URL(u).host; } catch { return u.slice(0, 60); } }))].join(', '));
  }
  // ---------- زرار الرجوع (input keyevent 4 = BACK الحقيقي من النظام): platform.onBack ← back() في js/ui/back.js ----------
  {
    const BK = async () => { sh('input keyevent 4'); await sleep(900); }, scr = () => ev('document.body.dataset.screen').catch(() => '?');
    sh(`am start -n ${PKG}/.MainActivity`); await sleep(1500);
    for (let i = 0; i < 6 && await scr() !== 'home'; i++) await BK();   // أي شاشة فاتحة بترجع للرئيسية بالرجوع
    ok('الرجوع من أي شاشة بيوصّل للرئيسية (ومايخرجش من التطبيق)', await scr() === 'home' && top().startsWith(PKG), [await scr(), top()]);
    await tapTo('#go-set', '!document.getElementById("settings").hidden', 8000, 'الإعدادات'); await BK();
    ok('الرجوع بيقفل الإعدادات (مابيخرجش)', await ev('document.getElementById("settings").hidden') && await scr() === 'home' && top().startsWith(PKG), top());
    await tap('#go-solo'); await until(() => ev('document.body.dataset.screen==="hud" && document.body.dataset.mode==="solo"'), 60000, 'التدريب للرجوع'); await sleep(1500);
    await BK(); const t1 = await ev('(()=>{const e=document.getElementById("sheet");return !e.hidden&&document.getElementById("sh-t").textContent})()'); shot('13-back-sheet');
    ok('الرجوع في التدريب بيفتح «تخرج من التدريب؟»', /تخرج من/.test(t1), t1);
    await BK(); ok('الرجوع تاني بيقفل الورقة ويكمّل التدريب', await ev('document.getElementById("sheet").hidden') && await scr() === 'hud', await scr());
    await BK(); await tap('#quit'); await until(() => ev('document.body.dataset.screen==="home"'), 10000, 'الرئيسية بعد الخروج');
    await sleep(1500); await BK(); await sleep(700);
    const t = top(); ok('الرجوع في الرئيسية بيصغّر التطبيق من أول ضغطة (مابيعملش «ولا حاجة»)', !t.startsWith(PKG) && !!sh(`pidof ${PKG}`).trim(), t); shot('13-back-home');
    sh(`am start -n ${PKG}/.MainActivity`); await sleep(1500);
  }
  // ---------- رفض الكاميرا مرتين (بالعربي) ----------
  sh(`pm revoke ${PKG} android.permission.CAMERA; pm clear-permission-flags ${PKG} android.permission.CAMERA user-set user-fixed; cmd locale set-app-locales ${PKG} --locales ar`); sh(`am force-stop ${PKG}`); sh(`am start -W -n ${PKG}/.MainActivity`); await attach(); await until(() => ev('document.readyState==="complete"'), 30000, 'فتح بعد السحب'); await sleep(2000);
  // رفض الكاميرا مرتين. اللعبة (js/ui/prime.js) بتعرض شاشة «ليه الكاميرا؟» قبل سؤال النظام، وبعد الرفض شاشتها هي «الكاميرا مقفولة» (جرّب تاني / رجوع). زرار «افتح الإعدادات» القديم اتشال من الواجهة
  for (const n of [1, 2]) {
    await menu(); await tap('#go-lab');
    if (await until(() => ev('document.body.dataset.screen==="prime"'), 5000, 'شاشة ليه الكاميرا').then(() => 1, () => 0)) await tap('#pr-go');
    const x = await until(() => { const u = ui(); return /permission_deny/.test(u) && u; }, 15000, 'سؤال الكاميرا ' + n); press(x, /permission_deny(_and_dont_ask_again)?_button/); await sleep(2500);
    await until(() => ev('document.body.dataset.screen==="prime" && document.getElementById("prime").dataset.k==="denied"'), 10000, 'شاشة الكاميرا مقفولة بعد الرفض ' + n); shot('11-denied-' + n);
    if (n === 1) { await tap('#pr-alt'); await until(() => ev('document.body.dataset.screen==="home"'), 8000, 'رجوع للرئيسية بعد الرفض'); }
  }
  const dl = await ev(`document.getElementById('pr-t').textContent + ' | ' + document.getElementById('pr-go').textContent`).catch(() => ''); ok('بعد رفضين: شاشة «الكاميرا مقفولة» بالعربي وزرار «جرّب تاني»', /الكاميرا مقفولة/.test(dl) && /جرّب تاني/.test(dl), dl);
  ok('لمسات ضاعت واتعادت', !lost, lost); ok('مفيش errors في الصفحة', !errs.length, errs.slice(0, 5)); const crash = adb('logcat', '-d', '-b', 'crash'); ok('مفيش crash', !crash.includes(PKG), crash.slice(0, 400));
} catch (e) { ok('التجربة وقفت', false, e.message); shot('error'); } finally {
  writeFileSync(join(OUT, 'result.json'), JSON.stringify({ res, logs, errs, hosts: [...new Set(reqs.map(u => u.split('/').slice(0, 3).join('/')))] }, null, 2)); writeFileSync(join(OUT, 'logcat.txt'), adb('logcat', '-d')); await close();
}
console.log(`\n${res.length - fails} من ${res.length} نجحوا. اللقطات في ${OUT}`); process.exit(fails ? 1 : 0);
