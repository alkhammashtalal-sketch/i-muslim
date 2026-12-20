# إصدار iOS: البناء والتوقيع والرفع خطوة بخطوة

لمن يُصدر «مسلم» للآيفون. أمر طلال (29 نوفمبر 17:15، go.md):
- **الرفع داخلي إلى TestFlight وحده.** لا إرسال للمراجعة العامة، ولا مختبرين خارجيين، ولا نشر، إلا بموافقته المكتوبة.
- **لا تُكشف مفاتيح التوقيع ولا تُتجاوز ضوابط الأمان.**

## أين تُحفظ الأسرار

- **شهادة التوقيع (Apple Development، وApple Distribution إن أُنشئت) ومفتاحها الخاص:** في Keychain الماك وحده، أو تديرها أبل سحابيًا مع حساب Xcode. لا تُصدَّر إلى ملف في المستودع، ولا تُرسل في رسالة.
- **ملفات Provisioning:** يديرها Xcode في مجلده هو خارج المستودع، ولا تُنسخ إلى المستودع.
- **مفاتيح App Store Connect API (ملفات ‎.p8):** خارج المستودع، في مجلد خاص بصاحب الحساب بإذن 600:
  - لا يُكتب في المستودع رقم مفتاح ولا مسار ملفه.
  - لا يُفتح الملف ولا يُطبع.
  - ولا يدخل git أبدًا: `.gitignore` لا يكفي، فالقاعدة ألا يوضع الملف داخل مجلد المشروع أصلًا.
- **أسرار GitHub** (إن استُعملت): في المستودع الخاص `i-muslim-bundle` وحده، بأسمائها فقط، ولا يشير إليها أي سير عمل في المستودع العام.
- **فحص قبل كل دفع:**
  - `git log -p` على الفروق، مع البحث عن أنماط المفاتيح؛
  - ولا ملفات `*.p8` ولا `*.p12` ولا `*.mobileprovision` في الفرع.

## 1. البناء (على الماك)

المتطلبات: Xcode الحالي (26 على الماك Intel)، وNode 24، وبيانات `data/processed` و`data/raw` و`data/sources` في النسخة الرئيسية (خارج git).

1. **الفرع والوسم:**
   - البناء من وسم المرشح (مثل `candidate-1.3.1-rc4`) في شجرة عمل نظيفة: `git worktree add …`، والروابط إلى `node_modules` والبيانات كما في الأشجار الأخرى.
   - ثم البوابة كاملة: tsc، والوحدات، وPlaywright، وقفل الشاشة الأولى. بلا فشل جديد.
   - **وبوابة الذاكرة (طلال 16 ديس §1، الخروج المفاجئ في «التصاميم الجاهزة»):** على 17 Pro Max و13 mini وSE، بقفل المحاكي:
     ```
     node web/scripts/looks-pictures-hash.mjs --check     # صور التصاميم من هذا الكود، وإلا: BASE_URL=… npx tsx web/scripts/looks-pictures.ts (بقفل الويب)
     cd web && VITE_SKY_TEST=1 npm run build:native && npx cap sync ios && bash scripts/ios-build.sh sim && cd ..
     bash scripts/ios-memory-gate.sh                       # 30 مرورًا على الشبكة و5 مظاهر لكل جهاز
     bash scripts/ios-page-end-test.sh                     # إنهاء WebContent يدويًا: شاشة الإقلاع ثم الإعدادات بموضعها
     ```
     - النجاح: صفر «WebView process terminated»، وذروة WebContent تحت سقف الجهاز في السكربت، وكل مصغّر جاهز خلال ثانية ولا يرجع فارغًا.
     - لكل مظهر جاهز صورة أرضية واحدة لكل اتجاه قراءة بلا كلمة فيها (`web/public/looks/<المظهر>-<الاتجاه>.webp`، نحو 55 ك.ب. للعشر)، يحملها التطبيق في المنصتين، والكلمات (المدينة واليوم والهجري والصلاة القادمة) تُكتب فوقها حية بلغة القارئ (`web/src/v2/home/builder/thumb-text.tsx`). لا جلب من الخادم، فالشبكة وعدمها سواء، والبوابة تتحقق أن البناء يحمل صور هذا الكود.
     - وبصمة الصور يفحصها أيضًا `worker/test/crash-talal1216.test.ts` في الوحدات، على كل ملف يرسم أرضية مظهر (`GROUND` في `web/scripts/looks-pictures-hash.mjs`). وقرب الصورة مع كلماتها من الصفحة: `web/scripts/looks-pictures-diff.ts`.
     - ثم يُبنى بناء الإصدار من جديد بلا `VITE_SKY_TEST` (الأرشيف يرفض بناء الاختبار).
2. **رقم البناء:** `CURRENT_PROJECT_VERSION` و`MARKETING_VERSION` في `web/ios/App/App.xcodeproj`، ويفحصهما `worker/test/native-shell.test.ts`.
3. **الويب للتطبيق:** في `web/`:
   ```
   DATA_DIR=<النسخة الرئيسية>/data npm run build:native
   npx cap sync ios
   git checkout -- ios/App/CapApp-SPM/Package.swift
   ```
   - `build:native` يبني نص المجمع وQUL والجذور والتحفة والقدسي وحديث اليوم والنسخة دون اتصال.
   - ويفحص `offline-bundle-check` أنها كلها في الحزمة.
4. **الأرشيف:** بقفل `~/.lock-sim` (المهارة heavy-locks):
   ```
   bash web/scripts/ios-build.sh archive-signed
   ```
   - هذا موقّع آليًا بالفريق Z5XP77C6S7.
   - أو `archive` غير موقّع، ثم التوقيع عند التصدير.
   - السكربت يرفض الأرشفة إن لم يكن `App/public` هو `web/dist` الأصلي.
