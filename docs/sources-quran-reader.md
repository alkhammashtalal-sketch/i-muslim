# مصادر ميزات قارئ القرآن في 1.1 (الملحق 0072-add60)

كل مصدر برخصته، مقروءة من صفحتها يوم الاستعمال، برابطها ونصها. وما منعته رخصته لا يُستعمل ولا يُلتف عليه (القاعدة في الملحق، والقسم 2 من `CLAUDE.md`).

- **Quran Foundation وQUL: موافقة بلّغ بها طلال 3 نوفمبر 17:57 (0072-add125).** والتفصيل في «الملحقات 0072-add122 إلى 0072-add125» أدناه.

البنود 1–4 لوكيليها (أ) و(ج) في أقسامهما من هذا الملف. وهنا البنود 5 و6 و7 (الوكيل ب).

## البند 5: الخط والحجم

| المصدر | الرابط | الرخصة بنصها | قُرئت |
| --- | --- | --- | --- |
| Amiri (الموجود في التطبيق، `@fontsource/amiri` 5.3.0) | https://fontsource.org/fonts/amiri | «This Font Software is licensed under the SIL Open Font License, Version 1.1.» (ملف `LICENSE` في الحزمة) | 1 نوفمبر 2026 |
| Amiri Quran (`@fontsource/amiri-quran` 5.3.0، جديد) | https://fontsource.org/fonts/amiri-quran | «Copyright 2010-2022 The Amiri Project Authors (https://github.com/aliftype/amiri). This Font Software is licensed under the SIL Open Font License, Version 1.1.» (ملف `LICENSE` في الحزمة، و`"license": "OFL-1.1"` في سجل npm) | 1 نوفمبر 2026 |

- **الاستعمال:** الخطان من عائلة أميري وحدها، كما يقضي القسم 8 من `CLAUDE.md` (الآيات بخط النسخ أميري). مستضافان ذاتيًا، والقسم العربي وحده (`unicode-range`)، والمسافة فيهما لعلامات الوقف.
- **التغطية:** حروف نص المصحف كلها في D1 (55 محرفًا مختلفًا في `quran.jsonl`) موجودة في الخطين، فُحصت بـ fontTools في 1 نوفمبر.
- **النص لا يتغير:** يُرسم بالخط والحجم المختارين، ولا يُعدَّل منه حرف. والأرقام في علامة الآية وحدها (هندية «١٢٣» افتراضيًا، أو عربية «123»).
- **خطوط مجمع الملك فهد (KFGQPC وغيرها):** لم تُضف في هذا البند، ثم أُضيفت بقرار طلال (0072-add65) في «البند 1» و«طبقة النص العثماني» أدناه.

## البند 6: القرّاء

**المصدر (و):** mp3quran.net، معتمد بقرار طلال 6 أكتوبر.

- **الرخصة:** https://www.mp3quran.net/ar/privacy (و https://www.mp3quran.net/eng/privacy)، قُرئت 1 نوفمبر 2026:
  > الحقوق: جميع الحقوق متاحة للجميع و يحق لأي زائر أو مطور استخدام اي مادة أو رابط من الموقع
  >
  > Copyrights: All rights are available to everyone, and we allow any visitor or developer to copy any material or use any link on the websites
- **الواجهة:** https://www.mp3quran.net/ar/api، قُرئت 1 نوفمبر 2026، ولا شروط فيها غير ما سبق.
- **ما يُؤخذ:**
  - توقيت الآيات من `/api/v3/ayat_timing/reads` و`/api/v3/ayat_timing?surah=&read=`.
  - خادم القارئ واسمه بالعربية والإنجليزية من `/api/v3/reciters`.
  - حجم ملف كل سورة بطلب HEAD.
- **قاعدة القائمة:** كل قراءة موقوتة موسومة «حفص» بسورها الـ114، وكل سورة فيها تجتاز فحوص التوقيت.
  - الستة الأوائل كما كانوا، والسديس أولهم وهو الافتراضي.
  - ثم البقية بترتيب mp3quran، بلا انتقاء منا ولا حذف.
  - ولا رواية تُخمَّن: «المصحف المجود» وورش وقالون وغيرها خارجها.
- **النتيجة (1 نوفمبر 2026):** 86 قارئًا، كلهم برواية حفص، من 96 قراءة مرشحة. والعشرة الباقون تُخطّوا لأن سورة أو أكثر فشلت في الفحص، ولا تُعرض تلاوة لم تُفحص:
  - سعود الشريم (31): عدد الآيات المؤقتة في التوبة ويوسف والطلاق يخالف D1.
  - محمود خليل الحصري (118): الفاتحة 6 آيات مؤقتة، وفي D1 سبع.
  - محمد صديق المنشاوي (112): التوبة 128 آية مؤقتة، وفي D1 129.
  - إبراهيم الأخضر (1)، وعبدالله بصفر (60)، وعلي حجاج السويسي (77): بدء آية لا يسبق نهايتها.
  - عبدالله عواد الجهني (62)، وعبدالمحسن القاسم (67)، ونبيل الرفاعي (87)، وعلي الحذيفي (74): عدد الآيات المؤقتة يخالف D1.
  - والسجل كاملًا في مخرجات `scripts/ingest/recitation-timing.mjs`.
- **الحجم:** ملفات التوقيت 11.4 ميغابايت في `web/public/recitation/` (9890 ملفًا). ومجموع تلاوات القراء الـ86 كاملة 140.6 غيغابايت على خوادمهم، لا يُنزَّل منها شيء إلا بضغطة.
- **الصوت:** ملفات mp3quran نفسها على `cdn.mp3quran.net`.
  - تُشغَّل بضغطة المستخدم، وتُنزَّل بضغطته: سورة، أو نطاق من سورة إلى سورة، أو المصحف كاملًا.
  - الحجم يظهر قبل البدء، ولا يُستضاف عندنا شيء منها.
  - **استثناء واحد (go.md 18:02، تطبيقًا للملحق 0072-add236 §2، 22 نوفمبر 2026):** فاتحة السديس (القراءة 54) في «علّمني الصلاة» داخل التطبيق، ملف mp3quran نفسه بايتًا ببايت (`web/public/lessons/fatiha/abdulrahman-sudais-r1-001.mp3`، 584,094 بايت)، لتعمل بلا إنترنت؛ والرخصة أعلاه («يحق لأي زائر أو مطور استخدام اي مادة») قُرئت يومها ولم تتغير، ورابطهم احتياط إن تعذّر الملف. وما عداه في القارئ كما هو.
- **المفضلة:** النجمة في `muslim.reading.v1` (`favReciters`)، وهو مما يُنسخ إلى iCloud في الآيفون (`web/src/storage/cloud.ts`).

## البند 7: ترجمات المعاني والمختصر

**المصدر (ط):** quranenc.com، معتمد (الملحق 0031-add14؛ `docs/permissions/quranenc-terms.md`).

- **الشروط:** من تذييل https://quranenc.com/ar/home/api، قُرئت 1 نوفمبر 2026، ولم تتغير عن 13 أكتوبر:
  > يتاح تنزيل محتوى الترجمات وإعادة نشره، بالشروط والضوابط التالية:
  > 1. عدم التعديل أو الإضافة أو الحذف على المحتوى.
  > 2. الإشارة بوضوح للناشر وللمصدر (QuranEnc.com).
  > 3. ذكر رقم الإصدار عند إعادة نشر الترجمة.
  > 4. إبقاء معلومات نسخة الترجمة الموجودة داخل المستند.
  > 5. إفادة المصدر (QuranEnc.com) بأي ملاحظة على الترجمة.
  > 6. تطوير الترجمات وفق النسخ الجديدة الصادرة من المصدر (QuranEnc.com).
  > 7. عدم تضمين إعلانات لا تليق بترجمات معاني القرآن الكريم عند العرض.
- **القائمة الرسمية:** https://quranenc.com/api/v1/translations/list، قُرئت 1 نوفمبر 2026. فيها 76 ترجمة في 56 لغة.
- **اللغات الجديدة (28):** كل لغة في القائمة غير الـ31 المخدومة اليوم، بمفتاح واحد لكل لغة.
  - **قاعدة الاختيار:** ترجمة مركز رواد الترجمة (`*_rwwad`) حيث تعددت الترجمات، كأغلب الـ27، وإلا الأحدث تحديثًا.
  - aa `afar_hamza`، ak `asante_harun`، am `amharic_sadiq`، ceb `bisayan_rwwad`، de `german_rwwad`، gu `gujarati_omari`، ha `hausa_gummi`.
  - hr `croatian_rwwad`، kn `kannada_hamza`، ln `lingala_zakaria`، lt `lithuanian_rwwad`، mdh `maguindanao_rwwad`، mk `macedonian_group`.
  - mos `moore_rwwad`، nl `dutch_center`، nqo `ankobambara_dayyan`، om `oromo_rwwad`، pa `punjabi_arif`، pt `portuguese_nasr`، rn `ikirundi_gehiti`.
  - ro `romanian_project`، rw `kinyarwanda_assoc`، so `somali_yacob`، sq `albanian_rwwad`، sv `swedish_rwwad`، sw `swahili_rwwad`، tg `tajik_arifi`، yo `yoruba_mikail`.
  - **الأفريقية منها (13):** العفرية، والأكانية، والأمهرية، والهوسا، واللينغالا، والمورية، وإنكو (البمبارا بحرف إنكو)، والأورومية، والكيروندية، والكينيارواندية، والصومالية، والسواحيلية، واليوروبا.
- **المختصر:** مفاتيح `*_mokhtasar` في صفحة الموسوعة الرئيسية اليوم هي الـ29 نفسها المجلوبة في 13 أكتوبر، فلا لغة جديدة له.
- **العرض:**
  - «ترجمة معاني» باسم المترجم كما في عنوان الموسوعة، ورقم الإصدار، ورابط الترجمة.
  - لا تُترجم آليًا ولا تُعدَّل ولا تُفهرس.
  - لغات الواجهة تبقى العشر: اللغة الجديدة لغة محتوى، وواجهتها الإنجليزية، كما في رد 0033 §أ1.
- **للسؤال لا للاستعمال:** ترجمات في صفحة الموسوعة الرئيسية وليست في قائمتها الرسمية `/translations/list`.
  - منها الروسية والإيطالية والكورية والكازاخية والزولو والشونا والشيشيوا واللوغندية واللوهيا والمالاغاشية والدغبانية والياؤو.
  - ومنها الجورجية واليونانية والعبرية والأوكرانية والبيلاروسية والبلغارية والشركسية والماراتية والنيبالية والدرية والكرمانجية والإيرانونية.
  - وبعضها موسوم «جارٍ العمل عليها».
  - لم تُجلب، لأن السكربت لا يأخذ إلا ما في القائمة الرسمية. وإدخالها قرار لطلال.


## البند 1: خطوط المجمع وصفحات المصحف (الوكيل ج)

**الموافقة:** الملحق 0072-add62 §4. QCF V2 «بشرط رخصته الرسمية من موقعه، وإن لم تُوجد فلا»، وورش «من طبعة المجمع وحدها إن وُجدت»، وخط «حفص العثماني» استثناءً من §8 «بشرط رخصته». قُرئ كل ما يلي من مواقع المجمع نفسها يوم 1 نوفمبر 2026، ولا تُعدّ النسخ عند غيره (GitHub، Arch، Debian، QUL) رخصة.

**النتيجة:**
- «حفص العثماني» بُني خطًا ثالثًا لنص القراءة، بإصداره 0.13 وحده.
- **وبقرار طلال (الملحق 0072-add65، 1 نوفمبر 13:31):** صار نص المجمع العثماني مصدرًا ثانيًا للقرآن، فبُنيت «صفحة» بنص المجمع وخطوطه، وسبعة مصاحف منها ورش (القسم «طبقة النص العثماني» أدناه).
- وخطوط صفحات QCF V2 لم تُبنَ: لا رخصة لها من المجمع.

### ما في مواقع المجمع
- **موقع الخطوط:** https://fonts.qurancomplex.gov.sa/ وفيه «الخطوط» و«القراءات العشر» https://fonts.qurancomplex.gov.sa/ten-readings و«المدرجات». لا صفحة شروط فيه. وتذييل كل صفحة: «جميع الحقوق محفوظة لمجمع الملك فهد لطباعة المصحف الشريف © 2022».
- **سياسة مواقع المجمع:** https://policy.qurancomplex.gov.sa/ (ويحيل إليها https://qurancomplex.gov.sa/privacypolicy/)، فقرة «ترخيص الاستخدام»:
  > إن جميع محتويات مواقع مجمع الملك فهد لطباعة المصحف الشريف ، بما فيها النصوص والرسوم والصور ومصنفات البيانات، وقوائم العناوين، كل ذلك ملكٌ لمجمع الملك فهد، تحميه قوانين حقوق التأليف والنشر السعودية والدولية، باستثناء بعض الخدمات، والملفات الحاسوبية، والأدوات البرمجية، وغيرها التي يصـرِّح المجمع بإتاحتها للاستخدام العام.

### 1. خط «حفص العثماني» (KFGQPC HAFS Uthmanic Script): بُني بالإصدار 0.13
- **الإصدارات في صفحته** https://fonts.qurancomplex.gov.sa/hafs-reading:
  - 3.0 (`fonts/KFGQPC-Hafs-V30.zip`، الخط 301,356 بايت).
  - 2.2 (`fonts/legacy/UthmanicHafs_v22.zip`).
  - 0.13 (`fonts/legacy/UthmanicHafs1_Ver13.zip`، «بإستخدام الوصلات الأبجدية أو الوصلات الكتابية (Ligature)»، الخط `UthmanicHafs1 Ver13.ttf` 230,172 بايت).
  - وفي صفحة «القراءات العشر» رابط 2.1 (`wp-content/uploads/2023/11/UthmanicHafs_v2-1.zip`).
- **الرخصة:** لا نص لها في الصفحة. نصها داخل ملف الخط الرسمي (جدول `name`، المعرّف 13)، واحد حرفًا بحرف في 0.13 و2.1 و3.0:
  > ELECTRONIC END-USER LICENSE AGREEMENT
  > By installing this Font You accept all the terms and conditions of this Agreement.
  > Copyright (c) 2010 by King Fahd Glorious Quran Printing Complex (KFGQPC), AlMadinah AlMunawarrah, Kingdom of Saudi Arabia. All Rights Reserved. KFGQPC retains full title and ownership of this Typeface both as artwork and font software. This Agreement does not grant you any intellectual property rights in the Font.
  > Permission is hereby granted, Free of Cost, to any person obtaining a copy of this Font accompanying this license, the rights to Use, Copy, Distribute, subject to the following conditions:
  > 1. The Font Software cannot be Sold, Modified, Altered, Translated, Reverse Engineered, Decompiled, Disassembled, Reproduced or Attempted to discover the Source Code of this Font in no means.
  > 2. The Font Software is provided "AS IS", and KFGQPC makes no warranties as to its use or performance, fitness for a particular purpose. […]
  - وحقل الحقوق (المعرّف 0): «All rights reserved. This Font is the property of King Fahd Glorious Quran Printing Complex, and may not be reproduced, modified without the express written approval of King Fahd Glorious Quran Printing Complex.»
  - و`fsType` = 0 (التضمين مسموح في علامة الخط).
  - **القراءة:** الاستعمال والنسخ والتوزيع مجانًا مسموحة، فالحزم في التطبيق جائز بالملف كما هو. والممنوع: البيع، والتعديل، فلا تقطيع (subset) ولا تحويل إلى woff2. وفي البند 1 كلمة «Reproduced» بجانب «Copy, Distribute»، وهو سؤال لطلال إن احتيج إليه.
- **التغطية:** حروف `quran.jsonl` 55 محرفًا.
  - 3.0 و2.1 و2.2 ليس فيها **U+0622 «آ» (ألف المد)**، وهي في (أ) 1,511 مرة في 1,286 آية و315 كلمة مختلفة. فـWebKit (محرك الآيفون) يرسم «آ» بخط بديل فتنقطع الكلمة، مثل «وَبِالْآخِرَةِ» (البقرة 4) تظهر «وَبِالْ آ خِرَةِ». وإصلاحه يحتاج نصًا آخر (U+0622 ← U+0627 U+0653) أو تعديل الخط، وكلاهما ممنوع.
  - **0.13 فيه الـ55 كلها.** وفي WebKit وكروم: الآيات الـ6,236 كلها بحروف الخط نفسه، ولا حرف يأتي من خط بديل (قياس عرض كل آية بخطّين بديلين مختلفين جدًا خلفه، والفرق صفر). والفحص نفسه يكشف الـ1,286 آية في 3.0 على WebKit، فهو يميّز.
- **ما بُني:**
  - «حفص العثماني» خيار ثالث في «خط المصحف» في «الخط والحجم»، بجانب أميري وأميري قرآن: لمسة واحدة، ويُحفظ مع إعدادات القارئ.
  - الملف كما نشره المجمع بايتًا ببايت (SHA-256 `5e3147614e9ad3be…`)، لأن الرخصة تمنع التعديل: لا تقطيع ولا woff2. في `web/src/quran/fonts/UthmanicHafs1-Ver13.ttf`.
  - على الويب لا يُنزَّل إلا حين يُختار، ثم يبقى للقراءة بلا إنترنت (`quran-fonts` في عامل الخدمة). وفي التطبيقين داخل الحزمة.
  - النص لا يتغير: الخط يرسم نص (أ) كما هو. والاختبارات: `worker/test/reader-hafs-font.test.ts` (الملف الرسمي، والرخصة، وكل محرف من الـ6,236 في جدول الخط)، و`web/e2e/reader-c-hafs.spec.ts` (اللمسة، والنص نفسه، والآيات الـ6,236 في WebKit بلا خط بديل)، و`worker/test/quran-text-6236.test.ts` كما هو.
- **سؤال لطلال:** البند 1 من الرخصة يمنع «Reproduced» بجانب إذن «Copy, Distribute». قرأناه منعًا لإعادة صنع الخط، لا لنسخ الملف، لأن الإذن صريح في النسخ والتوزيع.

