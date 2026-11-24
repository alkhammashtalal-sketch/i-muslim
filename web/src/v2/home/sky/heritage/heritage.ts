// Add-on 0072-add247 §3: the Arab and Muslim heritage of a named star, on the star card and in the full sky viewer.
// 1. the Arabic name and its meaning; 2. what Muslim astronomers recorded of it; 3. the Arabs' use of it for direction
// and the seasons. Every line from a page opened and read in al-Sufi's «صور الكواكب» (Hyderabad, 1954), with its page
// and its leaf in the scan (stars-heritage.json); a claim with no page is not there. The sources, claim by claim, and
// what was left out: relay/w1/0072-review-queue/stars-heritage-sources.md.
// The Sharia caution (add247 §3): no astrology, nothing that ties rain to a star; wherever a line names the Moon's
// stations or a season, the card adds HadeethEnc 65010 («مُطِرْنَا بِفَضْلِ اللهِ وَرَحْمَتِهِ … بِنَوْءِ كَذَا وَكَذَا»),
// its words copied from data/processed/hadith.jsonl, with its grade, attribution and number, opening the whole hadith.
// Languages: Arabic shows the Arabic; English the English; every other language both (English first, then the Arabic),
// under add-on 0072-add241's line «the translation of this text into your language is in progress» and its mail link.
import type { Lang } from '../../../../../../shared/api'
import { numberLocale } from '../../../../i18n/digits'
import { withPacks } from '../../../../i18n/pack-core'
import DATA from './stars-heritage.json'

export type HeritageKind = 'name' | 'record' | 'direction' | 'season'
export type HeritageItem = {
  kind: HeritageKind
  ar: string
  en: string
  /** a key of DATA.sources */
  source: string
  /** the printed page(s) of the edition */
  pages: number[]
  /** the scan's leaf for each page (archive.org «/page/n<leaf>») */
  leaves: number[]
  /** the words as printed, for the reviewer */
  quote: string
  /** the line names the Moon's stations or a season: the card adds the hadith on the anwa' */
  anwa?: boolean
}
export type HeritageSource = { ar: string; en: string; scan: string }
export type HadithField = Partial<Record<Lang, string>> & { ar: string; en: string }
export type HeritageData = {
  sources: Record<string, HeritageSource>
  about: HeritageItem[]
  /** attribution, grade and version: HadeethEnc 65010's own fields in each language it has (data/processed/hadith.jsonl) */
  hadith: { id: string; ar: string; en: string; attribution: HadithField; grade: HadithField; version: HadithField }
  stars: Record<string, { star: string; items: HeritageItem[] }>
}
export const HERITAGE = DATA as unknown as HeritageData

/** The kinds in the order the card shows them. */
export const KIND_ORDER: HeritageKind[] = ['name', 'record', 'direction', 'season']

/** A star's heritage lines, in the card's order; none when the book gives nothing for it. */
export function heritageOf(hip: number): HeritageItem[] {
  const s = HERITAGE.stars[String(hip)]
  if (!s) return []
  return KIND_ORDER.flatMap((k) => s.items.filter((x) => x.kind === k))
}
/** The hadith's attribution or grade for the reader: HadeethEnc's own words in the language where it has them, else
 *  (the source lacks the language) the English beside the English text, or the Arabic in Arabic. */
export const hadithField = (f: HadithField, lang: Lang, view: { en: boolean }) => (lang === 'ar' || !view.en ? f.ar : (f[lang] ?? f.en))
/** Whether the card adds the hadith on the anwa'. */
export const needsAnwaNote = (items: HeritageItem[]) => items.some((x) => x.anwa)

/** Which texts a language reads: Arabic alone, English alone, or both under add241's line. */
export function heritageView(lang: Lang): { ar: boolean; en: boolean; pending: boolean } {
  if (lang === 'ar') return { ar: true, en: false, pending: false }
  if (lang === 'en') return { ar: false, en: true, pending: false }
  return { ar: true, en: true, pending: true }
}

/** The scan's page in the archive, one page shown. */
export const scanPage = (src: HeritageSource, leaf: number) => `${src.scan}/page/n${leaf}/mode/1up`

/** The page(s) in the reader's digits: «ص ١٥٤» / «p. 154», «ص ٦–٧» / «pp. 6–7», «ص ١٥٤، ٩٢». */
export function pagesText(pages: number[], lang: Lang): string {
  const ar = lang === 'ar'
  const f = new Intl.NumberFormat(ar ? numberLocale('ar') : 'en', { useGrouping: false })
  const run = pages.length === 2 && pages[1] === pages[0] + 1
  const list = run ? `${f.format(pages[0])}–${f.format(pages[1])}` : pages.map((p) => f.format(p)).join(ar ? '، ' : ', ')
  return ar ? `ص ${list}` : `${pages.length > 1 ? 'pp.' : 'p.'} ${list}`
}

