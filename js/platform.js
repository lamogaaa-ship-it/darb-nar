// الفرق الوحيد بين الرابط والتطبيق. جوه التطبيق Capacitor بيحقن window.Capacitor،
// وفي المتصفح كل دالة بترجع لأحسن بديل متاح ومابترميش error.
const cap = globalThis.Capacitor;
const app = !!cap?.isNativePlatform?.();
const plug = n => (app && cap.Plugins?.[n]) || null;
const codeIn = u => /(?:^darbnar:\/\/r\/|[?&]r=)(\d{5})\b/.exec(u || '')?.[1]; // رقم الغرفة من رابط دعوة
const quiet = async fn => { try { return (await fn()) ?? true; } catch { return false; } };

let lock = null, awake = false;
// إضافتنا الصغيرة جوه التطبيق (app/plugins/darb-native): الحفظ في الصور، وزراير الصوت على أندرويد. في المتصفح null
const nat = plug('DarbNative'), PART = 3 << 19; // 1.5MB في كل نداء (2MB بعد base64)، عشان كليب الدقيقة مايتحطّش في رسالة واحدة
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => { const s = String(r.result); ok(s.slice(s.indexOf(',') + 1)); }; r.onerror = () => no(r.error); r.readAsDataURL(blob); });
// زراير الصوت كزناد: أندرويد بس. على iPhone مفيش طريقة عامة من غير ما الصوت يتغيّر أو من غير كاميرا أصلية (APP.md)
const KEYS = !!nat && cap.getPlatform() === 'android';
if (KEYS) quiet(() => nat.keys({ on: false })); // الصفحة اتحمّلت من جديد: الزراير ترجع للصوت لحد ما الماتش يطلبها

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

  // «احفظ في الصور»: جوه التطبيق بس. في المتصفح saves = false والزرار مابيتعملش أصلًا
  saves: !!nat,
  // بترجّع 'saved' أو 'denied' (اللاعب رفض إذن الصور) أو 'failed'
  async save(blob, name) {
    if (!nat || !blob?.size) return 'failed';
    const mime = (blob.type || '').split(';')[0].trim() || 'application/octet-stream'; let id = null;
    try {
      ({ id } = await nat.open({ ext: String(name).split('.').pop() }));
      for (let i = 0; i < blob.size; i += PART) await nat.write({ id, data: await b64(blob.slice(i, i + PART)) });
      const r = await nat.save({ id, name, mime, kind: mime.startsWith('image/') ? 'photo' : 'video' }); id = null; return r ? 'saved' : 'failed';
    } catch (e) { if (id) quiet(() => nat.drop({ id })); return e?.code === 'DENIED' ? 'denied' : 'failed'; }
  },

  // زراير الصوت كزناد (إعداد «زراير الصوت تضرب»). keys = false في المتصفح وعلى iPhone، وساعتها الإعداد مابيظهرش
  keys: KEYS,
  // fn(true) مع الضغط وfn(false) مع الرفع، لزرار الصوت اللي فوق أو اللي تحت
  onKey(fn) { if (KEYS) quiet(() => nat.addListener('key', e => fn(!!e?.down))); },
  // true: الزراير للعبة والصوت مابيتغيّرش. false: ترجع للصوت عادي
  holdKeys(on) { if (KEYS) return quiet(() => nat.keys({ on: !!on })); },

  // زرار الرجوع في أندرويد: fn() بتقفل أعلى طبقة / ترجع شاشة / تسأل عن الخروج من الماتش، وبترجّع false لو مفيش حاجة تتقفل (الرئيسية).
  // ساعتها بنصغّر التطبيق (minimizeApp) ومانقفلوش (exitApp). من غير fn الزرار بيصغّر التطبيق على طول. بيرجّع true لو اتسجّل
  onBack(fn) {
    const a = plug('App'); if (!a?.addListener || cap.getPlatform() !== 'android') return false;
    quiet(() => a.addListener('backButton', () => { let r; try { r = typeof fn === 'function' ? fn() : false; } catch { r = true; } if (r === false) quiet(() => a.minimizeApp()); })); return true;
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
