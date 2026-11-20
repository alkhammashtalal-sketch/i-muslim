# الخصوصية والأذونات في 1.3: ما يتغير عن 1.2 (الملحق 0072-add233 §1.3)

أُعدّ 21 نوفمبر 2026 بقراءة الكود على `integration-1.3-0072` عند `6b78f6904`، مقارنةً بأصل 1.2 (`9a44ce3f`)، وبإفصاح 1.2 في `out/release-1.2/store-privacy-1.2.md`.
- **لم تُفتح App Store Connect، ولا يُرسل شيء.** الإرسال لطلال وحده.
- تعريف أبل لـ«Collect» بنصه في `relay/w1/0072-store/privacy-label.md`.

## الخلاصة
- **App Privacy في App Store Connect: لا تتغير أي خانة.**
  - يبقى النوعان المعلنان كما في 1.1 و1.2: Coarse Location وOther User Content.
  - كلاهما App Functionality، وNot linked، وبلا تتبع.
- **الأذونات: لا إذن جديد.**
  - مفاتيح `Info.plist` والصلاحيات (entitlements) و`PrivacyInfo.xcprivacy` كما في 1.2، والتغيير في نصين فقط (الجدول أدناه).
  - ونص إذن الموقع في اللغات الـ32 يذكر الطقس والموضع التقريبي، فيصدق على الغبار. **لا تعديل.**
- **شيء واحد يلزم قبل الإرسال للمراجعة، وهو خارج التطبيق:** سياسة الخصوصية المنشورة صارت غير دقيقة في 1.3 (البند 1 أدناه).

