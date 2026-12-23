// مُشغّل اختبارات CI: node tools/ci-run.mjs <مجموعة> [--only=اسم,اسم]   (القايمة في tests/ci.json)
// بيشغّل tools/serve.py على 8080، وبيشغّل اختبارات المجموعة (على التوازي لو المجموعة طالبة)، وبيطبع جدول، وبيحفظ السجلات واللقطات في ci-out/<مجموعة>
import { spawn } from 'node:child_process';
import { appendFileSync, readFileSync, mkdirSync, createWriteStream, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), cfg = JSON.parse(readFileSync(join(ROOT, 'tests/ci.json'), 'utf8'));
const group = process.argv[2], only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
if (!group || !cfg.groups[group]) { console.error('المجموعات:', Object.keys(cfg.groups).join(' ')); process.exit(2); }
const PORT = process.env.CI_PORT || '8080', URL = `http://127.0.0.1:${PORT}`, OUT = join(ROOT, 'ci-out', group), par = cfg.groups[group].parallel || 1;
rmSync(OUT, { recursive: true, force: true }); mkdirSync(join(OUT, 'shots'), { recursive: true });
const sub = s => s.replaceAll('{URL}', URL).replaceAll('{OUT}', join(OUT, 'shots'));
const all = cfg.tests.filter(t => (group === 'smoke' ? cfg.smoke.includes(t.name) : t.group === group) && (!only.length || only.includes(t.name))), skipped = all.filter(t => t.skip), list = all.filter(t => !t.skip);
const sv = spawn('python3', ['tools/serve.py', PORT], { cwd: ROOT, stdio: 'ignore' });
const up = async () => { for (let i = 0; i < 100; i++) { try { if ((await fetch(URL + '/index.html')).ok) return; } catch { } await new Promise(r => setTimeout(r, 200)); } throw new Error('السيرفر ما قامش'); };
const running = new Set(), procs = new Map(), oom = new Set();
const run = t => new Promise(res => {
  running.add(t.name);
  const t0 = Date.now(), log = createWriteStream(join(OUT, t.name + '.log')), env = { ...process.env, NODE_OPTIONS: `--import ${pathToFileURL(join(ROOT, 'tools/ci-env.mjs')).href} ${process.env.NODE_OPTIONS || ''}`, ...Object.fromEntries(Object.entries(t.env || {}).map(([k, v]) => [k, sub(v)])) };
  const p = spawn('nice', ['-n', '10', ...t.cmd.map(sub)], { cwd: ROOT, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] }); p.stdout.pipe(log, { end: false }); p.stderr.pipe(log, { end: false });
  procs.set(t.name, p); let to = false; const timer = setTimeout(() => { to = true; try { process.kill(-p.pid, 'SIGKILL'); } catch { } }, (t.timeout || 600) * 1000);
  p.on('close', code => { running.delete(t.name); procs.delete(t.name); clearTimeout(timer); log.write(to ? `\nFAIL مهلة ${t.timeout}ث\n` : oom.has(t.name) ? '\nFAIL الرام قربت تخلص (<700MB): الاختبار اتقتل عشان الـrunner مايموتش\n' : ''); log.end(); const r = { name: t.name, code: to ? 124 : oom.has(t.name) ? 137 : code, sec: +((Date.now() - t0) / 1000).toFixed(1), known: t.known && `${t.known}` }; console.log(`${r.code === 0 ? 'OK  ' : t.known ? 'KNOWN' : 'FAIL'} ${t.name} ${r.sec}s`); res(r); });
});
// مراقب ذاكرة: runner لينكس بيتقتل (137) لو الرام خلصت. سطر كل 20 ثانية في ci-out/<مجموعة>/mem.log
const mem = setInterval(() => { try { const m = readFileSync('/proc/meminfo', 'utf8'); const g = k => +(m.match(new RegExp(k + ':\\s+(\\d+)')) || [0, 0])[1] >> 10; console.log(`MEM ${new Date().toISOString().slice(11, 19)} avail=${g('MemAvailable')}MB free=${g('MemFree')}MB running=${[...running].join(',')}`); if (g('MemAvailable') < 700) for (const [n, q] of procs) { oom.add(n); try { process.kill(-q.pid, 'SIGKILL'); } catch { } } } catch { } }, 5000); mem.unref();
await up(); const results = [], q = [...list];
await Promise.all(Array.from({ length: par }, async () => { while (q.length) results.push(await run(q.shift())); }));
sv.kill();
results.sort((a, b) => a.name.localeCompare(b.name));
for (const t of skipped) results.push({ name: t.name, code: 0, sec: 0, skip: t.skip });
const bad = results.filter(r => r.code !== 0 && !r.known), kn = results.filter(r => r.code !== 0 && r.known), tot = results.reduce((s, r) => s + r.sec, 0);
let md = `### ${group}: ${results.length - bad.length - kn.length}/${results.length} نجح، ${tot.toFixed(0)}ث\n\n| اختبار | نتيجة | ث |\n|---|---|---|\n` + results.map(r => `| ${r.name} | ${r.skip ? 'SKIP: ' + r.skip : r.code === 0 ? 'ok' : r.known ? 'known: ' + r.known : 'FAIL ' + r.code} | ${r.sec} |`).join('\n') + '\n';
for (const r of bad) { const l = readFileSync(join(OUT, r.name + '.log'), 'utf8').split('\n').slice(-15).join('\n'); md += `\n<details><summary>${r.name}</summary>\n\n\`\`\`\n${l}\n\`\`\`\n</details>\n`; console.log(`\n--- ${r.name} (آخر 15 سطر) ---\n${l}`); }
console.log('\n' + md); writeFileSync(join(OUT, 'summary.md'), md); writeFileSync(join(OUT, 'results.json'), JSON.stringify(results));
if (process.env.GITHUB_STEP_SUMMARY) { try { (await import('node:fs')).appendFileSync(process.env.GITHUB_STEP_SUMMARY, md); } catch { } }
process.exit(bad.length ? 1 : 0);
