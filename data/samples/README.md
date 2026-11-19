# عينات الاختبار

عينات صغيرة (حتى 20 سجلًا لكل مصدر) للاختبارات فقط، بالصيغة نفسها لملفات `data/processed/`. النصوص الكاملة لا تدخل المستودع؛ يعيد إنتاجها `scripts/ingest/` (انظر `docs/SOURCES.md`).

| الملف | السجلات | المصدر والنسبة |
| --- | --- | --- |
| `quran.sample.jsonl` | 20 | نص القرآن، التفسير الميسر، تفسير السعدي، ترجمة Sahih International — من ملفات برنامج «آيات»، مشروع المصحف الإلكتروني بجامعة الملك سعود (quran.ksu.edu.sa) |
| `aqeedah.sample.jsonl` | 20 | الأصول الثلاثة وشروط الصلاة وأركانها والقواعد الأربع (shamela.ws/book/239، ط وزارة الشؤون الإسلامية 1421هـ)، كتاب التوحيد (shamela.ws/book/11318، مؤلفات الشيخ ج1، جامعة الإمام) — للشيخ محمد بن عبد الوهاب، عبر المكتبة الشاملة |
| `hadith.sample.jsonl` | 19 | أحاديث «موسوعة الأحاديث النبوية» (hadeethenc.com، الإصدار المذكور في كل سجل) بنصها وترجمتها الإنجليزية ودرجتها ومخرّجها وشرحها، كما في `data/processed/hadith.jsonl`: 15 بالعربية (منها «مقبول» وموقوف وضعيف) و4 بالإنجليزية، لاختبارات رد 0048 |
| `tajweed-tuhfa.sample.jsonl` | 20 | «تحفة الأطفال والغلمان في تجويد القرآن» للجمزوري بتعليق الضباع (shamela.ws/book/9632): أول عشرين عنصرًا (المقدمة وأول أحكام النون الساكنة، أبياتًا وتعليقًا)، كل عنصر بنصه ومرجعه، كما يبنيها `scripts/ingest/tajweed-build.mjs` (الملحقان 0072-add147 §4 و0072-add148) |
| `islamhouse-forty/<code>.json` | حتى 20 لكل لغة (6 لغات) | «الأربعون النووية» بترجماتها في IslamHouse (islamhouse.com، المادة ورابطها في الملف المبني خارج git `data/processed/forty-meanings/<code>.json`): ترجمة الحديث بنصها حيث طابق رقمه ونصه العربي، كما يبنيها `scripts/ingest/islamhouse-forty-build.py` (add178 §2)؛ لاختبار `worker/test/forty-meanings-1.3.test.ts` |
| `islamhouse-riyad/<code>.json` | حتى 20 لكل لغة (لغتان) | «رياض الصالحين» بترجماته في IslamHouse: ترجمة الحديث بنصها حيث حوى القسم المرقّم في الكتاب نصه العربي (`data/processed/riyad-meanings/<code>.json` خارج git)، كما يبنيها `scripts/ingest/islamhouse-riyad-build.py` (add178 §2)؛ لاختبار `worker/test/riyad-meanings-1.3.test.ts` |
| `islamhouse-hisn/<code>.json` | حتى 20 لكل لغة (20 لغة) | «حصن المسلم» لسعيد بن وهف القحطاني بترجماته في IslamHouse (islamhouse.com، المادة ورابطها وإصدارها في `data/hisn-meanings/<code>.json`): معنى الذكر بنصه، ومكانه في النص المحوَّل من الكتاب (خارج git)، كما يبنيه `scripts/ingest/islamhouse-hisn-build.py` (القرار 15 للإصدار 1.3)؛ لاختبار `worker/test/hisn-meanings-1.3.test.ts` |
