// أسامي الأسلحة: الحقيقية في مكانها، والمستعارة القديمة وأسامي الشركات مش في أي ملف بيوصل للاعب. node tests/names.mjs (من غير متصفح)
import { readFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { WEAPONS, RARE_NAMES } from '../js/weapons.js'; import { FRAG } from '../js/gear.js'; import { RARE } from '../js/rules/slots.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); let bad = 0; const ok = (c, t) => { console.log(c ? 'OK  ' : 'FAIL', t); if (!c) bad++; };
const WANT = { kaser: 'ACR', dabbour: 'SMG', hoga: 'Pump Shotgun', saqr: 'Bolt-Action', gabbar: 'LMG', ladgha: 'XD Mod.2' }, all = { ...Object.fromEntries(WEAPONS.map(w => [w.id, w.name])), ...RARE_NAMES, frag: FRAG.name };
ok(JSON.stringify(WEAPONS.map(w => [w.id, w.name])) === JSON.stringify(Object.entries(WANT)), 'الـid ثابت والاسم حقيقي: ' + WEAPONS.map(w => `${w.id}=${w.name}`).join('، '));
ok(RARE.every(id => RARE_NAMES[id]) && all.sahm === 'M4' && all.zelzal === 'AK-74M' && all.frag === 'M67', 'النادرين والقنبلة: M4 وAK-74M وM67');
const doc = readFileSync(path.join(root, 'docs/NAMES.md'), 'utf8'); ok(Object.entries(all).every(([id, n]) => new RegExp(`^\\| ${id}[^|]*\\| ${n.replace('.', '\\.')} \\|`, 'm').test(doc)), 'كل اسم ليه سطر بمصدره في docs/NAMES.md');
const OLD = /(?<![\u0600-\u06ff])(?:بـ?|و|لـ?|ال)?(?:كاسر|لدغة|صقر|دبّور|هوجة|جبّار|زلزال)(?![\u0600-\u06ff])|«سهم»/, FIRM = /springfield|bushmaster|magpul|remington|\bcolt\b|eotech|kalashnikov|mossberg|izhmash|\bglock\b|\bsig ?sauer\b|heckler/i;
const files = execFileSync('git', ['-C', root, 'ls-files', '--cached', '--others', '--exclude-standard', '--', 'js', 'index.html', 'torch.html', 'steps.html', 'css', 'README.md'], { encoding: 'utf8' }).split('\n').filter(f => /\.(js|html|css|md)$/.test(f));
for (const [re, t] of [[OLD, 'الأسامي المستعارة القديمة'], [FIRM, 'أسامي شركات السلاح']]) { const hit = files.filter(f => re.test(readFileSync(path.join(root, f), 'utf8'))); ok(files.length > 50 && !hit.length, `${t} مش موجودة في ${files.length} ملف ${hit.join(' ')}`); }
console.log(bad ? `${bad} وقع` : 'كله نجح'); process.exit(bad ? 1 : 0);
