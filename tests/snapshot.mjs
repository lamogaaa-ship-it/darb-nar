// tools/app/snapshot.mjs على مستودع صغير مصنوع في فولدر مؤقت: node tests/snapshot.mjs
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { snapshot } from '../tools/app/snapshot.mjs';
let bad = 0, total = 0; const check = (n, ok, v) => { total++; if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const mk = v => { const r = mkdtempSync(join(tmpdir(), 'snap-')); for (const d of ['js/ui', 'css', 'assets/models', 'vendor', 'licenses']) mkdirSync(join(r, d), { recursive: true });
  writeFileSync(join(r, 'js/ui/version.js'), `export const VERSION = '${v}';\n`); writeFileSync(join(r, 'index.html'), '<html>' + v); writeFileSync(join(r, 'css/a.css'), 'a{}'); writeFileSync(join(r, 'assets/models/m.glb'), Buffer.alloc(1000)); writeFileSync(join(r, 'assets/NOTES.md'), 'x'); writeFileSync(join(r, 'assets/.DS_Store'), 'x'); writeFileSync(join(r, 'README.md'), 'x'); writeFileSync(join(r, 'flags.json'), '{}'); return r; };
const set = (r, v) => writeFileSync(join(r, 'js/ui/version.js'), `export const VERSION = '${v}';\n`);
const root = mk('0.9.1');
{ const r = await snapshot({ root, dry: true }); check('dry: بيحسب ومابيكتبش', r.version === '0.9.1' && r.bytes > 1000 && !existsSync(join(root, 'v'))); }
{ const r = await snapshot({ root }); check('بينسخ v/0.9.1 فيه index وcss والموديل', existsSync(join(root, 'v/0.9.1/index.html')) && existsSync(join(root, 'v/0.9.1/css/a.css')) && existsSync(join(root, 'v/0.9.1/assets/models/m.glb')) && readFileSync(join(root, 'v/0.9.1/index.html'), 'utf8') === '<html>0.9.1', r.log); }
check('من غير .md ولا ملفات مخفية ولا حاجات برّه القايمة (README وflags.json)', !existsSync(join(root, 'v/0.9.1/assets/NOTES.md')) && !existsSync(join(root, 'v/0.9.1/assets/.DS_Store')) && !existsSync(join(root, 'v/0.9.1/README.md')) && !existsSync(join(root, 'v/0.9.1/flags.json')));
check('مابينسخش v/ جوه نفسه', !existsSync(join(root, 'v/0.9.1/v')));
{ let e; try { await snapshot({ root }); } catch (x) { e = x.message; } check('نسخة موجودة: بيرفض (المنشورة مابتتغيّرش)', /موجودة/.test(e || ''), e); }
{ writeFileSync(join(root, 'index.html'), '<html>غيّرت'); await snapshot({ root, force: true }); check('--force بيكتب فوقها', readFileSync(join(root, 'v/0.9.1/index.html'), 'utf8') === '<html>غيّرت'); }
for (const v of ['0.9.2', '0.9.10', '0.10.0', '1.0']) { set(root, v); await snapshot({ root, keep: 3 }); }
{ const have = readdirSync(join(root, 'v')).filter(n => n !== 'index.json').sort(); check('آخر 3 بس (ترتيب أرقام: 0.9.10 بعد 0.9.2): اتمسح 0.9.1 و0.9.2', JSON.stringify(have) === JSON.stringify(['0.10.0', '0.9.10', '1.0']), have); }
{ const j = JSON.parse(readFileSync(join(root, 'v/index.json'), 'utf8')); check('v/index.json: الحالية والقايمة من الأحدث', j.current === '1.0' && j.versions.join() === '1.0,0.10.0,0.9.10', j); }
{ const root2 = mk('0.9.2'); mkdirSync(join(root2, 'v/مهم'), { recursive: true }); writeFileSync(join(root2, 'v/مهم/x'), '1'); mkdirSync(join(root2, 'v/0.1'), { recursive: true }); mkdirSync(join(root2, 'v/0.2'), { recursive: true }); mkdirSync(join(root2, 'v/0.3'), { recursive: true });
  await snapshot({ root: root2, keep: 2 }); check('بيمسح فولدرات أرقام النسخ بس، ومايلمسش غيرها', existsSync(join(root2, 'v/مهم/x')) && !existsSync(join(root2, 'v/0.1')) && !existsSync(join(root2, 'v/0.2')) && existsSync(join(root2, 'v/0.3')) && existsSync(join(root2, 'v/0.9.2'))); }
{ const r3 = mk('x.y'); let e; try { await snapshot({ root: r3 }); } catch (x) { e = x.message; } check('رقم نسخة مش مفهوم: بيرفض', /مش مفهوم/.test(e || ''), e); }
{ const r4 = mk('0.9.2'); const o = await snapshot({ root: r4, version: '0.9.2', keep: 1 }); check('keep=1: النسخة الحالية بتفضل دايمًا', o.kept.join() === '0.9.2'); }
console.log(bad ? `FAIL ${bad} من ${total}` : `OK   ${total}/${total}`); process.exit(bad ? 1 : 0);
