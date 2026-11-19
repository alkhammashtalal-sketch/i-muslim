// The ids the app asks the any-language layer's explanations by (worker/src/anylang/rich.ts; scripts/anylang/rich-build.mjs
// writes the same ones): never a text, so the Worker reads its own Arabic. Small and free of imports, for the lessons'
// plain scripts too (../lessons/views.js, the lessons' rulingQuote).

/** FNV-1a, 32 bits, over the UTF-16 code units, as 8 hex digits (the Worker's and the build's: the same). */
export function fnv(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}
/** A scholar's excerpt in a lesson: Ibn Baz's fatwa or Ibn Uthaymeen's lesson, by its place in its page. */
export const excerptId = (r: { src?: string; id: string | number; start: number; end: number }) => `${r.src === 'binothaimeen' ? 'binothaimeen' : 'binbaz'}:${r.id}:${r.start}-${r.end}`
/** A view of a «فيها أكثر من قول» box (data/disputed-views.json), by its box's Arabic topic and its place. */
export const viewId = (key: string, i: number, field: 'ruling' | 'quote') => `view:${fnv(key)}:${i}:${field}`
