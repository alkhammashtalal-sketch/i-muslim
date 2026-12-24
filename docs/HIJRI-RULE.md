# أيام العيد: حكم واحد في مكان واحد

- **أين الحكم؟** في `web/src/occasions/eid-rule.ts` وحده: هل هذا اليوم عيد أو تشريق، أو يحتملهما، وهل ما زال ينتظر الإعلان. لا تحسب ذلك في ملف آخر، بل اسأله. اختباراه `worker/test/eid-one-rule-1224.test.ts` و`eid-guard-1224.test.ts`.
- **من يسأله؟** التقويم وسطوره (`fasting-model.ts`)، والتذكيرات والمواسم (`reminders.ts` و`occasions.ts`)، ومنبّه السحور (`suhoor.ts`)، وودجتا الإفطار و«أيام الصيام» (`widget-iftar.ts` و`widget-more.ts`)، وصفحة رمضان (`ramadan-model.ts`). أما `fasting-moon.ts` فلا يحكم: يعطي الجهة الأصلية ما يصح تحت كل رقم قد يرسله الخادم والتطبيق مغلق.
