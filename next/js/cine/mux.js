// لصق قطع التسجيل الدوّار في ملف واحد، من غير ما نفك أي فريم أو نعيد ترميزه: بس بنزق الوقت بتاع كل قطعة بعد اللي قبلها، ونكتب المدة.
// كل قطعة ملف كامل من MediaRecorder لوحده (بيبدأ بـkeyframe). اللي بنستخدمه من الشكل اتقاس على Chromium وWebKit (webm وmp4):
//  webm: ‏EBML ← Segment (مقاسه مجهول) ← Info وTracks ← Clusters (ساعات مقاسها مجهول). Timecode الـCluster بالمللي (TimecodeScale = 1ms)، والبلوكات نسبية له.
//  mp4 مقطّع: ‏ftyp وmoov (فيه mvex) ← moof+mdat. مكان البيانات من أول الـmoof (tfhd 0x20000)، والوقت في tfdt بمقياس كل track (mdhd).
// join(قطع، بداية كل قطعة بالمللي من أول واحدة، المدة كلها بالمللي، نوع الملف) ← Blob. لو الشكل مش متوقّع بترمي error، واللي نده يرجع لآخر قطعة لوحدها.
// مدة مكتوبة في الملف: من غيرها <video> بيقول Infinity، وبرامج كتير مابتعرفش تقدّم وتأخّر.

const SEG_IDS = new Set([0x1549A966, 0x1654AE6B, 0x1F43B675, 0x1C53BB6B, 0x114D9B74, 0x1254C367, 0x1043A770, 0x1941A469, 0x1A45DFA3, 0x18538067]);
const INFO = 0x1549A966, TRACKS = 0x1654AE6B, CLUSTER = 0x1F43B675, SEGMENT = 0x18538067, EBML = 0x1A45DFA3, TIMECODE = 0xE7, DURATION = 0x4489, SCALE = 0x2AD7B1;
const bad = w => { throw new Error('mux: ' + w); };

function id(u, p) { const x = u[p], l = x & 0x80 ? 1 : x & 0x40 ? 2 : x & 0x20 ? 3 : x & 0x10 ? 4 : 0; if (!l || p + l > u.length) bad('id'); let v = 0; for (let i = 0; i < l; i++) v = v * 256 + u[p + i]; return [v, l]; }
function size(u, p) { const x = u[p]; let l = 1; while (l <= 8 && !(x & (0x80 >> (l - 1)))) l++; if (l > 8 || p + l > u.length) bad('size'); let v = x & (0xff >> l), all = v === 0xff >> l; for (let i = 1; i < l; i++) { v = v * 256 + u[p + i]; if (u[p + i] !== 0xff) all = false; } return [all ? -1 : v, l]; }
const uint = (u, p, n) => { let v = 0; for (let i = 0; i < n; i++) v = v * 256 + u[p + i]; return v; };
const sz8 = n => { const b = new Uint8Array(8); b[0] = 1; for (let i = 7, v = n; i > 0; i--, v = Math.floor(v / 256)) b[i] = v % 256; return b; }; // مقاس بـ8 بايت: سهل ومابيغيّرش حاجة
const idb = v => { const a = []; while (v) { a.unshift(v % 256); v = Math.floor(v / 256); } return Uint8Array.from(a); };
const el = (i, ...body) => { const n = body.reduce((a, b) => a + b.length, 0); return [idb(i), sz8(n), ...body]; };

