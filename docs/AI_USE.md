# الإفصاح عن استخدام الذكاء الاصطناعي — AI Use Disclosure

## في التطوير

| الأداة | الاستخدام |
| --- | --- |
| Claude (Anthropic) | إعداد الخطة والأوامر ومراجعة الوثائق |
| Claude Code (Anthropic) | كتابة الكود والإعدادات والوثائق وتنفيذ الأوامر في `commands/`، بإشراف طلال الخماش |
| Claude Code (Anthropic) | الترجمة الآلية لنصوص الواجهة ومسار البداية إلى الثماني لغات غير العربية والإنجليزية؛ وهي موسومة «ترجمة آلية» في الواجهة |
| Claude (Anthropic) | مراجعة تقارير نافذتي التنفيذ والرد عليها نيابةً عن طلال ضمن حدود `CLAUDE.md` (مجلد التنسيق `relay/` محلي لا يُلتزم)؛ وما يمنعه القسم 9 لا يأتي إلا من طلال |

كل الأوامر التي نُفّذ بها المشروع محفوظة في `commands/` للشفافية.

## في التشغيل

| الأداة | الاستخدام | ما لا تفعله |
| --- | --- | --- |
| `@cf/baai/bge-m3` عبر Cloudflare Workers AI | تضمين المقاطع وسؤال المستخدم للبحث الدلالي | لا تُنشئ نصًا |
| DeepSeek V4 Flash (`@cf/deepseek-ai/deepseek-v4-flash-0731`، ومنذ 19 نوفمبر 2026 خلفه V4.1 `@cf/deepseek-ai/deepseek-v4.1-flash-1017` لأن Cloudflare أوقفت الأول) مستضافًا على Cloudflare Workers AI، بلا حساب DeepSeek ولا مفتاح (الأمر 15) | استدعاء واحد لكل إجابة جديدة: اختيار المقاطع التي تجيب السؤال من 3–5 مقاطع مسترجعة، والحكم هل تجيبه، وتحديد المستوى. في الوضع الافتراضي `on_demand` لا يكتب نصًا معروضًا (القاعدة 12)؛ وفي الوضعين الآخرين يكتب شرحًا مبسّطًا منها وحدها مع شواهده. الحرارة 0، ومخرج JSON، والاستدلال مطفأ (`docs/DECISIONS.md`) | لا يكتب نصًا شرعيًا ولا يعدّله، ولا يجيب من معرفته؛ النص المعروض يأتي من قاعدة البيانات برقمه |
| DeepSeek V4 Flash (Workers AI) — «اشرح لي بلغتي» (ترجمة مراجَعة، الأمر 21) | **مسبقًا لا في التشغيل:** ترجمة التفسير الميسر جملةً بجملة إلى اللغات التسع غير العربية لـ 45 آية مختارة (`eval/explain-set.v1.json`)، على معاينة. ثم حكم عليها مراجعون مستقلون (نماذج Claude غير المولّد)، ونُشر الناجح ملفات ثابتة (`web/public/explain/`). و«بسّط لي» (الشرح الحر) **موقوف منذ 6 أكتوبر 16:00** (القرار 103) | لا يُستدعى من التطبيق؛ لا يترجم الآية ولا يشرح من عنده؛ والترجمة موسومة «ترجمة آلية للتفسير الميسر · اجتازت مراجعة مستقلة»، ولا تدّعي مراجعة بشرية |
| `@cf/openai/whisper-large-v3-turbo` عبر Cloudflare Workers AI | «اسأل بصوتك»: يحوّل تسجيل السؤال (حتى 30 ثانية) إلى نص في حقل السؤال، والمستخدم يراجعه ويرسله | لا يقرأ ولا يتلو شيئًا؛ للإدخال فقط، والصوت لا يُخزَّن |
| أصوات الجهاز (`speechSynthesis` في المتصفح، ليست خدمتنا) | «محادثة صوتية» يختارها المستخدم: تقرأ من الرد المرجعَ والتفسير الميسر ومعنى الآية بالإنجليزية والشرح الآلي الموسوم والنصوص الثابتة | **لا تقرأ نص أي آية أبدًا** ولا نص حديث؛ يُقال مكانه «آية كريمة تراها على الشاشة» (`web/src/trust/speakable.ts` واختباراته على القرآن كاملًا) |
| ترجمة أبل على الجهاز (إطار Translation في iOS 18 وما بعده، ليست خدمتنا؛ الملحقان 0072-add242 §2 و0072-add243 §2) | «ترجمة فورية» في تطبيق آيفون: بضغطة المستخدم يترجم نظام الجهاز الشرح العربي القائم مقام لغته (التفسير الميسر، وشرح الحديث وفوائده، وشرح الأسماء)، ويُعرض تحت العربي موسومًا «ترجمة آلية فورية، غير مراجعة» | **لا تترجم الآية ولا متن الحديث أبدًا**؛ ولا تحل محل العربي؛ ولا يُرسل النص إلى خادمنا |

الشرح المولّد يوسم في الواجهة «شرح مولّد من النصوص أعلاه»، والترجمة الآلية توسم «ترجمة آلية». وشرح «اشرح لي بلغتي» يوسم «شرح آلي مبسّط من التفسير الميسر» و«ترجمة آلية».

