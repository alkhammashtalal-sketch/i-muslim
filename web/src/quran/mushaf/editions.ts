import { useSyncExternalStore } from 'react'
import { loadPrefs, savePrefs } from '../prefs'
import { INDOPAK_ON } from './indopak-flag'
import type { MushafStrings } from './strings'

// The prints of the Madinah mushaf (add-on 0072-add129 §1), each in its own page fonts from Quran Foundation, which
// carry the King Fahd Complex's glyphs (web/public/qcf/<font>/, scripts/qf/mushaf-assets.mjs): 1439 AH (QCF V4, the
// colour font with the tajweed palettes), 1422 AH (QCF V2) and 1405 AH (QCF V1). The year names follow the add-on and
// «وحي»; QUL names V2 «1421H print» and V4 «1441H print» (an open question for Talal, relay …/reader-build/README).
// The riwayat stay the Complex's own Unicode text and fonts (uthmani.ts), with no pages: «نص المصحف بلا صفحات».

export type EditionKey = 'v4' | 'v2' | 'v1'
/** What the reader shows in «صفحة»: a print's pages, the Indo-Pak mushaf's pages (indopak.ts, add147 §4), or the
 *  Complex's text without pages (SuraView, as before). */
export type ReaderEdition = EditionKey | 'indopak' | 'text'
export type Edition = {
  key: EditionKey
  /** The folder of its page fonts under /qcf/. */
  font: EditionKey
  /** Whose glyph codes its fonts take: V4's colour fonts take V2's codes (QF Mushaf 19; checked by the design on
   *  pages 1, 2 and 50, and by pages.ts on every page against the Complex's text). */
  codes: 'v1' | 'v2'
  name: (s: MushafStrings) => string
  /** The sura header: the Complex's own (its program's frame and QCF4_QBSML name, the 1439 print), or the sura's name
   *  in QF's surah-name font with no frame (no header of these prints is in the Complex's published files: add132 §1). */
  header: 'nashr' | 'name'
  tajweed: boolean
  /** «عن المصحف»: the Complex's «هذا المصحف الكريم» pages of this print (web/public/mushaf/about/<key>-<n>.jpg). */
  about: string | null
}

export const EDITIONS: Edition[] = [
  { key: 'v4', font: 'v4', codes: 'v2', name: (s) => s.print1439, header: 'nashr', tajweed: true, about: 'hafs' },
  { key: 'v2', font: 'v2', codes: 'v2', name: (s) => s.print1422, header: 'name', tajweed: false, about: null },
  { key: 'v1', font: 'v1', codes: 'v1', name: (s) => s.print1405, header: 'name', tajweed: false, about: null },
]
export const edition = (k: EditionKey) => EDITIONS.find((e) => e.key === k)!
export const isEditionKey = (v: unknown): v is EditionKey => EDITIONS.some((e) => e.key === v)

/** Tajweed in the 1439 print: off (its plain palette), Dar al-Maarifa (the font's own colours), or simplified. */
export type TajweedMode = 'off' | 'marifa' | 'simple'
/** The paper behind the page (add129: «ألوان خلفية متعددة»). Night follows the app's dark theme too. */
export type Paper = 'white' | 'cream' | 'sepia' | 'night'
export const PAPERS: Paper[] = ['white', 'cream', 'sepia', 'night']

/** `qcfText`: «نص المصحف بلا صفحات» drawn in the 1422 print's QCF V2 glyphs where they match the Complex letter for
 *  letter (add71's view, approved by Talal 5 Nov 2026 as an additional choice, off by default: the Complex's own text
 *  in its font stays the default). */
type Store = { edition: ReaderEdition; tajweed: TajweedMode; paper: Paper; qcfText: boolean }
/** The saved choice of the reader's edition: «نص المصحف بلا صفحات» unless it is a print, or the Indo-Pak mushaf in a
 *  build that offers it (indopak-flag.ts): a choice of it saved where the switch was on reads as the text view here. */
export const savedEdition = (v: unknown, indopakOn: boolean = INDOPAK_ON): ReaderEdition =>
  isEditionKey(v) || v === 'text' || (v === 'indopak' && indopakOn) ? (v as ReaderEdition) : 'text'
const clean = (p: Record<string, unknown>): Store => ({
  qcfText: p.qcfText === true,
  // «نص المصحف بلا صفحات» until a print is downloaded and chosen (Talal, 5 Nov 2026: the prints are optional downloads
  // and the basic reader is there at once).
  edition: savedEdition(p.edition),
  tajweed: p.tajweedMode === 'marifa' || p.tajweedMode === 'simple' ? p.tajweedMode : 'off',
  paper: PAPERS.includes(p.paper as Paper) ? (p.paper as Paper) : 'cream',
})
let store: Store = clean(loadPrefs() as Record<string, unknown>)
const listeners = new Set<() => void>()
const emit = () => {
  for (const f of listeners) f()
}

