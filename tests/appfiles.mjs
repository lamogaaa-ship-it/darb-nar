// ملفات التطبيق (app/) من غير بناء ولا متصفح: node tests/appfiles.mjs
// أيقونات وشاشة بداية بالمقاسات الصح ومش الافتراضية بتاعة Capacitor، ورقم النسخة من مكان واحد، ومتطلبات Google Play وApple، وInfo.plist عربي وبالعرض.
import { readFileSync, existsSync, mkdtempSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
const R = join(dirname(fileURLToPath(import.meta.url)), '..'), A = p => join(R, 'app', p), rd = p => readFileSync(p, 'utf8');
let bad = 0, total = 0; const check = (n, ok, v) => { total++; if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const png = f => { const b = readFileSync(f); return b.toString('latin1', 1, 4) === 'PNG' ? { w: b.readUInt32BE(16), h: b.readUInt32BE(20), type: b[25], sha: createHash('sha256').update(b).digest('hex') } : null; };

// ---- 1) أيقونات أندرويد ----
const RES = A('android/app/src/main/res'), DENS = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
for (const [d, s] of Object.entries(DENS)) for (const n of ['ic_launcher', 'ic_launcher_round']) { const f = join(RES, `mipmap-${d}/${n}.png`), p = existsSync(f) && png(f); check(`1) ${n} ${d} = ${s}px`, p && p.w === s && p.h === s, p && [p.w, p.h]); }
check('1) أيقونة adaptive (أندرويد 8+) بتشاور على ic_mark بتاعنا والخلفية لون اللعبة', ['ic_launcher', 'ic_launcher_round'].every(n => /ic_mark/.test(rd(join(RES, `mipmap-anydpi-v26/${n}.xml`)))) && /ff5a1f/i.test(rd(join(RES, 'values/ic_launcher_background.xml'))));
check('1) أيقونة الإشعارات/الأحادية موجودة (ic_mark_mono)', existsSync(join(RES, 'drawable/ic_mark_mono.xml')));
check('1) شاشة البداية (Android 12+ SplashScreen) على ic_mark', /windowSplashScreenAnimatedIcon">@drawable\/ic_mark</.test(rd(join(RES, 'values/styles.xml'))));
{ const p = png(A('store/play-icon-512.png')); check('1) أيقونة Play 512×512 PNG بقناة alpha (32-bit with alpha، صفحة Google الرسمية) وأقل من 1024KB', p && p.w === 512 && p.h === 512 && p.type === 6 && readFileSync(A('store/play-icon-512.png')).length < 1024 * 1024, p && [p.w, p.h, p.type]); }

// ---- 2) أيقونات iOS ----
const IC = A('ios/App/App/Assets.xcassets/AppIcon.appiconset'), SP = A('ios/App/App/Assets.xcassets/Splash.imageset');
for (const n of ['AppIcon-512@2x.png', 'AppIcon-dark.png', 'AppIcon-tinted.png']) { const p = png(join(IC, n)); check(`2) ${n}: 1024×1024 من غير alpha (App Store بيرفض الشفاف)`, p && p.w === 1024 && p.h === 1024 && p.type === 2, p && [p.w, p.h, p.type]); }
{ const c = JSON.parse(rd(join(IC, 'Contents.json'))); check('2) Contents.json: عادي وغامق وملوّن', c.images.length === 3 && c.images.every(i => existsSync(join(IC, i.filename))) && c.images.some(i => String(JSON.stringify(i.appearances)).includes('dark')) && c.images.some(i => String(JSON.stringify(i.appearances)).includes('tinted'))); }
for (const f of readdirSync(SP).filter(f => f.endsWith('.png'))) { const p = png(join(SP, f)); check(`2) ${f}: 2732×2732`, p && p.w === 2732 && p.h === 2732, p && [p.w, p.h]); }

// ---- 3) مفيش أيقونة ولا شاشة افتراضية بتاعة Capacitor باقية ----
{ const T = mkdtempSync(join(tmpdir(), 'cap-tpl-')), hashes = new Map(), CA = A('node_modules/@capacitor/cli/assets');
  // app/node_modules مش متسطّب (مثلًا worktree القطار): SKIP مكتوب بدل ما يقع. على جهاز البُنا REQUIRE_APP_DEPS=1 (android.mjs release بيحطه) والغياب هناك وقوع
  if (!existsSync(CA) && !process.env.REQUIRE_APP_DEPS) console.log('SKIP 3) فحص قوالب Capacitor: app/node_modules مش متسطّب هنا (شغّل npm ci في app، أو REQUIRE_APP_DEPS=1 يخليه إجباري)');
  else if (!existsSync(CA)) check('3) (مش متسطّب app/node_modules: شغّل npm ci في app)', false);
  else {
    for (const t of ['android-template', 'ios-spm-template']) { const d = join(T, t); spawnSync('mkdir', ['-p', d]); spawnSync('tar', ['xzf', join(CA, t + '.tar.gz'), '-C', d]); }
    const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
    for (const f of walk(T).filter(f => f.endsWith('.png'))) hashes.set(png(f)?.sha, f);
    const ours = [...walk(RES), ...walk(A('ios/App/App/Assets.xcassets')), A('store/play-icon-512.png')].filter(f => f.endsWith('.png'));
    check(`3) كل صور التطبيق (${ours.length}) مختلفة عن اللي في قوالب Capacitor (${hashes.size} صورة)`, ours.every(f => !hashes.has(png(f).sha)), ours.filter(f => hashes.has(png(f).sha)));
    check('3) مفيش splash.png قديم (drawable-port/land) ولا ic_launcher_foreground افتراضي', !walk(RES).some(f => /splash\.png$|ic_launcher_foreground\.png$/.test(f)));
  } }

// ---- 4) الإصدار ----
{ const v = /VERSION\s*=\s*'([\d.]+)'/.exec(rd(join(R, 'js/ui/version.js')))[1], g = rd(A('android/app/build.gradle'));
  check('4) build.gradle بيقرا version.js بنفسه (مفيش رقم مكتوب بالإيد)', /version\.js/.test(g) && !/versionName "\d/.test(g) && !/versionCode \d/.test(g));
  const [a, b = 0, c = 0] = v.split('.').map(Number); check(`4) النسخة ${v} ← versionCode ${a * 1e4 + b * 100 + c}، ومعادلة Gradle = معادلة sync.mjs`, /vMajor \* 10000 \+ vMinor \* 100 \+ vPatch/.test(g) && /a \* 10000 \+ b \* 100 \+ c/.test(rd(join(R, 'tools/app/sync.mjs'))));
  check('4) 0.9.2 ← 902 و1.2 ← 10200 و0.10.1 ← 1001 (ترتيب أرقام مش نصوص)', [[ '0.9.2', 902], ['1.2', 10200], ['0.10.1', 1001]].every(([s, n]) => { const [x, y = 0, z = 0] = s.split('.').map(Number); return x * 1e4 + y * 100 + z === n; })); }

// ---- 5) متطلبات المنصتين ----
{ const V = rd(A('android/variables.gradle')), min = +/minSdkVersion = (\d+)/.exec(V)[1], tgt = +/targetSdkVersion = (\d+)/.exec(V)[1], cmp = +/compileSdkVersion = (\d+)/.exec(V)[1];
  check('5) targetSdk ≥ 36 (Google Play من 31 أغسطس 2026، المصدر: developer.android.com/google/play/requirements/target-sdk)', tgt >= 36, tgt);
  check('5) compileSdk ≥ targetSdk، وminSdk 26 (أندرويد 8، docs/SUPPORT.md)', cmp >= tgt && min === 26, { min, tgt, cmp }); }
{ const P = rd(A('ios/App/App.xcodeproj/project.pbxproj')), t = [...P.matchAll(/IPHONEOS_DEPLOYMENT_TARGET = ([\d.]+);/g)].map(m => m[1]);
  check('5) iOS deployment target 16.4 في كل الـtargets (Safari 16.4 = importmap)', t.length >= 2 && t.every(x => x === '16.4'), t); }
{ const m = rd(A('android/app/src/main/AndroidManifest.xml')); check('5) أندرويد: بالعرض (sensorLandscape) وإذن الكاميرا بس، ومفيش مايك ولا مكان', /sensorLandscape/.test(m) && /CAMERA/.test(m) && !/RECORD_AUDIO|ACCESS_FINE_LOCATION|READ_EXTERNAL|READ_MEDIA/.test(m)); }

// ---- 6) Info.plist ----
{ const I = rd(A('ios/App/App/Info.plist')), key = k => new RegExp(`<key>${k}</key>\\s*<string>([^<]+)</string>`).exec(I)?.[1], ar = s => !!s && /[\u0600-\u06ff]/.test(s) && s.length > 15;
  check('6) نص إذن الكاميرا عربي ومشروح', ar(key('NSCameraUsageDescription')), key('NSCameraUsageDescription'));
  check('6) نص إذن الحركة عربي ومشروح', ar(key('NSMotionUsageDescription')), key('NSMotionUsageDescription'));
  check('6) نص الشبكة المحلية وإضافة الصور عربي', ar(key('NSLocalNetworkUsageDescription')) && ar(key('NSPhotoLibraryAddUsageDescription')));
  check('6) مفيش أذونات مش مستعملة (مايك، مكان، قراية الصور، جهات اتصال)', !/NSMicrophoneUsageDescription|NSLocation|NSPhotoLibraryUsageDescription|NSContacts|NSBluetooth/.test(I));
  const o = /<key>UISupportedInterfaceOrientations<\/key>\s*<array>([\s\S]*?)<\/array>/.exec(I)?.[1] || ''; check('6) الاتجاه بالعرض بس (iPhone)', /LandscapeRight/.test(o) && /LandscapeLeft/.test(o) && !/Portrait/.test(o), o.match(/Interface\w+/g));
  check('6) ITSAppUsesNonExemptEncryption=false والاسم «ضرب نار»', /<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/.test(I) && key('CFBundleDisplayName') === 'ضرب نار');
  for (const l of ['ar', 'en']) { const f = A(`ios/App/App/${l}.lproj/InfoPlist.strings`); check(`6) ترجمة نصوص الأذونات (${l}.lproj/InfoPlist.strings)`, existsSync(f) && /NSCameraUsageDescription/.test(rd(f))); }
}
{
  // ملفات المفاتيح لازم git يتجاهلها (من الجذر ومن app/android): git check-ignore على أسامي تجريبية
  const ig = f => spawnSync('git', ['check-ignore', '-q', f], { cwd: join(dirname(fileURLToPath(import.meta.url)), '..') }).status === 0;
  for (const f of ['upload.jks', 'x/my.keystore', 'keystore.properties', 'app/android/keystore.properties', 'app/android/app/release.jks', 'cert.p12', 'a.mobileprovision', 'AuthKey_ABC123.p8'])
    check(`gitignore: ${f} متجاهَل`, ig(f));
  check('gitignore: ملف عادي مش متجاهَل (app/android/app/build.gradle)', !ig('app/android/app/build.gradle'));
}
{
  // ملحقات السلاح (CuiGames): بتدخل افتراضيًا (قرار إسلام 22 ديسمبر 2026)، و--no-attachments أو DN_ATTACHMENTS=0 بيبني من غيرها. بنجهّز فولدر خاص تجريبي (DN_PRIVATE) فيه ملف بالعلامة
  const { mkdirSync, writeFileSync, rmSync, mkdtempSync: mk } = await import('node:fs'), R = join(dirname(fileURLToPath(import.meta.url)), '..'), tmp = mk(join(tmpdir(), 'dn-att-')), kit = join(tmp, 'kit'); mkdirSync(kit);
  writeFileSync(join(kit, 'manifest.js'), 'export const KIT = {"items":{"far":{"url": "assets/kit/far.glb"}}};\n'); writeFileSync(join(kit, 'far.glb'), 'glTF ' + (await import('../tools/app/apponly.mjs')).PRIVATE);
  const sync = (args, env = {}) => spawnSync(process.execPath, [join(R, 'tools/app/sync.mjs'), '--no-cap', ...args], { encoding: 'utf8', env: { ...process.env, DN_ATTACHMENTS: '', DN_PRIVATE: tmp, ...env } }), has = () => existsSync(join(R, 'app/www/assets/kit/far.glb'));
  try {
    let r = sync([]); check('ملحقات: الافتراضي بالملحقات', r.status === 0 && has() && /ملحقات التطبيق: 1 ملف/.test(r.stdout), r.stdout.split('\n')[0]);
    r = sync(['--no-attachments']); check('ملحقات: --no-attachments بيبني من غيرها (والـmanifest فاضي)', r.status === 0 && !has() && /KIT = null/.test(readFileSync(join(R, 'app/www/js/viewmodel/manifest-kit.js'), 'utf8')) && /باختيارك/.test(r.stdout));
    r = sync([], { DN_ATTACHMENTS: '0' }); check('ملحقات: DN_ATTACHMENTS=0 بيبني من غيرها', r.status === 0 && !has());
    r = sync([]); check('ملحقات: ورجوع للافتراضي بيرجّعها', has());
    r = sync(['--with-attachments'], { DN_ATTACHMENTS: '0' }); check('ملحقات: DN_ATTACHMENTS=0 بيغلب --with-attachments (مفتاح الاستثناء بيكسب)', !has());
    check('ملحقات: android.mjs بيمرّر المفتاحين لـsync ومايسلّمهمش لـGradle', /KITFLAGS = \['--with-attachments', '--no-attachments'\]/.test(readFileSync(join(R, 'tools/app/android.mjs'), 'utf8')) && /all\.filter\(a => KITFLAGS\.includes\(a\)\)/.test(readFileSync(join(R, 'tools/app/android.mjs'), 'utf8')));
  } finally { rmSync(tmp, { recursive: true, force: true }); spawnSync(process.execPath, [join(R, 'tools/app/sync.mjs'), '--no-cap'], { cwd: R }); }
}
console.log(bad ? `FAIL ${bad} من ${total}` : `OK   ${total}/${total}`); process.exit(bad ? 1 : 0);
