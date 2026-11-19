// The glimpse on a folded card of «يومك» (add-on 0072-add177 §0, Talal 15 November 20:44): the first words of a text
// the card already shows (the ayah, the hadith, or outside Arabic HadeethEnc's translation of the hadith), whole words
// only, never cut inside one, with an ellipsis when words are left out. The text itself is never changed: the glimpse
// is its beginning, letter for letter. Pure (tested in worker/test/daily-short-0072-add177.test.ts).

/** The Arabic marks (tashkeel, the Quran's pause and other signs) and the tatweel take no room. */
const MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g
/** Ideographs, kana and full-width forms take the room of two letters. */
const WIDE = /[ᄀ-ᅟ⺀-〾ぁ-㏿㐀-䶿一-鿿ꥠ-꥿가-힣豈-﫿︰-﹏＀-｠￠-￦]/g
const WIDE_START = /^[\s\p{P}]*[\u2E80-\u303E\u3041-\u33FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF00-\uFF60]/u
export const visibleLength = (s: string) => {
  const t = s.replace(MARKS, '')
  return t.length + (t.match(WIDE)?.length ?? 0)
}

export const ELLIPSIS = '…'

/** The first whole words of `text` within `max` visible letters (one word at least, however long), and «…» when
 *  words are left out; a last token of marks alone (a pause sign of the Quran) or of punctuation is left out before
 *  the «…». Whitespace inside is kept as it is between the words taken. */
export function glimpse(text: string, max = 26): string {
  const t = text.trim()
  if (!t) return ''
  // Chinese and Japanese are written without spaces, each character its own unit: cut after a clause mark within the
  // room when there is one, else after the last whole character that fits
  if (WIDE_START.test(t) && !/\s/.test(t.slice(0, max))) {
    if (visibleLength(t) <= max) return t
    let end = 0
    let clause = 0
    for (const ch of t) {
      if (visibleLength(t.slice(0, end + ch.length)) > max) break
      end += ch.length
      if (/[，、。；：,]/.test(ch)) clause = end
    }
    return `${t.slice(0, clause || end).replace(/[，、。；：,（(「『“《·\s]+$/u, '')}${ELLIPSIS}`
  }
  const words = t.split(/(\s+)/)
  let out = ''
  for (let k = 0; k < words.length; k += 2) {
    const next = out + (k ? words[k - 1] : '') + words[k]
    if (k && visibleLength(next) > max) {
      // the words taken, less any last token that is marks or punctuation alone
      const kept = out.split(/(\s+)/)
      while (kept.length > 1 && !/[\p{L}\p{N}]/u.test(kept[kept.length - 1].replace(MARKS, ''))) kept.splice(-2, 2)
      return `${kept.join('').replace(/[\s،,.:;؛]+$/u, '')}${ELLIPSIS}`
    }
    out = next
  }
  return out
}

/** The glimpse's room beside a title on the one line of a folded card (390 px and 375 px at the default text size):
 *  about thirty letters for the two together, the title's own counted a little wider (the interface face, bold). */
export const glimpseRoom = (title: string) => Math.max(8, 30 - Math.round(visibleLength(title) * 1.1))