// رقم كل track حسب نوعه (1 صورة، 2 صوت). كل MediaRecorder جديد ممكن يرتّبهم بالعكس (اتشاف في Chromium وWebKit، webm وmp4)
function kinds(u, a, b) { const m = {}; for (let p = a; p < b;) { const [i, l] = id(u, p), [s, k] = size(u, p + l), c = p + l + k; if (i === 0xAE) { let n = 0, t = 0; for (let q = c; q < c + s;) { const [j, m2] = id(u, q), [z, w] = size(u, q + m2); if (j === 0xD7) n = uint(u, q + m2 + w, z); if (j === 0x83) t = uint(u, q + m2 + w, z); q += m2 + w + z; } if (n && t) m[n] = t; } p = c + s; } return m; }
// البلوك: أول بايت رقم الـtrack (vint بايت واحد لحد 126)
function track(blk, to) { if (!(blk[0] & 0x80)) bad('track'); blk[0] = 0x80 | to; }
// القطعة: الهيدر والـInfo والـTracks، وكل Cluster (من أول عياله لآخرهم)
function webm(u) {
  let [i, l] = id(u, 0); if (i !== EBML) bad('ebml'); let [s, k] = size(u, l); let p = l + k + s; const head = u.subarray(0, p);
  [i, l] = id(u, p); if (i !== SEGMENT) bad('segment'); [s, k] = size(u, p + l); p += l + k; const end = s < 0 ? u.length : Math.min(u.length, p + s), out = { head, clusters: [] };
  while (p < end) {
    [i, l] = id(u, p); [s, k] = size(u, p + l); const b = p + l + k;
    if (i === CLUSTER) { let e = b; if (s < 0) { while (e < end) { const [j, m] = id(u, e); if (SEG_IDS.has(j)) break; const [t, n] = size(u, e + m); if (t < 0) bad('child'); e += m + n + t; } } else e = Math.min(end, b + s); out.clusters.push([b, e]); p = e; continue; }
    if (s < 0) bad('unknown ' + i.toString(16)); if (i === INFO) out.info = u.subarray(b, b + s); else if (i === TRACKS) { out.tracks = u.subarray(p, b + s); out.kind = kinds(u, b, b + s); } p = b + s;
  }
  if (!out.info || !out.tracks) bad('no tracks'); out.u = u; return out;
}
function joinWebm(us, at, dur) {
  const F = us.map(webm), A = F[0], parts = [A.head, idb(SEGMENT), Uint8Array.of(1, 255, 255, 255, 255, 255, 255, 255)];
  // Info من غير مدة قديمة، والمدة float64 بالمللي (TimecodeScale فيها)
  const info = [], I = A.info; let scale = 1e6; for (let p = 0; p < I.length;) { const [i, l] = id(I, p), [s, k] = size(I, p + l); if (i === SCALE) scale = uint(I, p + l + k, s); if (i !== DURATION) info.push(I.subarray(p, p + l + k + s)); p += l + k + s; }
  const d = new Uint8Array(11), dv = new DataView(d.buffer); d.set([0x44, 0x89, 0x88]); dv.setFloat64(3, dur * 1e6 / scale); info.push(d); parts.push(...el(INFO, ...info), A.tracks);
  const want = Object.fromEntries(Object.entries(A.kind).map(([n, t]) => [t, +n]));
  F.forEach((f, n) => {
    const shift = Math.round(at[n] * 1e6 / scale), u = f.u, to = {}; for (const [k, t] of Object.entries(f.kind)) to[k] = want[t] || bad('kind'); const same = Object.entries(to).every(([a, b]) => +a === b);
    // البلوك نفسه (SimpleBlock، أو Block جوه BlockGroup) بيتنسخ ويتعدّل بس لو الترتيب مختلف
    const blk = (p, l, k, s, i) => { if (same || (i !== 0xA3 && i !== 0xA0)) return u.subarray(p, p + l + k + s); const c = u.slice(p, p + l + k + s), o = l + k; if (i === 0xA3) { track(c.subarray(o), to[c[o] & 0x7f] || bad('track')); return c; } for (let q = o; q < c.length;) { const [j, m] = id(c, q), [z, w] = size(c, q + m); if (j === 0xA1) track(c.subarray(q + m + w), to[c[q + m + w] & 0x7f] || bad('track')); q += m + w + z; } return c; };
    for (const [b, e] of f.clusters) { let tc = null; const kids = []; for (let p = b; p < e;) { const [i, l] = id(u, p), [s, k] = size(u, p + l); if (i === TIMECODE) tc = uint(u, p + l + k, s); else kids.push(blk(p, l, k, s, i)); p += l + k + s; } if (tc === null) bad('timecode'); const t = new Uint8Array(6); t[0] = TIMECODE; t[1] = 0x84; new DataView(t.buffer).setUint32(2, tc + shift); parts.push(...el(CLUSTER, t, ...kids)); }
  });
  return parts;
}

