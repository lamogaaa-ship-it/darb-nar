// مساعد تشغيل tools/serve.py للاختبارات: يقع برسالة واضحة لو السيرفر مات عند الـbind
// (Address already in use) أو لو اللي بيسمع على البورت مش الـchild بتاعنا (سيرفر worktree تاني)،
// بدل ما الاختبار يكمّل ويقيس كود غلط. الاستعمال: const srv = await startServer(root, port); ... srv.kill()
import { spawn, execFileSync } from 'node:child_process';

export async function startServer(root, port, { script = 'tools/serve.py', cmd = 'python3', tries = 60 } = {}) {
  const child = spawn(cmd, [script, String(port)], { cwd: root, stdio: 'ignore' });
  let exited = null; child.on('exit', c => { exited = c ?? 'signal'; });
  const url = `http://127.0.0.1:${port}`;
  const fail = m => { try { child.kill(); } catch { } throw new Error(`serverguard: ${m} (بورت ${port})`); };
  let ok = false;
  for (let i = 0; i < tries && !ok; i++) {
    if (exited !== null) fail(`serve.py خرج (${exited}) قبل أول طلب، غالبًا البورت مشغول`);
    try { ok = (await fetch(url + '/index.html')).ok; } catch { await new Promise(r => setTimeout(r, 150)); }
  }
  if (!ok) fail('السيرفر ماردّش');
  if (exited !== null) fail(`serve.py خرج (${exited}) والرد جه من سيرفر تاني`);
  let pids = null;
  try { pids = execFileSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split(/\s+/).filter(Boolean).map(Number); } catch (e) { if (e.status !== 1) pids = null; else pids = []; }
  if (pids && !pids.includes(child.pid)) fail(`اللي بيسمع على البورت PID ${pids.join(',') || 'مفيش'} مش الـchild بتاعنا (${child.pid}): سيرفر تاني واخد البورت`);
  return Object.assign(child, { url });
}