**حالة التشغيل:** حتى 6 أكتوبر 2026 كان النموذج في وضع المحاكاة (`LLM_MODE=mock`) لتعذّر فتح حساب DeepSeek. ومنذ الأمر 15 يعمل النموذج نفسه على Cloudflare Workers AI (`LLM_MODE=live`)، ويُعالج السؤال على خوادم Cloudflare ولا يُرسل إلى خوادم DeepSeek. القياس قبل التشغيل في `eval/reports/models-2026-10-06.md`.

## ما راجعه البشر

- **طلال الخماش** (صاحب القرار): الخطة، والأوامر، وقائمة المصادر الثابتة، ومراجعة مخرجات كل أمر.
- **سالم الخديدي** (المراجع الشرعي): أسئلة الاختبار ومستوياتها، والتحقق اليدوي من أحكام الأحاديث، والأسئلة الشائعة التي تحمل شارة «معتمد من المراجع الشرعي» (بالاسم والتاريخ).

## صور التصميم

- **لوحتا الترحيب «القوس من الورد»** (`welcome-flower.webp` و`welcome-flower-rosette.webp`: قوس من الورد فوق حديقة ونهر، وفانوس وهلال وشمس؛ وهي أول شاشة في التطبيق): صُنعتا بـGemini (Google) في حساب طلال تعديلًا على لوحة «البستان»، بلا أشخاص ولا كتابة ولا أماكن مقدسة. تُعرضان كما هما بعد تصغيرهما، إلا السلسلة فوق الفانوس: أُخذت من اللوحة وتُعلَّق بالكود تحت ثقب الكاميرا. والقطع الصغيرة معهما (السلسلة، والقشدة، والحافة، والسماء) مقصوصة منهما. والآية و«مسلم» والأزرار نص حي، لا من الصورة.
- **لوحة الترحيب «البستان»** (`welcome-premium.webp`، محفوظة خيارًا): وُلّدت صورها في Canva بحساب طلال وركّبها المنسّق، بلا أشخاص ولا كتابة ولا أماكن مقدسة.
- **حلقة المسبحة** (`tring.png`، النسخة الفاخرة خلف `VITE_POLISH_TASBIH`): صُنعت بـGemini (Google) بتوجيه طلال، وتُعرض كما هي بلا تعديل. ليست نصًا شرعيًا ولا تحمل كتابة.
- **كعوب كتب المكتبة** (`web/src/library/premium/art/*.webp`، النسخة الفاخرة خلف `VITE_POLISH_LIBRARY`): قُطعت من صورة جلد صُنعت بـGemini (Google) بتوجيه طلال، بلا تعديل غير القص والتصغير. العناوين عليها نص من `data/library.json` يُكتب بالكود، لا من الصورة.
- **لوحتا الدروس** (`wudu_bg.jpg` ساحة الوضوء، و`prayer_court_rug.jpg` صحن الصلاة بسجادته، النسخة الفاخرة خلف `VITE_POLISH_LESSONS`): صُنعتا بـGemini (Google) بتوجيه طلال، بلا أشخاص، وتُعرضان كما هما. المصلي فوقهما هو المجسّم ثلاثي الأبعاد الموجود بلا ملامح وجه، لا رسم. ولا تُرسم الكعبة ولا المشاعر بالذكاء الاصطناعي.
- **صور «خطتي» و«أهدافي»** (`hifz_hero.jpg` و`hifz_hero_night.jpg`: مصحف مفتوح على رحل بصفحات بلا حروف؛ و`goals_sky.jpg` و`goals_sky_night.jpg`: سماء منمنمة فوق قباب ومآذن عامة؛ النسخة الفاخرة خلف `VITE_POLISH_GOALS`): صُنعت بـGemini (Google) بتوجيه طلال، بلا أشخاص ولا كتابة ولا أماكن مقدسة، وتُعرض كما هي.
- **صورتا «المساجد»** (`ms_hero.jpg` و`ms_hero_night.jpg`: مسجد منمنم عام بقبة ومئذنة، نهارًا وليلًا؛ النسخة الفاخرة خلف `VITE_POLISH_MOSQUES`): صُنعتا بـGemini (Google) بتوجيه طلال، بلا أشخاص ولا كتابة ولا أماكن مقدسة، وتُعرضان كما هما.
- **صورة «المسلم الجديد»** (`nm_hero.jpg`: طريق منمنم بين حدائق نحو قبة عامة؛ النسخة الفاخرة خلف `VITE_POLISH_NEWMUSLIM`): صُنعت بـGemini (Google) بتوجيه طلال، بلا أشخاص ولا كتابة ولا أماكن مقدسة، وتُعرض كما هي.
- **صورة سماء «القبلة»** (`qibla_night.jpg`: سماء ليلية لازوردية بنجوم ذهبية صغيرة ولا شيء غيرها، أعلى الشاشة الفاخرة خلف `VITE_POLISH_QIBLA`): صُنعت بـGemini (Google) بتوجيه طلال، بلا أشخاص ولا كتابة ولا أماكن مقدسة، وتُعرض كما هي ويلوّنها ضوء الوقت بطبقة فوقها دون تغيير الملف.
- **صورتا سماء «التقويم»** (`cal_sky.jpg` و`cal_sky_night.jpg`: مدينة منمنمة بقباب ومآذن عامة تحت سماء النهار والليل؛ النسخة الفاخرة خلف `VITE_POLISH_CALENDAR`): قُصّتا من صور Gemini المعتمدة في «خطتي وأهدافي»، بلا أشخاص ولا كتابة ولا الكعبة ولا المشاعر، وتُعرضان كما هما.
- **صورتا «القرّاء» و«التنزيلات»** (`rc_wave.jpg`: موجات أرابيسك ذهبية على لازوردي خلف بطاقة «قارئك الآن»؛ و`rc_empty.jpg`: رحل وكتاب مغلق وقنديل في «التنزيلات» الفارغة؛ النسخة الفاخرة خلف `VITE_POLISH_RECITERS`): صُنعتا بـGemini (Google) بتوجيه طلال، بلا أشخاص ولا كتابة ولا أماكن مقدسة، وتُعرضان كما هما بايتًا ببايت. وصور القرّاء في الصفوف هي صور التطبيق المرخّصة نفسها، لا من الذكاء الاصطناعي.

