// «المكتبة»: every book the app quotes (Talal 1 Dec 10:33, item 4), one registry, data/library.json, read by the library
// page (web/src/library/Library.tsx) and by every card's and answer's source line (web/src/library/BookLink.tsx).
// Each book: its title (Arabic, and English where it has one), its author, editor or translator, its publisher or site
// and link, where the app reads it in full («اقرأ», an in-app path) or else its official page or file («افتح المصدر»),
// and its editions in other languages (the edition's own title, translator and link, as the files the app's texts were
// taken from record them: data/hisn-meanings*, data/dhikr-books, data/processed/{forty,bulugh,riyad}-meanings,
// data/processed/names-books, data/processed/names-more, QuranEnc's keys in shared/langs.ts and data/sources.json).
// Titles and names are written as the books and sites write them, never translated by us.
//
//   node scripts/library/library-build.mjs            writes data/library.json (in git: titles, names and links only)
//   node scripts/library/library-build.mjs --check    exits 1 when data/library.json is not what this script writes
// Checked by worker/test/library-34.test.ts.
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...p) => path.join(ROOT, ...p)
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const exists = (f) => fs.existsSync(P(f))

const GROUPS = ['quran', 'hadith', 'adhkar', 'names', 'aqeedah', 'salaf', 'translations', 'pron']

/** An IslamHouse edition from a meanings file's `source`. */
const ihEdition = (lang, s) => ({ lang, title: s.title, ...(s.by ? { by: s.by } : {}), url: s.url, ...(s.fileUrl ? { file: s.fileUrl } : {}), ...(s.item ? { item: s.item } : {}) })
function editionsFrom(dir, { processed = false } = {}) {
  const base = processed ? `data/processed/${dir}` : `data/${dir}`
  if (!exists(base)) return []
  return fs
    .readdirSync(P(base))
    .filter((f) => /^[a-z]{2,3}\.json$/.test(f))
    .sort()
    .flatMap((f) => {
      const d = readJson(P(base, f))
      if (d.source) return [ihEdition(d.lang ?? f.slice(0, -5), d.source)]
      if (d.sources) return Object.values(d.sources).map((s) => ihEdition(d.lang ?? f.slice(0, -5), s))
      return []
    })
}
function namesBookEditions(itemsWanted) {
  const out = []
  for (const dir of ['data/processed/names-books/web', 'data/processed/names-more']) {
    if (!exists(dir)) continue
    for (const f of fs.readdirSync(P(dir)).filter((x) => /^[a-z]{2,3}\.json$/.test(x)).sort()) {
      const lang = f.slice(0, -5)
      if (lang === 'ar') continue
      for (const b of readJson(P(dir, f)).books ?? [])
        if (itemsWanted(b.item))
          out.push({ lang, title: b.title, by: [...(b.author ?? []), ...(b.translator ?? []).filter((t) => !(b.author ?? []).includes(t))].join(' · ') || undefined, url: b.url, item: b.item })
    }
  }
  return out.map((e) => Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined)))
}
const langsTs = fs.readFileSync(P('shared/langs.ts'), 'utf8')
const QE = [...langsTs.matchAll(/\{ code: '([a-z]{2,3})'[^}]*?quranenc: '([a-z_]+)'[^}]*?mokhtasar: (null|'[a-z_]+')/g)].map((m) => ({ lang: m[1], key: m[2], mokhtasar: m[3] === 'null' ? null : m[3].slice(1, -1) }))
const qeUrl = (key) => `https://quranenc.com/en/browse/${key}`
const SAADI_TR = { fa: 'persian_saadi', id: 'indonesian_saadi', ru: 'russian_saadi', sw: 'swahili_saadi', tr: 'turkish_saadi', zh: 'chinese_saadi' }

const salaf = readJson(P('data/salaf-daily.json'))
const salafBooks = new Map()
for (const x of salaf.cards ?? salaf.entries ?? []) {
  const id = x.book_id
  if (!id || salafBooks.has(id)) continue
  salafBooks.set(id, { title: x.book_title ?? x.book, author: x.author })
}

