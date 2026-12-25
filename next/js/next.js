// نسخة التجربة /next/: tools/next.mjs بيقلب السطر ده لـtrue في شجرة /next/ بس. الرابط الأساسي false دايمًا (tests/nextflag.mjs)
export const NEXT = !/[?&]safe=1\b/.test(globalThis.location?.search ?? '');
// ?safe=1 = مخرج الطوارئ: المنشور بالحرف (EYE_PRIVATE و?eye= متجاهلين في js/eye/flags.js). على الرابط الأساسي وعلى /next/ (اللي tools/next.mjs بيقفل فيه NEXT بنفس الشرط)
export const SAFE = /[?&]safe=1\b/.test(globalThis.location?.search ?? '');
// المفاتيح اللي نسخة التجربة بتفتحها (قرار المدير). المفتاح الجديد بيتضاف هنا في commit تسليم مساره (بعد المراجعة والقياس) مش قبل كده:
// مفتاح مفتوح وكوده نص متدمج = نسخة تجربة مكسورة (مثال: face/hand/big كانوا هيطلبوا موديلات لسه مش في الشجرة). beam برّه: مستني معمل الكشّاف من إسلام
// sure مع who دايمًا (قرار المدير 25/12): who لوحده بيزوّد طلقة الزميل اللي بتتحسب خصم (2.3% ← 24.9%)، وsure بينزّلها لـ6.6% (محاكاة، 48 بذرة)
export const NEXT_EYE = ['fast', 'who', 'aim', 'part', 'pair', 'zoom', 'alike', 'hold', 'wear', 'lend', 'guestgap', 'stale', 'sure'];
export const NEXT_CAM = ['hd', 'fast', 'tune', 'lock', 'tip', 'panel', 'crisp', 'crop', 'torch'];
export const NEXT_NET = ['tell', 'ice', 'keep'];   // LINK.tell وICE.on وKEEP_SIG.on (js/rules/servers.js)