---

**معنى الآية بسبع لغات (الأمر 22) ليس من الذكاء الاصطناعي:** ترجمات بشرية منشورة من أرشيف مشروع آيات، تُعرض بحروفها باسم مترجمها.

**محتوى Quran Foundation وQUL ليس من الذكاء الاصطناعي عندنا:** النطق اللاتيني، وابن كثير المختصر بالإنجليزية، ومعاني الكلمات، والتلاوات وتوقيتها، وخطوط صفحات المصحف وأسطرها، وأحكام التجويد، والجذور. يُعرض كما يأتي من مصدره منسوبًا إليه، ولا يولّد نموذج منه شيئًا ولا يترجمه (`docs/COMPONENTS.csv`).

**English summary:** The ayah meanings in seven languages (command 22) involve no AI: published human translations from the Ayat archive, shown verbatim with their translator. Development used Claude and Claude Code under human supervision (prompts in `commands/`); Claude Code also machine-translated the interface strings into the eight languages labelled "machine translation", and a Claude session reviewed the two build windows' reports on Talal's behalf within `CLAUDE.md`. At runtime, bge-m3 (Workers AI) produces embeddings and DeepSeek V4 Flash, hosted on Cloudflare Workers AI (no DeepSeek account or key; questions are processed on Cloudflare and not sent to DeepSeek's servers; command 15), makes one call per new answer to choose the retrieved passages that answer the question and its level (in the default on_demand mode it writes no displayed text; in the other modes a cited explanation), and one call per (ayah, language) for "Explain in my language", which receives al-Muyassar only; Workers AI Whisper turns a recorded voice question into text for the user to review (input only, audio not stored); in the opt-in voice conversation the device's own voices read the reference, al-Muyassar, the English meaning and the labelled machine explanation — never the text of an ayah or a hadith; it never writes or edits religious text, which is always shown verbatim from the database. The premium tasbih ring image (`tring.png`, behind `VITE_POLISH_TASBIH`) was generated with Gemini (Google) at Talal's direction and is shown unedited; the premium library's leather book-spine pieces (behind `VITE_POLISH_LIBRARY`) are cut from a Gemini-generated leather image, with the titles written by code from `data/library.json`. The premium lessons' wudu courtyard and prayer courtyard paintings (behind `VITE_POLISH_LESSONS`) were generated with Gemini at Talal's direction, contain no people, and are shown unedited under the existing faceless 3D figure; the Kaaba and the sacred sites are never AI-painted. The premium plan and goals images (an open mushaf with blank pages on a stand, and a miniature sky over generic domes and minarets, day and night; behind `VITE_POLISH_GOALS`) were generated with Gemini, with no people, lettering or sacred places. The two premium mosques images (a generic miniature mosque, day and night; behind `VITE_POLISH_MOSQUES`) were generated with Gemini on the same terms. So was the premium new-Muslim path image (`nm_hero.jpg`, behind `VITE_POLISH_NEWMUSLIM`). So were the two premium reciters and downloads images (`rc_wave.jpg`, gold arabesque waves on lapis, and `rc_empty.jpg`, a closed book on a stand with a lamp; behind `VITE_POLISH_RECITERS`), shown byte for byte; the reciters' photos there are the app's own licensed photos, not AI. The premium Qibla night sky (`qibla_night.jpg`, lapis with small gold stars only; behind `VITE_POLISH_QIBLA`) was generated with Gemini and is shown unedited under a time-of-day light layer; the premium calendar's two skies (`cal_sky.jpg` and `cal_sky_night.jpg`, generic domes and minarets; behind `VITE_POLISH_CALENDAR`) are cut from the approved Gemini goals images, with no people, lettering, the Kaaba or the sacred sites. Humans reviewed the plan, sources, test questions and any "reviewer-approved" content.
