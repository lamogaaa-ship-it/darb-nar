// مراجعة كود Swift بتاع الإضافات من غير Xcode: swiftc -typecheck على Mac Catalyst (عناوين ARKit وUIKit وPhotos الحقيقية
// من macOS SDK/iOSSupport)، وCapacitor متقلّد من tools/app/swift-stub. ده بيمسك غلط الكتابة والأنواع وأسامي ARKit، ومش بديل لبناء Xcode:
// الربط وSPM وتصاريح iOS والتشغيل نفسه محتاجين Xcode وموبايل.  node tools/app/swift-check.mjs [إضافة...]
import { spawnSync } from 'node:child_process'; import { mkdtempSync, readdirSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), STUB = join(ROOT, 'tools/app/swift-stub');
const SDK = spawnSync('xcrun', ['--show-sdk-path', '--sdk', 'macosx'], { encoding: 'utf8' }).stdout.trim(), IOS = join(SDK, 'System/iOSSupport/System/Library/Frameworks');
const TARGET = ['-target', 'arm64-apple-ios16.0-macabi', '-sdk', SDK, '-Fsystem', IOS, '-swift-version', '5'];
const names = process.argv.slice(2).length ? process.argv.slice(2) : ['darb-space', 'darb-native'], out = mkdtempSync(join(tmpdir(), 'swift-check-')); let bad = 0;
const run = (args, what) => { const r = spawnSync('swiftc', args, { encoding: 'utf8' }); const msg = (r.stderr || '') + (r.stdout || ''); console.log((r.status ? 'FAIL ' : 'OK   ') + what + (msg.trim() ? '\n' + msg.trim() : '')); if (r.status) bad++; return !r.status; };
try {
  if (run([...TARGET, '-parse-as-library', '-emit-module', '-module-name', 'Capacitor', '-emit-module-path', join(out, 'Capacitor.swiftmodule'), join(STUB, 'Capacitor.swift')], 'Capacitor المتقلّد'))
    for (const n of names) { const d = join(ROOT, 'app/plugins', n, 'ios/Sources'), dir = join(d, readdirSync(d)[0]); run([...TARGET, '-typecheck', '-I', out, ...readdirSync(dir).filter(f => f.endsWith('.swift')).map(f => join(dir, f))], n); }
} finally { rmSync(out, { recursive: true, force: true }); }
process.exit(bad ? 1 : 0);
