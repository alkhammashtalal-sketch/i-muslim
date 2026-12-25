// A file of web/public as the phone apps carry it. The published file of a reviewed translation of al-Muyassar
// (explain/<lang>/<S>_<A>.json, src/quran/reviewed.ts) holds its words twice: `text`, and the `sentences` it is made of,
// with a space between them. The apps carry them once: their build leaves `text` out wherever it is the sentences joined, to
// the letter (vite.config.ts; about 10.6 MB of the app's folder), and the app puts it back as it reads its own copy
// (./boot.ts). What the web reads and what the Worker answers with stay whole.
const REVIEWED_FILE = /^explain\/[a-z]{2}\/\d{1,3}_\d{1,3}\.json$/
type ReviewedFile = { text?: unknown; sentences?: unknown }
const joined = ({ sentences: s }: ReviewedFile) => (Array.isArray(s) && s.length > 0 && s.every((x) => typeof x === 'string') ? s.join(' ') : null)

/** The file as the app's folder has it: itself, but for a reviewed translation whose text its sentences give. */
export function appCopyOf(rel: string, file: string): string {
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
