// «الحديث القدسي لليوم» (add-on 0072-add225 §1, decision 251(أ)): what the card shows of a stored row, made from it by
// rule, never written by a model.
//   takhrijSaid  the takhrij in words by the key (./qudsi-takhrij.ts): «(خ، م)» → «متفق عليه», «(خ)» → «رواه
//                البخاري»; a takhrij the key does not hold is NOT shown: the abbreviation codes never reach the card
//                (add-on 0072-add240 §2), the data keeps them; the result is '' then.
//   qudsiTakhrij what the card shows as takhrij (add240 §2): HadeethEnc's own attribution of the same hadith where the
//                review matched one, else the key's words, else '' (narrator and grade alone). No book name is written
//                from memory.
//   narratorLine the opening of the hadith up to its narrator («عَنْ أَبِي هُرَيْرَةَ رضي الله عنه»): the text's own
//                words, up to the first word that begins the report («قال», «أن», «يقول», «عن النبي» …), a stray «(»
//                (where the book's honorific stood, add-on 0072-add224), or after the honorific written out; the dashes
//                around that honorific and a trailing comma or colon left out. Null where none is found in the first
//                twelve words.
import { TAKHRIJ_KEY as key } from './qudsi-takhrij'

const symbolsOf = (takhrij: string): string[] | null => {
  const m = takhrij.trim().match(/^\(([^()]+)\)$/)
  return m ? m[1].split(/[,،]/).map((s) => s.trim()).filter(Boolean) : null
}

export function takhrijSaid(takhrij: string): string {
  const syms = symbolsOf(takhrij)
  if (!syms) return takhrij
  const set = new Set(syms)
  const hit = key.said.find((e) => e.symbols.length === set.size && e.symbols.every((s) => set.has(s)))
  return hit ? hit.words : ''
}

/** The takhrij shown for a hadith (add240 §2): HadeethEnc's attribution (a fixed source, matched by text) first, then
 *  Talal's two examples by the key, else ''. Never the symbols. */
export function qudsiTakhrij(takhrij: string, heAttribution?: string | null): string {
  return heAttribution?.trim() || takhrijSaid(takhrij)
}

const DIAC = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g
const bare = (w: string) =>
  w
    .replace(DIAC, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/[^ء-ي]/g, '')
/** The words that begin the report (bare: no marks, hamza forms as «ا»), with «و» or «ف» before them. */
const OPENS = /^[وف]?(?:قال|قالت|قالا|قالوا|ان|انه|انها|انهما|انهم|يقول|يحدث|حدث|حدثه|سمع|سمعت|رفعه|يرفعه|رفعه|مرفوعا|يقول)$/
const ABOUT = /^(?:النبي|رسول|الرسول)$/

export function narratorLine(text: string): string | null {
  const words = text
    .split('\n')[0]
    .replace(/-(?=[^\s-])(?<=[\u0621-\u0652]-)/g, '- ')
    .split(/\s+/)
    .filter(Boolean)
  const out: string[] = []
  let honorific = false
  let ended = false
  for (let k = 0; k < Math.min(words.length, 12) && !ended; k++) {
    const w = words[k]
    const b = bare(w)
    if (w.startsWith('(')) ended = true
    else if (!honorific && k > 0 && OPENS.test(b)) ended = true
    else if (!honorific && b === 'عن' && ABOUT.test(bare(words[k + 1] ?? ''))) ended = true
    else {
      if (/^رض[يى]$/.test(b)) honorific = true
      out.push(w)
      ended = (honorific && /^عن(?:ه|ها|هما|هم)$/.test(b)) || /[،,:]$/.test(w)
    }
  }
  // no end within the first twelve words (or the text ended first): no narrator line
  if (!ended || !out.length) return null
  const line = out
    .join(' ')
    .replace(/(^|\s)-(?=\S)/g, '$1')
    .replace(/-$/, '')
    .replace(/[،,:]$/, '')
    .trim()
  return line || null
}
