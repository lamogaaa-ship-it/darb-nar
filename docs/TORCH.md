# الكشّاف من المتصفح ومن التطبيق: مين بيسمح بإيه

آخر مراجعة: 20 ديسمبر 2026. الجدول ده من القراية بس. **مفيش خانة فيه اتجرّبت على موبايل عندنا لسه**: التجربة الحقيقية هي `torch.html`، ونتيجتها هي الحكم.

المقصود: الصفحة فاتحة الكاميرا الخلفية، وبتنوّر كشّاف نفس الموبايل لحظة بـ`applyConstraints({ advanced: [{ torch: true }] })`. «مش متأكد» يعني مالقيتش مصدر، مش يعني لأ.

| فين | الحكم | من أي نسخة | المصدر |
|---|---|---|---|
| Chrome على أندرويد | أيوه | Chrome 59. نسخة أندرويد نفسها: مش متأكد | [Chrome: Image Capture](https://developer.chrome.com/blog/imagecapture) بيقول الـtorch في قدرات الـtrack، ومن 59 على أندرويد. و[تجربة على Pixel 6 Pro وSamsung Flip 4 وOnePlus 10 Pro](https://scanapp.org/blog/2022/10/30/using-flash-or-torch-with-html5-qrcode.html) |
| Samsung Internet | أيوه غالبًا، وفيه أجهزة لأ | الـAPI من نسخة 5 | [caniuse: ImageCapture](https://caniuse.com/imagecapture)، و[شغال على Flip 4](https://scanapp.org/blog/2022/10/30/using-flash-or-torch-with-html5-qrcode.html). وفيه [بلاغ](https://forum.developer.samsung.com/t/torch-capability-not-detected-on-samsung-devices-using-applyconstraint/37914) إن أجهزة Galaxy مابتظهّرش `torch` في القدرات (قريت ملخصه بس، الصفحة مافتحتش معايا) |
| Edge وOpera وBrave على أندرويد | أيوه | جهاز واحد أو أكتر، 2022 | [نفس التجربة](https://scanapp.org/blog/2022/10/30/using-flash-or-torch-with-html5-qrcode.html) |
| Firefox على أندرويد | لأ | حتى الآن (caniuse كاتب 162 مش مدعوم) | [caniuse](https://caniuse.com/imagecapture)، و[التجربة: ماشتغلش](https://scanapp.org/blog/2022/10/30/using-flash-or-torch-with-html5-qrcode.html) |
| Safari على آيفون | أيوه | أوضح دليل رسمي: iOS 17.5. وiOS 16.4 وأقدم: لأ | [اتضاف في WebKit، أكتوبر 2023](https://bugs.webkit.org/show_bug.cgi?id=262131)، و[ملاحظات Safari 17.5](https://developer.apple.com/documentation/safari-release-notes/safari-17_5-release-notes) بتصلّح وقوف الكاميرا مع الكشّاف، و[مستخدم أكّد على 17.5.1](https://bugs.webkit.org/show_bug.cgi?id=243075)، و[Quagga2: لأ على 16.4 وأقدم](https://ericblade.github.io/quagga2/reference/browser-support.html). النسخ من 16.5 لـ17.4: مش متأكد |
| Chrome على آيفون | مش متأكد، والأقرب زي Safari | — | بيستعمل نفس محرّك WebKit ([رد في منتدى Apple، 2023](https://developer.apple.com/forums/thread/724230))، بس مالقيتش حد قايس الكشّاف عليه بعد 17.5. قبلها [ماشتغلش على iPhone 13](https://scanapp.org/blog/2022/10/30/using-flash-or-torch-with-html5-qrcode.html) |
| التطبيق على أندرويد (WebView) | مش متأكد | — | مالقيتش مصدر بيقول الـtorch بيظهر جوه WebView ولا لأ. محتاج `torch.html` من جوه التطبيق |
| التطبيق على آيفون (WKWebView) | مش متأكد | — | نفس المحرّك، ومفيش تصريح رسمي. وفيه [بلاغات 2023](https://developer.apple.com/forums/thread/723581) إن فتح الكشّاف من كود التطبيق والكاميرا مفتوحة في الصفحة بيوقّف صورة الكاميرا |

## حاجات بتأثر على التنفيذ
- **القدرات بتظهر متأخر.** Chrome بيقول إنها متاحة [بعد ما الكاميرا تبدأ تبعت فعلًا](https://developer.chrome.com/blog/imagecapture)، عشان كده `Camera.torch(true)` بتستنى لحد ثانية قبل ما تقول مفيش.
- **`getSettings().torch` مش دليل.** على iOS 18 كان [بيرجّع قيمة غلط](https://bugs.webkit.org/show_bug.cgi?id=280970) بعد أمر ناجح، واتصلّح في WebKit في 14 ديسمبر 2024. فـ`torch.html` بتسأل اللي ماسك الموبايل: نوّر ولا لأ؟
- **`torch` لوحده في الأمر.** المواصفة بتسمح بيه [كاختيار advanced بس، مش شرط إجباري](https://www.w3.org/TR/image-capture/).
- **بديل التطبيق:** إضافة [Capawesome Torch](https://capawesome.io/plugins/torch/) لأندرويد وآيفون. مش متأكد إنها بتشتغل والكاميرا مفتوحة في الصفحة، وبلاغات WKWebView اللي فوق بتقول خد بالك. تتجرّب لو الطريق الأول وقع بس.
- **اللي كشّافه مابيفتحش** بيلعب عادي من غير ومضة: الضرب عليه زي 0.6. والموبايل ده نفسه يقدر يشوف ومضة غيره.
