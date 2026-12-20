// الفرق الوحيد بين الرابط والتطبيق. جوه التطبيق Capacitor بيحقن window.Capacitor،
// وفي المتصفح كل دالة بترجع لأحسن بديل متاح ومابترميش error.
const cap = globalThis.Capacitor;
const app = !!cap?.isNativePlatform?.();
const plug = n => (app && cap.Plugins?.[n]) || null;
const codeIn = u => /(?:^darbnar:\/\/r\/|[?&]r=)(\d{5})\b/.exec(u || '')?.[1]; // رقم الغرفة من رابط دعوة
const quiet = async fn => { try { return (await fn()) ?? true; } catch { return false; } };

let lock = null, awake = false;

async function hold() {
  if (!awake || lock || document.visibilityState !== 'visible') return;
  const l = await navigator.wakeLock.request('screen');
  if (!awake) { l.release(); return; }
  lock = l;
  l.addEventListener('release', () => { if (lock === l) lock = null; });
}
globalThis.document?.addEventListener('visibilitychange', () => { if (awake && !app) quiet(hold); });

export const platform = {
  app,
  os: app ? cap.getPlatform() : 'web',

  // في المتصفح محتاجة ملء شاشة الأول، وعلى iPhone Safari بترجع false دايمًا
  lockLandscape: () => quiet(() => {
    const p = plug('ScreenOrientation');
    // iPhone: «landscape» بتقلب الشاشة على ناحية واحدة، فبنبعت الناحية اللي اللاعب ماسك بيها. أندرويد بيعملها في MainActivity.
    const now = cap?.getPlatform?.() === 'ios' && screen.orientation?.type;
    if (p) return p.lock({ orientation: /^landscape/.test(now) ? now : 'landscape' });
    if (!screen.orientation?.lock) return false;
    return screen.orientation.lock('landscape');
  }),
  unlockOrientation: () => quiet(() => {
    const p = plug('ScreenOrientation');
    return p ? p.unlock() : screen.orientation?.unlock?.();
  }),

  // false يعني المشاركة مش موجودة أو فشلت، فانسخ الرابط. إلغاء اللاعب مش فشل.
  async share(data) {
    const p = plug('Share'), go = p ? () => p.share({ ...data, dialogTitle: data.title }) : navigator.share && (() => navigator.share(data));
    if (!go) return false;
    try { await go(); return true; } catch (e) { return e?.name === 'AbortError' || /cancel/i.test(e?.message || ''); }
  },

  // جوه التطبيق بس: fn(رقم الغرفة) لما التطبيق يتفتح من رابط دعوة
  onInvite(fn) {
    const p = plug('App'); if (!p) return;
    let last, at = 0; // أندرويد ساعات بيبعت نفس الرابط من الاتنين عند الفتح
    const take = r => { const c = codeIn(r?.url), now = Date.now(); if (!c || (c === last && now - at < 3000)) return; last = c; at = now; fn(c); };
    quiet(() => p.addListener('appUrlOpen', take)); quiet(async () => take(await p.getLaunchUrl()));
  },

  // ms رقم أو نمط [هزة، سكوت، هزة]
  buzz(ms) {
    const p = plug('Haptics');
    if (!p) { try { return !!navigator.vibrate?.(ms); } catch { return false; } }
    let t = 0;
    (Array.isArray(ms) ? ms : [ms]).forEach((d, i) => {
      if (i % 2 === 0 && d > 0) setTimeout(() => quiet(() => d <= 25
        ? p.impact({ style: d <= 12 ? 'LIGHT' : 'MEDIUM' }) : p.vibrate({ duration: d })), t);
      t += d;
    });
    return true;
  },

  keepAwake(on) {
    awake = on;
    const p = plug('KeepAwake');
    if (p) return quiet(() => on ? p.keepAwake() : p.allowSleep());
    if (on) return quiet(hold);
    const l = lock; lock = null;
    return quiet(() => l?.release());
  },
};
