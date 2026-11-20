// The rules of «يومك»'s cards drawn from the widget's own pieces (add-on 0072-add220 §3, add223, add225; decision 250):
// what a folded card may show, and the counts. Pure (tested in worker/test/home-wcard-0072-add220.test.ts). Every
// text shown is a piece of the stored text, letter for letter (CLAUDE.md §3 rule 4): these functions only choose
// where it begins and ends, never write or edit a word of it.
import { visibleLength } from '../yourday/glimpse'

/** A folded card's ayah: the whole ayah, or nothing (add-on 0072-add220 §3: «the whole ayah or nothing; never cut»).
 *  `max` is the room of the folded card in visible letters (the marks take none). */
export const AYAH_FOLDED_MAX = 190
export function wholeAyah(text: string | null | undefined, max = AYAH_FOLDED_MAX): string | null {
  const t = text?.trim()
  if (!t) return null
  return visibleLength(t) <= max ? t : null
}

/** The Prophet's words inside a hadith, «…» or «(( … ))», when the text quotes them: the matn as the board shows it
 *  (relay/w1/home-design/tools/build.py HADITH_MATN), with its own quotation marks. Null when the text has none. */
export function matnOf(text: string): string | null {
  const t = text.trim()
  const a = t.indexOf('«')
  if (a >= 0) {
    // the last closing mark that closes the first opening one, nested marks kept
    let depth = 0
    for (let i = a; i < t.length; i++) {
      if (t[i] === '«') depth++
      else if (t[i] === '»' && --depth === 0) return t.slice(a, i + 1)
    }
    return null
  }
  const b = t.indexOf('((')
  if (b >= 0) {
    const e = t.lastIndexOf('))')
    if (e > b) return t.slice(b, e + 2)
  }
  return null
}

const SENTENCE_END = /[.!؟?۔।。]["»”’)\]]*(?=\s|$)/gu
/** The text's first whole sentences within `max` visible letters; the first sentence whole however long it is; the
 *  whole text when it has one sentence. Never a cut inside a sentence (add-on 0072-add220 §3: «the matn as one whole
 *  sentence»). */
export function wholeSentence(text: string, max = 150): string {
  const t = text.trim()
  if (visibleLength(t) <= max) return t
  let end = -1
  for (const m of t.matchAll(SENTENCE_END)) {
    const at = (m.index ?? 0) + m[0].length
    if (end < 0 || visibleLength(t.slice(0, at)) <= max) end = at
    else break
  }
  return end > 0 ? t.slice(0, end).trim() : t
}

/** The folded hadith: its matn when the text quotes it, else the text after its chain, as one whole sentence. */
export const foldedHadith = (body: string, max = 150) => wholeSentence(matnOf(body) ?? body, max)

/** «N من M» with the numbers in the language's digits; null unless 1 ≤ n ≤ m, both from the data (never a number
 *  written here: add-on 0072-add220 §3 «Never hard-code M2»). */
export function countLine(template: string, n: number | null | undefined, m: number | null | undefined, num: (x: number) => string): string | null {
  if (!n || !m || !Number.isFinite(n) || !Number.isFinite(m) || n < 1 || m < n) return null
  return template.replace('{n}', num(n)).replace('{m}', num(m))
}

/** The widget's paging (NameViews.swift NamePaging.next): the next page, back to the first after the last. */
export const nextPage = (page: number, pages: number) => (pages > 0 ? (Math.min(Math.max(0, page), pages - 1) + 1) % pages : 0)

/** The widget's SkyLight states (NameViews.swift SkyLight): the day's sky state, night when there is none. */
export const LIGHTS = ['night', 'fajr', 'morning', 'dhuhr', 'asr', 'maghrib'] as const
export type Light = (typeof LIGHTS)[number]
export const lightOf = (state: string | null | undefined): Light => ((LIGHTS as readonly string[]).includes(state ?? '') ? (state as Light) : 'night')