export function setEdition(e: ReaderEdition) {
  store = { ...store, edition: e }
  savePrefs({ edition: e })
  emit()
}
export function setTajweedMode(m: TajweedMode) {
  store = { ...store, tajweed: m }
  savePrefs({ tajweedMode: m })
  emit()
}
export function setQcfText(on: boolean) {
  store = { ...store, qcfText: on }
  savePrefs({ qcfText: on })
  emit()
}
export function setPaper(p: Paper) {
  store = { ...store, paper: p }
  savePrefs({ paper: p })
  emit()
}
export const getMushafPrefs = () => store
/** For tests: read the stored preferences again. */
export const reloadMushafPrefs = () => {
  store = clean(loadPrefs() as Record<string, unknown>)
  emit()
}
export function useMushafPrefs(): Store {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
    () => store,
    () => store,
  )
}

/**
 * The 1439 print's colour font palettes, as its CPAL table has them (read from the font, 4 Nov): 0 tajweed on light
 * paper (the font's own «Dar al-Maarifa» colours), 1 tajweed on dark, 2 tajweed on sepia; 3, 4 and 5 the same three
 * without tajweed (the text in one ink, the ayah marks as printed). The simplified colouring keeps the tajweed palette
 * and overrides its colour entries by group (entries 1, 2, 15 silent letters; 3, 4, 5, 9 madd; 6 ghunnah; 7, 8
 * qalqalah and tafkhim), each at contrast ≥ 4.5 on its paper. CSS `font-palette` only: the font is never changed.
 */
export function v4Palette(mode: TajweedMode, paper: Paper): { base: number; override?: string } {
  const shade = paper === 'night' ? 1 : paper === 'sepia' ? 2 : 0
  // Entry 14 draws only frames around a word's last vowel where a pause mark stands (3,076 layers on 574 pages, every
  // one a rectangle or an outline around the vowel; fontTools, 5 Nov). The plain print has none (standard39-2.pdf p.10,
  // «ٱلنَّارِۖ» 2:39), so in the plain palette they are not drawn (add145). The tajweed palettes keep the font's own colours.
  if (mode === 'off') return { base: 3 + shade, override: '14 transparent' }
  if (mode === 'marifa') return { base: shade }
  const g = paper === 'night' ? SIMPLE_NIGHT : SIMPLE_KEY.map((k) => k.color)
  return { base: shade, override: `1 ${g[3]}, 2 ${g[3]}, 15 ${g[3]}, 3 ${g[0]}, 4 ${g[0]}, 5 ${g[0]}, 9 ${g[0]}, 6 ${g[1]}, 7 ${g[2]}, 8 ${g[2]}` }
}
/** The four groups of the simplified key, each with its colour (contrast on the cream paper 6.6, 6.1, 6.5, 6.4; ≥ 4.5 on
 *  white and ivory too: worker/test/reader-build-0072.test.ts). */
export const SIMPLE_KEY = [
  { color: '#ad1128', ar: 'المدود كلها', en: 'All the madd (prolongations)' },
  { color: '#1d6a22', ar: 'الغنّة والإخفاء', en: 'Ghunnah and ikhfa’' },
  { color: '#0b58a6', ar: 'القلقلة والتفخيم', en: 'Qalqalah and tafkhim' },
  { color: '#5c5852', ar: 'ما لا يُلفظ', en: 'Letters not pronounced' },
] as const
/** The same four groups on the night paper (#16130f): 9.2, 10.6, 10.3, 8.2. */
export const SIMPLE_NIGHT = ['#ff9b9b', '#86d690', '#93c5ff', '#b3aca2'] as const
/** The Dar al-Maarifa key's rule names are not drawn: which colour entry of the font is which rule is not written in
 *  any file we have (the font has colours, not names), and a guessed name would teach a wrong rule. The colours show as
 *  they are, and the named key waits for the print's own key page (an open question in the reader-build README). */
/** Palette 0 of the 1439 font, by entry (CPAL, read 4 Nov), for the key's dots. */
export const V4_LIGHT = ['#000000', '#a5a5a5', '#a3a5a5', '#b50000', '#ff7b00', '#ce9e00', '#09b000', '#3f48e6', '#2fadff', '#f40000', '#2ca4ab', '#ff0080', '#d8e9d8', '#000000', '#040000', '#9fa5a5'] as const