// ---------- mp4 ----------
const box = (u, p) => { const v = new DataView(u.buffer, u.byteOffset + p); let s = v.getUint32(0), h = 8; if (s === 1) { s = Number(v.getBigUint64(8)); h = 16; } else if (s === 0) s = u.length - p; if (s < h || p + s > u.length) bad('box'); return { t: String.fromCharCode(u[p + 4], u[p + 5], u[p + 6], u[p + 7]), s, h }; };
const kids = (u, a, b, f) => { for (let p = a; p < b;) { const x = box(u, p); f(x.t, p, x); p += x.s; } };
function mp4(u) {
  const o = { frags: [], scale: {}, kind: {} }; kids(u, 0, u.length, (t, p, x) => { if (t === 'ftyp') o.ftyp = u.subarray(p, p + x.s); else if (t === 'moov') o.moov = [p, x]; else if (t === 'moof') o.frags.push([p, p + x.s]); else if (t === 'mdat' && o.frags.length) o.frags.at(-1)[1] = p + x.s; });
  if (!o.ftyp || !o.moov) bad('moov'); const [mp, mx] = o.moov;
  kids(u, mp + mx.h, mp + mx.s, (t, p, x) => { if (t === 'mvhd') o.mvhd = p; if (t !== 'trak') return; let tid = 0, ts = 0, h = ''; kids(u, p + x.h, p + x.s, (t2, p2, x2) => { const v = new DataView(u.buffer, u.byteOffset + p2); if (t2 === 'tkhd') tid = v.getUint32(8 + 4 + (u[p2 + 8] ? 16 : 8)); if (t2 === 'mdia') kids(u, p2 + x2.h, p2 + x2.s, (t3, p3) => { if (t3 === 'mdhd') ts = new DataView(u.buffer, u.byteOffset + p3).getUint32(8 + 4 + (u[p3 + 8] ? 16 : 8)); if (t3 === 'hdlr') h = String.fromCharCode(...u.subarray(p3 + 16, p3 + 20)); }); }); if (tid && ts) { o.scale[tid] = ts; o.kind[tid] = h; } });
  if (o.mvhd == null || !o.frags.length) bad('frags'); o.u = u; return o;
}
function joinMp4(us, at, dur) {
  const F = us.map(mp4), A = F[0], u0 = A.u, [mp, mx] = A.moov;
  // moov: المدة في mvhd، وmehd جوه mvex (بنزوّدها لو مش موجودة، وmoov بيكبر بيها)
  const moov = u0.slice(mp, mp + mx.s), mv = new DataView(moov.buffer), hp = A.mvhd - mp, v1 = moov[hp + 8], ms = mv.getUint32(hp + 8 + 4 + (v1 ? 16 : 8)), md = Math.round(dur / 1000 * ms);
  if (v1) mv.setBigUint64(hp + 8 + 4 + 16 + 4, BigInt(md)); else mv.setUint32(hp + 8 + 4 + 8 + 4, md);
  let out = moov, ex = null; kids(moov, mx.h, moov.length, (t, p, x) => { if (t === 'mvex') ex = [p, x]; });
  if (ex) {
    let he = null; kids(moov, ex[0] + ex[1].h, ex[0] + ex[1].s, (t, p) => { if (t === 'mehd') he = p; });
    if (he != null) { if (moov[he + 8]) mv.setBigUint64(he + 12, BigInt(md)); else mv.setUint32(he + 12, md); }
    else if (mx.h === 8 && ex[1].h === 8) { const m = new Uint8Array(16), d = new DataView(m.buffer); d.setUint32(0, 16); m.set([109, 101, 104, 100], 4); d.setUint32(12, md); const at2 = ex[0] + 8; out = new Uint8Array(moov.length + 16); out.set(moov.subarray(0, at2)); out.set(m, at2); out.set(moov.subarray(at2), at2 + 16); const o = new DataView(out.buffer); o.setUint32(0, moov.length + 16); o.setUint32(ex[0], ex[1].s + 16); }
  }
  const parts = [A.ftyp, out], want = {}; let seq = 0; for (const [k, h] of Object.entries(A.kind)) want[h] = +k;
  F.forEach((f, n) => {
    const u = f.u, to = {}; for (const [k, h] of Object.entries(f.kind)) { to[k] = want[h] || bad('kind'); if (f.scale[k] !== A.scale[to[k]]) bad('scale'); }
    for (const [a, b] of f.frags) {
      const fr = u.slice(a, b), v = new DataView(fr.buffer), mf = box(fr, 0);
      kids(fr, mf.h, mf.s, (t, p, x) => {
        if (t === 'mfhd') v.setUint32(p + 12, ++seq);
        if (t !== 'traf') return; let tid = 0, got = false;
        kids(fr, p + x.h, p + x.s, (t2, p2) => {
          if (t2 === 'tfhd') { if (v.getUint32(p2 + 8) & 1) bad('base offset'); tid = v.getUint32(p2 + 12); v.setUint32(p2 + 12, to[tid] || bad('track')); }
          if (t2 === 'tfdt') { const ts = f.scale[tid] || bad('scale'), add = Math.round(at[n] / 1000 * ts); got = true; if (fr[p2 + 8]) v.setBigUint64(p2 + 12, v.getBigUint64(p2 + 12) + BigInt(add)); else { const x0 = v.getUint32(p2 + 12) + add; if (x0 > 0xffffffff) bad('tfdt'); v.setUint32(p2 + 12, x0); } }
        });
        if (!got) bad('no tfdt');
      });
      parts.push(fr);
    }
  });
  return parts;
}

// أنواع التراكات في ملف واحد: ['video', 'audio'] (للاختبار ولأي حد عايز يتأكد إن فيه صوت)
export function tracks(u, type) { const T = { 1: 'video', 2: 'audio', vide: 'video', soun: 'audio' }; return Object.values((/mp4/.test(type) ? mp4(u) : webm(u)).kind).map(k => T[k] || String(k)).sort().reverse(); }

// us: Uint8Array لكل قطعة
export function join(us, at, dur, type) { return new Blob(/mp4/.test(type) ? joinMp4(us, at, dur) : joinWebm(us, at, dur), { type: type.split(';')[0] }); }
