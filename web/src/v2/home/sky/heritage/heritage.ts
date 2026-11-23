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
export type HeritageData = {
  sources: Record<string, HeritageSource>
  about: HeritageItem[]
  hadith: { id: string; ar: string; en: string; attribution: { ar: string; en: string }; grade: { ar: string; en: string } }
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

/** The labels, Arabic and English; the other languages read English's until add247's strings are translated
 *  (relay/w1/0072-review-queue/add247-stars-strings.json). */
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
export const HERITAGE_TEXT: { ar: HeritageStrings; en: HeritageStrings } = {
  ar: {
    title: 'من تراث العرب والمسلمين',
    kinds: { name: 'الاسم العربي ومعناه', record: 'ما سجّله الفلكيون المسلمون', direction: 'عند العرب: الاتجاه', season: 'عند العرب: الأوقات والمواسم' },
    source: 'المصدر',
    page: 'صفحة الكتاب',
    aboutSource: 'عن هذا الكتاب',
    anwaTitle: 'حديث في نسبة المطر إلى النجوم',
    hadithRef: '{attribution}، {grade}، موسوعة الأحاديث النبوية، رقم {id}',
    openHadith: 'افتح الحديث',
  },
  en: {
    title: 'Arab and Muslim heritage',
    kinds: { name: 'The Arabic name and its meaning', record: 'What Muslim astronomers recorded', direction: 'Among the Arabs: direction', season: 'Among the Arabs: times and seasons' },
    source: 'Source',
    page: 'Book page',
    aboutSource: 'About this book',
    anwaTitle: 'A hadith on attributing rain to the stars',
    hadithRef: '{attribution}, {grade}, HadeethEnc no. {id}',
    openHadith: 'Open the hadith',
  },
}
export const heritageText = (lang: Lang): HeritageStrings => (lang === 'ar' ? HERITAGE_TEXT.ar : HERITAGE_TEXT.en)

/** Astrology and omens, and rain tied to a star: never in a heritage line (worker/test/stars-heritage-0072-add247.test.ts). */
export const FORBIDDEN_AR = /منجّ?م|تنجيم|سعد|سعود|نحس|طالع|حظ|بخت|تشاء?م|شؤم|مطر|أمطار|نوء|أنواء|غيث|برج|الأبراج|يؤثر|تأثير/
export const FORBIDDEN_EN = /astrolog|horoscope|zodiac|omen|luck|fortune|fate|destiny|rain|influence|ill-omened|auspicious/i

/** The subject of add241's mail for a star's heritage: the app, the language, the type and the star. */
export const heritageMailSubject = (lang: string, hip: number) => `Muslim · ${lang} · star-heritage · HIP ${hip}`