5. **التحقق من الأرشيف:**
   - `CFBundleVersion` هو الرقم المطلوب.
   - و`DTSDKName` (‏`iphoneos26.2` على الماك Intel، و`iphoneos27.1` على مشغّل `xcode-27` في GitHub).
   - وAPP Group في التطبيق والودجت.
6. **ليظهر في Organizer:** نسخة الأرشيف إلى `~/Library/Developer/Xcode/Archives/<التاريخ>/`.

## 2. البناء في السحابة (اختياري)

المستودع الخاص `alkhammashtalal-sketch/i-muslim-bundle`، سير العمل «build»، بالتشغيل اليدوي وحده (Actions ← Run workflow).
- **المدخلات:** `public_ref`، و`build_number`، و`upload` (مطفأ افتراضيًا)، و`offline_check`.
- **ما يفعله:**
  - يفك البيانات ويطابق بصماتها مع الماك (`MANIFEST.sha256`)؛
  - ويبني بـ Xcode 27.1 (iOS 27.1 SDK، ومعه شارة iPhone Duo)؛
  - ويفحص الحزمة.
- **التوقيع والرفع فيه ساكنان حتى توجد أسرارهما.** والتفصيل في `relay/w1/0072-review-queue/cloud-release/`.

## 3. التوقيع

- **اليوم:** توقيع آلي (`signingStyle = automatic`) بحساب Xcode المسجّل في Xcode ← Settings ← Accounts.
  - شهادة التوزيع يديرها حساب أبل سحابيًا، فلا ملف شهادة على الماك ولا في المستودع.
  - ملفات App Store (للتطبيق `com.alkhammashtalal.imuslim` والودجت `com.alkhammashtalal.imuslim.widgets`) يديرها Xcode.
- **مفتاح API بدور Developer أو App Manager لا يملك التوقيع السحابي للتوزيع.**
  - رُفض به البناءان 31 و32: «Cloud signing permission error» و«403 … cloud-managed distribution certificates».
  - فلا يُستعمل للتوقيع.
- **طريق بلا حساب Xcode (عند قرار طلال):**
  - شهادة «Apple Distribution» في Keychain؛
  - وملفّا App Store يدويان؛
  - وتصدير بـ `signingStyle = manual`.
  - وفي CI تُحمَّل الشهادة إلى Keychain مؤقت يُحذف بعد التشغيل.

## 4. الرفع

**الطريق الذي نجح (البناء 33، 29 نوفمبر 19:16–19:21):** التصدير من الأرشيف بحساب Xcode، لا بمفتاح API.

1. **حساب Apple في Xcode:** يكون مسجّلًا في Xcode ← Settings ← Apple Accounts، بحساب صاحب الفريق Z5XP77C6S7. لا يُكتب بريده في المستودع.
2. **ملف خيارات التصدير:** يُكتب خارج المستودع (مجلد مؤقت) بهذه القيم:

   | المفتاح | القيمة |
   | --- | --- |
   | `method` | `app-store-connect` |
   | `destination` | `upload` |
   | `teamID` | `Z5XP77C6S7` |
   | `signingStyle` | `automatic` |
   | `testFlightInternalTestingOnly` | `true` |
   | `uploadSymbols` | `true` |
   | `manageAppVersionAndBuildNumber` | `false` |

3. **الأمر:**
   ```
   xcodebuild -exportArchive -archivePath "<الأرشيف .xcarchive>" -exportOptionsPlist "<ملف الخيارات>" -exportPath "<مجلد مؤقت>" -allowProvisioningUpdates
   ```
   **بلا** `-authenticationKeyPath` ولا `-authenticationKeyID` ولا `-authenticationKeyIssuerID`، حتى يوقّع ويرفع بحساب Xcode.
4. **النتيجة المتوقعة:** «Uploaded App» ثم «** EXPORT SUCCEEDED **».
   - لم يطلب Keychain إذنًا في البناء 33.
   - إن طلب («codesign wants to access key»)، فهي لطلال وحده: «Always Allow» بيده، ولا تحايل.
   - تحذير البناء 33: «SDK version issue. This app was built with the iOS 26.2 SDK. Starting April 2027, iOS and iPadOS apps must be built with the iOS 27 SDK or later». فالأرشيف من الماك Intel بـ Xcode 26 مقبول اليوم، وبعد أبريل 2027 يلزم iOS 27 SDK، أي بناء السحابة في §2.
5. **لماذا فشل البناءان 31 و32 من سطر الأوامر:** مرّا بمفتاحَي API (Developer وApp Manager)، ولا يملكان توقيع التوزيع السحابي.
6. **الرفع داخلي فقط:**
   - TestFlight للمختبرين الداخليين؛
   - **ولا «Submit for Review» ولا مختبرين خارجيين** بلا أمر طلال المكتوب.
7. **هذا الطريق يحتاج الماك وحساب Xcode المسجّل عليه.** فليس طريق الجوال وحده؛ المقارنة بينهما في `relay/w1/0072-review-queue/cloud-release/report.md`.

## 5. بعد الرفع

- في App Store Connect ← TestFlight: يظهر البناء بعد المعالجة، للمختبرين الداخليين وحدهم.
- **لا** «Submit for Review»، **ولا** مجموعة مختبرين خارجيين، **ولا** تغيير في بيانات المتجر، بلا أمر طلال المكتوب.
- يُكتب في `relay/w1/0072-review-queue/decisions-1.3.md`:
  - رقم البناء؛
  - ووقت الرفع؛
  - وحالة المعالجة؛
  - و`DTSDKName`.
