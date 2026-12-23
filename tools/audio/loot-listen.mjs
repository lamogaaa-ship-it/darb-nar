// ملف سماع لأصوات صندوق اللوت: كل صوت في سياق أوفلاين (من غير سماعات)، ورا بعض بينهم نص ثانية سكوت، في wav واحد.
// node tools/audio/loot-listen.mjs [url] [out.wav]     (من غير url بيشغّل python3 tools/serve.py على 8442 ويقفله بالـPID)
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open } from '../../tests/lib.mjs';
const root = join(dirname(fileURLToPath(import.meta.url)), '../..'), out = process.argv[3] || 'loot-all.wav';
let srv = null, url = process.argv[2]?.replace(/\/$/, '');
if (!url) { srv = spawn('python3', ['tools/serve.py', '8442'], { cwd: root, stdio: 'ignore' }); url = 'http://127.0.0.1:8442'; for (let i = 0; i < 40; i++) { try { if ((await fetch(url + '/tests/audio-blank.html')).ok) break; } catch { } await new Promise(r => setTimeout(r, 150)); } }
const { b, c } = await open('chromium'), p = await c.newPage();
try {
  await p.goto(url + '/tests/audio-blank.html');
  const parts = await p.evaluate(async () => {
    const OAC = window.OfflineAudioContext, SR = 44100, items = [];
    const T = ['common', 'rare', 'epic'], add = (name, secs, fn) => items.push({ name, secs, fn });
    for (const t of T) add('beacon ' + t, 1.8, L => L.beacon(t, { dist: 6 }));
    add('beacon epic بعيد يمين 90م', 2, L => L.beacon('epic', { dist: 90, pan: .9 }));
    add('thrust', 2.4, L => L.thrust(true));
    for (const t of T) add('land ' + t, 1.2, L => L.land(t));
    add('near', 1, L => L.near());
    add('open 0 لـ1', 2.6, (L, ctx) => { L.open(.03); for (let i = 1; i <= 14; i++) ctx.suspend(i * .15).then(() => { L.open(i / 14); ctx.resume(); }); });
    for (const t of T) add('take ' + t, t === 'epic' ? 2.6 : 1.4, L => L.take(t));
    add('lost', 1.2, L => L.lost()); add('leave', 2, L => L.leave());
    const res = [];
    for (const it of items) {
      const ctx = new OAC(2, SR * it.secs, SR), m = await import('/js/audio.js?l=' + res.length); m.useContext(ctx); it.fn(m.sfx.loot, ctx);
      const buf = await ctx.startRendering(), L = buf.getChannelData(0), R = buf.getChannelData(1), pcm = new Int16Array(L.length * 2);
      for (let i = 0; i < L.length; i++) { pcm[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; pcm[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
      let s = ''; const u = new Uint8Array(pcm.buffer); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
      res.push({ name: it.name, secs: it.secs, b64: btoa(s) });
    }
    return res;
  });
  const gap = Buffer.alloc(44100 * 2 * 2 / 2), chunks = []; let t = 0; const list = [];
  for (const q of parts) { chunks.push(Buffer.from(q.b64, 'base64'), gap); list.push(`${t.toFixed(1)}s  ${q.name}`); t += q.secs + .5; }
  const data = Buffer.concat(chunks), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(44100 * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, Buffer.concat([h, data]));
  console.log(`${out}  ${(data.length / 176400).toFixed(1)}s  ${(data.length / 1024).toFixed(0)}KB\n` + list.join('\n'));
} finally { await b.close(); if (srv) srv.kill(); }