## ما الجديد في خروج البيانات بين 1.2 و1.3
| الجديد في 1.3 | ما يخرج من الجهاز | إلى من | الأثر على الإفصاح |
| --- | --- | --- | --- |
| **«السماء» صارت المظهر الافتراضي** (`HOME_LOOK_DEFAULT = 'sky'` في `web/src/v2/home/sky/look.ts`، add220 §4) | طلب الطقس نفسه الذي كان في 1.2. لكنه يُرسل الآن **افتراضيًا** متى كان للمستخدم مكان محفوظ، بعد أن كان لا يُرسل إلا لمن اختار غير «الأصلي» | `api.open-meteo.com`، من الجهاز مباشرة، مرة في الساعة على الأكثر | **لا خانة جديدة في App Store** (Coarse Location معلن). **لكن نص سياسة الخصوصية يتغير** (البند 1) |
| **الغبار** (`web/src/v2/home/sky/dust.ts`، `DUST_LOOK = true`، add229 §1.1) | خط العرض والطول مقرّبان إلى 0.1° (`round1`، نحو 11 كم)، و`hourly=dust`. بلا كوكي (`credentials: 'omit'`) ولا مُحيل (`no-referrer`) ولا معرّف. ومع الطلب IP كأي طلب | `air-quality-api.open-meteo.com`، وهي الجهة نفسها (Open-Meteo)، وبياناتها من CAMS. مرة في الساعة على الأكثر، والجواب على الجهاز وحده (`sky-dust-cache.v1`) | داخل Coarse Location المعلن، ولا خانة جديدة. والنطاق مضاف إلى `connect-src` (`worker/src/security.ts` و`web/public/_headers`)، والشكر لـCAMS في «المصادر والشكر» |
| **صورة مشاركة القدسي** (`QudsiShare.tsx`) | لا شيء: تُرسم على الجهاز وتُمرَّر إلى ورقة المشاركة في النظام (`shareImage`). ولا إذن | — | لا |
| **«حفظ فيديو»** في «شارك العلم» (`CardsVideoPlugin.swift`، add169) | لا شيء: يُصنع على الجهاز ويُضاف إلى الصور بإذن الإضافة وحدها (`.addOnly`) | — | لا. ونص الإذن انظر البند 3 |
| **الحديث القدسي لليوم** | `GET /api/qudsi/today?lang=xx` إلى خادمنا: رمز اللغة وحده | خادمنا (next) | لا |
| **مزامنة iCloud لكل عنصر** (add174 #7) | إلى iCloud المستخدم نفسه، ولا نصل إليه | Apple، لحساب المستخدم | لا (ليس جمعًا منا) |
| **«احذف نشاطي»** | لا شيء: يمحو ما على الجهاز | — | لا |
| الأذان كاملًا (AlarmKit)، والقرّاء الجدد، والقراءات، والمصحف بصفحتين | ملفات صوت ونص عامة من mp3quran وخادمنا. وIP كأي طلب | كما في 1.2 | لا نوع جديد |

## نصوص الأذونات في `Info.plist` (فحصتُها في اللغات الـ32)
| المفتاح | تغيّر منذ 1.2؟ | الحكم |
| --- | --- | --- |
| `NSLocationWhenInUseUsageDescription` و`NSLocationAlwaysAndWhenInUseUsageDescription` | لا | **صادق في 1.3 بلا تعديل.** ونص الإنجليزية: «Only an approximate area is sent out, for the weather and nearby mosques». والغبار من طقس السماء، بالموضع التقريبي نفسه. وقرأتُ النص في الـ32 `*.lproj`، وكلها تذكر الطقس والموضع التقريبي (منها am وbn وbs وckb وps وuz-Cyrl بالقراءة) |
| `NSAlarmKitUsageDescription` | نعم: أُضيف «الأذان كاملًا» | موجود في الـ32 |
| `NSPhotoLibraryAddUsageDescription` | نعم: «Make cards» صارت «Share knowledge» | موجود في الـ32. انظر البند 3 |
| `NSMicrophoneUsageDescription` و`NSCalendarsWriteOnlyAccessUsageDescription` | لا | كما هما |
| `UIBackgroundModes` (`audio` و`fetch`) والصلاحيات | لا | كما هما |
| `PrivacyInfo.xcprivacy` | لا | كما هو: النوعان المعلنان، وFileTimestamp ‏C617.1 وUserDefaults ‏CA92.1. ولم أجد في Swift الجديد واجهة «سبب مطلوب» جديدة (مساحة القرص، ووقت التشغيل، ولوحات المفاتيح) |

## ما يلزم أو يُستحسن
1. **سياسة الخصوصية المنشورة (يلزم قبل الإرسال للمراجعة، لا قبل البناء):**
   - صفحات الموقع (`site/public/privacy.html` و`site/public/en/privacy.html` والثماني الأخرى) تقول: «لطقس مكانك إن اخترت مظهرًا غير "الأصلي"»، و«وإن رجعت إلى "الأصلي" لم يُرسل إليها شيء».
   - وفي 1.3 صارت «السماء» الافتراضية، فيُرسل الطلب دون اختيار.
   - **ولا تذكر الصفحات الغبار** ولا `air-quality-api.open-meteo.com`.
   - و`docs/PRIVACY.md` (السطر 25) يقول «والأصلي هو الافتراضي»، مع أنه يذكر الغبار.
   - **الإرشاد 5.1.1(i)** يطلب سياسة تصف الجمع وصفًا صحيحًا.
   - **المطلوب:** تصحيح الجملتين في الصفحات العشر، وإضافة سطر الغبار، ثم نشر `i-muslim-site` (مسموح عبر `scripts/wr.sh`). وهو عمل المنسّق، لا كود التطبيق.
2. **سطر الخصوصية في وصف المتجر:** إن كان الوصف يحمل جملة 1.2 المقترحة («وإن اخترت مظهرًا من مظاهر السماء طُلب طقس مكانك…»)، فتصير:
   - **ar:** «ويُطلب طقس مكانك وغباره بموضع تقريبي من خدمة أوبن ميتيو، لرسم السماء في أعلى "يومك"».
   - **en:** «Your place’s weather and dust are fetched from Open-Meteo with an approximate area, to draw the sky at the top of “Your day”».
   - وتغيير الوصف بإذن طلال.
3. **نص إذن الصور (يُستحسن، لا يمنع الإرسال):**
   - يقول «حفظ صورة صنعتها»، و1.3 يحفظ أيضًا فيديو «شارك العلم».
   - المعنى قريب: الإذن إضافة فقط، والفيديو من «شارك العلم» المذكور في النص.
   - وأقترح «صورة أو فيديو» في 1.3.1، بالـ32 مع المراجعة المعتادة. **ولا يُلمس `web/ios` في هذا العمل.**
4. **Google Play (لإصدار أندرويد لاحقًا):** Approximate location يبقى Collected وShared. و«Optional» ما زال صحيحًا، لأن المستخدم يختار «الأصلي» أو لا يحفظ مكانًا. لكنه صار مفعّلًا افتراضيًا، فيُراجَع النص عند إصدار بلاي.

## App Store Connect › App Privacy: الإجابات لـ1.3
| السؤال | الإجابة | تغيير عن 1.2؟ |
| --- | --- | --- |
| Do you or your third-party partners collect data from this app? | Yes | لا |
| Location › Coarse Location | Collected؛ App Functionality؛ Not linked؛ No tracking | لا. والشرح الداخلي يضيف: «والغبار من Open-Meteo، والسماء افتراضية» |
| Location › Precise Location | لا يُعلن | لا |
| User Content › Other User Content | Collected؛ App Functionality؛ Not linked؛ No tracking | لا |
| بقية الأنواع | لا تُعلن | لا |
| Tracking | لا | لا |
| Privacy Policy URL | `https://i-muslim-site.alkhammashtalal.workers.dev/privacy` (و`/en/privacy`) | الرابط كما هو، **والصفحة تُحدَّث أولًا** (البند 1) |
