// نسخة أندرويد في أمر واحد: مزامنة، بناء، ونقل الملف لـbuilds/ (أو OUT_DIR=فولدر، أو APK=مسار للـdebug).
// node tools/app/android.mjs           ← APK تجربة (debug)
// أي أمر فيهم + --no-attachments يبني من غير ملحقات السلاح (بتدخل افتراضيًا)
// node tools/app/android.mjs release   ← APK وAAB إصدار من غير توقيع نهائي (التوقيع خطوة إسلام: app/RELEASE.md)،
//                                          ونسخة APK موقّعة بمفتاح debug التلقائي للتجربة على المحاكي بس (اسمها فيه TESTONLY)
// بيستخدم الأدوات اللي في .toolchain جوه المشروع لو موجودة، وإلا JAVA_HOME وANDROID_HOME بتوع الجهاز.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, copyFileSync, readFileSync, statSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
// جوه git worktree الأدوات في فولدر المشروع الأصلي
const common = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
const HOME = common ? dirname(common) : ROOT, T = join(HOME, '.toolchain');
const env = { ...process.env, CAP_TELEMETRY_DISABLED: '1' };
if (existsSync(join(T, 'jdk'))) env.JAVA_HOME = join(T, 'jdk/Contents/Home');
if (existsSync(join(T, 'sdk'))) Object.assign(env, { ANDROID_HOME: join(T, 'sdk'), ANDROID_SDK_ROOT: join(T, 'sdk'), ANDROID_USER_HOME: join(T, 'home/android'), GRADLE_USER_HOME: join(T, 'home/gradle') });
if (!env.ANDROID_HOME) { console.error('مفيش Android SDK. الخطوات في APP.md'); process.exit(1); }
if (env.ANDROID_USER_HOME) mkdirSync(env.ANDROID_USER_HOME, { recursive: true });
const run = (cmd, args, cwd) => { const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', env }); if (r.status) process.exit(r.status); };

const release = process.argv[2] === 'release', all = process.argv.slice(release ? 3 : 2), KITFLAGS = ['--with-attachments', '--no-attachments'], extra = all.filter(a => !KITFLAGS.includes(a));
// الملحقات (مناظير وليزر، CuiGames) بتدخل افتراضيًا (قرار إسلام 22 ديسمبر 2026). --no-attachments (أو DN_ATTACHMENTS=0) يبني من غيرها
if (release) { const r = spawnSync(process.execPath, [join(ROOT, 'tests/appfiles.mjs')], { cwd: ROOT, stdio: 'inherit', env: { ...env, REQUIRE_APP_DEPS: '1' } }); if (r.status) { console.error('tests/appfiles.mjs وقع: بُنا الإصدار واقف'); process.exit(1); } }   // فحص ملفات التطبيق (قوالب Capacitor محتاجة app/node_modules) إجباري هنا
run(process.execPath, [join(ROOT, 'tools/app/sync.mjs'), 'android', ...all.filter(a => KITFLAGS.includes(a))], ROOT);
const v = /VERSION\s*=\s*'([\d.]+)'/.exec(readFileSync(join(ROOT, 'js/ui/version.js'), 'utf8'))[1];
const dir = process.env.OUT_DIR ? resolve(process.env.OUT_DIR) : resolve(HOME, 'builds'), AND = join(ROOT, 'app/android');
if (!release) {
  run('./gradlew', ['assembleDebug', '--no-daemon', '--console=plain', ...extra], AND);
  const out = process.env.APK ? resolve(process.env.APK) : join(dir, `darb-nar-${v}-debug.apk`);
  mkdirSync(dirname(out), { recursive: true }); copyFileSync(join(AND, 'app/build/outputs/apk/debug/app-debug.apk'), out);
  console.log(`الـAPK: ${out} (${(statSync(out).size / 1e6).toFixed(1)}MB)`);
} else {
  run('./gradlew', ['assembleRelease', 'bundleRelease', '--no-daemon', '--console=plain', ...extra], AND);
  mkdirSync(dir, { recursive: true });
  const unsigned = join(dir, `darb-nar-${v}-release-UNSIGNED.apk`), aab = join(dir, `darb-nar-${v}-release-UNSIGNED.aab`), test = join(dir, `darb-nar-${v}-release-TESTONLY-debugsigned.apk`);
  copyFileSync(join(AND, 'app/build/outputs/apk/release/app-release-unsigned.apk'), unsigned);
  copyFileSync(join(AND, 'app/build/outputs/bundle/release/app-release.aab'), aab);
  // مفتاح debug بتاع Android SDK التلقائي (مش مفتاح نشر): للتجربة على المحاكي بس. apksigner بيعمل zipalign قبله.
  const bt = join(env.ANDROID_HOME, 'build-tools', readdirSync(join(env.ANDROID_HOME, 'build-tools')).sort().at(-1)), ks = join(env.ANDROID_USER_HOME || join(process.env.HOME, '.android'), 'debug.keystore');
  // مفتاح debug بيتعمل لوحده من Gradle في بناء debug. الأداة دي ماتعملش أي مفتاح: لو مش موجود، بنسيب نسخة التجربة.
  if (!existsSync(ks)) { console.log('مفيش debug.keystore: شغّل بناء debug مرة الأول عشان نسخة المحاكي تتوقّع'); process.exit(0); }
  const aligned = test + '.aligned';
  run(join(bt, 'zipalign'), ['-f', '-p', '4', unsigned, aligned], ROOT);
  run(join(bt, 'apksigner'), ['sign', '--ks', ks, '--ks-pass', 'pass:android', '--key-pass', 'pass:android', '--ks-key-alias', 'androiddebugkey', '--out', test, aligned], ROOT);
  rmSync(aligned, { force: true }); rmSync(test + '.idsig', { force: true });
  for (const f of [unsigned, aab, test]) console.log(`${f} (${(statSync(f).size / 1e6).toFixed(1)}MB)`);
}
