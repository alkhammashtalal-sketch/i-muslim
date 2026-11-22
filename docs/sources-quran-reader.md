# مصادر ميزات قارئ القرآن في 1.1 (الملحق 0072-add60)

كل مصدر برخصته، مقروءة من صفحتها يوم الاستعمال، برابطها ونصها. وما منعته رخصته لا يُستعمل ولا يُلتف عليه (القاعدة في الملحق، والقسم 2 من `CLAUDE.md`).
البنود 1–4 لوكيليها (أ) و(ج) في أقسامهما من هذا الملف. وهنا البنود 5 و6 و7 (الوكيل ب).

## البند 5: الخط والحجم

| المصدر | الرابط | الرخصة بنصها | قُرئت |
| --- | --- | --- | --- |
| Amiri (الموجود في التطبيق، `@fontsource/amiri` 5.3.0) | https://fontsource.org/fonts/amiri | «This Font Software is licensed under the SIL Open Font License, Version 1.1.» (ملف `LICENSE` في الحزمة) | 1 نوفمبر 2026 |
| Amiri Quran (`@fontsource/amiri-quran` 5.3.0، جديد) | https://fontsource.org/fonts/amiri-quran | «Copyright 2010-2022 The Amiri Project Authors (https://github.com/aliftype/amiri). This Font Software is licensed under the SIL Open Font License, Version 1.1.» (ملف `LICENSE` في الحزمة، و`"license": "OFL-1.1"` في سجل npm) | 1 نوفمبر 2026 |

- **الاستعمال:** الخطان من عائلة أميري وحدها، كما يقضي القسم 8 من `CLAUDE.md` (الآيات بخط النسخ أميري). مستضافان ذاتيًا، والقسم العربي وحده (`unicode-range`)، والمسافة فيهما لعلامات الوقف.
- **التغطية:** حروف نص المصحف كلها في D1 (55 محرفًا مختلفًا في `quran.jsonl`) موجودة في الخطين، فُحصت بـ fontTools في 1 نوفمبر.
- **النص لا يتغير:** يُرسم بالخط والحجم المختارين، ولا يُعدَّل منه حرف. والأرقام في علامة الآية وحدها (هندية «١٢٣» افتراضيًا، أو عربية «123»).
- **ما لم يُضف:** خطوط مجمع الملك فهد (KFGQPC وغيرها) بانتظار قرار طلال، فلا تُضاف هنا.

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
