# حالة المشروع

الرابط: https://lamogaaa-ship-it.github.io/darb-nar/ · المستودع: https://github.com/lamogaaa-ship-it/darb-nar

## الخطوات
- [x] **1. git وGitHub Pages** (2026-12-20)
- [ ] 2. الكاميرا والحركة وسرعة الكشف لـSafari iPhone وChrome Android
- [ ] 3. دقة الضرب: حد غريب، المراية، الإضاءة الضعيفة، اللبس المتشابه (قياس قبل وبعد)
- [ ] 4. إيدين، قنبلة انفجار، قنبلة دخان، طور فرق
- [ ] 5. TEST_PHONES.md
- [ ] مراجعة أخيرة واحدة بـFable

## اتجرّب إيه
| الحاجة | فين | النتيجة |
|---|---|---|
| كل ملفات اللعبة على Pages (32) | curl | كلها 200 |
| الرئيسية والتدريب واختبار الكشف من رابط Pages | Chromium على الماك، كاميرا وهمية (`tests/live.mjs`) | شغّالين من غير errors |
| أي حاجة على موبايل حقيقي | - | **لسه ماحصلش** |

## محتاج منك
- تجربة على موبايلين حقيقيين (الخطوات هتبقى في TEST_PHONES.md).

## ملاحظات
- إيميل الـcommits هنا noreply بتاع GitHub عشان المستودع Public.
- أول push اتقطع بسبب الحجم؛ `http.postBuffer` متكبّر في إعدادات المستودع المحلي.
- الاختبارات: `cd tests && PLAYWRIGHT_BROWSERS_PATH=0 npm i && PLAYWRIGHT_BROWSERS_PATH=0 npx playwright install chromium webkit`. الصوت مكتوم فيها دايمًا.
- نسخة Higgsfield مالهاش علاقة بالمستودع ده وماتتلمسش.