const BOOKS = [
  // ───────── The Quran and its tafsir ─────────
  { id: 'mushaf', group: 'quran', title: { ar: 'المصحف الشريف', en: 'The Noble Quran' }, author: { ar: 'نص مصحف المدينة النبوية، رواية حفص عن عاصم', en: 'The Madinah Mushaf text, Hafs from Asim' }, publisher: { ar: 'جامعة الملك سعود، مشروع آيات؛ ومجمع الملك فهد لطباعة المصحف الشريف', en: 'King Saud University, the Ayat project; King Fahd Complex for the Printing of the Holy Quran' }, url: 'https://quran.ksu.edu.sa/', reader: '/quran', uses: ['quran'] },
  { id: 'muyassar', group: 'quran', title: { ar: 'التفسير الميسر', en: 'At-Tafsir al-Muyassar' }, author: { ar: 'نخبة من العلماء', en: 'A group of scholars' }, publisher: { ar: 'مجمع الملك فهد لطباعة المصحف الشريف، عبر مشروع آيات', en: 'King Fahd Complex, via the Ayat project' }, url: 'https://quran.ksu.edu.sa/tafseer/muyassar/sura1-aya1.html', reader: '/quran', uses: ['tafsir'] },
  { id: 'saadi', group: 'quran', title: { ar: 'تيسير الكريم الرحمن في تفسير كلام المنان', en: 'Taysir al-Karim ar-Rahman (Tafsir as-Saʿdi)' }, author: { ar: 'عبد الرحمن بن ناصر السعدي', en: 'Abd ar-Rahman ibn Nasir as-Saʿdi' }, publisher: { ar: 'مشروع آيات، جامعة الملك سعود', en: 'The Ayat project, King Saud University' }, url: 'https://quran.ksu.edu.sa/tafseer/saadi/sura1-aya1.html', reader: '/quran', editions: Object.entries(SAADI_TR).map(([lang, key]) => ({ lang, title: key, url: qeUrl(key) })), uses: ['tafsir', 'names'] },
  { id: 'katheer', group: 'quran', title: { ar: 'تفسير القرآن العظيم', en: 'Tafsir al-Quran al-ʿAzim (Tafsir Ibn Kathir)' }, author: { ar: 'ابن كثير', en: 'Ibn Kathir' }, publisher: { ar: 'مشروع آيات، جامعة الملك سعود', en: 'The Ayat project, King Saud University' }, url: 'https://quran.ksu.edu.sa/tafseer/katheer/sura1-aya1.html', reader: '/quran', editions: [{ lang: 'en', title: 'Ibn Kathir (Abridged)', by: 'Quran Foundation', url: 'https://quran.com/1:1/tafsirs/en-tafisr-ibn-kathir' }], uses: ['tafsir', 'names'] },
  { id: 'tabari', group: 'quran', title: { ar: 'جامع البيان عن تأويل آي القرآن', en: 'Jamiʿ al-Bayan (Tafsir at-Tabari)' }, author: { ar: 'ابن جرير الطبري', en: 'Ibn Jarir at-Tabari' }, publisher: { ar: 'مشروع آيات، جامعة الملك سعود', en: 'The Ayat project, King Saud University' }, url: 'https://quran.ksu.edu.sa/tafseer/tabary/sura1-aya1.html', uses: ['names'] },
  { id: 'mukhtasar', group: 'quran', title: { ar: 'المختصر في تفسير القرآن الكريم', en: 'Al-Mukhtasar in the Tafsir of the Noble Quran' }, author: { ar: 'مركز تفسير للدراسات القرآنية', en: 'Tafsir Center for Quranic Studies' }, publisher: { ar: 'موسوعة القرآن الكريم', en: 'The Noble Quran Encyclopedia' }, url: 'https://quranenc.com/ar/browse/arabic_mokhtasar', editions: QE.filter((q) => q.mokhtasar).map((q) => ({ lang: q.lang, title: q.mokhtasar, url: qeUrl(q.mokhtasar) })), uses: ['explain'] },
  { id: 'tuhfa', group: 'quran', title: { ar: 'تحفة الأطفال والغلمان في تجويد القرآن', en: 'Tuhfat al-Atfal' }, author: { ar: 'سليمان بن حسين الجمزوري', en: 'Sulayman al-Jamzuri' }, publisher: { ar: 'المكتبة الشاملة', en: 'Al-Maktaba al-Shamela' }, url: 'https://shamela.ws/book/9632', uses: ['lessons'] },
  { id: 'tajweed-ih', group: 'quran', title: { ar: 'كتب التجويد المترجمة', en: 'Tajweed books in translation' }, author: { ar: 'لكل كتاب مؤلفه ومترجمه', en: 'Each book by its author and translator' }, publisher: { ar: 'IslamHouse.com', en: 'IslamHouse.com' }, url: 'https://islamhouse.com/ar/category/152181/', editions: 'tajweed', uses: ['lessons'] },
  // ───────── Hadith ─────────
  { id: 'hadeethenc', group: 'hadith', title: { ar: 'موسوعة الأحاديث النبوية المترجمة', en: 'Encyclopedia of Translated Prophetic Hadiths' }, author: { ar: 'مركز رواد الترجمة', en: 'Rowad Translation Center' }, publisher: { ar: 'hadeethenc.com', en: 'hadeethenc.com' }, url: 'https://hadeethenc.com/', editions: 'hadeethenc', uses: ['hadith', 'answers', 'adhkar', 'names'] },
  { id: 'riyad', group: 'hadith', title: { ar: 'رياض الصالحين', en: 'Riyad as-Salihin' }, author: { ar: 'يحيى بن شرف النووي', en: 'Imam an-Nawawi' }, publisher: { ar: 'IslamHouse.com', en: 'IslamHouse.com' }, url: 'https://islamhouse.com/ar/books/111275/', reader: '/today/riyad', editions: 'riyad', uses: ['hadith', 'answers', 'cards'] },
  { id: 'forty', group: 'hadith', title: { ar: 'الأربعون النووية', en: 'An-Nawawi’s Forty Hadith' }, author: { ar: 'يحيى بن شرف النووي', en: 'Imam an-Nawawi' }, publisher: { ar: 'IslamHouse.com', en: 'IslamHouse.com' }, url: 'https://islamhouse.com/ar/books/340528/', reader: '/today/forty', editions: 'forty', uses: ['hifz'] },
  { id: 'bulugh', group: 'hadith', title: { ar: 'بلوغ المرام من أدلة الأحكام', en: 'Bulugh al-Maram' }, author: { ar: 'ابن حجر العسقلاني', en: 'Ibn Hajar al-ʿAsqalani' }, publisher: { ar: 'IslamHouse.com', en: 'IslamHouse.com' }, url: 'https://islamhouse.com/fa/books/255802/', editions: 'bulugh', uses: ['hadith'] },
  { id: 'qudsi', group: 'hadith', title: { ar: 'الصحيح المسند من الأحاديث القدسية', en: 'As-Sahih al-Musnad min al-Ahadith al-Qudsiyya' }, author: { ar: 'مصطفى العدوي', en: 'Mustafa al-ʿAdawi' }, publisher: { ar: 'دار الصحابة للتراث، عبر المكتبة الشاملة', en: 'Dar as-Sahaba, via al-Maktaba al-Shamela' }, url: 'https://shamela.ws/book/9230', reader: '/today/qudsi/1', uses: ['qudsi'] },
  // ───────── Adhkar ─────────
  { id: 'hisn', group: 'adhkar', title: { ar: 'حصن المسلم من أذكار الكتاب والسنة', en: 'Fortress of the Muslim (Hisn al-Muslim)' }, author: { ar: 'سعيد بن علي بن وهف القحطاني', en: 'Saʿid ibn ʿAli ibn Wahf al-Qahtani' }, publisher: { ar: 'موقع المؤلف وIslamHouse.com', en: 'The author’s site and IslamHouse.com' }, url: 'https://binwahaf.com/', reader: '/today/adhkar', editions: 'hisn', uses: ['adhkar', 'mawaqif', 'widgets', 'pron'] },
  { id: 'dhikr-bn', group: 'adhkar', lang: 'bn', item: 2838069, uses: ['adhkar'] },
  { id: 'dhikr-yo', group: 'adhkar', lang: 'yo', item: 2835436, uses: ['adhkar'] },
  { id: 'dhikr-es', group: 'adhkar', lang: 'es', item: 324616, uses: ['adhkar'] },
  // ───────── The Beautiful Names ─────────
  { id: 'asma-saadi', group: 'names', title: { ar: 'تفسير أسماء الله الحسنى', en: 'Tafsir Asmaʾ Allah al-Husna' }, author: { ar: 'عبد الرحمن بن ناصر السعدي', en: 'Abd ar-Rahman ibn Nasir as-Saʿdi' }, publisher: { ar: 'المكتبة الشاملة', en: 'Al-Maktaba al-Shamela' }, url: 'https://shamela.ws/book/10090', reader: '/today/names', editions: 'names:2830219,51273', uses: ['names'] },
  { id: 'qawaid-muthla', group: 'names', title: { ar: 'القواعد المثلى في صفات الله وأسمائه الحسنى', en: 'Al-Qawaʿid al-Muthla' }, author: { ar: 'محمد بن صالح العثيمين', en: 'Muhammad ibn Salih al-ʿUthaymin' }, publisher: { ar: 'المكتبة الشاملة', en: 'Al-Maktaba al-Shamela' }, url: 'https://shamela.ws/book/8874', editions: [{ lang: 'bn', title: 'আল্লাহ তা‘আলার নান্দনিক নাম ও গুণসমগ্র: কিছু আদর্শিক নীতিমালা', by: 'মুহাম্মাদ শামসুল হক সিদ্দিক', url: 'https://islamhouse.com/bn/books/460991/' }, { lang: 'ru', title: 'Идеальные правила к прекрасным Именам и Атрибутам Аллаха', url: 'https://islamhouse.com/ru/books/289735/' }, { lang: 'ur', title: 'القواعد المثلى', url: 'https://islamhouse.com/ur/books/289467/' }, { lang: 'id', title: 'NAMA-NAMA DAN SIFAT-SIFAT ALLAH', url: 'https://islamhouse.com/id/books/2837763/' }, { lang: 'es', title: 'Los nombres y los atributos de Al-láh', url: 'https://islamhouse.com/es/books/2831679/' }, { lang: 'fa', title: 'اسماء و صفات خداوند متعال', url: 'https://islamhouse.com/fa/books/253853/' }], uses: ['names'] },
  { id: 'names-qahtani', group: 'names', lang: 'fa', item: 255829, uses: ['names'] },
  { id: 'names-tuwaijri-ja', group: 'names', lang: 'ja', item: 2816969, uses: ['names'] },
  { id: 'names-tuwaijri-si', group: 'names', lang: 'si', item: 736004, uses: ['names'] },
  { id: 'names-tl', group: 'names', lang: 'tl', item: 2817067, uses: ['names'] },
  { id: 'names-es', group: 'names', lang: 'es', item: 2838142, uses: ['names'] },
  // ───────── Creed and fiqh ─────────
  { id: 'usul', group: 'aqeedah', title: { ar: 'الأصول الثلاثة', en: 'Thalathat al-Usul (The Three Fundamentals)' }, author: { ar: 'محمد بن عبد الوهاب', en: 'Muhammad ibn ʿAbd al-Wahhab' }, publisher: { ar: 'وزارة الشؤون الإسلامية، ط1 1421هـ، عبر المكتبة الشاملة', en: 'Ministry of Islamic Affairs, 1st ed. 1421 AH, via al-Maktaba al-Shamela' }, url: 'https://shamela.ws/book/239', reader: '/book/usul', uses: ['books', 'answers'] },
  { id: 'shurut', group: 'aqeedah', title: { ar: 'شروط الصلاة وأركانها وواجباتها', en: 'Shurut as-Salah (The Conditions of Prayer)' }, author: { ar: 'محمد بن عبد الوهاب', en: 'Muhammad ibn ʿAbd al-Wahhab' }, publisher: { ar: 'وزارة الشؤون الإسلامية، ط1 1421هـ، عبر المكتبة الشاملة', en: 'Ministry of Islamic Affairs, 1st ed. 1421 AH, via al-Maktaba al-Shamela' }, url: 'https://shamela.ws/book/239/26', reader: '/book/shurut', uses: ['books', 'answers', 'lessons'] },
  { id: 'qawaid-arba', group: 'aqeedah', title: { ar: 'القواعد الأربع', en: 'Al-Qawaʿid al-Arbaʿ (The Four Principles)' }, author: { ar: 'محمد بن عبد الوهاب', en: 'Muhammad ibn ʿAbd al-Wahhab' }, publisher: { ar: 'وزارة الشؤون الإسلامية، ط1 1421هـ، عبر المكتبة الشاملة', en: 'Ministry of Islamic Affairs, 1st ed. 1421 AH, via al-Maktaba al-Shamela' }, url: 'https://shamela.ws/book/239', reader: '/book/qawaid', uses: ['books', 'answers'] },
  { id: 'tawhid', group: 'aqeedah', title: { ar: 'كتاب التوحيد', en: 'Kitab at-Tawhid' }, author: { ar: 'محمد بن عبد الوهاب', en: 'Muhammad ibn ʿAbd al-Wahhab' }, publisher: { ar: 'جامعة الإمام محمد بن سعود الإسلامية، عبر المكتبة الشاملة', en: 'Imam Muhammad ibn Saud Islamic University, via al-Maktaba al-Shamela' }, url: 'https://shamela.ws/book/11318', reader: '/book/tawhid', uses: ['books', 'answers'] },
  { id: 'mumti', group: 'aqeedah', title: { ar: 'الشرح الممتع على زاد المستقنع', en: 'Ash-Sharh al-Mumtiʿ' }, author: { ar: 'محمد بن صالح العثيمين', en: 'Muhammad ibn Salih al-ʿUthaymin' }, publisher: { ar: 'المكتبة الشاملة', en: 'Al-Maktaba al-Shamela' }, url: 'https://shamela.ws/book/10649/1319#p2', uses: ['times'] },
  { id: 'binbaz-fatawa', group: 'aqeedah', title: { ar: 'فتاوى الشيخ ابن باز', en: 'Fatwas of Sheikh Ibn Baz' }, author: { ar: 'عبد العزيز بن عبد الله بن باز', en: 'ʿAbd al-ʿAziz ibn Baz' }, publisher: { ar: 'موقع الشيخ عبدالعزيز بن باز', en: 'binbaz.org.sa' }, url: 'https://binbaz.org.sa/', uses: ['times', 'ramadan', 'occasions'] },
  // ───────── Translations of the meanings ─────────
  { id: 'sahih-intl', group: 'translations', title: { ar: 'Sahih International', en: 'Sahih International' }, author: { ar: 'Sahih International', en: 'Sahih International' }, publisher: { ar: 'مشروع آيات، جامعة الملك سعود', en: 'The Ayat project, King Saud University' }, url: 'https://quran.ksu.edu.sa/', reader: '/quran', editions: [{ lang: 'en', title: 'Sahih International', url: 'https://quran.ksu.edu.sa/' }], uses: ['meanings'] },
  { id: 'quranenc', group: 'translations', title: { ar: 'ترجمات معاني القرآن الكريم', en: 'Translations of the meanings of the Noble Quran' }, author: { ar: 'لكل ترجمة مترجمها', en: 'Each translation by its translator' }, publisher: { ar: 'موسوعة القرآن الكريم (QuranEnc)', en: 'The Noble Quran Encyclopedia (QuranEnc)' }, url: 'https://quranenc.com/', reader: '/quran', editions: QE.map((q) => ({ lang: q.lang, title: q.key, url: qeUrl(q.key) })), uses: ['meanings'] },
  // ───────── Pronunciation ─────────
  { id: 'qf-translit', group: 'pron', title: { ar: 'النطق اللاتيني للآيات', en: 'Transliteration of the ayat' }, author: { ar: 'Quran Foundation', en: 'Quran Foundation' }, publisher: { ar: 'Quran Foundation', en: 'Quran Foundation' }, url: 'https://api-docs.quran.foundation/', uses: ['pron'] },
  { id: 'hisn-pron', group: 'pron', title: { ar: 'النطق المطبوع في طبعات حصن المسلم', en: 'The readings printed in the editions of Hisn al-Muslim' }, author: { ar: 'سعيد بن علي بن وهف القحطاني، والمترجمون', en: 'Saʿid al-Qahtani and the translators' }, publisher: { ar: 'IslamHouse.com', en: 'IslamHouse.com' }, url: 'https://islamhouse.com/', editions: 'hisn-pron', uses: ['pron'] },
]
for (const [id, b] of salafBooks)
  BOOKS.push({ id: `salaf-${id}`, group: 'salaf', title: { ar: b.title }, author: { ar: b.author }, publisher: { ar: 'المكتبة الشاملة', en: 'Al-Maktaba al-Shamela' }, url: `https://shamela.ws/book/${id}`, uses: ['salaf'] })

