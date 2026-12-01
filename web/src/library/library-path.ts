// The library's paths (Talal 1 Dec 10:33, item 4), without the registry: every card's and answer's source line imports
// this to link its book (BookLink.tsx); the registry itself (data/library.json) loads with the library page.
export const LIBRARY_PATH = '/books'
/** A book's entry in the library: the page opens scrolled to it, its card marked. */
export const libraryPath = (id: string) => `${LIBRARY_PATH}/${id}`

/** The registry id of a book by its Arabic title as the cards and answers write it (their `book` fields), or null. */
const BY_TITLE: Record<string, string> = {
  'تفسير أسماء الله الحسنى': 'asma-saadi',
  'القواعد المثلى في صفات الله وأسمائه الحسنى': 'qawaid-muthla',
  'تيسير الكريم الرحمن في تفسير كلام المنان': 'saadi',
  'تفسير السعدي': 'saadi',
  'تفسير القرآن العظيم': 'katheer',
  'تفسير ابن كثير': 'katheer',
  'جامع البيان عن تأويل آي القرآن': 'tabari',
  'موسوعة الأحاديث النبوية': 'hadeethenc',
  'التفسير الميسر': 'muyassar',
  'رياض الصالحين': 'riyad',
  'الأربعون النووية': 'forty',
  'بلوغ المرام': 'bulugh',
  'حصن المسلم': 'hisn',
  'الأصول الثلاثة': 'usul',
  'القواعد الأربع': 'qawaid-arba',
  'كتاب التوحيد': 'tawhid',
  'شروط الصلاة وأركانها': 'shurut',
  'الصحيح المسند من الأحاديث القدسية': 'qudsi',
}
export const bookIdOfTitle = (title: string | undefined | null): string | null => (title ? (BY_TITLE[title.trim()] ?? null) : null)

/** The registry id of a Shamela book by its number (the salaf's sayings, the qudsi, the aqeedah books). */
export function bookIdOfShamela(url: string | undefined | null): string | null {
  const m = url?.match(/shamela\.ws\/book\/(\d+)/)
  if (!m) return null
  const n = Number(m[1])
  if (n === 10090) return 'asma-saadi'
  if (n === 8874) return 'qawaid-muthla'
  if (n === 9230) return 'qudsi'
  if (n === 11318) return 'tawhid'
  if (n === 239) return 'usul'
  if (n === 10649) return 'mumti'
  if (n === 9632) return 'tuhfa'
  if ([8494, 10495, 12031, 10906, 11363, 9944, 13028, 333].includes(n)) return `salaf-${n}`
  return null
}

/** The registry id of an answer's or a reader's «عن المصدر» key (web/src/v2/answer/sources.ts). */
export const bookIdOfSourceKey: Record<string, string> = {
  mushaf: 'mushaf',
  muyassar: 'muyassar',
  saadi: 'saadi',
  katheer: 'katheer',
  book239: 'usul',
  tawhid: 'tawhid',
  hadeethenc: 'hadeethenc',
  riyad: 'riyad',
}

const AQEEDAH: Record<string, string> = { usul: 'usul', shurut: 'shurut', qawaid: 'qawaid-arba', tawhid: 'tawhid' }
/** The book of an «عن المصدر» sheet in «المكتبة»: its entry, or the passage in the book's reader where the app has
 *  one (an aqeedah book's segment, `aqeedah:<book>:NNN`, at /book/<book>/<id>). */
export function bookOfSource(source: string | null | undefined, name?: string, placeId?: string): { id: string; to?: string } | null {
  if (!source) return null
  const seg = placeId?.match(/^aqeedah:([a-z]{1,20}):/)
  if (seg && AQEEDAH[seg[1]]) return { id: AQEEDAH[seg[1]], to: `/book/${seg[1]}/${placeId}` }
  const id = bookIdOfTitle(name) ?? bookIdOfSourceKey[source] ?? null
  return id ? { id } : null
}
