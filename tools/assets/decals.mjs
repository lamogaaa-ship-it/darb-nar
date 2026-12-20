// استنسل اسم كل سلاح بخط Lalezar (OFL) اللي في اللعبة، أبيض على شفاف. بيتشغّل لوحده لو الأسامي اتغيّرت: node tools/assets/decals.mjs [id ...]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH = '0';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const { chromium } = await import('playwright').catch(() => createRequire(path.resolve(root, '../../../tests/x.js'))('playwright'));
const { WEAPONS } = await import('../../js/weapons.js');
const font = readFileSync(path.join(root, 'assets/fonts/lalezar-arabic-400-normal.woff2')).toString('base64');
const b = await chromium.launch({ channel: 'chromium', args: ['--mute-audio'] });
try {
  const p = await b.newPage();
  const only = process.argv.slice(2); for (const w of [...WEAPONS, { id: 'sahm', name: 'سهم' }, { id: 'zelzal', name: 'زلزال' }, { id: 'grenade', name: 'قنبلة' }, { id: 'smoke', name: 'دخان' }, { id: 'flash', name: 'فلاش' }].filter(w => !only.length || only.includes(w.id))) {
    const u = await p.evaluate(async ([name, font]) => {
      const f = new FontFace('Lz', `url(data:font/woff2;base64,${font})`); document.fonts.add(await f.load());
      const c = document.createElement('canvas'); c.width = 512; c.height = 160; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
      let s = 190; do { x.font = `${s -= 4}px Lz`; } while (x.measureText(name).width > 330 || s > 170); x.fillText(name, 336, 84);
      // علامة اللعبة: تلات شرط مايلة
      for (let i = 0; i < 3; i++) { const o = 14 + i * 44; x.beginPath(); x.moveTo(o + 34, 30); x.lineTo(o + 60, 30); x.lineTo(o + 26, 130); x.lineTo(o, 130); x.fill(); }
      return c.toDataURL();
    }, [w.name, font]);
    writeFileSync(path.join(here, 'decals', w.id + '.png'), Buffer.from(u.split(',')[1], 'base64'));
  }
} finally { await b.close(); }
