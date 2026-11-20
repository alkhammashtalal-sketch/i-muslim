# رقم الإصدار 1.3: القيم والتعديل الواحد (الملحق 0072-add233 §1.3)

أُعدّ 21 نوفمبر 2026 على `integration-1.3-0072` عند `6b78f6904`. **لم يُعدَّل شيء في `web/ios` ولا في كود التطبيق.** يجري المنسّق هذا التعديل وقت البناء، في التزام واحد على شجرة البناء.

## القيم
| المنصة | الآن (1.2) | لـ1.3 |
| --- | --- | --- |
| iOS، التطبيق والودجت (الإعدادات الأربعة) | `MARKETING_VERSION = 1.2;`، `CURRENT_PROJECT_VERSION = 26;` | `MARKETING_VERSION = 1.3;`، `CURRENT_PROJECT_VERSION = 27;` |
| `web/package.json` و`web/package-lock.json` (السطران 3 و9) | `"version": "1.2"` | `"version": "1.3"` |
| أندرويد (`web/android/app/build.gradle`)، إن بُني مع iOS كما في add176 §3 | `versionCode 8`، `versionName "1.2"` | `versionCode 9`، `versionName "1.3"` |

**لماذا هذه القيم:**
- 1.2 بُني برقم 26 (`2180bb616`، add158 §3.1). والسلسلة قبله: 1.1.0 من 18 إلى 23، و1.1.1 ‏(24)، و1.1.2 ‏(25).
- وخطة 1.3 تسمّي البناء 27 وأندرويد versionCode 9 (`plan-1.3.md`، add176 §3).
- ولم أجد بناء 27 مرفوعًا ولا 1.2.x بعد 26 في المستودع أو relay.
- `Info.plist` للتطبيق وللودجت يقرأان `$(MARKETING_VERSION)` و`$(CURRENT_PROJECT_VERSION)`، فلا تعديل فيهما.
- و«عن التطبيق» يعرض رقم `web/package.json` (`__APP_VERSION__`)، والاختبار يلزم أن يساوي `MARKETING_VERSION`.

## التعديل بالضبط (من جذر شجرة البناء)
```sh
# iOS: الأسطر 969 و976 و994 و1001 و1015 و1023 و1038 و1046
sed -i '' -e 's/MARKETING_VERSION = 1\.2;/MARKETING_VERSION = 1.3;/' \
          -e 's/CURRENT_PROJECT_VERSION = 26;/CURRENT_PROJECT_VERSION = 27;/' web/ios/App/App.xcodeproj/project.pbxproj
# الويب
sed -i '' -e '3s/"version": "1\.2"/"version": "1.3"/' -e '9s/"version": "1\.2"/"version": "1.3"/' web/package-lock.json
sed -i '' -e 's/^  "version": "1\.2",/  "version": "1.3",/' web/package.json
# الاختبار الذي يثبّت الرقم (worker/test/native-shell.test.ts، الأسطر 293 و294 و654)
sed -i '' -e "s/MARKETING_VERSION = 1\.2;'/MARKETING_VERSION = 1.3;'/" \
          -e "s/CURRENT_PROJECT_VERSION = 26;'/CURRENT_PROJECT_VERSION = 27;'/" \
          -e "s/expect(v).toBe('1\.2')/expect(v).toBe('1.3')/" worker/test/native-shell.test.ts
```
**وأندرويد، إن بُني معه** (الاختبار نفسه، السطران 426 و427):
```sh
sed -i '' -e 's/versionCode 8$/versionCode 9/' -e 's/versionName "1\.2"/versionName "1.3"/' web/android/app/build.gradle
sed -i '' -e 's#versionCode 8\\n#versionCode 9\\n#' -e "s/versionName \"1\.2\"'/versionName \"1.3\"'/" worker/test/native-shell.test.ts
```

## التحقق بعد التعديل
```sh
grep -c 'MARKETING_VERSION = 1.3;' web/ios/App/App.xcodeproj/project.pbxproj        # 4
grep -c 'CURRENT_PROJECT_VERSION = 27;' web/ios/App/App.xcodeproj/project.pbxproj   # 4
grep -n '"version": "1.3"' web/package.json web/package-lock.json                     # 3 أسطر
npx vitest run worker/test/native-shell.test.ts                                       # من worker/
git diff --stat   # 4 ملفات لـiOS والويب (و1 لأندرويد)، ولا شيء غيرها
```

## الرسالة المقترحة للالتزام
`Version: iOS 1.3 (27) for the app and its widgets, web/package.json 1.3 (add-on 0072-add233 §1.3)`

ويلي التعديلَ `npm run build:native` ثم `npm run cap:sync` (وهو `cap sync ios`) في `web/`، كما يقول `web/scripts/ios-build.sh`. وأندرويد بـ`cap:sync:android` وحده (CLAUDE.md §14).
