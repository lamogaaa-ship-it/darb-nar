// الشبكة بـWebRTC حقيقي على نفس الجهاز: 2 و4 و8 صفحات خفيفة (PeerJS + net.js بس، من غير كاميرا ولا رسم)، والأرقام من getStats.
// node tests/netpages.mjs [url]   PORT=بورت PeerServer   N=2,4,8   SECS=15      قياس، فبيتشغّل لوحده: slot.py timing
// الصفحة ملف فاضي من السيرفر مش route.fulfill: Chromium بيمنع المصنوعة من الوصول لـ127.0.0.1.
// مش موبايلات ولا واي فاي: مفيش ضياع ولا تأخير شبكة هنا، فالمفيد هو العدد والحجم الفعلي على السلك وشغل صاحب الغرفة.
process.env.PLAYWRIGHT_BROWSERS_PATH = '0';
const { chromium } = await import('playwright'), { PeerServer } = await import('peer');
const base = process.argv[2] || 'http://127.0.0.1:8080', PORT = +(process.env.PORT || 9198), SECS = +(process.env.SECS || 15), sv = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }), B = await chromium.launch({ channel: 'chromium', args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
let bad = 0; const errs = [], check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
async function load(n) {
  const C = await B.newContext(); const P = [];
  for (let i = 0; i < n; i++) { const p = await C.newPage(); p.setDefaultTimeout(40000); p.on('pageerror', e => errs.push(`${n}/${i}: ${e.message}`)); await p.goto(`${base}/tests/audio-blank.html?ps=127.0.0.1:${PORT}`); await p.addScriptTag({ url: '/vendor/peerjs.min.js' }); await p.evaluate(() => import('/js/net.js').then(m => { window.Room = m.Room; })); P.push(p); }
  const code = await P[0].evaluate(() => { window.room = new Room(() => { }); return room.host('p0'); });
  await Promise.all(P.slice(1).map((p, i) => p.evaluate(([c, i]) => { window.room = new Room(() => { }); return room.join(c, 'p' + (i + 1)); }, [code, i]))); await Promise.all(P.map(p => p.waitForFunction(n => room.list?.length === n, n)));
  // البصمات: كل لاعب بيصوّر الباقي
  await Promise.all(P.map(p => p.evaluate(async () => { const sig = { up: Array(46).fill(.123), mid: Array(46).fill(.456), low: Array(46).fill(.789) }; for (const q of room.list) if (q.id !== room.id) { room.send({ t: 'sig', target: q.id, sig }); await new Promise(f => setTimeout(f, 250)); } })));
  await Promise.all(P.map(p => p.waitForFunction(n => room.list.every(q => Object.keys(q.sigs).length === n - 1), n))); await P[0].evaluate(() => room.send({ t: 'start' })); await Promise.all(P.map(p => p.waitForFunction(() => room.phase === 'play' || room.list.every(q => q.alive)))); await P[0].waitForTimeout(4300);
  await Promise.all(P.map((p, me) => p.evaluate(me => {
    window.ms = []; const sent = new Map(), f = room.on; room.on = m => { const k = m.id + m.dist; if (m.t === 'hp' && m.from === room.id && sent.has(k)) { ms.push(performance.now() - sent.get(k)); sent.delete(k); } f(m); }; let k = 0, fire = 0, foe = null;
    if (room.isHost) { room.goal = 1e9; setInterval(() => { for (const q of Object.values(room.players)) if (q.alive) { q.hp = 100; q.sh = 50; } }, 100); }
    setInterval(() => { const now = performance.now(), L = room.list.filter(q => q.id !== room.id); room.send({ t: 'sway', hd: now / 50 % 360, pt: Math.sin(now / 900) * 20, rl: Math.cos(now / 700) * 9, a: 3.2, s: 1 }); if (now > fire) { fire = now + 2500; foe = L[Math.floor(Math.random() * L.length)].id; } if (fire - now < 1000) return; room.send({ t: 'shot', w: 'kaser', hd: 123.4 });
      if (Math.random() < .55) { const dist = 2 + (k = (k + 1) % 60) / 10; sent.set(foe + dist, now); room.send({ t: 'hit', target: foe, w: 'kaser', zone: 'body', part: 'chest', n: 1, dist, hd: 123.4, last: false, ads: true }); } }, 100);
  }, me))); await P[0].waitForTimeout(1000);
  const stats = () => P[0].evaluate(async () => { const r = { out: 0, in: 0, outB: 0, inB: 0, wireOut: 0, wireIn: 0, buf: 0 }; for (const c of Object.values(room.conns)) { r.buf = Math.max(r.buf, c.dataChannel?.bufferedAmount || 0); for (const s of (await c.peerConnection.getStats()).values()) { if (s.type === 'data-channel') { r.out += s.messagesSent; r.in += s.messagesReceived; r.outB += s.bytesSent; r.inB += s.bytesReceived; } if (s.type === 'transport') { r.wireOut += s.bytesSent; r.wireIn += s.bytesReceived; } } } r.t = performance.now(); return r; });
  const cdp = await C.newCDPSession(P[0]); await cdp.send('Performance.enable'); const task = async () => (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'TaskDuration').value, c0 = await task(), a = await stats(); await P[0].waitForTimeout(SECS * 1000); const z = await stats(), c1 = await task(), s = (z.t - a.t) / 1000, per = k => (z[k] - a[k]) / s, kb = k => +(per(k) / 1024).toFixed(1);
  const L = (await Promise.all(P.slice(1).map(p => p.evaluate(() => ms)))).flat().sort((x, y) => x - y), up = await P[0].evaluate(() => [room.phase, room.list.filter(q => !q.away).length]); await C.close();
  return { n, up, out: +per('out').toFixed(1), outPer: +(per('out') / (n - 1)).toFixed(1), outKB: kb('outB'), wireOut: kb('wireOut'), in: +per('in').toFixed(1), inKB: kb('inB'), wireIn: kb('wireIn'), buf: z.buf, cpu: +((c1 - c0) / s * 1000).toFixed(1), hits: L.length, median: +(L[L.length >> 1] || 0).toFixed(0), p95: +(L[Math.floor(L.length * .95)] || 0).toFixed(0) };
}
try {
  for (const n of (process.env.N || '2,4,8').split(',').map(Number)) { const r = await load(n); console.log(`${n} صفحات: طالع ${r.out}/ث (${r.outPer} لكل لاعب) ${r.outKB} KB/ث، على السلك ${r.wireOut} | داخل ${r.in}/ث ${r.inKB} KB/ث، على السلك ${r.wireIn} | شغل صاحب الغرفة ${r.cpu} مللي/ث | تأكيد الضربة ${r.median}/${r.p95} مللي من ${r.hits}`); check(`${n}: كله متصل والماتش شغّال لآخر القياس`, r.up[0] === 'play' && r.up[1] === n, r.up); check(`${n}: 20 نبضة في الثانية لكل لاعب بالكتير، ومفيش طابور واقف`, r.outPer <= 21 && r.in / (n - 1) <= 21 && r.buf < 32768, [r.outPer, +(r.in / (n - 1)).toFixed(1), r.buf]); check(`${n}: الضربات بتتأكد`, r.hits > 20 && r.p95 < 250, [r.hits, r.p95]); }
} catch (e) { bad++; console.log('FAIL', e.message.split('\n')[0], /netpages\.mjs:\d+:\d+/.exec(e.stack)?.[0]); }
finally { if (errs.length) { bad++; console.log(errs.slice(0, 5)); } await B.close(); sv.close?.(); process.exit(bad ? 1 : 0); }
