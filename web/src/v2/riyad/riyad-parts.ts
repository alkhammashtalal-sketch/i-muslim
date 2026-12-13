// A hadith of «رياض الصالحين» in its parts for the premium design (relay/w1/topics/empty-screens-premium.md B9 item 2):
// the chain before the Prophet's words, his words between the edition's «((» and «))», an-Nawawi's grading and
// attribution after them, and his notes (the paragraphs after the first). A cut only, never a change: the parts joined
// are the text exactly, letter for letter (worker/test/empty-premium-140.test.ts checks every hadith of the book).
// A hadith without the marks is its words alone.

export type RiyadParts = { isnad: string; matn: string; after: string; notes: string[] }

export function riyadParts(text: string): RiyadParts {
  const [first, ...notes] = text.split('\n')
  const a = first.indexOf('((')
  const b = first.lastIndexOf('))')
  if (a < 0 || b < a) return { isnad: '', matn: first, after: '', notes }
  return { isnad: first.slice(0, a), matn: first.slice(a, b + 2), after: first.slice(b + 2), notes }
}

/** The parts joined back: the text as the edition prints it. */
export const riyadJoin = (p: RiyadParts) => [p.isnad + p.matn + p.after, ...p.notes].join('\n')

/** What the premium design draws at /today/riyad/<bab>/<n> (B9 item 2's root cause: the hadith's page drew nothing but
 *  its head until the whole Arabic book, a 1.75 MB chunk of 1,896 hadiths, was fetched, parsed and run; the atlas shot
 *  caught it in that gap): `wait` while the book loads (the page with its banner and a quiet «يُحمَّل…», never empty),
 *  `hadith` once the hadith is there, null for anything else (the chapter, the index, a number not in the book: the
 *  screen as it was). */
export function riyadPremiumView(bab: number | null, n: number | null, ready: boolean, found: boolean): 'wait' | 'hadith' | null {
  if (!bab || !n) return null
  if (!ready) return 'wait'
  return found ? 'hadith' : null
}
