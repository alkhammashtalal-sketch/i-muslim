// The any-language layer's checks on a machine translation (add-on 0072-add179; CLAUDE.md §1 method 2), shared by the
// Worker's routes and the model quality test (scripts/anylang/quality-test.mjs): no model here, plain functions.
//   chrf            the character n-gram F-score (chrF, n = 1..6, β = 2, spaces left out, lower case), 0..1: how close a
//                   back-translation is to the English it should mean.
//   placeholders    the {name} slots of the source, every one and no other.
//   checkItem       one translated string: not empty, its placeholders, at least 80% of its letters in the language's
//                   script, no Arabic letters in a language not written in them (the ayah and the hadith are never
//                   machine translated, so none may come back inside a translation), and not the English left as it is.
import { scriptShare } from '../../../shared/world-langs'

const grams = (s: string, n: number): Map<string, number> => {
  const m = new Map<string, number>()
  const chars = [...s]
  for (let i = 0; i + n <= chars.length; i++) {
    const g = chars.slice(i, i + n).join('')
    m.set(g, (m.get(g) ?? 0) + 1)
  }
  return m
}

/** chrF (β = 2, n = 1..6) of a hypothesis against a reference, 0..1; spaces dropped, lower case. */
export function chrf(hyp: string, ref: string, beta = 2, maxN = 6): number {
  const h = hyp.toLowerCase().replace(/\s+/gu, '')
  const r = ref.toLowerCase().replace(/\s+/gu, '')
  if (!h || !r) return 0
  let p = 0
  let rc = 0
  let k = 0
  for (let n = 1; n <= maxN; n++) {
    const hg = grams(h, n)
    const rg = grams(r, n)
    const ht = [...hg.values()].reduce((a, b) => a + b, 0)
    const rt = [...rg.values()].reduce((a, b) => a + b, 0)
    if (!ht || !rt) continue
    let match = 0
    for (const [g, c] of hg) match += Math.min(c, rg.get(g) ?? 0)
    p += match / ht
    rc += match / rt
    k++
  }
  if (!k) return 0
  p /= k
  rc /= k
  if (!p && !rc) return 0
  const b2 = beta * beta
  return ((1 + b2) * p * rc) / (b2 * p + rc)
}

/** The {name} slots of a text, sorted. */
export const placeholders = (s: string): string[] => (s.match(/\{[A-Za-z0-9_]+\}/g) ?? []).slice().sort()
export const samePlaceholders = (src: string, out: string): boolean => placeholders(src).join('|') === placeholders(out).join('|')

/** Every Arabic-script segment of an interface string (a word, or words with only spaces between them: «العلي العظيم»,
 *  «ر ح م», ﷺ, ۩), with its marks. Never given to a model (CLAUDE.md §1, decision 114: words of a narration, of the
 *  Mushaf, a name): each becomes a slot {ARn} and goes back verbatim after the translation (as content.ts withSlots). */
const AR_SEG = /\p{Script=Arabic}[\p{Script=Arabic}\p{M}ـ‌‍]*(?:\s+\p{Script=Arabic}[\p{Script=Arabic}\p{M}ـ‌‍]*)*/gu
export const AR_SLOT = /\{AR(\d+)\}/g
export function maskArabic(s: string): { masked: string; segs: string[] } {
  const segs: string[] = []
  const masked = s.replace(AR_SEG, (m) => {
    segs.push(m)
    return `{AR${segs.length}}`
  })
  return { masked, segs }
}
/** The Arabic put back in its slots, or null when the slots are not each there exactly once (the string is then left
 *  out, and the reader sees the English). */
export function unmaskArabic(out: string, segs: readonly string[]): string | null {
  const seen = new Map<number, number>()
  for (const m of out.matchAll(AR_SLOT)) seen.set(Number(m[1]), (seen.get(Number(m[1])) ?? 0) + 1)
  if (seen.size !== segs.length) return null
  for (let n = 1; n <= segs.length; n++) if (seen.get(n) !== 1) return null
  return out.replace(AR_SLOT, (_, n: string) => segs[Number(n) - 1])
}

const ARABIC = /\p{Script=Arabic}/u

export type ItemProblem = 'empty' | 'placeholders' | 'script' | 'arabic_inside' | 'english_left' | 'too_long'

/** What is wrong with one translated string, or null. `english` is the source's English (the interface) or the
 *  reviewed English beside an Arabic source (the content), for the «left in English» check. */
export function checkItem(out: unknown, opts: { src: string; english?: string; script: string; lang: string }): ItemProblem | null {
  if (typeof out !== 'string' || !out.trim()) return 'empty'
  const t = out.trim()
  if (t.length > Math.max(60, 4 * (opts.english ?? opts.src).length)) return 'too_long'
  if (!samePlaceholders(opts.src, t)) return 'placeholders'
  // the slots and the word «Allah»-like names may stay in Latin; the rest of the letters are the language's own
  const bare = t.replace(/\{[A-Za-z0-9_]+\}/g, ' ')
  if (scriptShare(bare, opts.script) < 0.8) return 'script'
  if (opts.script !== 'Arab' && ARABIC.test(bare)) return 'arabic_inside'
  const en = opts.english
  if (en && opts.lang !== 'en' && opts.script === 'Latn' && en.length > 12 && chrf(t, en) > 0.8) return 'english_left'
  return null
}

/** FNV-1a, 32 bits, over the UTF-16 code units (scripts/anylang/rich-build.mjs fnv: the same). */
export function fnv(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

/** The mean of a list (0 when empty). */
export const mean = (xs: readonly number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)