/** The labels, Arabic and English here, the eight beside them, the packs and the world languages with their own interface
 *  in their packs (relay/w1/0072-review-queue/add247-strings-reviewed.json, add237 §3); a language with none reads English. */
export type HeritageStrings = {
  title: string
  kinds: Record<HeritageKind, string>
  source: string
  page: string
  aboutSource: string
  anwaTitle: string
  hadithRef: string
  openHadith: string
}
const ar: HeritageStrings = {
  title: 'من تراث العرب والمسلمين',
  kinds: { name: 'الاسم العربي ومعناه', record: 'ما سجّله الفلكيون المسلمون', direction: 'عند العرب: الاتجاه', season: 'عند العرب: الأوقات والمواسم' },
  source: 'المصدر',
  page: 'صفحة الكتاب',
  aboutSource: 'عن هذا الكتاب',
  anwaTitle: 'حديث في نسبة المطر إلى النجوم',
  hadithRef: '{attribution}، {grade}، موسوعة الأحاديث النبوية، رقم {id}',
  openHadith: 'افتح الحديث',
}

const en: HeritageStrings = {
  title: 'Arab and Muslim heritage',
  kinds: { name: 'The Arabic name and its meaning', record: 'What Muslim astronomers recorded', direction: 'Among the Arabs: direction', season: 'Among the Arabs: times and seasons' },
  source: 'Source',
  page: 'Book page',
  aboutSource: 'About this book',
  anwaTitle: 'A hadith on attributing rain to the stars',
  hadithRef: '{attribution}, {grade}, HadeethEnc no. {id}',
  openHadith: 'Open the hadith',
}

const ur: HeritageStrings = {
  title: 'عرب و مسلم ورثہ',
  kinds: {
    name: 'عربی نام اور اس کا مطلب',
    record: 'مسلم فلکیات دانوں کا ریکارڈ کیا ہوا',
    direction: 'عربوں کے ہاں: سمت',
    season: 'عربوں کے ہاں: اوقات اور موسم',
  },
  source: 'ماخذ',
  page: 'کتاب کا صفحہ',
  aboutSource: 'اس کتاب کے بارے میں',
  anwaTitle: 'ستاروں کی طرف بارش کی نسبت پر ایک حدیث',
  hadithRef: '{attribution}، {grade}، HadeethEnc نمبر {id}',
  openHadith: 'حدیث کھولیں',
}

const id: HeritageStrings = {
  title: 'Warisan Arab dan Muslim',
  kinds: {
    name: 'Nama Arab bintang dan maknanya',
    record: 'Yang dicatat astronom Muslim',
    direction: 'Di kalangan Arab: arah',
    season: 'Di kalangan Arab: waktu dan musim',
  },
  source: 'Sumber',
  page: 'Halaman buku',
  aboutSource: 'Tentang buku ini',
  anwaTitle: 'Sebuah hadis tentang menisbatkan hujan kepada bintang',
  hadithRef: '{attribution}, {grade}, HadeethEnc no. {id}',
  openHadith: 'Buka hadis',
}

const ms: HeritageStrings = {
  title: 'Warisan Arab dan Islam',
  kinds: {
    name: 'Nama Arab bintang dan maknanya',
    record: 'Apa yang dicatat oleh ahli astronomi Islam',
    direction: 'Dalam kalangan Arab: arah',
    season: 'Dalam kalangan Arab: waktu dan musim',
  },
  source: 'Sumber',
  page: 'Halaman buku',
  aboutSource: 'Tentang buku ini',
  anwaTitle: 'Hadis tentang menyandarkan hujan kepada bintang',
  hadithRef: '{attribution}, {grade}, HadeethEnc no. {id}',
  openHadith: 'Buka hadis',
}

const tr: HeritageStrings = {
  title: 'Arap ve Müslüman mirası',
  kinds: {
    name: 'Arapça adı ve anlamı',
    record: 'Müslüman gökbilimcilerin kaydettikleri',
    direction: 'Araplar arasında: yön',
    season: 'Araplar arasında: vakitler ve mevsimler',
  },
  source: 'Kaynak',
  page: 'Kitabın sayfası',
  aboutSource: 'Bu kitap hakkında',
  anwaTitle: 'Yağmurun yıldızlara nispet edilmesi hakkında bir hadis',
  hadithRef: '{attribution}, {grade}, HadeethEnc no. {id}',
  openHadith: 'Hadisi aç',
}

