// بيتحمّل في CI بس (NODE_OPTIONS=--import): الـrunner لينكس من غير GPU، فأعلام ANGLE بتاعة الماك (--use-angle=metal --enable-gpu) بتتبدّل بـSwiftShader (WebGL برمجي).
// ماحدّش بيعدّل ملفات الاختبارات ولا tests/lib.mjs: التبديل على chromium.launch نفسه
import { pathToFileURL } from 'node:url'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const pw = await import(pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), '../tests/node_modules/playwright/index.mjs')).href);
const bt = pw.chromium, launch = bt.launch.bind(bt);
bt.launch = (o = {}) => launch({ ...o, args: [...(o.args || []).filter(a => !/^--(use-angle|enable-gpu)/.test(a)), '--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
