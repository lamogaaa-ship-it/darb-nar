# مصادر مؤثرات `assets/fx/`

ملف واحد: `fx.webp` (atlas 2048×1024)، متولّد بـ`tools/fx/build.py` من **Brackeys VFX Bundle**. الرخصة **CC0 1.0** لكل المحتوى حسب `LICENSE & CREDITS.txt` جوه الحزمة، وكتابة الاسم مش مطلوبة. الخام مش في المستودع.

| في الـatlas | الملف الأصلي | صاحبه | اتعدّل |
|---|---|---|---|
| muzzleA، muzzleB، muzzleC | particles/alpha: muzzle_01، 03، 05 | Kenney / Picster | تصغير |
| starA، starB، starC | particles/alpha: scorch_01، 02، 03 | Kenney / Picster | تصغير |
| arcs، arcsB، arcsC | particles/alpha: spark_01، 02، 04 | Kenney / Picster | تصغير |
| dirt، chips | particles/alpha: dirt_03، dirt_01 | Kenney / Picster | تصغير |
| dot، star، glow، puff، donut، flare، twirl، trace، rays | particles/alpha: circle_05، star_07، star_05، smoke_04، smoke_10، flare_01، twirl_02، trace_05، effect_02 | Kenney / Picster | تصغير |
| fire | flipbooks/fire_02_8x8.tga (16 فريم) | Thomas Iché | شفافية من السطوع، توسيط |
| boom | flipbooks/explosion_01_8x8.tga (أول 16 فريم) | Thomas Iché | تصغير وتوسيط |
| wisp | flipbooks/wispy_smoke_02_8x8.tga (16 فريم) | Thomas Iché | تصغير |
| dust | flipbooks/explosion_smoke_01_8x8.tga (16 فريم) | Thomas Iché | تصغير وتوسيط |
| pop، prick | predrawn: big_hit_6x5، impact_white_6x4 (8 فريمات لكل واحد) | CodeManu | رمادي |

الحزمة بتنسب صور الجسيمات لـPicster وKenney مع بعض من غير ما تقول مين عمل أنهي صورة.

**متولّد بالكود من غير أي أصل:** الخيال والتفتّت والشبح والدرع، الشروخ، علامات الإصابة، الحلقات، الخطوط، الشظايا، قوس الاتجاه، حواف الشاشة، الفوارغ، ورسمة الجسم. أرقام الضرر بخط Lalezar الموجود في اللعبة (OFL 1.1).

إعادة التوليد: `python3 tools/fx/build.py <مكان فك vfx_flipbooks.zip> <مكان فك vfx_particles.zip>` (محتاج Pillow).
