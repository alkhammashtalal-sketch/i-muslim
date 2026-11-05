// Search by root (add-on 0072-add144 §2, Talal 5 November): an extra choice beside search by word, which stays as it
// was. The roots are a word → root mapping only, from the Quranic Arabic Corpus (University of Leeds, 0.4) compared
// word by word with QUL's morphology (built on the corpus, with corrections); a word whose root the two give
// differently is listed under both roots and says so. No root is ever ours. The ayah shown is the King Fahd Complex's
// Hafs text as it is (uthmani.ts), never the corpus's text: the mapping names our words by their place (sura, ayah,
// word) in that text, and is used only with the text it was mapped on (`text`, the Hafs file's hash).
// The data is built before a build by scripts/ingest/roots-build.mjs into public/roots/roots.json (outside git,
// CLAUDE.md §7), kept for offline by the service worker (and inside the native apps' bundle). Without it the
// «الجذر» choice says it waits for its data, as before. No imports: the build script loads this file with node.

export type RootsData = {
  v: 1
  /** The Hafs text's hash (public/uthmani/index.json `v`) the places were mapped on. */
  text: string
  /** The sources: ['qul'] from QUL alone (add-on 0072-add147 §2), or ['qac-0.4', 'qul'], the corpus compared with QUL. */
  sources: string[]
  /** Root (its letters, no spaces, hamza as alif: rootKey) → the places of its words, encoded (encodePlaces). */
  roots: Record<string, string>
  /** A word the two sources root differently: "s:a:w" → [the corpus's root, QUL's root] (null where one gives none). */
  two?: Record<string, [string | null, string | null]>
  /** The sources' credit (QUL's; with the corpus, its file's copyright notice and terms word for word, which its terms
   *  ask for in any derived work). In the data only. */
  notice?: string
  /** The ayat ("s:a") with a word no source's word could be matched to (the words split differently), so it has no
   *  root here; the root tab names them. */
  gaps?: string[]
}

/** A root's letters as the search compares them: no marks or spaces; every hamza and its seat as alif, the way both
 *  sources write a hamza radical («ق ر ا», «ا م ن»); alif maqsura as ya. */
export function rootKey(s: string): string {
  return s
    .normalize('NFC')
    .replace(/[\p{M}ـ]/gu, '')
    .replace(/[أإآٱءؤئٲٳ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}]/gu, '')
}
/** A root as shown: its letters apart («ر ح م»). */
export const rootLabel = (key: string) => [...key].join(' ')

/** A word's place: its ayah's order in the mushaf (0 = al-Fatiha 1) and its number in the ayah (1-based, at most 255). */
export const placeOf = (ayah: number, word: number) => ayah * 256 + word
export const ayahOfPlace = (p: number) => p >> 8
export const wordOfPlace = (p: number) => p & 255

/** Places, sorted, as gaps in base 36 joined by commas (the shipped file stays small). */
export function encodePlaces(places: number[]): string {
  const s = [...new Set(places)].sort((a, b) => a - b)
  let prev = 0
  return s
    .map((p) => {
      const d = p - prev
      prev = p
      return d.toString(36)
    })
    .join(',')
}
export function decodePlaces(s: string): number[] {
  if (!s) return []
  let p = 0
  return s.split(',').map((d) => (p += parseInt(d, 36)))
}

/** The ayat of a mushaf in order: [sura, aya] by the order placeOf uses. */
export function ayahOrder(data: { suras: { sura: number; ayat: { aya: number }[] }[] }): [number, number][] {
  const out: [number, number][] = []
  for (const s of data.suras) for (const a of s.ayat) out.push([s.sura, a.aya])
  return out
}

/** A source's words matched to ours, in one ayah: our word number (1-based) → theirs (1-based). With the same count,
 *  word for word (`unequal` lists the places whose letters differ, to be reported). With another count nothing is
 *  forced: only a run of words with the same letters in the same order is matched (the longest common run, word by
 *  word), and the rest is left unmatched and reported. `key` is how two words are compared (letters.ts). */
export function matchWords(ours: string[], theirs: string[], key: (w: string) => string): { map: Map<number, number>; sameCount: boolean; unequal: number[]; unmatched: number[] } {
  const map = new Map<number, number>()
  const unequal: number[] = []
  if (ours.length === theirs.length) {
    ours.forEach((w, i) => {
      map.set(i + 1, i + 1)
      if (key(w) !== key(theirs[i])) unequal.push(i + 1)
    })
    return { map, sameCount: true, unequal, unmatched: [] }
  }
  const a = ours.map(key)
  const b = theirs.map(key)
  const L = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  for (let i = 0, j = 0; i < a.length && j < b.length; )
    if (a[i] === b[j]) map.set(++i, ++j)
    else if (L[i + 1][j] >= L[i][j + 1]) i++
    else j++
  const unmatched = ours.map((_, i) => i + 1).filter((n) => !map.has(n))
  return { map, sameCount: false, unequal, unmatched }
}

let pending: Promise<RootsData> | null = null
/** The roots file (fetched once a session; the service worker keeps it for offline and renews it when online). Only
 *  JSON is taken: the Worker answers a missing file with the app's page. Rejects when it is not here, or was mapped on
 *  another Hafs text than `text`. */
export function loadRoots(text: string): Promise<RootsData> {
  pending ??= fetch('/roots/roots.json').then(async (r) => {
    if (!r.ok || !/json/.test(r.headers.get('content-type') ?? '')) throw new Error('roots: not here')
    const d = (await r.json()) as RootsData
    if (d.v !== 1 || d.text !== text) throw new Error('roots: mapped on another text')
    return d
  })
  pending.catch(() => (pending = null))
  return pending
}
