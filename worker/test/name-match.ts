// «A text under a title names its subject» (add-ons 0072-add79 §2, 0072-add80 §3; CLAUDE.md §8): the one matcher the
// tests use to ask whether a text names a word (a Name of Allah, an occasion, a reminder's topic). Test-side only;
// never applied to a displayed text.
// The script is unified first (worker/src/lib/normalize.ts normalizeArabic: tashkeel and the Mushaf's marks removed,
// the dagger alef with them, alef forms and ya and ta marbuta unified), then the hamza seats (ؤ ئ → ء, so رءوف and
// رؤوف meet), and «صلى الله عليه وسلم» is dropped, whose «وسلم» would otherwise read as «السلام». Words are compared
// with their medial alefs dropped, so the Mushaf's omitted alef meets the full spelling (ٱلۡعَٰلِم / العالم,
// ٱلۡمُتَعَالِ / المتعال), after one conjunction (و ف), one preposition (ب ل ك), the article and one attached
// pronoun or a sound plural ending are taken off the text's word (يا حيّ، وليّي، مولانا، الوارثين).
import { normalizeArabic } from '../src/lib/normalize'

/** The unified script of a text: normalizeArabic, hamza seats as ء, letters and spaces only, no salutation formula. */
export function unify(s: string): string {
  return normalizeArabic(s)
    .replace(/[ؤئ]/g, 'ء')
    .replace(/[^ء-ي\s]/g, ' ')
    .replace(/صلي الله عليه وسلم/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const skeleton = (w: string) => w.slice(0, 1) + w.slice(1).replace(/ا/g, '')
const SUFFIXES = ['', 'ي', 'نا', 'ك', 'ه', 'ها', 'هم', 'كم', 'ا']

/** The cores a word of a text may be read as, each as a skeleton. */
function cores(token: string): Set<string> {
  const out = new Set<string>()
  for (const c of ['', 'و', 'ف']) {
    if (!token.startsWith(c)) continue
    const t1 = token.slice(c.length)
    for (const p of ['', 'ب', 'ل', 'ك']) {
      if (!t1.startsWith(p)) continue
      const t2 = t1.slice(p.length)
      for (const a of ['', 'ال', 'ل']) {
        if (!t2.startsWith(a) || (a === 'ل' && p !== 'ل')) continue
        const t3 = t2.slice(a.length)
        for (const s of SUFFIXES) {
          if (!t3.endsWith(s)) continue
          const t4 = s ? t3.slice(0, -s.length) : t3
          if (t4.length >= 2) out.add(skeleton(t4))
        }
        for (const s of ['ون', 'ين']) if (t3.endsWith(s) && t3.length - 2 >= 3) out.add(skeleton(t3.slice(0, -2)))
      }
    }
  }
  return out
}

/** The text's words that name `word` (one word: a name without its article, or with it; الله and الإله apart). */
export function wordsNaming(text: string, word: string): string[] {
  const tokens = unify(text).split(' ').filter(Boolean)
  const w = unify(word)
  if (w === 'الله') {
    // الله، لله، بالله، والله، تالله، اللهم: the word itself, never «له» after its article is taken off.
    return tokens.filter((t) => {
      const u = t.replace(/ا/g, '').replace(/^[وف]/, '').replace(/^[بت](?=لله)/, '')
      return u === 'لله' || u === 'للهم'
    })
  }
  if (w === 'الاله') {
    const forms = new Set(['اله', 'الهي', 'الهنا', 'الهك', 'الهه', 'الهكم'])
    return tokens.filter((t) => forms.has(t) || (/^[وف]/.test(t) && forms.has(t.slice(1))))
  }
  const bare = w.startsWith('ال') ? w.slice(2) : w
  const want = new Set([skeleton(bare)])
  // الأعلى، المولى: the alef maqsura becomes a long alef before a pronoun (مولانا).
  if (/ى$/.test(word.trim())) want.add(skeleton(bare.slice(0, -1)))
  return tokens.filter((t) => [...cores(t)].some((c) => want.has(c)))
}

/** Whether `text` names `name`; a name of two parts (القابض الباسط، المقدم المؤخر) both. */
export function namesIt(text: string, name: string): boolean {
  return name
    .trim()
    .split(/\s+/)
    .every((part) => wordsNaming(text, part).length > 0)
}
