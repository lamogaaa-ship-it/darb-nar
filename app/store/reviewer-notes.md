# ملاحظات المراجع (App Review / Play review)

الغرض: المراجع غالبًا قاعد لوحده بموبايل واحد. لو مالقاش حاجة يلعبها يرفض (Apple [4.2](https://developer.apple.com/app-store/review/guidelines/#minimum-functionality) و[Play: المحتوى المحدود](https://support.google.com/googleplay/android-developer/answer/14983486)). النص الإنجليزي ده اللي يتلصق في خانة Notes (App Store Connect) و«App access»/الملاحظات (Play). **ماتتلصقش قبل ما إسلام يملّي [ ] ويجرّب الخطوات بنفسه على موبايل حقيقي.**

## للصق (English)
```
No account or sign-in is needed. Everything is available immediately.

HOW TO PLAY ALONE (one device, ~2 minutes):
1. Open the app. A short safety notice appears on first launch; accept it.
2. On the home screen tap "تدريب" (Training) in the mode row, then the big "العب" (Play) button.
3. Allow Camera and Motion access when asked. Camera frames are analysed on the device only and are never sent anywhere.
4. Hold the phone in landscape and look around. Waves of drones appear around you; aim with the phone's motion and tap the fire button. A boss comes every 5 waves.
5. Optional: Settings (gear icon) > "اختبار الكشف" (Detection test) shows what the game reads from the camera.

WHY CAMERA AND MOTION: the game is played through the camera (it shows your surroundings and the game works out your hits from what the camera sees). Motion sensors aim the weapon. Camera images never leave the phone.

MULTIPLAYER needs at least two phones in the same place: one opens a room and shares the link or the 5-digit room number, the other joins from the link or the number. Rooms use direct phone-to-phone connections (WebRTC) with a public PeerJS signalling server. No chat, no accounts.

CONTENT: no blood, no depiction of real injuries. Players see a damage number and a hit marker. No ads, no in-app purchases, no tracking.
We are happy to send a recorded video of a real two-phone match: [link to video, to be provided by the owner].

The app is a game, not a wrapped website: all code and assets are bundled in the app; only match data is exchanged between players.
Contact: [email: owner].
```

## بالعربي (للمراجعة الداخلية)
- **يلعب لوحده:** تدريب (من صف الأوضاع) ← «العب». يوافق على الكاميرا والحركة. طيارات حواليه وزعيم كل 5 موجات. اختبار الكشف من الإعدادات.
- **ليه الكاميرا والحركة:** اللعبة بتتلعب بالكاميرا (بتورّيك اللي قدامك وبتحسب ضربتك منها)، والحركة بتوجّه السلاح. الصورة ماتطلعش من الموبايل.
- **اللعب الجماعي محتاج موبايلين في نفس المكان.** ابعت للمراجع فيديو ماتش حقيقي (APP.md 5.1).
- **اللي لازم يتأكد قبل الرفع:** (أ) أسماء الزراير بالعربي في الملاحظة (تدريب، العب، اختبار الكشف) هي اللي في الكود يوم 22 ديسمبر: `index.html` و`js/ui/home.js`. لو اتغيّرت بعد تجميد الواجهة، حدّثها. (ب) التحذير «قبل ما تضرب» في أول لعب موجود (APP.md 5.3 ✅). (ج) الفيديو يتصوّر من غير ناس حقيقيين أو بموافقتهم، وماينفعش في الشارع.
- **أندرويد (Play):** نص «App access» = «كل الميزات متاحة من غير حساب». لو Play طلبت تعليمات خاصة: نفس الخطوات.
