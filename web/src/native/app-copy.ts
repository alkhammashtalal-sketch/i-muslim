// A file of web/public as the phone apps carry it, two kinds of them shorter and nothing lost.
//
// The published file of a reviewed translation of al-Muyassar
// (explain/<lang>/<S>_<A>.json, src/quran/reviewed.ts) holds its words twice: `text`, and the `sentences` it is made of,
// with a space between them. The apps carry them once: their build leaves `text` out wherever it is the sentences joined, to
// the letter (vite.config.ts; about 10.6 MB of the app's folder), and the app puts it back as it reads its own copy
// (./boot.ts). What the web reads and what the Worker answers with stay whole.
//
// A reciter's timing of a sura (recitation/<read>/<S>.json, src/quran/recitation.ts) says of every ayah its number, where it begins and
// where it ends: [[1,4900,7540],[2,7540,10720],…]. The numbers run from 1, and an ayah nearly always begins where the one before it
// ended, so the apps carry how long each lasts: [[4900,2640],3180,…], a pair (the silence before it, its length) where it does not. The
// reader counts them out again (ayatOf); some 8 MB of the app's folder.
const REVIEWED_FILE = /^explain\/[a-z]{2}\/\d{1,3}_\d{1,3}\.json$/
type ReviewedFile = { text?: unknown; sentences?: unknown }
const joined = ({ sentences: s }: ReviewedFile) => (Array.isArray(s) && s.length > 0 && s.every((x) => typeof x === 'string') ? s.join(' ') : null)

const TIMING_FILE = /^recitation\/\d+\/\d{1,3}\.json$/
export type AyahTime = [aya: number, from: number, to: number]
type Short = number | [before: number, lasts: number]

function shortOf(ayat: unknown): Short[] | null {
  if (!Array.isArray(ayat) || !ayat.every((a, i) => Array.isArray(a) && a.length === 3 && a.every(Number.isInteger) && a[0] === i + 1)) return null
  let end = 0
  return (ayat as AyahTime[]).map(([, from, to]) => {
    const before = from - end
    end = to
    return before ? [before, to - from] : to - from
  })
}

/** A sura's ayat as published ([aya, from, to] in ms), whether the timing came whole (the web, Quran Foundation's) or as the app carries it. */
export function ayatOf(ayat: (AyahTime | Short)[]): AyahTime[] {
  let end = 0
  return ayat.map((a, i) => {
    if (typeof a !== 'number' && a.length === 3) return a
    const [before, lasts] = typeof a === 'number' ? [0, a] : a
    const from = end + before
    end = from + lasts
    return [i + 1, from, end]
  })
}

/** The file as the app's folder has it: itself, but for a reviewed translation whose text its sentences give, and a sura's timing,
 *  each only where the whole file comes back from it to the letter. */
export function appCopyOf(rel: string, file: string): string {
  if (TIMING_FILE.test(rel)) {
    const o = JSON.parse(file) as { ayat?: unknown }
    const ayat = shortOf(o.ayat)
    return ayat && JSON.stringify({ ...o, ayat: ayatOf(ayat) }) === file ? JSON.stringify({ ...o, ayat }) : file
  }
  if (!REVIEWED_FILE.test(rel)) return file
  const { text, ...rest } = JSON.parse(file) as ReviewedFile
  return typeof text === 'string' && text === joined(rest) ? JSON.stringify(rest) : file
}

/** The file again, from the app's copy of it: what the server would have answered. */
export function fromAppCopy(rel: string, copy: string): string {
  if (!REVIEWED_FILE.test(rel)) return copy
  const o = JSON.parse(copy) as ReviewedFile
  const text = o.text === undefined ? joined(o) : null
  return text === null ? copy : JSON.stringify({ ...o, text })
}
