// shared/meaning-exclusions.json for the Node scripts (decisions-1.3 #202 (ب)): the same rule as
// shared/meaning-exclusions.ts meaningExcluded, which the Worker and the app use (that file imports the JSON, which
// Node's type stripping does not take, so the scripts read it here).
import fs from 'node:fs'
import path from 'node:path'

const FILE = path.resolve(import.meta.dirname, '../../shared/meaning-exclusions.json')
export const MEANING_EXCLUSIONS = JSON.parse(fs.readFileSync(FILE, 'utf8')).entries
const byAyah = new Map(MEANING_EXCLUSIONS.flatMap((e) => e.ayat.map((a) => [`${e.lang}|${e.sura}:${a}`, e.source_key])))

/** Whether a meanings row ({ lang, sura, aya, source_key }) is hidden: the entry's ayah, from its QuranEnc key. */
export function meaningExcluded(r) {
  const key = byAyah.get(`${r.lang}|${r.sura}:${r.aya}`)
  return key !== undefined && (r.source_key == null || r.source_key === key)
}
