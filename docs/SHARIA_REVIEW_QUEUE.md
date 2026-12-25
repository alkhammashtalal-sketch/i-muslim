# قائمة ما يراجعه المراجع الشرعي

كل بند هنا مبنيّ في التطبيق أو جاهز للبناء، وينتظر جواب المراجع. لا يُحذف بند إلا بعد جوابه، ويُكتب الجواب تحته بتاريخه.

## 1. معنى تهنئة العيد بلغات الواجهة

- **أين تظهر:** في الرئيسية يوم العيد، في بناء بمفتاح `VITE_OCC_LANTERNS=on`. اللفظ «تقبل الله منا ومنك» يبقى بالعربية في كل لغة، ومعناه سطر صغير تحته في غير العربية.
- **أصل اللفظ:** فتوى الشيخ ابن باز «حكم التهنئة يوم العيد والمعانقة والمصافحة»، https://binbaz.org.sa/fatwas/2433
- **الحال:** المعاني ترجمة آلية لم يراجعها أحد. مكانها `greetMeaning` في `web/src/v2/occasions-art/strings.ts` وفي `web/src/i18n/packs/*.json`.
- **المطلوب:** هل المعنى صحيح في كل لغة؟

| اللغة | المعنى |
|---|---|
| en | May Allah accept from us and from you |
| ur | اللہ ہم سے اور آپ سے قبول فرمائے |
| id | Semoga Allah menerima dari kami dan dari Anda |
| ms | Semoga Allah menerima daripada kami dan daripada anda |
| tr | Allah bizden de sizden de kabul etsin |
| fr | Qu’Allah accepte de nous et de vous |
| es | Que Al-lah acepte de nosotros y de ti |
| bn | আল্লাহ আমাদের ও আপনার পক্ষ থেকে কবুল করুন |
| hi | अल्लाह हमसे और आपसे क़बूल करे |
| am | አላህ ከእኛም ከእርስዎም ይቀበል |
| az | Allah bizdən də, sizdən də qəbul etsin |
| bs | Neka Allah primi od nas i od vas |
| de | Möge Allah es von uns und von Ihnen annehmen |
| fa | الله از ما و از شما بپذیرد |
| ha | Allah Ya karɓa daga gare mu da kuma daga gare ka |
| it | Che Allah accetti da noi e da te |
| ja | アッラーが私たちとあなたから受け入れてくださいますように |
| ku | خوا لە ئێمە و لە ئێوە وەربگرێت |
| ml | അല്ലാഹു ഞങ്ങളിൽ നിന്നും നിങ്ങളിൽ നിന്നും സ്വീകരിക്കട്ടെ |
| ps | الله دې یې له موږ او له تاسو ومني |
| pt | Que Allah aceite de nós e de você |
| ru | Да примет Аллах от нас и от вас |
| so | Alle ha naga aqbalo annaga iyo adigaba |
| sw | Allah akubali kutoka kwetu na kwako |
| ta | அல்லாஹ் எங்களிடமிருந்தும் உங்களிடமிருந்தும் ஏற்றுக்கொள்வானாக |
| th | ขออัลลอฮ์ทรงรับจากเราและจากคุณ |
| tl | Tanggapin nawa ni Allāh mula sa amin at mula sa iyo |
| uz | Аллоҳ биздан ҳам, сиздан ҳам қабул қилсин |
| vi | Cầu xin Allah chấp nhận từ chúng tôi và từ bạn |
| yo | Ki Allahu gba a lọwọ wa ati lọwọ yin |
| zh | 愿安拉接受我们和您的功修 |

## 2. وقت ظهور العيد في التطبيق

- **الموجود الآن:** يظهر العيد بعد إعلانه في ملف الخادم بتاريخه وحده (لا يُحسب أبدًا)، من فجر ذلك اليوم إلى مغربه بتوقيت مدينة المستخدم. ومن كان خارج المناطق المكتوبة في الإعلان لا يظهر له؛ والافتراضي منطقة المملكة وحدها.
- **السؤال:** هل يبدأ إظهار التهنئة من فجر يوم العيد أم من غروب شمس ليلته بعد الإعلان؟ وهل ينتهي بغروب يوم العيد، أم تمتد في الأضحى إلى أيام التشريق؟
- **مكانه في الشيفرة:** `eidNow` في `web/src/occasions/engine.ts`.
