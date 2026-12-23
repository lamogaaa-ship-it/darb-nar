// صورة Google Play المميزة 1024×500 (JPEG، من غير شفافية). متولّدة بالكود من أصول المشروع الموجودة بس:
//   علامة التطبيق (نفس مسارات tools/app/icons.mjs)، وخطوط Lalezar وReadex Pro (OFL، في assets/fonts)، وألوان الأيقونة. مفيش صورة ناس ولا موديل سلاح ولا أصل جديد.
// تشغيل (من جذر المستودع، واحد في المرة والماك عليه حمل):
//   python3 /Users/mac/Projects/darb-nar/.claude/slot.py heavy node app/store/feature-graphic.mjs [فولدر tests] [الناتج]
// الناتج الافتراضي: app/store/feature-graphic-1024x500.jpg. محتاج playwright بتاع tests (tests/node_modules).
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), tests = resolve(process.argv[2] || join(ROOT, 'tests')), OUT = resolve(process.argv[3] || join(ROOT, 'app/store/feature-graphic-1024x500.jpg'));
process.env.PLAYWRIGHT_BROWSERS_PATH = '0';
const { chromium } = createRequire(join(tests, 'package.json'))('playwright');
const FIRE = '#ff5a1f', INK = '#17120e', PALE = '#ffe9cf', R2 = n => +n.toFixed(2);
// العلامة (نسخة من tools/app/icons.mjs: حلقة وأربع علامات وشرارة، على مربع 108)
const spark = (n, a, b) => Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? b : i % 4 ? a * .72 : a, t = i * Math.PI / n - Math.PI / 2; return [R2(54 + r * Math.cos(t)), R2(54 + r * Math.sin(t))]; });
const SPARK = 'M' + spark(8, 12.5, 4.6).map(p => p.join(',')).join('L') + 'Z';
const RING = 'M54,35a19,19 0 1,0 0.01,0Z', TICKS = 'M54,22.5V31.5M54,76.5V85.5M22.5,54H31.5M76.5,54H85.5';
const mark = (ink, hot, sw = 6.4) => `<path d="${RING}" fill="none" stroke="${ink}" stroke-width="${sw}"/><path d="${TICKS}" fill="none" stroke="${ink}" stroke-width="${sw}" stroke-linecap="round"/><path d="${SPARK}" fill="${hot}"/>`;
const font = async f => 'data:font/woff2;base64,' + (await readFile(join(ROOT, 'assets/fonts', f))).toString('base64');
const [lalA, lalL, rdxA, rdxL] = await Promise.all(['lalezar-arabic-400-normal.woff2', 'lalezar-latin-400-normal.woff2', 'readex-pro-arabic-600-normal.woff2', 'readex-pro-latin-600-normal.woff2'].map(font));

const html = `<!DOCTYPE html><meta charset="utf-8"><style>
@font-face{font-family:L;src:url(${lalA}) format('woff2');unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF}
@font-face{font-family:L;src:url(${lalL}) format('woff2');unicode-range:U+0000-00FF}
@font-face{font-family:R;src:url(${rdxA}) format('woff2');unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF}
@font-face{font-family:R;src:url(${rdxL}) format('woff2');unicode-range:U+0000-00FF}
*{margin:0;box-sizing:border-box}
#f{position:relative;width:1024px;height:500px;overflow:hidden;background:radial-gradient(ellipse at 28% 50%,#4a2210 0%,#2a150b 38%,${INK} 78%)}
svg.m{position:absolute;left:44px;top:50px;width:400px;height:400px;filter:drop-shadow(0 0 28px rgba(255,90,31,.55))}
.ring{position:absolute;border:2px solid rgba(255,233,207,.16);border-radius:50%}
.hit{position:absolute;color:${FIRE};font:48px/1 L;text-shadow:0 0 18px rgba(255,90,31,.7)}
h1{position:absolute;right:60px;top:92px;font:150px/1 L;color:${PALE};direction:rtl;letter-spacing:0;text-shadow:0 6px 0 rgba(0,0,0,.35)}
p{position:absolute;right:62px;top:282px;font:600 38px/1.3 R;color:${FIRE};direction:rtl}
.bar{position:absolute;right:62px;top:350px;width:380px;height:6px;background:linear-gradient(270deg,${FIRE},transparent);border-radius:3px}
.sub{position:absolute;right:62px;top:372px;font:600 25px/1.4 R;color:rgba(255,233,207,.78);direction:rtl}
</style><div id="f">
<div class="ring" style="left:-70px;top:-10px;width:520px;height:520px"></div><div class="ring" style="left:-130px;top:-70px;width:640px;height:640px;opacity:.55"></div>
<svg class="m" viewBox="22 22 64 64">${mark(PALE, FIRE, 4.2)}</svg>
<div class="hit" style="left:360px;top:70px;font-size:56px">٢٥</div><div class="hit" style="left:70px;top:395px;font-size:36px;opacity:.7">١٨</div>
<h1>ضرب نار</h1><p>الموبايل سلاحك والكاميرا ساحتك</p><div class="bar"></div><div class="sub">لعبة حرب بالكاميرا مع صحابك</div>
</div>`;

const b = await chromium.launch({ args: ['--mute-audio'] }), p = await b.newPage({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
await p.setContent(html); await p.evaluate(() => document.fonts.ready);
const shot = await p.screenshot({ type: 'jpeg', quality: 94, clip: { x: 0, y: 0, width: 1024, height: 500 } });
await b.close(); await writeFile(OUT, shot); console.log('feature graphic', OUT, shot.length, 'bytes');
