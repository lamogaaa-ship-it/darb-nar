// اختبار صغير للمساعد: سيرفر وهمي على بورت، وبعدين startServer على نفس البورت ⇒ لازم يقع. وعلى بورت فاضي ⇒ لازم يمشي.
import http from 'node:http';
import { startServer } from './serverguard.mjs';
const root = new URL('..', import.meta.url).pathname;
let bad = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) bad++; };
const fake = http.createServer((q, s) => s.end('fake')); await new Promise(r => fake.listen(0, '127.0.0.1', r));
const port = fake.address().port;
let err = null; try { (await startServer(root, port)).kill(); } catch (e) { err = e; }
ok(err && /serverguard/.test(err.message), 'بورت مشغول بسيرفر تاني ⇒ وقع: ' + (err && err.message));
fake.close(); await new Promise(r => setTimeout(r, 300));
const p2 = await new Promise(r => { const t = http.createServer(); t.listen(0, '127.0.0.1', () => { const p = t.address().port; t.close(() => r(p)); }); });
let s = null; err = null; try { s = await startServer(root, p2); } catch (e) { err = e; }
ok(!err && s, 'بورت فاضي ⇒ مشي' + (err ? ': ' + err.message : '')); if (s) s.kill();
process.exit(bad ? 1 : 0);
