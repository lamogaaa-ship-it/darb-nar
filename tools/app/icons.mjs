// بيرسم أيقونة التطبيق والـsplash لكل المقاسات من نفس الرسمة. بيتشغّل لما الرسمة تتغيّر بس، والصور الناتجة في المستودع.
// محتاج playwright بتاع tests: node tools/app/icons.mjs [فولدر tests]
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), tests = resolve(process.argv[2] || join(ROOT, 'tests'));
process.env.PLAYWRIGHT_BROWSERS_PATH = '0';
const { chromium } = createRequire(join(tests, 'package.json'))('playwright');
const FIRE = '#ff5a1f', INK = '#17120e', PALE = '#ffe9cf', R2 = n => +n.toFixed(2);

// العلامة على مربع 108: حلقة وأربع علامات حبر، وشرارة في النص. كلها جوه دايرة قطرها 66 (المساحة الآمنة في أندرويد).
const spark = (n, a, b) => Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? b : i % 4 ? a * .72 : a, t = i * Math.PI / n - Math.PI / 2; return [R2(54 + r * Math.cos(t)), R2(54 + r * Math.sin(t))]; });
const SPARK = 'M' + spark(8, 12.5, 4.6).map(p => p.join(',')).join('L') + 'Z';
const RING = 'M54,35a19,19 0 1,0 0.01,0Z', TICKS = 'M54,22.5V31.5M54,76.5V85.5M22.5,54H31.5M76.5,54H85.5';
const mark = (ink, hot) => `<path d="${RING}" fill="none" stroke="${ink}" stroke-width="6.4"/><path d="${TICKS}" fill="none" stroke="${ink}" stroke-width="6.4" stroke-linecap="round"/><path d="${SPARK}" fill="${hot}"/>`;
const box = (bg, ink, hot, { round = 0, zoom = 1 } = {}) => { const v = 108 / zoom, o = (108 - v) / 2; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${o} ${o} ${v} ${v}"><rect x="${o}" y="${o}" width="${v}" height="${v}" rx="${v * round}" fill="${bg}"/>${mark(ink, hot)}</svg>`; };

const vector = (ink, hot) => `<?xml version="1.0" encoding="utf-8"?>
<!-- متولّد من tools/app/icons.mjs -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path android:pathData="${RING}" android:strokeColor="${ink}" android:strokeWidth="6.4" />
    <path android:pathData="${TICKS}" android:strokeColor="${ink}" android:strokeWidth="6.4" android:strokeLineCap="round" />
    <path android:pathData="${SPARK}" android:fillColor="${hot}" />
</vector>
`;
const RES = join(ROOT, 'app/android/app/src/main/res'), IOS = join(ROOT, 'app/ios/App/App/Assets.xcassets'), STORE = join(ROOT, 'app/store');
const put = async (f, d) => { await mkdir(dirname(f), { recursive: true }); await writeFile(f, d); };
await put(join(RES, 'drawable/ic_mark.xml'), vector(INK, PALE)); await put(join(RES, 'drawable/ic_mark_mono.xml'), vector('#FFFFFF', '#FFFFFF'));

const b = await chromium.launch({ args: ['--mute-audio'] }), p = await b.newPage();
const shot = async (f, w, h, html, clear) => {
  await p.setViewportSize({ width: Math.max(w, 600), height: Math.max(h, 600) }); // نافذة أصغر من كده مابتتصوّرش
  await p.setContent(`<style>*{margin:0}#f{width:${w}px;height:${h}px;overflow:hidden}svg{display:block;width:100%;height:100%}</style><div id="f">${html}</div>`);
  await p.evaluate(() => document.fonts.ready); await put(f, await p.screenshot({ omitBackground: !!clear, clip: { x: 0, y: 0, width: w, height: h } }));
};

// أندرويد 8+ بياخد الرسمة المتجهة. الصور دي للأماكن اللي لسه بتقرا PNG.
for (const [d, s] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) {
  await shot(join(RES, `mipmap-${d}/ic_launcher.png`), s, s, box(FIRE, INK, PALE, { round: .2, zoom: 1.45 }), true);
  await shot(join(RES, `mipmap-${d}/ic_launcher_round.png`), s, s, box(FIRE, INK, PALE, { round: .5, zoom: 1.35 }), true);
}
await shot(join(STORE, 'play-icon-512.png'), 512, 512, box(FIRE, INK, PALE, { zoom: 1.45 }), true);   // Play: «32-bit PNG (with alpha)» (support.google.com/googleplay/android-developer/answer/9866151). الخلفية كاملة ومعتمة، بس القناة موجودة

// iOS: واحدة 1024 وXcode بيطلّع الباقي، ومعاها الغامق والملوّن بتوع iOS 18
const IC = join(IOS, 'AppIcon.appiconset');
await shot(join(IC, 'AppIcon-512@2x.png'), 1024, 1024, box(FIRE, INK, PALE, { zoom: 1.22 }));
await shot(join(IC, 'AppIcon-dark.png'), 1024, 1024, box(INK, FIRE, PALE, { zoom: 1.22 }));
await shot(join(IC, 'AppIcon-tinted.png'), 1024, 1024, box('#000', '#b8b8b8', '#fff', { zoom: 1.22 }));
const img = (filename, value) => ({ ...(value ? { appearances: [{ appearance: 'luminosity', value }] } : {}), filename, idiom: 'universal', platform: 'ios', size: '1024x1024' });
await put(join(IC, 'Contents.json'), JSON.stringify({ images: [img('AppIcon-512@2x.png'), img('AppIcon-dark.png', 'dark'), img('AppIcon-tinted.png', 'tinted')], info: { author: 'xcode', version: 1 } }, null, 2) + '\n');

// شاشة البداية على iPhone: الصورة مربعة وبتتقص على مقاس الشاشة، فكل الرسم في الشريط اللي في النص
const font = (await readFile(join(ROOT, 'assets/fonts/lalezar-arabic-400-normal.woff2'))).toString('base64');
const splash = `<style>@font-face{font-family:L;src:url(data:font/woff2;base64,${font})}#f{background:${FIRE};display:flex;flex-direction:row-reverse;align-items:center;justify-content:center;gap:40px}svg{width:560px!important;height:560px!important}b{font:400 330px/1 L;color:${INK}}</style><b dir="rtl">ضرب نار</b><svg viewBox="18 18 72 72">${mark(INK, PALE)}</svg>`;
for (const n of ['', '-1', '-2']) await shot(join(IOS, `Splash.imageset/splash-2732x2732${n}.png`), 2732, 2732, splash);
await b.close(); console.log('الأيقونات جاهزة');
