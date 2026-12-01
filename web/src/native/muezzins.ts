// The muezzins by name and mosque (decision 425, Talal 1 Dec 15:32: «حطهم كلهم بأسمائهم وصورهم مفرغة … زي ما احنا مسويين
// مع القراء»), as the reciters are named (recitation.ts reciterLabel): Arabic in Arabic and in the languages written in
// Arabic letters (Urdu, Persian, Pashto, Kurdish), and elsewhere the Latin spelling of the «List of Muezzins of the Two
// Holy Mosques» (en.wikipedia.org, read 1 Dec 2026), as the reciters' names fall back to their English one where no
// list of the language exists. No licensed photo of any of them was found on Wikimedia Commons or Flickr (1 Dec 2026),
// so each has the medallion with his initial, the reciters' style without a photo (ReciterAvatar.css); Talal is asked
// for photos. Doha's and Egypt's recordings keep their place's name (adhan-strings.ts places): no name on their pages.
// The recordings and their sources: docs/adhan-sources.md.
import type { Muezzin } from './adhan-prefs'

export type MuezzinInfo = { ar: string; latin: string; mosque: 'makkah' | 'madinah' }
export const MUEZZIN_INFO: Partial<Record<Muezzin, MuezzinInfo>> = {
  daghriri: { ar: 'حمد دغريري', latin: 'Hamd Daghreeree', mosque: 'makkah' },
  khoj: { ar: 'توفيق خوج', latin: 'Towfeeq Khoj', mosque: 'makkah' },
  afifi: { ar: 'أحمد عفيفي', latin: 'Ahmed Afifi', mosque: 'madinah' },
  surayhi: { ar: 'عبدالمجيد السريحي', latin: 'Abdulmajid Al-Suraihi', mosque: 'madinah' },
  hakim: { ar: 'محمد ماجد حكيم', latin: 'Muhammad Majid Hakim', mosque: 'madinah' },
}

/** Languages written in Arabic letters: the name in Arabic, as mp3quran writes the reciters' there. */
const ARABIC_SCRIPT = new Set(['ar', 'ur', 'fa', 'ps', 'ku', 'ckb'])
/** A named muezzin's name in a language; null for Doha and Egypt (named by their place). */
export function muezzinName(z: Muezzin, lang: string): string | null {
  const i = MUEZZIN_INFO[z]
  if (!i) return null
  return ARABIC_SCRIPT.has(lang) ? i.ar : i.latin
}

/** «عن التطبيق» (decision 425): each named muezzin with the pages of his two recordings (docs/adhan-sources.md). */
export const MUEZZIN_CREDITS: { key: Muezzin; mosque: 'makkah' | 'madinah'; pages: string[] }[] = [
  { key: 'daghriri', mosque: 'makkah', pages: ['https://archive.org/details/y-2mate.com-1-1445'] },
  { key: 'khoj', mosque: 'makkah', pages: ['https://archive.org/details/y-2mate.com-2-1445_20230722', 'https://archive.org/details/Adhaan'] },
  { key: 'afifi', mosque: 'madinah', pages: ['https://archive.org/details/y-2mate.com-1-1445_202307', 'https://archive.org/details/y-2mate.com-2-1445_202307'] },
  { key: 'surayhi', mosque: 'madinah', pages: ['https://archive.org/details/BeautifulMadinahAdhanAlAsr15thJan15BySHeikhSurayhi', 'https://archive.org/details/2-14455'] },
  { key: 'hakim', mosque: 'madinah', pages: ['https://archive.org/details/yt5s_io________8__1445_1080p', 'https://archive.org/details/y-2mate.com-1-1445_20230719_2224'] },
]