### 2. صفحات المصحف بخطوط QCF V2: لا رخصة في مواقع المجمع، فلم تُبنَ
- لا تنشر مواقع المجمع خطوط QCF V2 (خط لكل صفحة من 604)، ولا رخصة لها: ليست في موقع الخطوط، ولا في صفحة التطبيقات https://qurancomplex.gov.sa/apps/، ولا في «خدمة تضمين المحتوى» https://qurancomplex.gov.sa/embed-isdarat/ (إطارات iframe لكتب مصورة على موقعهم، لا ملفات).
- أقرب ما في المجمع: برنامج «مصحف المدينة النبوية للنشر الحاسوبي» لويندوز https://nashr.qurancomplex.gov.sa/ (الإصدار 3.16، 134 ميغابايت)، «يتضمن خط الرسم العثماني الموافق لمصحف المدينة النبوية بروايتي حفص وورش»، وليس في صفحته نص رخصة لإعادة توزيع خطوطه. **ثم (الملحق 0072-add129 §2):** نُزّل الإصدار 3.16 وفُتح للقراءة وحدها في `data/sources/qurancomplex-nashr/` (خارج git) دون أن يُشغَّل، وأُخذ منه ملفان وحدهما لترويسة طبعة 1439: إطار السورة `Hafs-souraframe.png` وخط اسمها `QCF4_QBSML.ttf`، يُعرف كل منهما ببصمته SHA-256 ويُنسخ كما هو بالسكربت `scripts/qf/mushaf-assets.mjs` إلى `web/public/mushaf/nashr/` (خارج git). الإطار والخط مستعملان بإذن حصل عليه طلال (4 نوفمبر 2026). وأساس الإذن إفادة طلال بأن المجمع أبلغه به، وقد اعتمدها بصفته مالك التطبيق (توجيهه 5 نوفمبر 2026). ولم يطّلع المنفّذ على وثيقة الإذن، والقرار في `docs/DECISIONS.md`.
- النسخ المعروفة من QCF V2 (Quran.com وQUL) عند غير المجمع، فلا تُعدّ رخصة بشرط طلال.
- **ولو وُجدت الرخصة:** خطوط QCF ترمّز كل كلمة برمز خاص (منطقة الاستعمال الخاص) لا بحروفها، فالنص المرسوم طبقة رموز غير `quran.jsonl`، ويحتاج جدول تحويل من خارج المجمع.
- **طريق مرخّص من غير المجمع (سؤال لطلال):** شروط Quran Foundation (المصدر «ك») §3.1، بنصها: «except for caching and bundling font files and Mushaf images as described below. A Developer may cache or bundle font files and Mushaf images obtained through QF APIs or documented CDN URLs for use in an Application if the Developer maintains an active account in the Developer Console and credits Quran Foundation in a reasonably accessible place in the Application or its associated credits. The files may be distributed only as an integrated part of the Application.» هذا لا يحقق شرط «من موقع المجمع» حرفيًا، ويبقى فيه قيد رموز الكلمات أعلاه.

### 3. ورش: طبعة المجمع موجودة، ونصها ليس من (أ)، فلم تُبنَ (ثم بُنيت بقرار add65، أدناه)
- **الموجود:** «الخط الحاسوبي (يونيكود) لرواية ورش 3.0» https://fonts.qurancomplex.gov.sa/warsh-reading (`KFGQPC-Warsh-V30.zip`، 1.05 ميغابايت: الخط وملف Word بالمصحف كاملًا برواية ورش)، برخصة الخط نفسها نصًا (حقوقه 2008، ورقم الإيداع 1430/7270).
- **المانع:** نص ورش ليس في (أ)؛ مصدرنا للنص القرآني حفص وحده. ونص ملف Word من qurancomplex.gov.sa، وهو في الجدول (هـ) «مقارنة يدوية فقط، لا تُفهرس». فإدخاله مصدرًا جديدًا للنص قرار لطلال.

## طبقة النص العثماني: مصاحف المجمع (الملحق 0072-add65 §1–§2، الوكيل ج)

**القرار (طلال، 1 نوفمبر 13:31):** نص المجمع العثماني الرسمي مصدر ثانٍ للقرآن، لصفحات المصحف والتجويد وورقة الكلمة، والنص الإملائي يبقى في بقية التطبيق. والنص من ملفات المجمع نفسه، بخطوطه.

- **المصدر:** في صفحة «القراءات العشر» https://fonts.qurancomplex.gov.sa/ten-readings لكل رواية ملف مضغوط فيه خطها، وملف Word «يتضمن المصحف الشريف كاملاً مكتوباً بهذا الخط». نزّلناها كلها في 1 نوفمبر 2026 إلى `data/raw/qurancomplex/` (خارج git).
- **الرخصة:** الملف المضغوط يحمل الخط وملف Word معًا، والرخصة في كل خط هي نص «حفص» نفسه أعلاه (الاستعمال والنسخ والتوزيع مجانًا، بلا بيع ولا تعديل؛ `fsType` 0). وسياسة المجمع تستثني «الملفات الحاسوبية … التي يصرِّح المجمع بإتاحتها للاستخدام العام». ولا نص رخصة منفصل لملف Word.
- **قاعدة طلال:** «نشر المحتوى الصحيح لا يتوقف على إذن ناشر» (الملحق 0072-add64 §2). وطبّقناها هكذا: النص يُنشر من ملف المجمع نفسه بلا تغيير حرف، منسوبًا إليه باسمه وروايته وطبعته في سطر تحت البسملة وفي «المصادر والشكر»؛ والخطوط، وهي برامج لها رخصة مكتوبة، بشرط رخصتها: كما هي بايتًا ببايت.
- **الاستخراج:** `scripts/ingest/qurancomplex-uthmani.mjs`.
  - النص هو نص كل فقرة بترتيبه، وفاصل السطر `<w:br/>` مسافة (كان ضياعه يلصق كلمتين في قالون والدوري؛ صُحّح بعد مراجعة Opus).
  - السورة تبدأ بعنوانها «سُورَةُ …»، ولو جاء في فقرة الآية الأخيرة قبله (ملف قالون يضع عنوان البقرة في فقرة آخر الفاتحة)، والفقرة بعده بلا رقم بسملتها.
  - والآية تنتهي برقمها.
  - والكلمات مقسومة على المسافات كما في الملف، وعلامة الحزب «۞» في أول الآية تُحفظ وحدها.
  - ولا يدخل مصحف إلا إذا كان لكل سورة عنوانها وبسملتها (عدا التوبة، وبسملة الفاتحة آيتها الأولى)، وجرى ترقيمها 1، 2، 3… بلا نص زائد ولا عنوان داخل آية.
  - **المجموع كما يرقّمه ملف المجمع،** وكل روايتين لقارئ واحد متفقتان (حفص وشعبة 6,236، ورش وقالون 6,214، البزي وقنبل 6,220). أما الدوري فـ6,217، وهو غير العدّ البصري المشهور (6,204)، وملف السوسي بالبنية نفسها. سؤال لطلال: يُسأل المجمع عن العدّ الذي اتبعه؟
- **الناتج:** ملف لكل مصحف في `web/public/uthmani/<key>.json` (السورة، والآية، والكلمات)، وخطه في `web/public/uthmani/fonts/` كما هو.
  - **ملفات النص خارج git** (القسم 7: لا نصوص المصادر كاملة في المستودع)، يبنيها السكربت قبل كل بناء للويب والتطبيقين من `data/raw/qurancomplex`. وفي git الفهرس `index.json` والخطوط وحدها.
  - وبلا الملفات تعرض «صفحة» نص (أ) كما كانت.

| المصحف | الملف | الآيات | الكلمات | الحجم مع الخط |
| --- | --- | --- | --- | --- |
| رواية حفص عن عاصم الكوفي (الإصدار 3.0) | `KFGQPC-Hafs-V30.zip` | 6,236 | 77,432 | 1.9 م.ب |
| رواية ورش عن نافع المدني (3.0) | `KFGQPC-Warsh-V30.zip` | 6,214 | 77,439 | 1.9 م.ب |
| رواية قالون عن نافع المدني (3.0) | `KFGQPC-Qalun-V30.zip` | 6,214 | 77,428 | 1.9 م.ب |
| رواية البزي عن ابن كثير المكي (3.0) | `KFGQPC-Bazzi-V30.zip` | 6,220 | 77,429 | 1.9 م.ب |
| رواية قنبل عن ابن كثير المكي (2.0) | `UthmanicQunbul_V20.zip` | 6,220 | 77,430 | 1.8 م.ب |
| رواية الدوري عن أبي عمرو البصري (2.0) | `UthmanicDouri_V20.zip` | 6,217 | 77,428 | 1.9 م.ب |
| رواية شعبة عن عاصم الكوفي (3.0) | `KFGQPC-Shubah-V30.zip` | 6,236 | 77,432 | 1.8 م.ب |

- **لم يدخل:** رواية السوسي (`KFGQPC-Susi-V30.zip`): ملف Word يرقّم الملك 1–8 ثم 10–31، فآيات السورة ثلاثون برقم ناقص. ولا نصحح ترقيم المجمع من عندنا. سؤال لطلال: يُراسَل المجمع؟
- **الفحص حرفًا بحرف** (`worker/test/uthmani-layer.test.ts`)، لكل مصحف، على ملفات المجمع حين تكون في `data/raw`:
  - **كلمة بكلمة، بفحص لا يمر بالمستخرج:** نص كل `<w:t>` في الملف بترتيبه، والفاصل والفقرة مسافة، مقسومًا على المسافات، هو كلماتنا بترتيبها: العنوان، والبسملة، و«۞»، وكلمات الآيات. والأرقام وحدها خارج المقارنة، وعددها مجموع الآيات (6,236 لحفص).
  - ولكل سورة عنوانها وبسملتها، ولا عنوان داخل آية.
  - والخط هو ملف المجمع بايتًا ببايت.
  - وحفص آيات القارئ نفسها، سورة سورة (وشعبة بالعدّ نفسه).
  - **عدد كلمات حفص 77,432،** والمشهور 77,429 أو 77,430؛ فقبل ربط التجويد وورقة الكلمة بمواضع الكلمات (add66) تُقارن القسمة بفهرس كلمات QUL.
- **WebKit:** كل آية من كل مصحف تُرسم بحروف خطه وحده، بلا خط بديل (`web/e2e/reader-c-mushaf.spec.ts` بأداة `web/e2e/helpers/webkit-fallback.mjs`، لكل مصحف).
- **في القارئ:**
  - «صفحة» تعرض نص المصحف المختار بخطه. حفص (الافتراضي) في صفحات المدينة من حقل `page` في (أ)، والآية نفسها تُلمس كما كانت، والتلاوة تظلّلها، والفتح على آية ينزل إليها. ولا لمسة جديدة: لمس الكلمة وورقتها للوكيل التالي (add66).
  - والروايات الأخرى (ورش، قالون، البزي، قنبل، الدوري، شعبة) بترقيمها هي، نصًا واحدًا للسورة بلا تقسيم صفحات، ولا تُربط بآيات القارئ: لا لمس للآية، ولا تلاوة حفص فوقها (يختفي «استمع»). **سؤال لطلال:** اللمس فيها، والتلاوة بروايتها إن وُجد لها مصدر.
  - «۞» حيث هو في الملف، قبل الآية.
  - «خط المصحف» في «الخط والحجم» لنص «آيات» وورقة الآية، وسطر تحته يقول ذلك؛ و«صفحة» بخط مصحفها دائمًا (خط القراءة لا يرسم كل الرسم العثماني).
  - واختيار المصحف في «الخط والحجم» → «المصحف في صفحة»: اسم الرواية وطبعتها وحجمها قبل التنزيل، ولمسة واحدة.
  - على الويب يُنزَّل حفص وخطه (1.9 م.ب) أول ما تُفتح «صفحة»، وغيره حين يُختار، ويبقى للقراءة بلا إنترنت (`uthmani` في عامل الخدمة، بعنوان فيه بصمة النص فيصل التصحيح، ولا يُحفظ إلا JSON أو خط). وإن تأخر فوق 4 ثوانٍ أو غاب عرضت «صفحة» نص (أ). وفي التطبيقين داخل الحزمة (APK أندرويد 38.1 ← 42.9 م.ب).
  - ويختفي اختيار المصحف حيث لا تُخدم الملفات.
  - **النشر:** السكربت يجد `data/raw/qurancomplex` في النسخة الرئيسية حين يعمل في شجرة نظيفة (`scripts/deploy.sh`)، فيدخل النص في النشر.
  - وسطر المصدر تحت البسملة: «{الرواية}، الخط الحاسوبي للمجمع، الإصدار {…}، مجمع الملك فهد لطباعة المصحف الشريف».
  - **الطبعة:** في ملفات المجمع رقم إصدار الخط الحاسوبي وحده، لا اسم طبعة المصحف المطبوع ولا تاريخها (وفي خط ورش رقم الإيداع 1430/7270). فالسطر يذكر ما في الملف. سؤال لطلال: هل يُكتب «مصحف المدينة النبوية» لحفص؟
- **للوكيل التالي (التجويد وورقة الكلمة):** `web/src/quran/uthmani.ts`: `uthmaniAyah(sura, aya, key)` تعطي كلمات الآية، و`loadMushaf(key)` الملف كله، و`mushafFamily(key)` و`addMushafFont(key)` خطه، و`ayahText(a)` نص الآية كما تعرضه «صفحة».
- **CLAUDE.md:** صف المجمع في القسم 2 (اليوم في «هـ»: مقارنة يدوية) والقسم 8 (الآيات بأميري) يكتبهما المنسّق بقرار add65، ومعهما المهارة `sources-terms`.

## الملحق 0072-add62 §3: القرّاء العشرة المستبعدون (الوكيل ج)، لم يعد منهم أحد

**القرّاء:** الشريم (31)، والحصري (118)، والمنشاوي (112)، والأخضر (1)، وبصفر (60)، والسويسي (77)، والجهني (62)، والقاسم (67)، ونبيل الرفاعي (87)، والحذيفي (74). قُرئت رخصة كل مصدر ثانٍ يوم 1 نوفمبر 2026:

| المصدر | من فيه من العشرة | الرخصة بنصها | النتيجة |
| --- | --- | --- | --- |
| Quran.com (`api.quran.com/api/qdc/audio`، والصوت على `download.quranicaudio.com`) | الشريم (10)، والحصري (6)، والمنشاوي (9) | https://quran.com/terms-and-conditions (آخر تحديث 28 يوليو 2026): §1.4 «available by means of the Service FOR YOUR PERSONAL, NON-COMMERCIAL USE ONLY»؛ §2.2 (vi) «distribute or link the Service to multiple Mobile Devices or other services» و(viii) «use the Service for data mining, scraping, crawling, redirecting, or compiling a collection of listings or data for any purpose»؛ §2.3 «you will not copy, reproduce, alter, modify, create derivative works from, rent, lease, loan, sell, distribute or publicly display any of the Content (except for your own personal, non commercial use) accessed by the Service without the prior written consent of Quran.com» | **لا تسمح** بأخذ التوقيت إلى تطبيق آخر ولا بربط صوتها |
| QuranicAudio.com (مضيف ملفات Quran.com) | — | https://quranicaudio.com/about: «Mp3s on this site may be downloaded and used for personal use free of charge. However, you may not use these files for commercial purposes as many of these files have rules and regulations that prevent their sale except by the publishing companies.» | استعمال شخصي فقط؛ لا إذن لتطبيق |
| EveryAyah.com | بصفر، والحصري، والحذيفي، والأخضر، والمنشاوي، وغيرهم (ملف لكل آية) | لا نص رخصة ولا شروط في https://everyayah.com/ ولا في `/data/` ولا في صفحة التلاوات؛ و«Contact Us» يحيل إلى quran.zendesk.com | **لا رخصة مكتوبة**، فلا يُستعمل (المعيار نفسه الذي أوقف موارد QUL) |
| Quran Foundation API (المصدر «ك»، بحساب طلال) | لم يُتحقق بلا مفاتيح؛ وهي خلفية Quran.com، فالمتوقع الثلاثة أنفسهم | https://api-docs.quran.foundation/legal/developer-terms (آخر تحديث 2026-10-11): «QF Content: Quran text, translations, metadata, audio […]»؛ §2.2 «Developer may display QF Content to end users within the Application»؛ §3.1 «Cache or store QF Content longer than 1 week unless it is obtained and maintained through the Content Sync APIs […]»؛ «The Content Sync storage exception does not itself authorize distributing a prepackaged database or build-time bundle of QF Content.» وفي Content Sync مجموعة `chapter_recitations`: «Chapter audio file rows and associated verse and word timing segment rows.» | **تسمح بشروط:** من الخادم وحده بتوكن، ولا حزم للتوقيت في التطبيق، ومزامنة كل 7 أيام، والإنتاج لم يُمنح بعد (Prelive). ولا مفاتيح محلية للتجربة. ولم يُبنَ: قرار لطلال |

- **فحص التوقيت** (الفحوص نفسها في `scripts/ingest/recitation-timing.mjs`): أربعة طلبات مفردة للتحقق من الرخصة والصلاحية وحدها، لا جمعًا، ولم يُحفظ منها شيء في المستودع، لأن شروط Quran.com تمنع جمع البيانات:
  - الحصري: الفاتحة 7 آيات (في mp3quran 6)، والتوبة 129، بلا خلل.
  - المنشاوي: التوبة 129 (في mp3quran 128)، بلا خلل.
  - الشريم: التوبة 129، لكن بدء كل آية قبل نهاية سابقتها بنحو 9 مللي ثانية (9:2 تبدأ 8371 وسابقتها تنتهي 8380)، فيفشل في «لا فجوة سالبة» كما هو.
- **السبعة الباقون** (الأخضر، وبصفر، والسويسي، والجهني، والقاسم، والرفاعي، والحذيفي) ليسوا في قائمة Quran.com، وتلاواتهم المفردة عند EveryAyah بلا رخصة.

## الملحق 0072-add62 §3: صور القرّاء (الوكيل ج)

**القاعدة:** صورة لكل قارئ من مصدر برخصة تسمح: صفحة القارئ في مصدر الصوت نفسه، أو ويكيميديا كومنز برخصتها، مع الإسناد في «المصادر والشكر». ولا صورة مولّدة لشخص حقيقي. قُرئ كل ما يلي يوم 1 نوفمبر 2026.

