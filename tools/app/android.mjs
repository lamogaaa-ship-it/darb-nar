// نسخة أندرويد للتجربة في أمر واحد: مزامنة، بناء، ونقل الـAPK لـbuilds/.
// بيستخدم الأدوات اللي في .toolchain جوه المشروع لو موجودة، وإلا JAVA_HOME وANDROID_HOME بتوع الجهاز.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, copyFileSync, readFileSync, statSync } from 'node:fs';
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

run(process.execPath, [join(ROOT, 'tools/app/sync.mjs'), 'android'], ROOT);
run('./gradlew', ['assembleDebug', '--no-daemon', '--console=plain', ...process.argv.slice(2)], join(ROOT, 'app/android'));

const v = /VERSION\s*=\s*'([\d.]+)'/.exec(readFileSync(join(ROOT, 'js/ui/version.js'), 'utf8'))[1];
const out = resolve(HOME, 'builds', `darb-nar-${v}-debug.apk`); mkdirSync(dirname(out), { recursive: true });
copyFileSync(join(ROOT, 'app/android/app/build/outputs/apk/debug/app-debug.apk'), out);
console.log(`الـAPK: ${out} (${(statSync(out).size / 1e6).toFixed(1)}MB)`);