// (Talal, 1 Dec 2026 10:33: and binwahaf.com's editions, the author's own site)
const HISN = [...editionsFrom('hisn-meanings'), ...editionsFrom('hisn-meanings-2'), ...(fs.existsSync(P('data/hisn-meanings-bw')) ? editionsFrom('hisn-meanings-bw') : [])]
const PRON = fs.existsSync(P('data/hisn-pron')) ? editionsFrom('hisn-pron') : []
const RIYAD = editionsFrom('riyad-meanings', { processed: true })
const FORTY = editionsFrom('forty-meanings', { processed: true })
const BULUGH = editionsFrom('bulugh-meanings', { processed: true })
const DHIKR = editionsFrom('dhikr-books')
const TAJWEED = [...fs.readFileSync(P('scripts/ingest/tajweed-sources.mjs'), 'utf8').matchAll(/\{ lang: '([a-z]{2,3})', id: (\d+), kind: '(book|chapter)' \}/g)].map((m) => ({ lang: m[1], title: `IslamHouse ${m[2]}`, url: `https://islamhouse.com/${m[1]}/books/${m[2]}/` }))
const served = readJson(P('data/served-langs.json')).langs
const HADEETHENC = served.filter((l) => l.code !== 'ar' && l.hadith?.rows > 0).map((l) => ({ lang: l.code, title: 'HadeethEnc', url: `https://hadeethenc.com/${l.code}/home` }))

