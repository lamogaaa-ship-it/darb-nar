// إحساس الزراير في القوايم (الرئيسية والتجهيز واللوبي والإعدادات والورق): ضغطة باينة فورًا، وهزّة قصيرة، وصوت.
//   feel.sound = kind => {}   main.js بيربطه بصوت اللعبة (sfx.swap). kind: 'go' للأساسي، 'tap' لأي زرار
//   feel.at                    آخر مرة اتضغط فيها زرار (performance.now)، عشان صوت تاني في نفس اللحظة مايتكررش
// الهزّة بنفس دالة اللعب (platform.buzz) وبنفس مفتاح القفل (body[data-buzz=0]). الصوت مش بيتقفل بيه.
// الضغطة: class «down» بيتحط في pointerdown (مش :active، لأنه على iPhone مابيشتغلش من غير لمسة)، ومابيتحطش على حاجة مقفولة.
import { platform } from '../platform.js';

export const feel = { sound: null, at: -1e9, haptic: 0 };
const SEL = '#home button,#loadout button,#lobby button,#lobby #qr,#qr-big,.paper button,#settings button,#lb-pop button,#scan button,#done button,#credits button,#sheet button,#cut button';
const PRIME = '.cta,.big,#go,#start,#ready,#ld-ok,#mk';
const down = new Map();
const hit = e => { const b = e.target?.closest?.(SEL); return b && !b.disabled && !b.closest('[hidden]') ? b : null; };
const up = e => { const b = down.get(e.pointerId); if (b) { down.delete(e.pointerId); b.classList.remove('down'); } };
document.addEventListener('pointerdown', e => { const b = hit(e); if (!b) return; down.set(e.pointerId, b); b.classList.add('down'); }, true);
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, up, true);
document.addEventListener('visibilitychange', () => { for (const b of down.values()) b.classList.remove('down'); down.clear(); });
document.addEventListener('click', e => {
  const b = hit(e); if (!b) return; const now = performance.now(); if (now - feel.at < 60) return; feel.at = now; const prime = b.matches(PRIME);
  try { if (document.body.dataset.buzz !== '0' && platform.buzz(prime ? 14 : 8)) feel.haptic++; } catch { }
  try { feel.sound?.(prime ? 'go' : 'tap'); } catch { }
}, true);