- **mp3quran.net:** لا صور للقرّاء. صفحة القارئ (مثل https://www.mp3quran.net/ar/sds) فيها شعار الموقع وصور إصدارات فقط، و`/api/v3/reciters` بلا حقل صورة.
- **ويكيميديا كومنز:** بحثٌ واحد في ويكي بيانات (الصورة P18 لكل قارئ باسمه العربي)، وبحث في ملفات كومنز باسمه العربي والإنجليزي، للقرّاء الثمانين الذين لا صورة لهم. وقُرئت رخصة كل ملف من صفحته (`extmetadata`).

### المضافة (4)، كلها CC BY-SA 4.0 «Own work» بمؤلف مسمّى، والقص يبقى تحت رخصتها
| القارئ (رقم mp3quran) | الملف | المؤلف كما في كومنز | ملاحظة |
| --- | --- | --- | --- |
| أحمد نعينع (9) | https://commons.wikimedia.org/wiki/File:DrAhmedNeinaa.jpg | NeinaaQari | |
| شيرزاد عبدالرحمن طاهر (38) | https://commons.wikimedia.org/wiki/File:الشيخ_المقرئ_شيرزاد_عبدالرحمن_طاهر_الأمين_العام_لمجمع_القران_الكريم_بالشارقة.jpg | Sherzaad1 | بيانات الكاميرا في الملف (FinePix S5Pro، 2009) |
| صابر عبدالحكم (39) | https://commons.wikimedia.org/wiki/File:المقرئ_صابر_عبد_الحكم_أيمن_ذو_الغنى.jpg | أيمن ذو الغنى (Ayman dhū alghiná) | صورة لاثنين: القارئ وأيمن نفسه، فالتقطها غيره بكاميرته (Sony DSC-WX200) ورفعها «عمله»، كعادة رفعه في «Photos of Ayman ZouLghina». قُصّ القارئ وحده، وعُرف أيمن من صوره الأخرى |
| عبدالعزيز الأحمد (55) | https://commons.wikimedia.org/wiki/File:صورة_شخصية_عبد_العزيز_الأحمد.jpg | أيمن ذو الغنى (Ayman dhū alghiná) | مصوّر صورة القطامي نفسه، والإسناد العربي باسمه العربي كصورة القطامي |

- **المعالجة:** كما في الصور المعتمدة (رد 0054 أ1): قص إلى الرأس والكتفين، وتفريغ على أبيض بـ rembg 2.0.61 ونموذج `u2net_human_seg`، و336×336، وJPEG بجودة 90 (جداول التكميم نفسها في الصور الست). وصورة نعينع مُسحت منها بقية الأريكة خلف كتفه من القناع يدويًا. ولا تعديل غير ذلك، ولا توليد.
- **الإسناد:** صف لكل صورة في `data/sources.json` (مجموعة «التلاوة» في «المصادر والشكر»)، باسم المؤلف والرخصة ورابط الملف، بالعشر؛ وصف في `docs/COMPONENTS.csv`.

### وُجدت ولم تُستعمل
- **مراجعة Opus، ولم تُستعمل لضعف الملكية أو الجودة:**
  - سعد الغامدي (30): `File:Saad_al_Ghamdi.jpg` (CC BY-SA 4.0): صورة استوديو متداولة، مكبّرة أو «مرمَّمة» آليًا، رُفعت من الجوال بتاريخ «1970-01-01» من حساب باسم قارئ آخر.
  - صلاح البدير (43): `File:Salah_Ibn_Mohammed_Al_Budair.jpg` (CC BY-SA 4.0): المؤلف `[[User:Lafdi93|Salah Al Budair]]`، حساب يظهر باسم الشيخ نفسه لصورة «عمله»، وكانت في «Unidentified men» حتى 2020.
  - عبدالرشيد صوفي (258): `File:Abdul-Rachid_Soufi.png`: رفعها حساب Califarax1990 «من» الشيخ نفسه، و`{{self|cc-by-sa-4.0}}` يناقض ذلك، والرخصة المقروءة «Public domain» عبر `{{PD-Somalia}}`، وهي صورة احترافية في مناسبة.
  - الزين محمد أحمد (13): `File:الزين_محمد_أحمد.png` (CC BY-SA 4.0): لقطة تلفاز مفرّغة، فحقها للقناة، والأصل 578×484.
  - رعد محمد الكردي (221): `File:Raad_Mohammad_Al_Kurdi.png` (CC BY-SA 4.0، Radi omar): الأصل 300×350، فالقص مكبّر ودون جودة الست. سؤال لطلال: تُقبل بكلمته؟
### وُجدت ولم تُستعمل
- **رخصة مكتوبة من الرافع لصورة أخذها من موقع آخر، والمؤلف «Unknown author»:**
  - عبدالبارئ الثبيتي (49): https://commons.wikimedia.org/wiki/File:Abdulbari_ath-Thubaity_delivering_sermon_at_Prophet's_Mosque_Medina.jpg، CC BY-SA 4.0، المصدر peopleofmadina.com.
  - عبدالله المطرود (59): https://commons.wikimedia.org/wiki/File:Abdullah_Al_Matroud.jpg، CC BY-SA 4.0، المصدر tvquran.com.
  - عبدالله البعيجان (58): https://commons.wikimedia.org/wiki/File:Abdullah_Al-Baijan.jpg، CC0، المصدر almowaten.net.
  - علي جابر (76): ثلاثة ملفات CC BY-SA 3.0 مصدرها alijaber.net، و`File:الشيخ_علي_جابر.png` CC0 «Own work» بتاريخ 2025 للشيخ المتوفى 2005، وعليها آثار ترميم آلي، فلم تُستعمل.
- **الهوية غير مؤكدة:** عادل ريان (48): `File:الشيخ_عادل_ريان_2013-11-02_16-56.jpg` (CC BY-SA 3.0) فيها ثلاثة رجال بلا تعيين.
- **دون جودة الصور المعتمدة:** أحمد عيسى المعصراوي (289): `File:Ahmed_elmasrwy.png` (CC BY 3.0، من يوتيوب) 190×371 والوجه نحو 40 بكسل؛ ومنصور السالمي (245): `File:Mansurahsalme.jpg` (CC BY-SA 4.0) لقطة فيديو والميكروفون على الفم.


### بلا صورة مرخّصة: يبقى الرمز الحالي (76 قارئًا)
إبراهيم العسيري، شيخ أبو بكر الشاطري، أحمد الحواشي، أحمد صابر، أكرم العلاقمي، إدريس أبكر، الزين محمد أحمد، توفيق الصايغ، خالد الجليل، خالد القحطاني، خالد عبدالكافي، خليفة الطنيجي، داود حمزة، سعد الغامدي، سهل ياسين، زكي داغستاني، صالح الصاهود، صالح الهبدان، صلاح البدير، صلاح الهاشم، صلاح بو خاطر، عادل ريان، عبدالبارئ الثبيتي، عبدالبارئ محمد، عبدالعزيز الزهراني، عبدالله البعيجان، عبدالله المطرود، عبدالله خياط، عبدالمحسن الحارثي، عبدالمحسن العبيكان، عبدالهادي أحمد كناكري، عبدالودود حنيف، عبدالولي الأركاني، علي جابر، عماد زهير حافظ، فارس عباد، نعمة الحسان، هاني الرفاعي، محمد الطبلاوي، محمد أيوب، محمد صالح عالم شاه، محمد عبدالكريم، ماجد الزامل، خالد المهنا، جمعان العصيمي، يوسف بن نوح أحمد، محمد رشاد الشريف، أحمد الطرابلسي، أحمد عامر، بندر بليله، وديع اليمني، رعد محمد الكردي، عبدالرحمن العوسي، محمد خليل القارئ، إبراهيم الدوسري، عبدالرحمن الماجد، عبدالله الموسى، عبدالله الخلف، منصور السالمي، محمد البخيت، أحمد خليل شاهين، عبدالرشيد صوفي، أحمد النفيس، أحمد ديبان، بيشه وا قادر الكردي، هيثم الدخين، عبدالعزيز التركي، أحمد عيسى المعصراوي، سيد أحمد هاشمي، خالد كريم محمدي، حسن صالح، صالح الشمراني، عيسى عمر سناكو، أنس العمادي، محمد برهجي، حسن الدغريري.

## الملحق 0072-add71: Quran Foundation (ك) للقرّاء العشرة وصفحات المصحف (1 نوفمبر)

**المرجع:** https://api-docs.quran.foundation، قُرئ يوم 1 نوفمبر 2026. النصوص بحروفها:

- **شروط المطوّرين** (https://api-docs.quran.foundation/legal/developer-terms، «Last updated: 2026-10-11»):
  > §1 «QF Content: Quran text, translations, metadata, audio, reflections, and any other content returned by the APIs.»
  >
  > §2.2 «Developer may display QF Content to end users within the Application, provided that: The text of the Quran is not modified in any way. QF Content is not sold, sublicensed, or redistributed, except as expressly permitted below.»
  >
  > §2.2 «Private backend versus redistribution. Serving QF Content from a Developer-controlled backend within the Application's end-user experience is not, by itself, redistribution.»
  >
  > §3.1 «Cache or store QF Content longer than 1 week unless it is obtained and maintained through the Content Sync APIs listed under Content Available for Offline Sync, or consists of font files or Mushaf images cached or bundled as described below. If a content resource is available through Content Sync, Content Sync is the only permitted path for obtaining and maintaining an offline copy of that resource; do not build an offline copy from regular API responses. When using Content Sync, you must perform a next sync at least every 7 days when connectivity to QF permits and apply all available changes. This ongoing obligation applies to copies kept on a backend or an offline device. If connectivity to QF is unavailable for longer than seven days, the Application may continue using its previously synced Content Sync copy; perform a next sync promptly when connectivity returns and apply the available changes.»
  >
  > §3.1 «Prepackaged content. The Content Sync storage exception does not itself authorize distributing a prepackaged database or build-time bundle of QF Content. Section 2.2's redistribution terms apply, except for caching and bundling font files and Mushaf images as described below.»
  >
  > §3.1 «A Developer may cache or bundle font files and Mushaf images obtained through QF APIs or documented CDN URLs for use in an Application if the Developer maintains an active account in the Developer Console and credits Quran Foundation in a reasonably accessible place in the Application or its associated credits. The files may be distributed only as an integrated part of the Application. They may not be offered separately to others—for example, through the Developer's own API, asset package, or standalone download.»
  >
  > §7 «Any non-public information disclosed by QF (including access tokens, rate-limit values, or unpublished documentation) is QF Confidential Information.»
- **Content Sync** (https://api-docs.quran.foundation/docs/tutorials/content-sync/getting-started/):
  > «Content Sync supports these resource groups: quran_core, mushafs, translations, word_by_word_translations, word_by_word_transliterations, tafsirs, recitations, chapter_recitations, and articles.»
  >
  > «chapter_recitations | Chapter audio file rows and associated verse and word timing segment rows.»
  >
  > «Prelive is for testing and development, and its Quran content dataset contains only Al-Fatihah (surah 1) and Al-Baqarah (surah 2)»
  >
  > «mushafs | Mushaf metadata, page mappings, and positioned words. Font files and images are not included.»
  - وفي «Full Copies and Recovery»: «All timestamp_* values and segment boundaries are milliseconds from the start of the chapter audio file. Each segments entry is [word_index, start_ms, end_ms]»، و«snapshot_not_found | The resource full copy is not public or no longer exists. | Treat the resource as unavailable locally».
- **التلاوة** (Content APIs 4.0.0: «List of Chapter Reciters»، و«Get chapter's audio file of a reciter»):
  > «Get list of available chapter reciters. Use these IDs with /chapter_recitations/{reciter_id}, /chapter_recitations/{reciter_id}/{chapter_number}, /audio/reciters/{reciter_id}/timestamp …»
  >
  > «Supports segments (boolean query param; default false). When segments=true, verse-level timestamp entries include segments ([word_index, start_ms, end_ms]). All time values are milliseconds.»
  - وأمثلتهم لـ`audio_url` كلها على `https://download.quranicaudio.com/…`.
- **الخطوط** (https://api-docs.quran.foundation/docs/tutorials/fonts/font-rendering/):
  > «Pixel-perfect Mushaf | QCF V2 | code_v2 + page_number»
  >
  > «QCF V2 (604 page files) https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/p{PAGE}.woff2»
  >
  > «Local font caching and bundling font files with your application are also allowed if both of these conditions are met: You maintain an active account in the Developer Console. You credit Quran Foundation somewhere reasonably accessible in your application or its associated credits, for example: "Quran fonts provided by Quran Foundation."»
  >
  > «This permission applies to font files served from the documented Quran Foundation font URLs for use in your application. The files may be distributed only as an integrated part of your application; they may not be offered separately through your own API, asset package, standalone download, or similar offering. … Other API data remains subject to those storage rules and, where applicable, the Content Sync documentation.»
  >
  > «Mushaf word data contains only Quran words and ayah-end markers. Neither the verse endpoints nor the Content Sync Mushaf snapshot include rows for surah headings or the bismillah»

**ما بُني** (`worker/src/qf-extras.ts`، و`web/src/quran/qf-extras.ts` و`qcf.ts` و`qcf-match.ts`؛ خلف `QF_EXTRAS`، مطفأ افتراضيًا):
- **القرّاء العشرة:** من العامل وحده: القائمة (العشرة فقط، وما اجتاز الفحص فقط)، وملف السورة وتوقيت آياتها وكلماتها، كاش ثلاثة أيام عند الحافة وثلاثة في المتصفح، فلا يتجاوز المجموع ستة أيام. والصوت يُشغَّل من `audio_url` الذي يعطيه QF، والمضيف المسموح `download.quranicaudio.com` وحده (أُضيف إلى CSP).
- **بلا إنترنت:** عبر Content Sync وحده (`/api/qf/sync/:qf`، لقطة `chapter_recitations` كاملة)، ويُزامَن الجهاز كل 6 أيام عند الاتصال، ويُحذف ما تغيّر ملفه أو اختفى. وخلف `QF_SYNC`؛ وما دام مطفأً تقول الواجهة: «تلاوة هذا القارئ للاستماع بالاتصال فقط، ولا تُنزَّل للاستماع بلا إنترنت.»
- **الصفحات:** خطوط QCF V2 (604 ملفات، 94 م.ب) تُجلب وقت البناء بـ`scripts/qf/qcf-fonts.mjs` من روابطهم الموثقة بلا مفتاح، خارج git (المستودع عام فيكون «standalone download»). وكلمات الصفحة ورموزها (`code_v2`) من العامل، لا تُحزم. ولا تُرسم الصفحة إلا إن طابقت كل كلمة فيها كلمة المجمع حرفًا بحرف.
- **حدود الفحص:** المطابقة على نصّي QF للكلمة (`text_qpc_hafs` و`text_uthmani`) لا على الرسم المرسوم نفسه (`code_v2`)، فهي تعتمد على صحة ربط QF بين الرمز ونصه. وتُرسم السورة كلها بالصفحات أو لا شيء منها، فلا تتكرر آية مقسومة بين صفحتين ولا تسقط.
- **لم يُختبر حيًا (بلا مفاتيح):** أن يسمح `download.quranicaudio.com` بالتنزيل من المتصفح (CORS)، وأن تكون الوقفات في بيانات QF ملتصقة بالكلمة كما في ملف المجمع؛ وإن كانت صفًّا مستقلًا فشلت الصفحة ورجعت إلى نص المجمع.
- **ذكر المصدر:** صف «Quran Foundation» في «المصادر والشكر»، وسطر في «القرّاء» وتحت مشغّل التلاوة، وسطر «خطوط صفحات المصحف من Quran Foundation» تحت سطر مصدر «صفحة».

## التجويد والكلمة بكلمة (الملحقات 0072-add64 §2 و0072-add65 §3–§4 و0072-add66، وكيل التجويد)

**الرخصة:** إذن الأسئلة الشائعة في QUL (https://qul.tarteel.ai/faq: «Yes, you can use QUL data in commercial projects») يكفي بقرار طلال (add64 §2)، ويُذكر المصدر لكل مورد في «المصادر والشكر» (`data/sources.json`، الصف `qul`) وتحت المعنى في ورقة الكلمة.

**التحميل بلا حساب:** واجهة QUL البرمجية المفتوحة (`https://qul.tarteel.ai/api/v1/chapters/<s>/verses`، ومساراتها في `config/routes.rb` من مستودعهم العام). جُلبت 114 سورة يوم 1 نوفمبر إلى `data/sources/qul/` (خارج git)، ولكل ملف بصمته ورابطه ووقته في `manifest.json` (798 ملفًا، 97 م.ب). السكربت `scripts/ingest/qul-fetch.mjs`.

### نص التجويد: أي الحقلين
| الحقل | حروفه تطابق حروف المجمع | وسومه |
| --- | --- | --- |
| `text_qpc_hafs_tajweed` (المورد 87، QPC Hafs Tajweed) | 6,233 آية من 6,236؛ والكلمات بنقاطها كلها 70,543 من 77,432 (الفرق رموز التنوين المفتوح U+065E/0657/0656 مقابل U+08F1/08F0/08F2) | **خطأ منهجي:** مدّ على واو أو ياء متحركة 4,575 مرة في 2,896 آية: «يَوۡمِ» (1:4)، وواو «وَإِيَّاكَ» (1:5) «مدّ لازم»، و«أَنۡعَمۡتَ» (1:7) «إدغام بغنة» |
| `text_uthmani_tajweed` (حقل الآية في الواجهة نفسها، وأحكامه كما في `lib/tajweed_rules.rb`) | 3,668 آية؛ والكلمات 73,189 من 77,432 بحروفها، و53,384 بنقاطها | لا مدّ على متحرك (صفر) |

- **بُني الثاني،** لأن اسم الحكم الخطأ يعلّم خطأً، وبشرط المطابقة نفسه.
- **الفرق في الباقي:** الياء الأخيرة غالبًا: «فِى» (U+0649) عنده و«فِي» (U+064A) عند المجمع، 303 كلمة من أول فرق في كل آية. لو عُدّتا حرفًا واحدًا لصارت 5,913 آية (سؤال لطلال).

### شرط المطابقة كما بُني (`scripts/ingest/qul-tajweed.mjs`)
1. تُقسم آية QUL عند مسافاتها، بلا رقمها، وتُقارن بكلمات المجمع للآية نفسها كلمة كلمة.
2. **حروف الكلمة:** ما بقي بعد نزع العلامات (\p{M}: الحركات والسكون والشدة والتنوين والحروف الصغيرة وعلامات الوقف)، والتطويل، وحروف التنسيق (ZWNJ)، و«۞».
3. **تُشحن الآية** إن كان عدد كلماتها عدد كلمات المجمع وحروف كل كلمة هي حروفه. وإلا فلا يُشحن منها شيء، فلا تُلوَّن آية بعضها.
4. **يوضع الحكم على كلمة المجمع بالحروف:** كل حرف بعلاماته وحدة، والوحدات في الكلمتين بالترتيب نفسه. ولا يُكتب من نص QUL شيء: الملفات أرقام مواضع في كلمة المجمع.
5. **نص المجمع لا يتغير منه حرف:** القطع تُجمع فتعود الكلمة نفسها (`worker/test/tajweed-0072.test.ts`، على كل آية مشحونة).
6. **النسبة لكل آية:** `docs/tajweed-match-per-ayah.csv` (السورة، والآية، والكلمات، والمطابق بنقاطه، والمطابق بحروفه، وهل شُحنت، للحقلين، والكلمة بكلمة).

### الكلمة بكلمة
- **الموارد:** الإنجليزية 92، والأردية 93، والبنغالية 94، والفرنسية 95، والإندونيسية 96، والتركية 99، والهندية 44 (من QuranWBW.com عبر QUL). ولا مورد للعربية ولا الملايوية ولا الإسبانية.
- **تُشحن لآية** قسمة QUL لكلماتها (`text_qpc_hafs` لكل كلمة) تطابق كلمات المجمع بحروفها: 6,224 آية.
- **1.3 (A7، القراران 9 و24):** قُرئت قائمة QUL يوم 12 نوفمبر 2026. لا مورد جديد لِلغاتنا: الروسية 97 تشترط إذنًا («Permission is required»)، والألمانية 472 بطاقتها «This resource is © copyrighted.»، فاستُبعدتا؛ والفارسية 91 والتاميلية 98 تأتيان من Quran Foundation. ويُذكر كل مورد مبني باسمه ورقمه في «المصادر والشكر» (`resources` في الصف `qul`). التفاصيل والروابط في `relay/w1/0072-review-queue/wbw-1.3/README.md`.
- **الفارسية والتاميلية من Quran Foundation (ك):** `GET /api/qf/wbw/<fa|ta>/<sura>` في `worker/src/qf-wbw.ts` خلف `QF_WBW`، عبر الخادم وحده، والكلمة تؤخذ إن كانت بلغتها (`language_name`) وإلا فلا، كما جاءت، ومعها «Quran Foundation»؛ ستة أيام كاش في المجموع.
- **ما لا مصدر له** (كل لغة عدا العربية والسبع والفارسية والتاميلية): الكلمة بالإنجليزية (92) موسومة «الإنجليزية»، ومعها معنى الآية البشري بلغة القارئ في ورقة الكلمة (`web/src/quran/word-meanings.ts`). ولا ترجمة آلية لمعنى كلمة.

### توقيت الكلمات: لم يُبنَ
- **صوتنا من mp3quran، وتوقيت QUL لملفات QuranicAudio وTarteel.** قيس بحدود الآيات على السور 1 و36 و112 لـ24 قارئًا لهم نظير:
  - لا زوج يطابق ملفنا؛ الفرق يتغير داخل السورة مئات المللي ثانية إلى ثوانٍ.
  - والخمسة المطابقون تمامًا (الطبلاوي، ونعينع، والعلاقمي، وسهل ياسين، والعجمي) بلا توقيت كلمات في QUL.
- **فلا تظليل للكلمة وقت التلاوة، ولا «استمع» للكلمة.** وورقة الكلمة بلا «استمع»، ولا صوت آلي للقرآن أبدًا.

### بعد الملحق 0072-add72 (1 نوفمبر): الحروف دائمًا حروف المجمع
**الفروق المسموح بها** فروق ترميز وحدها، في `EQUIVALENCES` من `scripts/ingest/qul-tajweed.mjs`، ويختبرها `worker/test/tajweed-0072.test.ts`:
- التنوين المفتوح: U+065E/0657/0656 عند QUL مقابل U+08F1/08F0/08F2 عند المجمع.
- والياء الأخيرة: ى عند QUL مقابل ي عند المجمع، في آخر الكلمة وحده.

**الآيات بأصنافها** (`docs/tajweed-match-per-ayah.csv`، العمود `kind`):

| الصنف | الآيات | ملوّنة؟ |
| --- | --- | --- |
| مطابقة كلها | 669 | نعم |
| لا فرق إلا الترميز المسموح | 161 | نعم |
| الحروف واحدة، والفرق في العلامات وحروف التنسيق | 4,876 | نعم، بالمفتاح `COLOR_MARK_DIFFERENCES` |
| فرق في حرف | 514 | لا، تُعرض بحروف المجمع بلا ألوان |
| عدد الكلمات مختلف | 16 | لا |
| **الملوّنة** | **5,706 من 6,236** | |

**العلامات وحروف التنسيق:**
- أكبرها التنوين المعتاد (U+064B/064C/064D) عند QUL مقابل التنوين المفتوح عند المجمع: 5,366 موضعًا. وليس من الترميز المسموح، لأن المسموح U+065E/0657/0656 وحدها. ووسوم QUL على هذه المواضع إدغام أو إخفاء، كما يدل عليه التنوين المفتوح عند المجمع.
- ومعه التطويل، وZWNJ، وشكل السكون، وفتحة أو مدة.
- وعلامات الوقف لا يؤخذ منها حكم: QUL تضعها أحيانًا قبل حرف صغير والمجمع بعده، كما في 34:12 و35:2 و35:11 و35:30 و35:41 و40:85.
- الألوان توضع على حروف المجمع بالموضع، والعلامات المعروضة علامات المجمع. فلا يظهر شيء مما كتبته QUL.
- وإن قُرئ «وحدها» على العلامات أيضًا، فالمفتاح `false` يلوّن 830 آية فقط.

**فروق الحروف (514 آية)، بالكلمات:**
- ى/ي في وسط الكلمة: 239، مثل «شَىۡءٍ» و«شَيۡءࣲ». وليست الياء الأخيرة.
- تطويل عند QUL مكان «ى» عند المجمع: 177، مثل «وَلَّـٰهُمۡ» و«وَلَّىٰهُمۡ».
- باء بلا نقط (U+066E) عند QUL مكان «ى»: 160، مثل «فَسَوَّٮٰهُنَّ».
- وأربع أخرى.

**«استمع» للكلمة:**
- مخفي، لا معطّل (`WORD_AUDIO = false` في `web/src/quran/word-audio.ts`).
- الموصل جاهز لعامل QF: `GET /api/qf/word-audio/<sura>/<aya>/<word>`، ويعيد `{ audio_url }`. يُطلب للآيات التي تطابق قسمتها قسمة QUL وحدها (`split` في ملف كل سورة).
- السطر الخفيف «المس أي كلمة لمعناها» ما دام الصوت مخفيًا.

## الملحقات 0072-add118 و0072-add119 و0072-add120: مصادر القارئ الموسَّع ورخصها (3 نوفمبر 2026)

> **الحال يوم 24 ديسمبر 2026 (عند الدمج في خط 1.4.0):** هذان القسمان والقسم 0072-add127 بعدهما سجل قراءة يوم 3 نوفمبر 2026، بُنوده بتاريخها. وعند الخلاف يغلب الأحدث، وهو `sources-terms` و`docs/DECISIONS.md` وصفوف `docs/COMPONENTS.csv`:
> - **IslamHouse:** لم يعد «خارج الثوابت» ولا «بانتظار إقرار طلال»: سجّله طلال بكلمته (8 نوفمبر، 0072-add158 §1.6)، وشروطه المكتوبة في `sources-terms` (0072-add160).
> - **«فتح الأقفال»:** ليس في shamela.ws، فتُرك (0072-add127 §3) ولا يُذكر في المصادر. و«تحفة الأطفال» وحدها بتعليقات الضباع، في المصدر (ج).
> - **صفحات QF:** في 1.4.0 لا يُحفظ جواب صفحة من الواجهة المعتادة فوق يوم، والنسخة على الجهاز من Content Sync وحده، وتُحذف إذا قال QF إن المورد لم يعد متاحًا (دمج `d9eca7a9a`). وخطوط الصفحات لا تدخل أي بناء، تُنزَّل باختيار القارئ (قرار طلال 5 نوفمبر، أدناه).
> - **البيئة:** `QF_ENV=production` على next منذ 1 نوفمبر (0072-add82).

قُرئ كل ما يلي يوم 3 نوفمبر 2026، ولم يُبنَ شيء ولم يتغير كود. كل نص منقول بحروفه من صفحته. والأسرار لم تُقرأ: ما احتاج مفاتيح Quran Foundation أُخذ من العامل `i-muslim-next` (طلبات GET مفتوحة)، أو كُتب ما يلزم للوصول إليه.
الخلاصة للمنسّق في `relay/w1/0072-review-queue/reader-qf/sources-summary.md`.

### 1. Quran Foundation (ك): الشروط بنصها

- **الرابط:** https://api-docs.quran.foundation/legal/developer-terms/ («Last updated: 2026-10-11»، لم تتغير منذ قراءة 1 نوفمبر). والعنوان https://api-docs.quran.foundation/legal نفسه يرد 404؛ وتحته صفحتان فقط: شروط المطوّرين، و`/legal/developer-privacy/`.
- **العرض والتعديل (§2.2):**
  > Developer may display QF Content to end users within the Application, provided that: The text of the Quran is not modified in any way. QF Content is not sold, sublicensed, or redistributed, except as expressly permitted below.
  >
  > Any snippets of QF Content must be presented in a manner that preserves their original context and meaning, and you may not arrange or display snippets in a way that alters or misrepresents the intended message of the source material.
  >
  > Private backend versus redistribution. Serving QF Content from a Developer-controlled backend within the Application's end-user experience is not, by itself, redistribution.
- **الجمع والحدود (§3.1):**
  > Attempt to extract, scrape, or index QF Content or User Data outside the API responses.
  >
  > Exceed published rate limits or quotas or attempt to circumvent technical restrictions.
- **التخزين (§3.1):**
  > Cache or store QF Content longer than 1 week unless it is obtained and maintained through the Content Sync APIs listed under Content Available for Offline Sync, or consists of font files or Mushaf images cached or bundled as described below. If a content resource is available through Content Sync, Content Sync is the only permitted path for obtaining and maintaining an offline copy of that resource; do not build an offline copy from regular API responses. When using Content Sync, you must perform a next sync at least every 7 days when connectivity to QF permits and apply all available changes.
  >
  > Prepackaged content. The Content Sync storage exception does not itself authorize distributing a prepackaged database or build-time bundle of QF Content.
- **الخطوط وصور المصحف داخل التطبيق (§3.1):**
  > A Developer may cache or bundle font files and Mushaf images obtained through QF APIs or documented CDN URLs for use in an Application if the Developer maintains an active account in the Developer Console and credits Quran Foundation in a reasonably accessible place in the Application or its associated credits. The files may be distributed only as an integrated part of the Application. They may not be offered separately to others—for example, through the Developer's own API, asset package, or standalone download.
- **الحدود الرقمية (§7):** لا رقم منشور، والرقم سرّ عندهم:
  > Any non-public information disclosed by QF (including access tokens, rate-limit values, or unpublished documentation) is QF Confidential Information.
  - وفي البدء السريع: «429 — Respect rate limits; retry later with bounded exponential backoff and jitter.»
- **ذكر المصدر** (https://api-docs.quran.foundation/docs/tutorials/faq/):
  > What attribution or copyright information should I show? The Developer Terms reserve all rights not expressly granted. For Connected Apps, display attribution wherever Quranic content is surfaced: "Quran data provided by Quran.Foundation." Also credit translations, tafsir editions, and recitations by their named source or edition.
  - وفي دليل الخطوط مثال السطر: «Quran fonts provided by Quran Foundation.»
- **الصوت بلا إنترنت** (الأسئلة الشائعة نفسها):
  > The Content Sync exception covers the rows returned by that API; recitation rows contain audio URLs, not the underlying recording files.
- **ما يجوز لنا:**
  - عرض نصوصهم وتوقيتهم من العامل، وكاش أقل من أسبوع.
  - حزم ملفات الخطوط في التطبيق، بحساب نشط في Developer Console وسطر «Quran Foundation» في «المصادر والشكر».
  - نسخة بلا إنترنت عبر Content Sync وحده، ومزامنة كل 7 أيام.
- **ما لا يجوز:**
  - قاعدة بيانات أو ملف بناء فيه محتواهم (النص، والكلمة بكلمة، والتوقيت، وتخطيط الصفحات `code_v2`).
  - عرض الخطوط للتنزيل منفصلة، ومستودعنا عام، فلا تدخل git (كما فعل `scripts/qf/qcf-fonts.mjs`).
  - تعديل نص القرآن، أو عرض مقطع يغيّر معناه.
- **سؤال للمنسّق:** ملفات الصوت نفسها ليست من صفوف Content Sync، فتنزيل تلاوة QF للاستماع بلا إنترنت غير منصوص عليه.

### 2. Quran Foundation: الموارد المطلوبة وما وُثّق منها

| المورد | أين | الوصول | المتاح كما في وثائقهم |
| --- | --- | --- | --- |
| خطوط QCF V1 (604) | `https://verses.quran.foundation/fonts/quran/hafs/v1/woff2/p{PAGE}.woff2` (وwoff وttf) | علني، رد 200 اليوم | «Traditional Madani Mushaf look»، المصحف 2. وفي QUL اسمه «Mushaf Al Madinah V1 ( 1405H print )» |
| خطوط QCF V2 (604) | `…/hafs/v2/woff2/p{PAGE}.woff2` | علني | «Modern Madani Mushaf (recommended)»، المصحف 1. وفي QUL «( 1421H print )» |
| خطوط QCF V4 تجويد (604) | `…/hafs/v4/colrv1/woff2/p{PAGE}.woff2`، و`…/v4/ot-svg/{light,dark,sepia}/woff2/p{PAGE}.woff2` | علني | «Colored Tajweed rules»، المصحف 19 |
| خط QPC Hafs | `…/hafs/uthmanic_hafs/UthmanicHafs1Ver18.woff2` | علني | لحقل `text_qpc_hafs`، المصحف 5 |
| خط IndoPak Nastaleeq | `…/hafs/nastaleeq/indopak/indopak-nastaleeq-waqf-lazim-v4.2.1.woff2` | علني | لحقل `text_indopak_nastaleeq` وحده، المصحفان 6 و7 |
| رموز الصفحات `code_v1`/`code_v2` ومواضع الأسطر | `/verses/by_page/{n}?words=true&word_fields=code_v2,…&mushaf=1` | بالمفتاح؛ ويمر اليوم من `/api/qf/page/:n` في العامل | محتوى QF: أسبوع، أو Content Sync `mushafs:{id}` («Font files and images are not included») |
| صور صفحات المصحف | — | — | الشروط تذكر «Mushaf images»، ولم أجد في الوثائق رابطًا موثقًا لها. وفي مخطط الآية حقلا `image_url` و`image_width` بلا شرح |
| `text_uthmani_tajweed` | https://api-docs.quran.foundation/docs/content_apis_versioned/4.0.0/quran-verses-uthmani-tajweed/ ، وصفوف `word` في `quran_core:1` | بالمفتاح؛ لا مسار له في العامل | «Uthmani color coded tajweed text of ayah». وفحص نسخة QUL منه في `relay/w1/0072-review-queue/tajweed-report.md` |
| الكلمة بكلمة | `words=true&language={iso}`، وContent Sync `word_by_word_translations` | بالمفتاح؛ لا مسار له في العامل | «Language to fetch word-by-word translations». ولا قائمة باللغات في الوثائق |
| النطق اللاتيني للكلمة | `transliteration` في الكلمة، وContent Sync `word_by_word_transliterations` (المورد 60) | بالمفتاح | `language_name: english` وحدها في أمثلتهم |
| التلاوة بتوقيت الكلمات | `/chapter_recitations/{reciter_id}/{chapter}?segments=true`، وContent Sync `chapter_recitations` | بالمفتاح؛ ويمر من `/api/qf/recitation/:qf/:sura` | «segments ([word_index, start_ms, end_ms])». والقائمة `/resources/chapter_reciters` فيها `style` و`qirat` لكل قارئ |
| القراءات (القرّاء، والرواة، والمواضع) | `…/list-qiraat-readers/` و`…/get-qiraat-matrix-by-verse/` و`…/get-qiraat-juncture/` | **الإنتاج وحده، وبصلاحية `qiraat.read`**، وليست في طلب الصلاحيات (`relay/w1/0072-qf-keys.md` §0) | «the reciters whose readings are compared»، وسيرة لكل قارئ وراوٍ (`bio`)، ولكل قراءة `explanations` فيها `source` |

**الكلمة بكلمة للغات العشر:**
- وثائق QF لا تذكر اللغات. والمعروف من موارد QUL (qul.tarteel.ai، منسوبة إلى QuranWBW.com)، ولم تُقابل بواجهة QF، هو:

| اللغة | الترجمة | النطق اللاتيني |
| --- | --- | --- |
| en | 92 | الإنجليزية (60) |
| ur | 93 | لا يوجد بلغته |
| id | 96 | لا يوجد بلغته |
| tr | 99 | لا يوجد بلغته |
| fr | 95 | لا يوجد بلغته |
| bn | 94 | لا يوجد بلغته |
| hi | 44 | لا يوجد بلغته |
| ms | لا يوجد | لا يوجد بلغته |
| es | لا يوجد | لا يوجد بلغته |
| ar | لا يُحتاج | لا يوجد بلغته |

- الملايوية والإسبانية بالإنجليزية أو تُخفى (add118 §3)، ولا ترجمة آلية.
- **للتأكيد من QF:** مسار في العامل يطلب `/verses/by_key/1:1?words=true&language={iso}` لكل لغة من العشر، ويرد اللغة التي رجعت.

**القرّاء العشرة على QF** (من العامل `i-muslim-next` على الإنتاج، 3 نوفمبر):
- `/api/qf/reciters` يرد `candidates: [{ mp3quran: 118, qf: 6, name: "Mahmoud Khaleel Al-Husary" }]` و`passed: [6]`.
  - فالحصري وحده يتعيّن، وتوقيته يجتاز الفحص.
  - وفيه توقيت الكلمات: `/api/qf/recitation/6/1` يرد 7 آيات، وأربع كلمات موقوتة في 1:1، والصوت من `download.quranicaudio.com/qdc/khalil_al_husary/murattal/`.
- **التسعة الآخرون** (الشريم، والمنشاوي، والأخضر، وبصفر، والسويسي، والجهني، والقاسم، والرفاعي، والحذيفي): لم يتعيّنوا بأسمائهم في قائمة QF.
  - المطابقة في `worker/src/config/qf-extras.json` تقبل قارئًا «Hafs murattal» واحدًا لكل اسم. فإما ليسوا فيها، وإما تكرروا (كالمنشاوي مرتلًا ومجودًا).
  - وتأكيد ذلك يحتاج القائمة كاملة من العامل.
  - **وإلى أن يتعيّنوا:** «لا مصدر معتمد بعد» لتوقيتهم، فتوقيت mp3quran لهم فشل في الفحص («البند 6: القرّاء» أعلاه).

### 3. خطوط مجمع الملك فهد (أ٢): الرخصة والروايات

- **الموقع:** https://fonts.qurancomplex.gov.sa/ ، وفيه «الخطوط» و«القراءات العشر» https://fonts.qurancomplex.gov.sa/ten-readings ، ولا صفحة شروط.
- **الرخصة:** داخل كل خط (جدول `name`، المعرّف 13)، وهي نفسها المنقولة في «البند 1: خطوط المجمع» أعلاه. وقرأتها اليوم في خط النستعليق الجديد أدناه حرفًا بحرف: «Permission is hereby granted, Free of Cost, to any person obtaining a copy of this Font accompanying this license, the rights to Use, Copy, Distribute, subject to the following conditions: 1. The Font Software cannot be Sold, Modified, Altered, Translated, Reverse Engineered, Decompiled, Disassembled, Reproduced or Attempted to discover the Source Code of this Font in no means.» و`fsType` = 0.
  - **يجوز:** الاستعمال والنسخ والتوزيع مجانًا، بالملف كما هو.
  - **لا يجوز:** البيع، ولا التعديل، فلا تقطيع ولا تحويل إلى woff2.
- **حفص V1 وV2:** خطوط صفحات QCF (1405هـ و1421هـ) **ليست في موقع المجمع**؛ قرأت قائمة روابطه كلها اليوم.
  - ولحفص فيه الخط الحاسوبي بإصداراته 3.0 و2.2 و0.13، وليست خطوط صفحات.
  - فصفحات V1 وV2 لا تأتي إلا من QF (القسمان 1 و2 هنا)، ونصها يُقابل بنص المجمع.

| الرواية | ملف المجمع | النص | الخط | الآيات في الملف | الصفحات | الحال |
| --- | --- | --- | --- | --- | --- | --- |
| حفص عن عاصم | `fonts/KFGQPC-Hafs-V30.zip` (3.0)، و2.2، و0.13 | Word بالمصحف كاملًا | نعم | 6,236 | لا تقسيم صفحات في الملف | في التطبيق |
| ورش عن نافع | `fonts/KFGQPC-Warsh-V30.zip` (وفي «القراءات العشر» 2.1) | Word | نعم | 6,214 | لا | في التطبيق |
| قالون عن نافع | `fonts/KFGQPC-Qalun-V30.zip` (و2.1) | Word | نعم | 6,214 | لا | في التطبيق |
| الدوري عن أبي عمرو | `wp-content/uploads/2022/11/UthmanicDouri_V20.zip` (2.0) | Word | نعم | 6,217 | لا | في التطبيق؛ وسؤال العدّ قائم |
| شعبة عن عاصم | `fonts/KFGQPC-Shubah-V30.zip` (و2.0) | Word | نعم | 6,236 | لا | في التطبيق |
| السوسي عن أبي عمرو | `fonts/KFGQPC-Susi-V30.zip` (3.0)، و`fonts/legacy/UthmanicSousi_V20.zip` (2.0) | Word | نعم | 3.0: الملك 1–8 ثم 10–31. **2.0: 6,217، والملك 1–30** | لا | **2.0 يجتاز الفحص كله: مرشح، يحتاج قرارًا** |
| البزي عن ابن كثير | `fonts/KFGQPC-Bazzi-V30.zip` (و2.0) | Word | نعم | 6,220 | لا | في التطبيق |
| قنبل عن ابن كثير | `wp-content/uploads/2022/11/UthmanicQunbul_V20.zip` (2.0) | Word | نعم | 6,220 | لا | في التطبيق |
| حفص، خط نستعليق | `wp-content/uploads/2022/11/HafsNastaleeq-Ver10.zip` (0.10) | `.doc` بالمصحف كاملًا | KFGQPC Nastaleeq | 114 سورة، و6,236 رقم آية | 610 فاصل صفحة في الملف | **جديد: القسم 6 أدناه** |

- **فحص السوسي 2.0:** بمستخرج المستودع نفسه (`parseDocx` و`problems` من `scripts/ingest/qurancomplex-uthmani.mjs`)، بلا تغيير فيه، من نسخة في مجلد مؤقت.
  - النتيجة: 114 سورة، و6,217 آية (عدد الدوري نفسه، وهما راويا أبي عمرو)، و0 مشكلة في البنية.
  - **سؤال للمنسّق:** يدخل السوسي من الإصدار 2.0، وهو ملف المجمع نفسه في صفحة الرواية؟
- **لا رواية غير هذه الثمان في موقع المجمع.** فلا نص لخلف، ولا للكسائي، ولا لابن عامر، ولا لأبي جعفر، ولا ليعقوب.
  - وmp3quran فيه تلاوات بها (القسم 5)، ولا تُعرض بلا نص روايتها من المجمع.

### 4. فحص النص (بيانات فقط، والسكربتات في مجلد مؤقت)

**ملف المجمع المرجع:**
- لا ملف `ayat.json` في المستودع. «`ayat.json`» في لوحات الكروت (r3–r6) مقتطف ست آيات من ملف المجمع.
- والملف الكامل هو حفص 3.0 `data/raw/qurancomplex/KFGQPC-Hafs-V30.zip`، ويخرجه المستخرج إلى `web/public/uthmani/hafs.json` (خارج git، وغير مبني في هذه النسخة).
- بنيتُه بدالة `build()` من المستخرج نفسه إلى المجلد المؤقت: 6,236 آية في 114 سورة.

**نص QF (`text_qpc_hafs`) مقابل ملف المجمع، حرفًا بحرف، في 6,236 آية:**
- **من أين:** من العامل `i-muslim-next` على إنتاج QF، بالمسار القائم `/api/qf/page/:n` (الصفحات 604 كلها، طلب كل ثانية إلى ثانيتين، 3 نوفمبر). يرد لكل كلمة `q` (`text_qpc_hafs`) و`u` (`text_uthmani`) من `/verses/by_page/{n}?mushaf=1`.
- **الحفظ:** في مجلد مؤقت، وحُذفت الصفحات بعد العدّ (شرط الأسبوع).
- **المقابلة:** كلمات كل آية بترتيبها بكلمات المجمع، و«۞» في أول الكلمة عند QF يقابل علامة الربع في ملف المجمع (0 خلاف في مواضعها).
- **الكلمات:** 77,429 عند QF و77,432 في ملف المجمع.

| النتيجة (`text_qpc_hafs`) | الآيات |
| --- | --- |
| مطابقة حرفًا بحرف | 2,686 |
| لا فرق إلا رمز التنوين المفتوح (QF: U+065E/0657/0656، والمجمع: U+08F1/08F0/08F2) | 3,500 |
| الحروف واحدة والقسمة إلى كلمات مختلفة (2:181 و8:6 و13:37 و37:130: كلمتا المجمع «بَعۡدَ» «مَا» كلمة واحدة عند QF) | 4 |
| تطويل عند QF في «كـَلَّا» (33 موضعًا، مثل مريم 79 و82) | 33 |
| مسافة عند QF قبل علامة السجدة «۩» (9 آيات)، و«لَّوۡ مَا» عند QF و«لَّوۡمَا» عند المجمع (الحجر 7) | 10 |
| علامة مختلفة: هود 41 «مَجۡر۪ىٰهَا» (U+06EA) و«مَجۡرٜىٰهَا» (U+065C)؛ فاطر 43 «ٱلسَّيِّئُ» ئ مركّبة (U+0626) ومفكوكة (U+064A U+0654)؛ الطور 37 «ٱلۡمُصَۜيۡطِرُونَ» سين صغيرة فوق (U+06DC) وتحت (U+06E3) | 3 |
| **المختلفة حرفًا بحرف** | **3,550 من 6,236** |

- **فشرط add118 «0 اختلاف» لا يتحقق كما هو.**
  - ولو عُدّ رمز التنوين المفتوح فرق ترميز (كما في add72 للتجويد)، بقيت **50 آية**: 46 بحرف أو علامة، و4 بالقسمة.
  - وفرق الطور 37 علامة ضبط تمس الأداء، فيُعرض على المراجع الشرعي، ولا يُحكم فيه آليًا.
- **`text_uthmani` من QF:** رسم آخر (سكون U+0652، وتطويل، وى). يطابق المجمع في 63 آية فقط، فلا يصلح للصفحات.
- **حد الفحص:** المقابلة على نص QF للكلمة، لا على رموز الخط `code_v2` المرسومة. فهي تعتمد على صحة ربط QF بين الرمز ونصه (كما في قسم add71 على فرع `qf-0072`).
- **للمقارنة، نسخة QUL المحلية** (`data/sources/qul/verses`، الحقل `text_qpc_hafs` للآية): 2,630 مطابقة، والفروق من الأصناف نفسها.

**حقيقة add118 §0: الكلمات واحدة والرسم مختلف.** نص (أ) من `data/processed/quran.jsonl`، ونص المجمع من ملفه:

| الآية | (أ) quran.ksu.edu.sa | ملف المجمع (حفص 3.0) | الفرق |
| --- | --- | --- | --- |
| المزمل 4 | أَوْ زِدْ عَلَيْهِ وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا | أَوۡ زِدۡ عَلَيۡهِ وَرَتِّلِ ٱلۡقُرۡءَانَ تَرۡتِيلًا | ألف الوصل U+0671، والسكون U+06E1، و«ءا» مكان «آ» |
| الفاتحة 4 | مَالِكِ يَوْمِ الدِّينِ | مَٰلِكِ يَوۡمِ ٱلدِّينِ | الألف الخنجرية U+0670 في رسم المصحف مكان الألف |
| البقرة 21 | يَا أَيُّهَا النَّاسُ اعْبُدُوا رَبَّكُمُ … | يَٰٓأَيُّهَا ٱلنَّاسُ ٱعۡبُدُواْ رَبَّكُمُ … | النداء كلمتان في (أ) وكلمة في رسم المصحف، و«واْ» بألف فارقة |

- **في الآيات كلها:** النصان متطابقان حرفًا بحرف في 21 آية من 6,236 فقط.
- **وعدد الكلمات:** يختلف في 369 آية حتى بعد إسقاط علامات الوقف المنفصلة في (أ)، مثل «يَا أَيُّهَا».
- **فربط الكلمة** (التجويد، والكلمة بكلمة، وتوقيت الكلمات) يكون بكلمات المجمع، لا بكلمات (أ).

### 5. تلاوات الروايات في mp3quran.net (و)

**الرخصة:** https://www.mp3quran.net/ar/privacy ، قُرئت اليوم ولم تتغير: «الحقوق: جميع الحقوق متاحة للجميع و يحق لأي زائر أو مطور استخدام اي مادة أو رابط من الموقع».

**الحقول:**
- **`/api/v3/reciters?language=ar`:** 244 قارئًا. لكل قارئ `moshaf[]` بحقوله `id` و`name` و`rewaya_id` و`moshaf_type` و`surah_total` و`server` و`surah_list`.
- **`/api/v3/riwayat`:** 20 رواية بأرقامها، منها: 1 حفص عن عاصم، و2 ورش عن نافع، و5 قالون عن نافع، و13 الدوري عن أبي عمرو، و15 «شعبة  عن عاصم» (بمسافتين في المصدر)، و7 السوسي عن أبي عمرو، و4 البزي عن ابن كثير، و6 قنبل عن ابن كثير. وفيها أيضًا 21 «المصحف المعلم» و22 «المصحف المجود».
- **`/api/v3/ayat_timing/reads`:** 115 تلاوة موقوتة، ولكل واحدة حقل `rewaya`.

**أمثلة بحقولها:**
- `{"reciter":118,"name":"محمود خليل الحصري","moshaf":{"id":120,"name":"ورش عن نافع - مرتل","rewaya_id":2,"moshaf_type":21,"surah_total":114,"server":"https://cdn.mp3quran.net/audio/mahmoud-husary/r3/"}}`
- والحصري أيضًا: 270 «قالون عن نافع - مرتل» (`rewaya_id` 5)، و269 «الدوري عن أبي عمرو - مرتل» (13).
- `{"reciter":272,"name":"عكاشة كميني","moshaf":{"id":296,"name":"البزي عن ابن كثير - مرتل","rewaya_id":4,"moshaf_type":41,"surah_total":114}}`
- `{"reciter":39,"name":"صابر عبدالحكم","moshaf":{"id":327,"name":"شعبة عن عاصم - المصحف المجود","rewaya_id":15,"moshaf_type":152,"surah_total":114}}`

**التلاوات بغير حفص، بالمصاحف** (`moshaf_type`):
- **ورش:** 14، ومن طريق الأزرق 2، ومن طريق الأصبهاني 1.
- **قالون:** 12، ومجوّدان، ومن طريق أبي نشيط 1.
- **الدوري عن أبي عمرو:** 6، ومجوّد 1.
- **شعبة:** 3، ومجوّد 1.
- **السوسي:** 2، و**البزي:** 2، و**قنبل:** 1، و«البزي وقنبل»: 1.
- **وبروايات لا نص لها من المجمع:** خلف، والدوري عن الكسائي، وابن ذكوان، وهشام، وابن جماز، ويعقوب.

**الموقوتة منها (12)، والرواية من حقل `rewaya` نفسه:**

| الرواية | التلاوات (رقم القراءة) |
| --- | --- |
| ورش عن نافع | القارئ ياسين (14)، والعيون الكوشي (16)، وعمر القزابري (80)، والحصري (120)، ومحمد سايد (134) |
| قالون عن نافع | الحذيفي (75)، والدوكالي محمد العالم (208)، والحصري (270) |
| السوسي عن أبي عمرو | عبدالرشيد صوفي (65) |
| الدوري عن أبي عمرو | الحصري (269) |
| البزي عن ابن كثير | عكاشة كميني (296) |
| شعبة عن عاصم | الحذيفي (305) |

- تمر على فحوص التوقيت نفسها (`scripts/ingest/recitation-timing.mjs`) قبل أي عرض.
- وسطر «القارئ ← الرواية» يُبنى من `rewaya` كما هو.

**المصحف المعلّم (`moshaf_type` 13):**
- **المنشاوي:** المصحف 114، «حفص عن عاصم - المصحف المعلم»، 114 سورة، `https://cdn.mp3quran.net/audio/muhammad-minshawi/r3/`. **بلا توقيت آيات** في `ayat_timing/reads`.
- **الحصري: لا مصحف معلّم له في mp3quran.** مصاحفه: حفص مرتل، وحفص مجوّد، وورش، وقالون، والدوري.
- **وفيه معلّمون غيرهما:** أيمن رشدي سويد (10925، 114 سورة)، وصابر عبدالحكم (326، 114، «القصر»)، وعبدالبارئ محمد (91 سورة)، والحسيني العزازي (57)، وماهر المعيقلي (38)، وعبدالله الموسى (38). كلهم بلا توقيت.
- **على QF:** الأسلوب «muallim» موجود في `/resources/recitation_styles` («Muallim is teaching style recitation of Holy Quran»).
  - ولم أتحقق من قارئ معلّم بعينه: لا مسار في العامل لقائمة التلاوات آية آية `/resources/recitations`.
- **فالحصري المعلّم: «لا مصدر معتمد بعد»** حتى يُتحقق منه في QF.
- **وتكرار الآية في المعلّم** يحتاج توقيت آيات، ولا توقيت لمعلّم المنشاوي في mp3quran. سؤال للمنسّق.

### 6. المصحف الهندي/الباكستاني (نستعليق، 15 و16 سطرًا)

- **للمجمع طبعة حاسوبية بهذا الرسم:** «رواية حفص نستعليق»، https://fonts.qurancomplex.gov.sa/nastaleeq-reading ، «خط رواية حفص نستعليق – الإصدار: 0.10 – الحجم: 464 كيلوبايت».
  - **الملف:** `HafsNastaleeq-Ver10.zip` (SHA-256 `56543ae7…`)، وفيه `HafsNastaleeq Ver10.otf` و`HafsNastaleeq Ver10.doc`.
  - **في جدول الخط:**
    - الاسم «KFGQPC Nastaleeq»، والإصدار «Version 0.10».
    - الحقوق: «copyrighted, (2010), King Fahd Glorious Quran Printing Complex. ISBN: 978-603-8187-36-4, Accession No. 1438/1338».
    - المصمم: «Alif Lam Mim Tech. (Ashfaq A. Niazi)».
    - الرخصة: نص المجمع نفسه.
  - **ملف Word:** المصحف كاملًا (114 عنوان سورة، و6,236 رقم آية، و610 فواصل صفحات)، وتذييله «خط النسخ الحاسوبي ـ حفص نستعليق ـ مجمع الملك فهد لطباعة المصحف الشريف ـ النسخة رقم ١٠».
  - **الرسم هندي** («بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ»)، والكلمات حفص.
  - **لم يُفحص بعد:** عدد الأسطر في الصفحة، ومقابلة كلماته بحفص المجمع كلمة كلمة.
- **في QF:**
  - المصحف 6 «IndoPak 15-line» (610 صفحات)، والمصحف 7 «IndoPak 16-line» (548 صفحة).
  - بالحقل `text_indopak_nastaleeq` وخط `indopak-nastaleeq-waqf-lazim-v4.2.1`.
  - ولا تذكر وثائقهم ناشر الطبعة ولا مصمم الخط.
- **الناشرون الأصليون كما يسميهم QUL** (https://qul.tarteel.ai/mushaf_layouts ، قُرئ اليوم):
  - «Indopak 15 lines - Qudratullah» (610).
  - و«Indopak 16 lines - Taj company» (548).
  - و«Indopak 14 lines Pak company» (731).
  - وفيه أيضًا «QPC Hafs Nastaleeq 15 lines» (610) و«16 lines» (548)، أي خط المجمع على التخطيطين.
- **قرار المنسّق (0072-add123 §3):** النص والخط من المجمع («حفص نستعليق» 0.10)، والتخطيط (15 و16 سطرًا) من QF/QUL. والمقابلة والتخطيط في القسم «أ» من «الملحقات 0072-add122 إلى 0072-add125» أدناه.

### 7. صور القرّاء

- **mp3quran:** بلا صور («الملحق 0072-add62 §3: صور القرّاء» أعلاه). و**QF:** لا حقل صورة في `/resources/chapter_reciters` ولا في `/resources/recitations`.
- **ويكي بيانات (P18) للعشرة، والرخصة من صفحة كل ملف:**

| القارئ | الملف | الرخصة كما في كومنز | الرافع | المقاس |
| --- | --- | --- | --- | --- |
| الشريم | `File:Saud Shuraim doing the Khutbah.png` | CC BY-SA 4.0 | User:Sobi2203 | 350×470 |
| الحصري | `File:Hussary.jpg` | Public domain | User:Zubairkhan1 | 329×600 |
| المنشاوي | `File:Elminshwey.jpg` | Public domain | «Unknown author» | 369×407 |
| الجهني | `File:Abdullah Al Juhany (Cropped).png` | CC BY-SA 4.0 | حساب باسم عربي | 1024×1228 |

- **بلا صورة في ويكي بيانات:** الأخضر، وبصفر، والسويسي.
- **لم يُفحصوا:** القاسم، والرفاعي، والحذيفي؛ ويكي بيانات ردت 429.
- **بعد add123 §8 وadd124:** القاعدة صفحة ملف برخصة صريحة (CC أو PD بأساس مذكور). والجدول بسطور الرخص بحروفها في القسم «و» من «الملحقات 0072-add122 إلى 0072-add125» أدناه. ولا صور مولّدة.

### 8. «عن هذه القراءة»، ومقارنة القراءات، ودروس التجويد

- **ملفات المجمع السبعة بلا تعريف:** لا «التعريف» ولا «طريق» ولا «الشاطبية» في نصها؛ تنتهي بآخر الناس. فلا نص من المجمع لبطاقة «عن هذه القراءة» في ملفاته الحاسوبية.
- **مرشحان للمنسّق، كلاهما يحتاج قرارًا:**
  1. **قراءات QF:** القرّاء والرواة بسيرهم، ومواضع الخلاف بقراءاتها وشروحها ومصدر كل شرح (`source`).
     - في الإنتاج وحده، وبصلاحية `qiraat.read`، فتُطلب الصلاحية أولًا.
     - ثم يُقرأ مصدر كل شرح قبل العرض.
  2. **«التعريف بهذا المصحف» في مصاحف المجمع المطبوعة بالروايات:** لم أجده رقميًا في مواقع المجمع اليوم.
- **المقارنة (مالك/ملك):** إما مواضع QF (`get-qiraat-matrix-by-verse`)، وإما مقابلة ملفات المجمع بعضها ببعض.
  - والمقابلة تُظهر فروق الضبط والرسم مع فروق القراءة، فلا تُعرض بلا مراجعة.
  - **وإلا فلا تُبنى.**
- **السطر الثابت** «القراءات كلها من عند الله، والاختلاف بينها في الأداء لا في المعنى المناقض» نصه من الملحق، ولا مصدر منشور له بعد. سؤال للمنسّق.
- **دروس التجويد (المرحلة ج):** حلّ محل هذا قرار المنسّق (0072-add122 §3 وadd123 §10)، والنتيجة في القسم «ج» أدناه. وما بقي من هذه الفقرة سجلّ لما كان.
  - متن «تحفة الأطفال» أو «الجزرية» من shamela.ws (ج) يحتاج إضافة كتاب بقرار طلال.
  - ولم أجد في الثوابت شرحًا منشورًا برخصة.
  - وأسماء أحكام الألوان اليوم من QUL (`lib/tajweed_rules.rb`)، لا من متن.

### 9. جدول القرار

هذا الجدول كما كان قبل قرارات المنسّق. والحال اليوم في القسم «ح» من «الملحقات 0072-add122 إلى 0072-add125» أدناه.

| البند | المصدر | الحال |
| --- | --- | --- |
| add118 §2.1 صفحات المدينة 604 | الشكل: QF (V2 أو V1) بشروطها. والنص: ملف المجمع | يحتاج قرارًا: نص QF يخالف المجمع في 3,550 آية، منها 3,500 ترميز التنوين وحده، و50 بعده |
| add118 §2.2 التجويد الملوّن | QUL `text_uthmani_tajweed` على حروف المجمع: 5,940 آية ملوّنة (add77 §1، المنشور على next في 1 نوفمبر). أو QF V4 | جاهز بالقائم؛ وV4 يحتاج قرارًا (نص رموزه غير مقابل) |
| add118 §2.3 تظليل الكلمة ونطقها | QF `segments`. الحصري (6) وحده اليوم | جاهز للحصري بشروط QF؛ وصوت الكلمة (`wbw/…mp3`) يحتاج قرارًا |
| add118 §2.4 الكلمة بكلمة | QUL/QF للغات السبع؛ ولا ms ولا es | جاهز للسبع بالقائم؛ وms وes «لا مصدر معتمد بعد» |
| add118 §2.5 القرّاء العشرة | QF: الحصري وحده. والتسعة | الحصري جاهز؛ والتسعة «لا مصدر معتمد بعد» |
| add119 (أ) المصحف المعلّم | mp3quran: المنشاوي بلا توقيت. والحصري المعلّم لم يُوجد | يحتاج قرارًا؛ والحصري «لا مصدر معتمد بعد» |
| add119 (أ) سطر الرواية تحت القارئ | `rewaya` في mp3quran، و`qirat` في QF | جاهز |
| add119 (ب)1 مصاحف الروايات | المجمع: سبع في التطبيق | جاهز للسبع؛ والسوسي 2.0 يحتاج قرارًا |
| add119 (ب)2 التلاوات بالروايات | mp3quran: 12 موقوتة | جاهز بعد فحص التوقيت |
| add119 (ب)3 «عن هذه القراءة» | QF Qiraat، أو تعريف المصحف المطبوع | يحتاج قرارًا |
| add119 (ب)4 مقارنة القراءات | QF Qiraat | يحتاج قرارًا، وإلا لا تُبنى |
| add119 (ج) دروس التجويد | — | «لا مصدر معتمد بعد» |
| add120 1 المدينة V2 | QF V2 | كالبند الأول |
| add120 2 المدينة V1 | QF V1 (المصحف 2، 1405هـ) | يحتاج قرارًا: كالبند الأول، ولم يُقابل نص V1 (`code_v1`) بعد |
| add120 3 التجويد V4 | QF V4 (المصحف 19) | يحتاج قرارًا؛ ومقابلته كالبند الأول |
| add120 4 الهندي/الباكستاني | المجمع «حفص نستعليق» 0.10، والتخطيط من QF (6 أو 7) | يحتاج قرارًا: الناشر الأصلي بلا رخصة مقروءة |
| add120 5 وضع النص بخط المجمع | المجمع حفص 3.0 أو 0.13 | جاهز |
| add120 6 مصاحف الروايات | المجمع | كالبند (ب)1 |
| صور القرّاء | كومنز لأربعة | يحتاج قرارًا |

## الملحقات 0072-add122 إلى 0072-add125: ما بعد قرارات المنسّق (3 نوفمبر 2026)

- **Quran Foundation وQUL: موافقة بلّغ بها طلال 3 نوفمبر 17:57 (0072-add125).** ونص الموافقة يُحفظ في `docs/permissions/` بحروفه حين يرسله طلال.
- **قاعدة طلال (0072-add124):** لا انتظار لرخصة ما دامت المعلومة منشورة، وكل مصدر يُذكر في صفحة المصادر. فلا يُوسم بند هنا ولا في التصاميم بأنه ينتظر رخصة.
- كل ما نُزّل في `data/sources/<المصدر>/` (خارج git)، ومع كل ملف رابطه وSHA-256 ووقت جلبه في `manifest.jsonl`. ولم يُبنَ شيء ولم يتغير كود.

### أ. المصحف الهندي/الباكستاني (add122 §1 كما صححه add123 §3)

**النص والخط: المجمع، «رواية حفص نستعليق» الإصدار 0.10.**
- **الصفحة:** https://fonts.qurancomplex.gov.sa/nastaleeq-reading («خط رواية حفص نستعليق – الإصدار: 0.10 – الحجم: 464 كيلوبايت»).
- **الملف:** https://fonts.qurancomplex.gov.sa/wp-content/uploads/2022/11/HafsNastaleeq-Ver10.zip ، SHA-256 `56543ae78f1792b6b8911ba57dd70fb542a311ac0339b1f85563ff446d021442`، وفيه:
  - `HafsNastaleeq Ver10.otf` (`166b6dd8…`)، يُحفظ كما هو بلا تحويل.
  - `HafsNastaleeq Ver10.doc` (`c095cd87…`)، المصحف كاملًا.
- **في جدول الخط:**
  - الاسم «KFGQPC Nastaleeq»، والإصدار «Version 0.10».
  - الحقوق: «The digitally signed machine readable Typeface(Font) licensed to you is copyrighted, (2010), King Fahd Glorious Quran Printing Complex. ISBN: 978-603-8187-36-4, Accession No. 1438/1338 All rights reserved. This Font is the property of King Fahd Glorious Quran Printing Complex, and may not be reproduced, modified without the express written approval of King Fahd Glorious Quran Printing Complex.»
  - المصمم: «Alif Lam Mim Tech. (Ashfaq A. Niazi)».
- **صفحة رخصة:** لا صفحة شروط في موقع الخطوط؛ قرأت روابطه كلها. والرخصة داخل الخط (جدول `name`، المعرّف 13)، ونصها:
  > Permission is hereby granted, Free of Cost, to any person obtaining a copy of this Font accompanying this license, the rights to Use, Copy, Distribute, subject to the following conditions:
  >
  > 1. The Font Software cannot be Sold, Modified, Altered, Translated, Reverse Engineered, Decompiled, Disassembled, Reproduced or Attempted to discover the Source Code of this Font in no means.
  >
  > 2. The Font Software is provided "AS IS", and KFGQPC makes no warranties as to its use or performance, fitness for a particular purpose. …
  - `fsType` = 0. والخط يغطي كل محارف النص إلا القوسين المزخرفين U+FD3E وU+FD3F في صفحة العنوان.
- **ملف Word:**
  - 610 فواصل صفحات.
  - قُرئ نصه من جدول القطع (piece table) في ملف Word نفسه، بلا تحويل.
  - وطابق ما يخرجه `textutil` في macOS حرفًا بحرف، إلا تذييل الصفحة.
  - ورموز الوقف فيه بمواضع «Arabic Presentation Forms» (U+FD50–U+FDFF) يرسمها الخط علاماتٍ، لا حروفًا. فلم يقع أي منها بين حرفين.

**التخطيط (15 و16 سطرًا): QUL.**
- **أسماء الناشرين كما يكتبها QUL بحروفها:**
  - https://qul.tarteel.ai/mushaf_layouts : «Indopak 15 lines - Qudratullah» (610 صفحات)، و«Indopak 16 lines - Taj company» (548). وفيها أيضًا «QPC Hafs Nastaleeq 15 lines» (610) و«QPC Hafs Nastaleeq 16 lines» (548).
  - موارد التحميل https://qul.tarteel.ai/resources/mushaf-layout :
    - المورد 12 «Indopak 15 lines layout(Qudratullah)»: «This layout follows the Mushaf published by Qudratullah Company based in Lahore Pakistan. This layout has 610 pages and 15 lines per page.»
    - المورد 11 «Indopak 16 lines layout(Taj company)»: «Indopak 16 lines layout published by Taj Company. This layout has 548 pages.»
    - المورد 8 «KFGQPC Nastaleeq 15 lines layout»: «Indopak Nastaleeq Mushaf layout, published by the King Fahad Glorious Quran Printing Complex. This layout has 610 pages, 15 lines per page, and uses the Quran Complex Naskh script for rendering the Quranic text.»
  - **ولا مورد تحميل لـ«QPC Hafs Nastaleeq 16 lines».** هو في أداة التخطيط وحدها (`/mushaf_layouts/15`)، بصفحات «Taj company» نفسها.
- **الرخصة في QUL للموارد الثلاثة:** «We don’t have copyright information for this resource.» فيكفيها إذن QUL العام وموافقة add125.
- **التحميل:** أزرار التحميل (sqlite وdocx وjson) تطلب تسجيل الدخول في QUL (`/users/sign_in`)، فلم يُنزَّل ملف تخطيط.
- **مطابقة الصفحات:** صفحات ملف المجمع الـ610 بحدود آياتها، مقابل جداول QUL، من نطاق آيات كل صفحة:

| تخطيط QUL | الصفحات | مطابقة لصفحات ملف المجمع |
| --- | --- | --- |
| QPC Hafs Nastaleeq 15 lines (14) | 610 | 610 |
| Indopak 15 lines - Qudratullah (6) | 610 | 609؛ والصفحة 137 عند المجمع تبدأ بباقي الأنعام 73، وعند QUL بالأنعام 74 |
| Indopak 16 lines - Taj company (7) و QPC Hafs Nastaleeq 16 lines (15) | 548 | تخطيط آخر (548 صفحة)، لا يقابل صفحات الملف |

- فالتخطيط ذو الخمسة عشر سطرًا هو تقسيم صفحات المجمع نفسه.
- وأسطر الصفحة 3 في QUL (التخطيطان 14 و15) حروفها حروف ملف المجمع بعينها، ولا فرق إلا المسافات.

**مقابلة الكلمات بحفص المجمع (حفص 3.0، `KFGQPC-Hafs-V30.zip`)، في 6,236 آية:**
- **الطريقة:**
  - **الاستخراج:** النستعليق من ملف Word بأرقام آياته، 114 سورة و6,236 آية، والأرقام متتالية بلا خلل. وحفص 3.0 بدالة `build()` من `scripts/ingest/qurancomplex-uthmani.mjs`.
  - **ما يبقى من كل آية:** الحروف الأصلية وحدها (Lo، من U+0621 إلى U+064A ومن U+0671 إلى U+06D3). وتسقط الحركات والعلامات والحروف الصغيرة وعلامات الوقف والتطويل والرموز.
  - **ما وُحّد وحده:** «ٱ أ إ آ» ← «ا»، و«ى ی» ← «ي»، و«ک» ← «ك». ومقاعد الهمزة (ؤ ئ) بقيت كما كُتبت.
  - **المقابلة على مراحل:**
    1. الكلمات نفسها.
    2. الحروف نفسها بلا مسافات.
    3. بإسقاط كل ألف وكل همزة مفردة: الألف الممدودة في الرسم الهندي مكان الألف الخنجرية في رسم المدينة، و«اٰ» مكان «ءا».
    4. بتوحيد «ئ» و«ي» وإسقاط «ؤ».
  - **السكربتات والنتائج:** في `data/sources/qurancomplex-nastaleeq/check/`.

| النتيجة | الآيات |
| --- | --- |
| الحروف والكلمات نفسها | 4,192 |
| الحروف نفسها، والقسمة إلى كلمات مختلفة | 6 |
| لا فرق إلا رسم الألف والهمزة | 2,002 |
| ومعه مقعد الهمزة (ئ/ي، ؤ) | 28 |
| فرق آخر في حرف | 8 |
| **المجموع** | **6,236** |

- **القسمة (6):**
  - النساء 78 «أَيۡنَمَا» و«اَيْنَ مَا».
  - يونس 32 «فَمَاذَا» و«فَمَا ذَا».
  - المؤمنون 44 «كُلَّ مَا» و«كُلَّمَا».
  - الشعراء 92 «أَيۡنَ مَا» و«اَيْنَمَا».
  - ومسافة زائدة في ملف النستعليق: الأنعام 111 «وَ حَشَرْنَا»، وهود 6 «وَ يَعْلَمُ».
- **مقعد الهمزة (28):**
  - **«وَمَلَإِيْهِۦ» و«وَمَلَا۠ئِهٖ»:** الأعراف 103، ويونس 75 و83، وهود 97، والمؤمنون 46، والقصص 32، والزخرف 46.
  - **«أَفَإِيْن» و«اَفَا۠ئِنْ»:** آل عمران 144، والأنبياء 34.
  - **«نَّبَإِيْ» و«نَّبَا۠ئِ»:** الأنعام 34.
  - **«أَوۡلِيَآؤُهُمُ» و«اَوْلِيٰٓـُٔهُمُ»:** البقرة 257، والأنعام 128، وفصلت 31 («أَوۡلِيَآؤُكُمۡ»).
  - **«تِلۡقَآيِٕ» و«تِلْقَآئِ»:** يونس 15. ومثلها:
    - «وَإِيتَآيِٕ»: النحل 90.
    - «ءَانَآيِٕ»: طه 130.
    - «بِلِقَآيِٕ» و«وَلِقَآيِٕ»: الروم 8 و16.
    - «وَرَآيِٕ»: الشورى 51.
  - **«ٱمۡرِيࣲٕ» و«امْرِئٍ»:** النور 11، والمعارج 38، والمدثر 52، وعبس 37.
  - **«شَٰطِيِٕ» و«شَاطِئِ»:** القصص 30.
  - **«ٱلسَّيِّيِٕ» و«السَّيِّئِ»:** فاطر 43.
  - **«جَزَآءُ» و«جَزٰٓؤُا»:** طه 76، والزمر 34.
  - **«ٱئۡتُونِي» و«اِيْتُوْنِيْ»:** الأحقاف 4.
- **فرق آخر في حرف (8):**
  - الأنعام 121 «أَوۡلِيَآئِهِمۡ» و«اَوْلِيٰٓـِٕهِمْ»، والأحزاب 6 «أَوۡلِيَآئِكُم» و«اَوْلِيٰٓـِٕكُمْ»: الهمزة على كرسي الياء عند المجمع، وعلى التطويل في النستعليق.
  - مريم 74 «وَرِءۡيࣰا» و«وَّرِئۡيًا».
  - طه 71 والشعراء 49 «وَلَأُصَلِّبَنَّكُمۡ» و«وَّلَاُوصَلِّبَنَّكُمْ»: واو في رسم النستعليق.
  - الرحمن 54 «وَجَنَى» و«وَجَنَا».
  - القلم 50 «فَٱجۡتَبَٰهُ» و«فَاجْتَبٰىهُ».
  - الجن 16 «وَأَلَّوِ» و«وَّاَنْ لَّوِ».
- **الخلاصة:**
  - لم أجد كلمة زائدة ولا ناقصة. والـ42 الباقية (6 و28 و8) كلها في رسم حرف: مقعد الهمزة، أو الألف والياء، أو وصل «أن لو» وفصلها، أو الواو في «لأصلبنكم»، أو مسافة.
  - **والحكم فيها للمراجع الشرعي.** والسطر تحت اسم المصحف كما في add122 §1: «الرسم الهندي/الباكستاني — رواية حفص عن عاصم».
- **عيّنة للتصميم (خارج git):** `relay/w1/0072-review-queue/reader-qf/design/data/indopak/`، وفيها:
  - الخط كما هو.
  - و`sample-pages.json`: الصفحتان 1 و2 بأسطر ملف المجمع، والصفحة 3 بأسطر QUL (15 و16 سطرًا)، مقابَلةً بنص المجمع.

### ب. «التعريف بهذا المصحف» لكل رواية (add122 §2)

**أين:**
- **مصاحف المجمع المطبوعة بصيغة PDF:** في «مصاحف الروايات» https://qurancomplex.gov.sa/quran-qiraat/ (ورش، والدوري، وقالون، وشعبة، والسوسي)، و«إصدارات مصحف حفص» https://qurancomplex.gov.sa/quran-hafs/ .
- **ولا مصحف مطبوعًا للبزي ولا لقنبل** في الصفحتين، ولا في «مصاحف المدينة النبوية لأعمال الطباعة» https://dm.qurancomplex.gov.sa (حفص، وورش، وقالون، وشعبة، والدوري، بصيغة AI).

**ما وُجد:**
- **عنوان الصفحة:** في المطبوعات الست (حفص والخمس) اسمه «هذا المصحف الكريم»، لا «التعريف بهذا المصحف». ويبدأ بعد آخر صفحة من القرآن، بترقيم أبجدي (أ، ب، ج…)، ويليه «اصطلاحات الضبط» ثم قرار اللجنة.
- **صفحات PDF صور كلها:** كل صفحة صورة واحدة، ولا طبقة نص فيها (`extract_text` يرد فارغًا).
  - **فلا يُستخرج النص بحروفه آليًا.** ونقله يحتاج كتابة من الصورة (OCR أو يدًا)، وهذا نص نكتبه نحن لا نص منسوخ.
  - **ولم أنقل منه شيئًا. يحتاج قرارًا** (أدناه).

| الرواية | ملف المجمع (SHA-256) | صفحات PDF | «هذا المصحف الكريم» (رقم PDF، والمطبوع) |
| --- | --- | --- | --- |
| ورش عن نافع | https://qurancomplex.gov.sa/wp-content/uploads/isdarat/qiraat/warsh39-1.pdf (`f33a6e55…`) | 640 | 608–613 (أ–و) |
| قالون عن نافع | …/isdarat/qiraat/qaloun-1.pdf (`57386a90…`) | 640 | 608–613 (أ–و) |
| الدوري عن أبي عمرو | …/isdarat/qiraat/douri-1.pdf (`918f24f9…`) | 640 | 608–613 (أ–و)؛ و«اصطلاحات الضبط» تبدأ في 613 |
| شعبة عن عاصم | …/isdarat/qiraat/shuba-1.pdf (`51cc438e…`) | 640 | 608–612 (أ–هـ)؛ و«اصطلاحات الضبط» تبدأ في 612 |
| السوسي عن أبي عمرو | …/isdarat/qiraat/sousi-1.pdf (`265b50e7…`) | 624 | 608–611 (أ–د)؛ و«اصطلاحات الضبط» تبدأ في 611 |
| حفص عن عاصم | …/isdarat/hafs/standard39-2.pdf («المصحف العادي»، `5c4297de…`) | 640 | 608–612 (أ–هـ)، وعنوانه «هذا المصحف الكريم» أيضًا |
| البزي عن ابن كثير | لا مطبوع منشور | — | **لا بطاقة** |
| قنبل عن ابن كثير | لا مطبوع منشور | — | **لا بطاقة** |

- **ما رأيته في الصور ولم أنقله:**
  - صفحة الدوري «د» (PDF 611) تذكر العدّ «( ٦٢١٤ )» بالعدد المدني الأول «مراعاة لما جرى عليه العدد في السودان»، أي بعدد أهل السودان.
  - وملف المجمع الحاسوبي للدوري يرقّم 6,217 آية (سؤال العدّ في القسم 3 أعلاه). وصفحة السوسي «ب» (PDF 609) تذكر «( ٦٢١٧ )»، كملفه. فهذا يُعرض على المراجع الشرعي.
- **حقوق «مصاحف المدينة النبوية لأعمال الطباعة»** (https://dm.qurancomplex.gov.sa/rights/)، للعلم، وهي لملفات AI لا لملفات PDF:
  > بناء على موافقة معالي وزير الشؤون الإسلامية والدعوة والإرشاد، المشرف العام على مجمع الملك فهد لطباعة المصحف الشريف، يتشـرَّف المجمع بإتاحة نسخة رقمية كاملة من مصحف المدينة النبوية المطبوع في المجمع، وذلك بالصيغ التالية: – رسم المتجهات  Illustrator ويمكن استخدام النسخة المذكورة مجاناً في المجالات الشخصية والأعمال الفردية كافة، وأعمال الجهات الحكومية والجهات والمؤسسات الخاصة والأهلية، وأعمال الطباعة الورقية * ، والنشـر المكتبي والإعلامي، ومواقع الإنترنت والبرامج الحاسوبية وغيرها، وذلك داخل المملكة العربية السعودية وخارجها.
- **يحتاج قرار طلال:** كيف يُنقل نص «هذا المصحف الكريم» وهو صورة فقط؟
  1. تُعرض صورة الصفحة نفسها من PDF المجمع، بلا نص منا.
  2. أو يُكتب من الصورة، ثم يقابله إنسان بالصورة حرفًا حرفًا قبل العرض.
  3. أو لا بطاقة حتى يُوجد نصه منشورًا من المجمع.

### ج. دروس التجويد من الشاملة (add122 §3، add123 §10)

- **«تحفة الأطفال»: الكتاب 9632** https://shamela.ws/book/9632 .
  - **في البطاقة:** «الكتاب: تحفة الأطفال والغلمان في تجويد القرآن المؤلف: سليمان بن محمد الجمزوري (ت بعد ١١٩٨هـ) علّق عليها: الشيخ علي محمد الضباع (بشرح وجيز يحل المشكل من معانيها) عدد الصفحات: ٨ [ترقيم الكتاب موافق للمطبوع]».
  - **الطبعة:** لا ناشر ولا سنة في البطاقة ولا في صفحة العنوان. وصفحة العنوان (الصفحة 0): «تحفة الأطفال والغلمان / في / تجويد القرآن / تأليف / الشيخ سليمان الجمزوري / من علماء القرن الثاني عشر للهجرة. / مذيلة / بشرح وجيز يحل المشكل من معانيها / للشيخ علي محمد الضباع / خادم القرآن وصاحب التآليف المفيدة».
  - **الصفحات:** 8 صفحات مطبوعة (2–8)، وصفحة العنوان (0)، وفيها 61 بيتًا.
  - **الحواشي:** حواشي الضباع في 7 كتل، محفوظة منفصلة عن الأبيات.
  - **المحفوظ:** `data/sources/shamela-tajweed/9632/` (`1.html`…`8.html`، و`text.json` بالنص بحروفه ورقم كل صفحة، و`manifest.jsonl`).
  - **للمنسّق:** حواشي الضباع (ت 1380هـ) شرح من القرن الرابع عشر. وما قيل في add122 §3 عن «الملك العام» يصدق على المتن، وحكم الحواشي لطلال.
- **«فتح الأقفال بشرح تحفة الأطفال»: لا يوجد في shamela.ws.**
  - بحث أسماء الكتب (`/ajax/book/?term=`) بـ«فتح الأقفال» و«فتح الاقفال بشرح» لا يرد إلا الكتاب 133416 «فتح الأقفال وحل الإشكال بشرح لامية الأفعال المشهور بالشرح الكبير»، وهو في الصرف.
  - وصفحة المؤلف «سليمان الجمزوري» (`/author/24`) فيها كتابان فقط: 9632، و13659 «الطراز المرقوم».
  - وتصنيف «التجويد والقراءات» (`/category/5`، 152 كتابًا) ليس فيه.
  - **فلا نص له، ولا أقترح بديلًا.**

### د. IslamHouse: جرد كتب التجويد (add122 §3)

- **التفصيل:** في `relay/w1/0072-review-queue/reader-qf/tajweed-islamhouse.md`.
- **IslamHouse ليس من الثوابت؛** واستعماله بقرار طلال.
- **كتب تجويد مستقلة لثلاث لغات فقط:**
  - en: 2828018 و396784.
  - fr: 377519.
  - bn: 899830 و2828614 و373482.
  - es: منهج مدرسي فيه التجويد (2843491، «Traducción: Dr.Ahmad Abdo»).
  - ولا كتاب للأردية والإندونيسية والملايوية والتركية والهندية إلا باب في «تفسير العشر الأخير».
- **ولا سطر رخصة في أي صفحة كتاب** (التذييل «© Islamhouse Website» وحده).

### هـ. قرّاء Quran Foundation (add123 §5، §6)

- **العامل:** `i-muslim-next` **ليس فيه مسار لقائمة التلاوات كاملة.**
  - `/api/qf/reciters` يرد العشرة كما تطابقت في الإعداد وحدها: `candidates` = الشريم (QF 10)، والحصري (6)، والمنشاوي (9)، و`reciters` فارغ.
  - و`/api/qf/recitation/:qf/:sura` لا يقبل إلا هؤلاء.
- **فأُخذت القائمة من نقطة QF الموثقة بلا مفتاح:**
  - صفحة الترحيل في وثائقهم (https://api-docs.quran.foundation/docs/quickstart/migration/) تسمي `https://api.quran.com/api/v4/...` «the older unauthenticated API».
  - ومنها `resources/chapter_reciters` و`resources/recitations` و`resources/recitation_styles`، 3 نوفمبر، في `data/sources/qf-reciters/`.
  - **حدها:** هي القائمة العلنية القديمة، لا قائمة الإنتاج نفسها. وأرقام الشريم والحصري والمنشاوي فيها تطابق ما رده العامل من الإنتاج.
- **قراء السور (chapter reciters):** 14، وكلهم «qirat: Hafs». والأرقام: 1 و2 عبد الباسط (مجوّد ومرتل)، و3 السديس، و4 الشاطري، و5 هاني الرفاعي، و6 الحصري (مرتل)، و7 العفاسي، و9 المنشاوي (مرتل)، و10 الشريم، و12 «Mahmoud Khalil Al-Husary | Muallim | Hafs»، و97 ياسر الدوسري، و161 خليفة الطنيجي، و168 «Muhammad Siddiq al-Minshawi(with kids) | Kids repeat»، و173 العفاسي (بث).
- **العشرة المستبعدون بالاسم والرواية:**

| القارئ | في QF | الرواية من حقل `qirat` |
| --- | --- | --- |
| سعود الشريم | 10 «Sa`ud ash-Shuraym»، مرتل | Hafs |
| محمود خليل الحصري | 6 «Mahmoud Khaleel Al-Husary»، مرتل | Hafs |
| محمد صديق المنشاوي | 9 «Muhammad Siddiq al-Minshawi»، مرتل (و168 «with kids»، و8 مجوّد آية آية) | Hafs |
| إبراهيم الأخضر، وعبدالله بصفر، وعلي حجاج السويسي، وعبدالله الجهني، وعبدالمحسن القاسم، ونبيل الرفاعي، وعلي الحذيفي | ليسوا في القائمة (و«Hani ar-Rifai» رقم 5 قارئ آخر غير نبيل الرفاعي) | — |

- **«الحصري المعلّم» موجود في QF:**
  - قارئ سور رقم 12 «Mahmoud Khalil Al-Husary»، الأسلوب «Muallim»، و«qirat: Hafs».
  - وتلاوة آية آية رقم 12 «style: Muallim». وتعريف الأسلوب عندهم: «Muallim is teaching style recitation of Holy Quran».
  - وفحص توقيته يحتاج إضافة 12 إلى `worker/src/config/qf-extras.json` ثم `scripts/qf/qf-timing-check.mjs`.
- **«المنشاوي المعلّم»: موجود في mp3quran.net** (`/api/v3/reciters?reciter=112`، 3 نوفمبر):
  - المصحف 114، 114 سورة، `https://cdn.mp3quran.net/audio/muhammad-minshawi/r3/`.
  - **لكن السجل اليوم بلا رواية:**
    - اسمه «المصحف المعلم - المصحف المعلم»، و`rewaya_id` 21 («المصحف المعلم» في `/api/v3/riwayat`)، و`moshaf_type` 213.
    - وبالإنجليزية «Almusshaf Al Mo'lim - Almusshaf Al Mo'lim».
    - ونوع «حفص عن عاصم - المصحف المعلم» (13) موجود في `/api/v3/moshaf`، لكن هذا السجل لا يستعمله.
  - وشرط add119 «لا تلاوة بلا رواية معروفة من المصدر» لا يتحقق منه وحده. **يحتاج قرارًا.**
  - وليس في QF معلّم للمنشاوي.
- **طلب `qiraat.read` (add123 §2):**
  - وثائق QF («List Qira'at readers»): «Requires the qiraat.read scope (or the parent qiraat scope); a token with only the content scope receives 403 with type: insufficient_scope. Qira'at endpoints are available in production».
  - **لم يُرسل إلى QF شيء.** ونص الطلب لطلال، يُضاف إلى طلب صلاحيات الإنتاج في dev-console.quran.foundation (`relay/w1/0072-qf-keys.md` §0):
  > We also request the qiraat.read scope (Qira'at readers, transmitters, junctures, readings and the verse matrix). Muslim shows, under each riwaya mushaf of the King Fahd Glorious Quran Printing Complex, the reader and his two transmitters, and where the readings differ in a verse, QF's own readings with their explanation and its named source, read before display. All requests go from our Cloudflare Worker backend; the content is shown as returned, credited to "Quran.Foundation", cached no longer than 7 days, and never bundled or redistributed.

### و. صور القرّاء من ويكيميديا كومنز (add123 §8 مع add124)

- **الطريقة:** P18 في ويكي بيانات للعشرة، بمهلة 3 ثوانٍ بين الطلبات، ولم ترد 429 هذه المرة.
  - ثم صفحة كل ملف في كومنز (API `extmetadata` وصفحة الملف).
  - وبحث كومنز بالعربية والإنجليزية لمن لا P18 له.
  - **المحفوظ:** `data/sources/commons-reciters/`.

| القارئ | صفحة الملف | سطر الرخصة بحروفه | المؤلف (Author) | المقاس | الشرط (صريحة، أو PD بأساس) |
| --- | --- | --- | --- | --- | --- |
| سعود الشريم | https://commons.wikimedia.org/wiki/File:Saud_Shuraim_doing_the_Khutbah.png | «This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.» | Sobi2203 («Own work»، 11 December 2016) | 350×470 | يتحقق |
| محمود خليل الحصري | https://commons.wikimedia.org/wiki/File:Hussary.jpg | «I, the copyright holder of this work, release this work into the public domain . This applies worldwide. In some countries this may not be legally possible; if so: I grant anyone the right to use this work for any purpose , without any conditions, unless such conditions are required by law.» | Zubairkhan1 («Own work») | 329×600 | PD بأساس: إطلاق صاحب الحق. وصورة لمن توفي 1980 «Own work» تحتاج نظرًا |
| محمد صديق المنشاوي | https://commons.wikimedia.org/wiki/File:Elminshwey.jpg | «This Egyptian work is currently in the public domain in Egypt because its copyright has expired pursuant to the provisions of Intellectual Property Law 82 of 2002 .» | «Unknown author»، والمصدر http://www.alfeqh.com/images/elminshwey.jpg | 369×407 | PD بأساس مذكور (القانون المصري 82 لسنة 2002) |
| عبدالله الجهني | https://commons.wikimedia.org/wiki/File:Abdullah_Al_Juhany_%28Cropped%29.png | «This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.» | الشيخ هيثم الدخين («Own work») | 1024×1228 | يتحقق |
| عبدالمحسن القاسم | https://commons.wikimedia.org/wiki/File:Abdul_Mohsin_Al-Qasim.jpg | «This file is licensed under the Creative Commons Attribution 4.0 International license.» | শেখ শরীফ («Own work»، 2 February 2024) | 3000×3000 | يتحقق |
| علي الحذيفي | https://commons.wikimedia.org/wiki/File:Huthaify.jpg | «This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.» | Km.jahiruddin md. Babur («Own work»، 4 December 2019) | 191×144 | يتحقق، والدقة صغيرة جدًا |
| إبراهيم الأخضر، عبدالله بصفر، علي حجاج السويسي، نبيل الرفاعي | لا P18 في ويكي بيانات، ولا ملف في بحث كومنز | — | — | — | لا صورة |

- **ما يُكتب في صفحة المصادر لكل صورة:** «Wikimedia Commons» واسم المؤلف والرخصة ورابط صفحة الملف. وCC BY-SA يُبقي القصّ تحت الرخصة نفسها.

### ز. السوسي (add123 §4): إصدار المجمع 2.0

- **الصفحة:** https://fonts.qurancomplex.gov.sa/sousi-reading . وفيها «آخر تحديث: الإصدار 3.0»، ثم «الخط الحاسوبي (يونيكود) لرواية السوسي الإصدار 2.0 – 882 كيلوبايت – يحتوي على ملف الخط وملف الوورد للمصحف الشريف كاملاً بالخط الحاسوبي لرواية السوسي النسخة 2.0».
- **الملف:** https://fonts.qurancomplex.gov.sa/fonts/legacy/UthmanicSousi_V20.zip ، SHA-256 `c06cefb2993ab801bb319819a99200598a335cb0200603020493666a8543e722`.
  - وهو نفس ملف `wp-content/uploads/2022/11/UthmanicSousi_V20.zip` في «القراءات العشر».
  - فيه `UthmanicSousi V20.ttf` و`UthmanicSousi V20.docx`.
- **في جدول الخط:** «KFGQPC Sousi Uthmanic Script»، و**«Version 2.0»**، و«Ashfaq Ahmad Niazi: KingFahdGloriousQuranPrintingComplex: qc2_susi Regular: 2021».
- **الفحص:** بمستخرج المستودع نفسه، 114 سورة، و6,217 آية، و0 مشكلة، والملك 1–30.
- **الإصدار الذي يُكتب للسوسي:** «الخط الحاسوبي للمجمع، الإصدار ٢٫٠».

### ح. جدول القرار بعد add122–add125

| البند | الحال |
| --- | --- |
| الهندي/الباكستاني | **جاهز.** النص والخط من المجمع 0.10، والتخطيط 15 سطرًا هو صفحات المجمع نفسها (610/610 مع QUL 14)، و16 سطرًا من QUL «Taj company». والكلمات: لا كلمة زائدة ولا ناقصة، و42 آية فرقها في رسم حرف للمراجع الشرعي. وملف التخطيط من QUL يحتاج تسجيل دخول |
| «عن هذه القراءة» | **يحتاج قرارًا:** صفحات حفص والروايات الخمس معروفة بأرقامها، لكنها صور بلا نص. والبزي وقنبل بلا بطاقة |
| «تحفة الأطفال» | **جاهز** من الشاملة 9632 (61 بيتًا، 8 صفحات). وحواشي الضباع لقرار طلال |
| «فتح الأقفال» | **لا يوجد في الشاملة** |
| التجويد بغير العربية | **يحتاج قرارًا** (IslamHouse خارج الثوابت) |
| الحصري المعلّم | **موجود في QF (12)**، وفحص توقيته بعد إضافته إلى الإعداد |
| المنشاوي المعلّم | **قرار add127 §5:** من mp3quran بسطر «رواية حفص عن عاصم» |
| القرّاء السبعة الباقون | **لا مصدر في QF** (ليسوا في القائمة) |
| `qiraat.read` | نص الطلب أعلاه لطلال |
| صور القرّاء | **ست صور** تتحقق بها القاعدة (الحصري بإطلاق صاحبها، والمنشاوي بالقانون المصري)، وأربعة بلا صورة |
| السوسي | **جاهز:** الإصدار 2.0 |


## الملحق 0072-add127: قرارات المنسّق على تقرير 19:50 (3 نوفمبر 19:55)
- **«هذا المصحف الكريم» (§2):** تُعرض صورة صفحة المجمع كما هي من مطبوعه (PDF، الصفحات 608–613)، بلا إعادة كتابة، ومعها اسم الطبعة. ولا بطاقة للبزي وقنبل (لا مطبوع).
- **«تحفة الأطفال» (§3):** المتن ومعه تعليقات الضباع (ت 1380هـ، في الملك العام)، الشاملة 9632. و«فتح الأقفال» يُترك ما دام غير موجود في الشاملة.
- **IslamHouse (§4):** يُعتمد لكتب التجويد المترجمة بشريًا، بقاعدة add124، باسم الكتاب والمترجم ورابطه في المصادر (الجرد `relay/w1/0072-review-queue/reader-qf/tajweed-islamhouse.md`). وفي CLAUDE.md §2 الصف «ل»، بانتظار إقرار طلال.
- **المنشاوي المعلّم (§5):** ليس في قائمة QF (`api.quran.com/api/v4`)، فمن mp3quran (المصحف 114)، ويُكتب تحته «رواية حفص عن عاصم» لأن تسجيلاته المعلّمة كلها بحفص، بقرار المنسّق لا من سجل المصدر (سجله `rewaya_id` 21 «المصحف المعلم»).
- **`qiraat.read` (§6):** النص في `relay/w1/0072-review-queue/reader-qf/qiraat-request.md`، وطلال يرسله.
- **الهندي (§7):** الآيات الـ42 فروق رسم معروفة في الخط الهندي والكلمات واحدة، فتُقبل؛ وجدولها للمراجعة `relay/w1/0072-review-queue/reader-qf/indopak-42.md`.
- **الدوري (§7):** الترقيم المعروض ترقيم المطبوع (6214). وملف المجمع الحاسوبي 6,217، فإن لم يُطابَق بالمطبوع يتأخر الدوري، ولا يُعرض بترقيم مختلف.

## الطبعات تنزيلًا اختياريًا: مصادر الحزم (قرار طلال 5 نوفمبر 2026)
**القرار في `docs/DECISIONS.md`** («طبعات المصحف تنزيلًا اختياريًا»). وما بُني:

| ما في الحزمة | من أين | البصمة |
| --- | --- | --- |
| خطوط الصفحات الـ604 (1439: QCF V4، 1422: QCF V2، 1405: QCF V1) | روابط QF الموثقة في «Font Rendering» (`https://verses.quran.foundation/fonts/quran/hafs/{v1,v2}/woff2/p{N}.woff2`، `…/hafs/v4/colrv1/woff2/p{N}.woff2`) من الجهاز مباشرة، بلا مفتاح | `web/src/quran/mushaf/font-sha256/{v1,v2,v4}.json`، ومعها المجموع |
| خط أسماء السور (1422 و1405) | `https://verses.quran.foundation/fonts/quran/surah-names/v1/sura_names.woff2` | `font-sha256/extras.json` |
| ترويسة 1439 (الإطار وQCF4_QBSML) و«عن المصحف» لحفص | خادم التطبيق (`/mushaf/nashr/…`، `/mushaf/about/hafs-*.jpg`)، كما يقدّمها تطبيق الويب | `font-sha256/extras.json` |
| كلمات الصفحات ورموزها | خادمنا وحده بـ Content Sync: `GET /api/qf/mushaf/:codes?from=&to=`، من لقطة `mushafs` (1 لـ V2، و2 لـ V1)، خلف `QF_SYNC` | يطابقها التطبيق بنص المجمع كلمة كلمة قبل الرسم (`qcf-match.ts`) |

- **الاستثناء التقني من «من الخادم وحده» في (ك):** للخطوط وحدها، بنص §3.1 المقتبس في `docs/DECISIONS.md`.
  - لا تمر الخطوط بخادمنا، ولا تُحفظ إلا داخل التطبيق.
  - ويُذكر المصدر حيث تُرسم: «خطوط صفحات المصحف من Quran Foundation».
- **تصحيحات الخطوط:** دليلهم يوصي بـ«a refresh or invalidation strategy for cached files». والبصمة في التطبيق ثابتة:
  - الخط الذي يصحَّح عندهم بعد البناء لا يطابق بصمته، فلا يُرسم، ويُعرض نص المجمع.
  - وتحمل البصمةَ الجديدةَ نسخةُ التطبيق التالية بعد مراجعة الفرق (`node scripts/qf/mushaf-assets.mjs --only=manifests`).
- **بيانات Content Sync:**
  - تُزامَن عند الاتصال إذا مضت ستة أيام.
  - وتبقى مستعملة بلا اتصال كما تسمح شروطهم.
  - وإن قال QF إن المورد لم يعد عامًا (`snapshot_not_found`) حُذفت النسخة.
- **ما لم يُتحقق منه حيًا:** حقول صف `mushaf_word` غير موثقة بمثال في دليلهم.
  - يقرؤها العامل بالأسماء الموثقة في «Font Rendering» (`page_number`، `line_number`، `position`، `char_type_name`، `code_v1`/`code_v2`، و`text`).
  - وإن لم يقرأ صفًا أجاب بأسماء الحقول وحدها (`error: 'shape'`) لتُصلَح المطابقة.
  - وحتى يُنشر المسار ويُفتح `QF_SYNC` على next، تقرأ الطبعة المنزَّلة كلماتها من الخادم مع الاتصال كما كانت، وتقول ذلك.
- **أين تُحفظ:**
  - في الجوالين: `@capacitor/filesystem` في `Library/NoCloud/muslim-offline/mushaf/` على iOS، لا يُنسخ إلى iCloud ولا يحذفه النظام. وفي مجلد ملفات التطبيق على أندرويد، وقاعدتا النسخ الاحتياطي تستثنيان `muslim-offline/`. بلا إضافة أصلية جديدة.
  - في المتصفح: Cache Storage «mushaf-packages» مع `navigator.storage.persist()`.
  - وحصة WebKit لا تسري على ملفات الجوال، لأنها ليست في تخزين الويب. نص WebKit (Safari 17 وiOS 17): «For other apps, the origin quota is up to 15% of the total disk space».


## أسطر طبعة 1439 (الملحق 0072-add144 §1، قرار طلال 5 نوفمبر 2026)
- **المشكلة:** `line_number` عند QF لرموز V2 يضع علامة نهاية الآية أول السطر التالي في 573 سطرًا من 362 صفحة، والمطبوع 1439 (`standard39-2.pdf`) لا يفعل ذلك.
- **المصدر:** جدول QUL «KFGQPC V4 layout (1441H print)»، المورد 19، من معاينته العامة صفحة صفحة: `https://qul.tarteel.ai/resources/mushaf-layout/19?page=N` (لا حساب ولا تنزيل). ومعه للمقارنة المورد 10 «KFGQPC V2 layout (1421H print)» والمورد 15 «KFGQPC V1 layout (1405H print)».
  - جُلبت الصفحات 1812 يوم 5 نوفمبر 2026 من 13:06:16 إلى 14:11:46 بتوقيت غرينتش، طلبًا بعد طلب، بفاصل ثانية على الأقل بعد كل جواب.
  - المحفوظ في `data/sources/qul-layouts/{v4,v2,v1}-pages/pN.html` (خارج git)، ولكل ملف رابطه وبصمته ووقته في `manifest.jsonl`.
- **الرخصة:**
  - لسان «Licence» للموارد 19 و10 و15 بنصه: «We don’t have copyright information for this resource.»
  - والأسئلة الشائعة لـQUL (https://qul.tarteel.ai/faq، قُرئت 5 نوفمبر 14:13 غرينتش): «Yes, you can use QUL data in commercial projects. However, please review the licensing terms for each resource. Some data may have restrictions or require attribution, while others are freely available for commercial use.»
  - ولا شروط للمورد 19 غير سطر اللسان أعلاه. والمعتمد إذن الأسئلة الشائعة الذي قبله طلال لبيانات QUL (add64 §2)، ويُذكر المصدر في «المصادر والشكر» (`data/sources.json`، الصف `qul`).
  - والجدول أرقام أسطر ومواضع كلمات، لا نص ولا رسم. والكلمات ورموزها تبقى من QF عبر خادمنا كما كانت.
- **ما في التطبيق:** `web/src/quran/mushaf/lines-1439.json`، يبنيه `scripts/qf/lines-1439.mjs`: لكل صفحة ولكل سطر أول رمز فيه (كلمة QF وموضع الرمز فيها) وعدد رموزه.
  - يطبّقه `lines-1439.ts` على طبعة 1439 وحدها، بعد مطابقة الحروف (`checkPrintPage`).
  - والصفحة التي لا توافق كلماتُها الجدولَ رمزًا رمزًا تُعرض بنص المجمع.
  - لا يتغير رمز ولا خط ولا كلمة. وتبقى بصمة الخط ومطابقة رقم الآية كما هما.
- **المطابقة بالمطبوع:** الـPDF صور بلا طبقة نص (640 صفحة، صورة واحدة في كل صفحة، لا خط ولا نص). فقُورن بالصورة:
  - ألوان علامات الآيات في كل سطر.
  - وأول كلمة وآخر كلمة في كل سطر، بمطابقة صورة رمز V4 بصورة السطر.
  - ثم بالعين في 32 صفحة.
  - طابق جدول QUL المطبوع إلا في سطرين، أُخذ حدّهما من المطبوع نفسه:
    - 92:13: المطبوع ينهي السطر 12 بـ«كُلَّ مَا».
    - 254:7: المطبوع ينهي السطر 6 بـ«بَعۡدَ» ويبدأ السطر 7 بـ«مَا».
  - التفاصيل والصور في `relay/w1/0072-review-queue/reader-build/lines-1439/README.md`.
- **1422 و1405:** لم يتغير عرضهما.
  - أسطر QF لرموز V2 هي جدول QUL لطبعة 1421 (المورد 10)، إلا رمزًا واحدًا في الصفحة 254. وأسطر V1 هي جدول QUL لطبعة 1405 (المورد 15) بالكلمة.
  - وفي الجدولين 573 و566 سطرًا تبدأ بعلامة آية، ولا مطبوع لهما عندنا لنعرف.

## البحث بالجذر: مصدراه (الملحق 0072-add144 §2، قرار طلال 5 نوفمبر 2026)
**المصدران خارج جدول القسم 2 في CLAUDE.md، ولا يُستعملان إلا بقرار هذا الملحق.** وهما للربط «كلمة ← جذر» وحده؛ والآية المعروضة نص المجمع لرواية حفص كما هو (`web/public/uthmani/hafs.json`)، ولا يُعرض من نص المصدرين حرف. والتقرير بأرقامه في `relay/w1/0072-review-queue/reader-build/root-search/README.md`.

### الأساس: المدوّنة القرآنية العربية (Quranic Arabic Corpus، جامعة ليدز، الإصدار 0.4)
- **صفحة التنزيل الرسمية** `https://corpus.quran.com/download/` (قُرئت 5 نوفمبر 2026، `data/sources/quranic-corpus/manifest.jsonl` بالبصمة): «To download version 0.4 of the Quranic Arabic Corpus morphological data, please enter a contact e-mail address. This is for verification purposes only, and will not be made public or given to any third parties». **فلم يُنزَّل الملف** (أمر المنسّق: يتوقف ما يحتاج بريدًا). ولم يُؤخذ من نسخة أخرى ولا من GitHub.
- **رخصته بنصها** (في الصفحة نفسها، وهي رأس الملف): «Permission is granted to copy and distribute verbatim copies of this file, but CHANGING IT IS NOT ALLOWED. — This annotation can be used in any website or application, provided its source (the Quranic Arabic Corpus) is clearly indicated, and a link is made to http://corpus.quran.com to enable users to keep track of changes. — This copyright notice shall be included in all verbatim copies of the text, and shall be reproduced appropriately in all works derived from or containing substantial portion of this file.» و«License: GNU General Public License»، ونصها الكامل (الإصدار 3) في `https://corpus.quran.com/license.jsp`.
- **ما يلزمنا منها كما بُني:** الملف يُحفظ كما جاء في `data/sources/quranic-corpus/` (خارج git) ولا يُغيَّر. يُذكر المصدر بوضوح مع رابط `corpus.quran.com` تحت نتائج البحث بالجذر وفي «المصادر والشكر». ويحمل ملف البيانات المشتق (`roots.json`) رأس الملف بحروفه في الحقل `notice`.
- **أسئلة لطلال:**
  - رخصة GPL على بيانات مشتقة داخل تطبيق iOS في المتجر.
  - شرط إشعار الحقوق وفيه اسم شخص، والقسم 14 في CLAUDE.md. ولم يُكتب الاسم في الواجهة.

### المقارنة: جذور QUL (Word root)
- **التنزيل** (`Download sqlite`) يطلب حسابًا. وتبويب «Preview» عام بلا حساب: آية واحدة في كل صفحة، كل كلمة بنص `text_qpc_hafs` وجذرها تحتها: `https://qul.tarteel.ai/resources/morphology/76?ayah=S:A`.
- **الجلب:** `scripts/ingest/qul-roots-fetch.mjs` يقرأ الصفحات بالترتيب، طلبًا واحدًا كل ثانية على الأقل. ويتوقف عند أول خطأ أو 429، وعند أي صفحة لا تحمل رقم الآية المطلوبة.
- **الحفظ:** في `data/sources/qul-roots/<sura>.json`، ومع كل آية بصمة صفحتها ورابطها ووقتها، و`manifest.jsonl`.
- **رخصته:** تبويب الرخصة للمورد: «We don’t have copyright information for this resource.»؛ والأساس إذن الأسئلة الشائعة في QUL الذي قبله طلال (0072-add64 §2).

### القواعد كما بُنيت (`scripts/ingest/roots-build.mjs`، `web/src/quran/mushaf/roots.ts`)
- **مطابقة الكلمات:** تُربط كلمات كل مصدر بكلماتنا بموضعها إذا تساوى عدد كلمات الآية. وإلا فلا يُربط إلا ما اتفقت حروفه بالترتيب، ويُذكر الباقي في التقرير. ولا يُفرض ربط.
- **الحسم:**
  - ما اتفق عليه المصدران يُوضع تحت جذره.
  - وما اختلفا فيه يُحسم بمعجم مطبوع قُرئ في الكتاب نفسه، ويُكتب الحكم في `scripts/ingest/roots-decisions.json` بالصفحة.
  - وإن لم يُحسم وُضعت الكلمة تحت الجذرين، مع سطر تحت الآية يذكر الخلاف. **ولا جذر من عندنا.**
- **البناء (الملحق 0072-add147 §2، 5 نوفمبر):** فوّض طلال اختيار المصدر، فتُبنى البيانات الآن من QUL وحده ما دام ملف المدوّنة غائبًا، وتدخل `web/public/roots/roots.json` (خارج git). وإن وصل ملف المدوّنة صارت هي الأساس وQUL المقارنة كما في add144، بالكود نفسه.
  - **سطر المصدر:** تحت النتائج «الجذور من «المكتبة القرآنية الشاملة»…» ورابط المورد 76، وفي «المصادر والشكر» صف `qul-roots`. وصف `qac` لا يظهر إلا في بناء بياناته من المدوّنة (`__ROOTS_DATA__` قائمة مصادر البيانات).
  - **الآيتان:** الحجر 7 والصافات 130، يختلف فيهما تقسيم الكلمات، فلا تُربط الكلمات المختلفة بجذر (ولا جذر لها في QUL أصلًا: «لَّوۡ» و«مَا» و«إِلۡ يَاسِينَ» بلا جذر عنده). تُكتبان في البيانات (`gaps`)، وتُذكران تحت نتائج «الجذر» وفي صف «المصادر والشكر».
  - **الإشعار:** حقل `notice` في البيانات يذكر QUL ومورده بلا اسم شخص (القسم 14). وإشعار المدوّنة بحروفه لا يدخل إلا مع ملفها.
- **حين لا تكون البيانات:** يبقى خيار «الجذر» على رسالته السابقة، ويُخفى صفا الجذور في «المصادر والشكر».
- **المقابلة بـ«المعجم المفهرس لألفاظ القرآن الكريم» (الملحق 0072-add148 §1):**
  - **المطلوب:** عينة 300 كلمة موزعة على المصحف، مع كل كلمة مختلف فيها، تُقرأ في الكتاب من موقع معتمد.
  - **ما وُجد (5 نوفمبر 2026):** الكتاب ليس في shamela.ws.
    - البحث في أسماء الكتب (`/ajax/book/`) بـ«المعجم المفهرس» و«لألفاظ القرآن» و«ألفاظ القرآن الكريم» و«المعجم المفهرس لألفاظ» أعاد كتبًا أخرى: 8558 «المعاجم المفهرسة لألفاظ القرآن الكريم» (دراسة عن المعاجم)، و8560، و12071، و10901، و36149، و10714.
    - وصفحة المؤلف محمد فؤاد عبد الباقي (`/author/492`) ليس فيها إلا «اللؤلؤ والمرجان» (10619).
    - فلم تُقرأ العينة في الكتاب، ولم يُستبعد شيء.
  - **الجاهز:** `scripts/ingest/roots-sample.mjs` يكتب ورقة المقابلة: 300 كلمة، الكلمة الوسطى من كل جزء متساوٍ من الكلمات ذات الجذر، بترتيب المصحف. ومعها الكلمات الثلاث بلا جذر في الحجر 7 والصافات 130.
  - **بعد القراءة:**
    - ما يخالف فيه المعجمُ يُكتب في `roots-decisions.json` `exclude`، فلا يُنشر تحت أي جذر.
    - أو يُكتب في `decisions` بالصفحة، مع ملف المدوّنة.