function resolve(b) {
  const out = { ...b }
  if (b.item && !b.title) {
    // A book in one language: its own title and translator, from the edition the texts were taken from.
    const e = [...DHIKR, ...namesBookEditions((i) => i === b.item)].find((x) => x.item === b.item)
    if (!e) throw new Error(`no edition for ${b.id} (${b.lang} ${b.item})`)
    out.title = { [b.lang]: e.title }
    out.author = e.by ? { [b.lang]: e.by } : undefined
    out.publisher = { ar: 'IslamHouse.com', en: 'IslamHouse.com' }
    out.url = e.url
    out.editions = [{ lang: b.lang, title: e.title, ...(e.by ? { by: e.by } : {}), url: e.url }]
  }
  if (typeof b.editions === 'string') {
    const k = b.editions
    out.editions = k === 'hisn' ? HISN : k === 'hisn-pron' ? PRON : k === 'riyad' ? RIYAD : k === 'forty' ? FORTY : k === 'bulugh' ? BULUGH : k === 'hadeethenc' ? HADEETHENC : k === 'tajweed' ? TAJWEED : k.startsWith('names:') ? namesBookEditions((i) => k.slice(6).split(',').map(Number).includes(i)) : []
  }
  out.editions = (out.editions ?? []).map(({ item: _i, ...e }) => e)
  delete out.item
  // Flat fields, not language-keyed objects: titles and names are the books' own, never interface strings to translate.
  const own = b.lang ?? 'ar'
  const flat = (t, k) => {
    if (!t) return {}
    const first = t[own] ?? t.ar ?? Object.values(t)[0]
    return { [k]: first, ...(t.en && t.en !== first ? { [`${k}En`]: t.en } : {}) }
  }
  const r = { id: out.id, group: out.group, ...(own !== 'ar' ? { lang: own } : {}), ...flat(out.title, 'title'), ...flat(out.author, 'author'), ...flat(out.publisher, 'publisher'), url: out.url, ...(out.reader ? { reader: out.reader } : {}), editions: out.editions, uses: out.uses }
  return Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined))
}

const library = {
  _about:
    'Every book the app quotes (Talal 1 Dec 10:33, item 4), written by scripts/library/library-build.mjs: its title, author and link, the in-app path where we hold its text (`reader`), and its editions in other languages as the files the app took its texts from record them. Shown by web/src/library/Library.tsx; every source line links here (web/src/library/BookLink.tsx). Inventory: relay/w1/0072-review-queue/library/inventory.md.',
  groups: GROUPS,
  books: BOOKS.map(resolve),
}
const text = JSON.stringify(library, null, 1) + '\n'
const out = P('data/library.json')
if (process.argv.includes('--check')) {
  const now = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : ''
  if (now !== text) {
    console.error('data/library.json is not what scripts/library/library-build.mjs writes')
    process.exit(1)
  }
  console.log('data/library.json ok')
} else {
  fs.writeFileSync(out, text)
  console.log(`data/library.json: ${library.books.length} books, ${library.books.reduce((n, b) => n + b.editions.length, 0)} editions`)
}