const fr: HeritageStrings = {
  title: 'Patrimoine arabe et musulman',
  kinds: {
    name: 'Le nom arabe et sa signification',
    record: 'Ce qu’ont noté les astronomes musulmans',
    direction: 'Chez les Arabes : la direction',
    season: 'Chez les Arabes : les temps et les saisons',
  },
  source: 'Source',
  page: 'Page du livre',
  aboutSource: 'À propos de ce livre',
  anwaTitle: 'Un hadith sur l’attribution de la pluie aux étoiles',
  hadithRef: '{attribution}, {grade}, HadeethEnc n° {id}',
  openHadith: 'Ouvrir le hadith',
}

const es: HeritageStrings = {
  title: 'Patrimonio árabe y musulmán',
  kinds: {
    name: 'El nombre árabe y su significado',
    record: 'Lo que registraron los astrónomos musulmanes',
    direction: 'Entre los árabes: la dirección',
    season: 'Entre los árabes: horas y estaciones',
  },
  source: 'Fuente',
  page: 'Página del libro',
  aboutSource: 'Sobre este libro',
  anwaTitle: 'Un hadiz sobre atribuir la lluvia a las estrellas',
  hadithRef: '{attribution}, {grade}, HadeethEnc n.º {id}',
  openHadith: 'Abrir el hadiz',
}

const bn: HeritageStrings = {
  title: 'আরব ও মুসলিম ঐতিহ্য',
  kinds: {
    name: 'আরবি নাম ও তার অর্থ',
    record: 'মুসলিম জ্যোতির্বিদরা যা লিপিবদ্ধ করেছেন',
    direction: 'আরবদের কাছে: দিক',
    season: 'আরবদের কাছে: সময় ও ঋতু',
  },
  source: 'সূত্র',
  page: 'বইয়ের পৃষ্ঠা',
  aboutSource: 'এই বই সম্পর্কে',
  anwaTitle: 'তারকার প্রতি বৃষ্টি সম্পর্কিত একটি হাদিস',
  hadithRef: '{attribution}, {grade}, HadeethEnc নম্বর {id}',
  openHadith: 'হাদিসটি খুলুন',
}

const hi: HeritageStrings = {
  title: 'अरब और मुस्लिम विरासत',
  kinds: {
    name: 'अरबी नाम और उसका अर्थ',
    record: 'मुस्लिम खगोलविदों ने जो दर्ज किया',
    direction: 'अरबों के यहाँ: दिशा',
    season: 'अरबों के यहाँ: समय और मौसम',
  },
  source: 'स्रोत',
  page: 'किताब का पृष्ठ',
  aboutSource: 'इस किताब के बारे में',
  anwaTitle: 'बारिश को तारों से जोड़ने पर एक हदीस',
  hadithRef: '{attribution}, {grade}, HadeethEnc क्रमांक {id}',
  openHadith: 'हदीस खोलें',
}

export const HERITAGE_TEXT_TABLE_ID = 'web/src/v2/home/sky/heritage/heritage.ts#HERITAGE_TEXT'
/** Through `withPacks` (add-on 0072-add247 §3): the eight here, the later languages in their packs. */
export const HERITAGE_TEXT: Record<Lang, HeritageStrings> = withPacks<HeritageStrings>(HERITAGE_TEXT_TABLE_ID, { ar, en, ur, id, ms, tr, fr, es, bn, hi })
export const heritageText = (lang: Lang): HeritageStrings => HERITAGE_TEXT[lang] ?? HERITAGE_TEXT.en

/** Astrology and omens, and rain tied to a star: never in a heritage line (worker/test/stars-heritage-0072-add247.test.ts). */
export const FORBIDDEN_AR = /منجّ?م|تنجيم|سعد|سعود|نحس|طالع|حظ|بخت|تشاء?م|شؤم|مطر|أمطار|نوء|أنواء|غيث|برج|الأبراج|يؤثر|تأثير/
export const FORBIDDEN_EN = /astrolog|horoscope|zodiac|omen|luck|fortune|fate|destiny|rain|influence|ill-omened|auspicious/i

/** The subject of add241's mail for a star's heritage: the app, the language, the type and the star. */
export const heritageMailSubject = (lang: string, hip: number) => `Muslim · ${lang} · star-heritage · HIP ${hip}`
