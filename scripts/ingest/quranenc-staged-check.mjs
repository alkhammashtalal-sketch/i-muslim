// The checks a staged QuranEnc translation passes before it replaces the version next holds (add-on 0072-add160 §أ1;
// scripts/index/meaning-updates.mjs --staged): the files are the MANIFEST's (sha256), 6,236 ayat, exactly today's
// (sura, aya) pairs, no empty text (as quranenc-build.mjs checks a translation), every footnote mark [n] with its
// footnote and the reverse, and no ayah's text or footnote in English in a language that is not English (Somali
// 1.0.27 has its 1:1 in English: final-1.2 decision 7).
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

// English function words: an ayah where they are many reads as English (the heuristic that finds Somali 1.0.27's 1:1).
const EN_WORDS = new Set('the and of who which is are they them you your have has will with from for that this be not was were their there what when'.split(' '))
export function readsEnglish(text) {
  const w = String(text ?? '').toLowerCase().match(/[a-z']+/g) ?? []
  const n = w.filter((x) => EN_WORDS.has(x)).length
  return n >= 2 && n / w.length > 0.12
}
const marks = (t) => [...new Set([...String(t ?? '').matchAll(/\[(\d+)\]/g)].map((m) => m[1]))].sort().join(',')
/** The reasons a staged translation is not taken, empty when it passes. */
export function stagedProblems(lang, before, after, files, dir) {
  const why = []
  for (const [f, sha] of Object.entries(files ?? {})) {
    const got = crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex')
    if (got !== sha) why.push(`${f}: sha256 is not the MANIFEST's`)
  }
  if (Object.keys(files ?? {}).length !== 114) why.push(`${Object.keys(files ?? {}).length} files in the MANIFEST, not 114`)
  if (after.size !== 6236) why.push(`${after.size} ayat, not 6,236`)
  for (const k of before.keys()) if (!after.has(k)) why.push(`${k}: missing`)
  for (const [k, a] of after) {
    if (!before.has(k)) why.push(`${k}: not an ayah of today's`)
    if (!String(a.translation ?? '').trim()) why.push(`${k}: empty text`)
    if (marks(a.translation) !== marks(a.footnotes)) why.push(`${k}: footnote marks [${marks(a.translation)}] in the text, [${marks(a.footnotes)}] in the footnotes`)
    if (lang !== 'en' && readsEnglish(a.translation)) why.push(`${k}: the text is in English: «${String(a.translation).slice(0, 90)}»`)
    if (lang !== 'en' && readsEnglish(a.footnotes)) why.push(`${k}: the footnote is in English: «${String(a.footnotes).slice(0, 90)}»`)
  }
  return why
}
