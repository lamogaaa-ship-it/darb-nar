// «المفاتيح مقفولة = المنشور بالحرف» لنصوص الشيدرز (EYE_SPRINT 3-و، مراجعة e/cam). node بس، من غير متصفح: node tests/camflat.mjs
// كل shader كان موجود في 82a0270 لازم نصه يفضل هو هو (sha256)، والجديد (CAM1T_F: q=1 مع CAM2.crisp) shader لوحده مابيتعملش غير لما المفتاح يتفتح.
import { createHash } from 'node:crypto';
const S = await import(new URL('../js/cine/shaders.js', import.meta.url));
const OLD = { CAM1_F: '4af1bf3cadfe9c9a', CAM2_F: '9d7f10a6ac9c9391', FILM1_F: '0ecffdfe0b0e1225', FULL_V: 'bc8cca7d16cda916', GRADE_F: 'ecbeeb30c3e11db1', PLATE_F: 'ba923b1a74109773', SMALL_F: '6798a5606e027728', TILE_F: '0ee08e424eaeeebe' };
let bad = 0; for (const [k, h] of Object.entries(OLD)) { const got = createHash('sha256').update(S[k] || '').digest('hex').slice(0, 16), ok = got === h; if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', k, ok ? '' : `${got} ≠ ${h}`); }
const ok = typeof S.CAM1T_F === 'string' && S.CAM1T_F.includes('texelFetch') && !S.CAM1_F.includes('texelFetch') && !('CAM1C_F' in S); if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', 'CAM1T_F لوحده (texelFetch)، وCAM1_F زي ما هو، والحدّة (CAM1C_F) اتشالت');
// كود اتبلع في كومنت سطر (// في نص سطر وبعده تعيين أو نداء): حصل مرتين في المسار ده (this.film/this.final اتبلعوا في 6db8338)
import { readFileSync, readdirSync } from 'node:fs';
const dir = new URL('../js/cine/', import.meta.url); for (const f of readdirSync(dir).filter(f => f.endsWith('.js'))) readFileSync(new URL(f, dir), 'utf8').split('\n').forEach((L, i) => {
  const c = L.search(/(^|[^:'"`\\])\/\/ /); if (c < 0) return; const rest = L.slice(c + 3); if (/\bthis\.\w+\s*=\s*[\w(]|;\s*(const|let|if|for|return)\b/.test(rest)) { bad++; console.log('FAIL', `js/cine/${f}:${i + 1} كود بعد //: ${rest.slice(0, 60)}`); } });
// سطر النور: k اللي مالهاش جملة (burnt، '') = '' مش undefined
const { lightOf, sayOf } = await import(new URL('../js/cine/light.js', import.meta.url)); const mk = f => { const d = new Uint8ClampedArray(32 * 18 * 4); for (let p = 0; p < 576; p++) { const v = f(p % 32, p / 32 | 0); d.set([v, v, v, 255], p * 4); } return d; };
const burnt = lightOf(mk((x, y) => (x + y) % 6 === 0 ? 255 : 150)); { const ok = burnt.k === 'burnt' && sayOf(burnt.k) === '' && sayOf('') === '' && sayOf('dark') === 'المكان ضلمة، ولّع نور' && lightOf(mk(() => 30)).k === 'dark'; if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', 'سطر النور: burnt من غير جملة (مش undefined)، وdark = «المكان ضلمة، ولّع نور»'); }
console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
