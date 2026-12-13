// RND-07 (relay/w1/rnd/TASKS.md): a fingerprint for each of the 6,236 ayat of our Uthmanic text, the King Fahd Complex's
// Hafs 3.0 Word file (source أ٢, scripts/ingest/qurancomplex-uthmani.mjs), so a later build can tell that not one ayah
// changed, and a second, independent text (Tanzil, test-only) can be compared ayah by ayah
// (worker/test/quran-fingerprints-rnd07.test.ts).
//
//   node scripts/ingest/hafs-fingerprints.mjs        writes data/hafs-fingerprints.json from data/raw/qurancomplex
//
// The fingerprint: SHA-256 over the UTF-8 bytes of the ayah's text in Unicode NFC. The text: the ayah's words exactly
// as in the Complex's file (qurancomplex-uthmani.mjs `build`), joined by one U+0020, after «۞ » (U+06DE U+0020) when
// the ayah opens a quarter (`hizb`), as the file has it. The output holds only the hashes: no Quranic text is committed
// (CLAUDE.md §7). Nothing in the text is changed: NFC is applied to a copy, for the hash only.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, MUSHAFS, RAW } from './qurancomplex-uthmani.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const OUT = path.join(ROOT, 'data/hafs-fingerprints.json')
export const HAFS = MUSHAFS.find((m) => m.key === 'hafs')

/** An ayah's text as the Complex's file has it: «۞ » for a quarter's start, then its words joined by one space. */
export const ayahText = (a) => (a.hizb ? '۞ ' : '') + a.words.join(' ')
/** The fingerprint of a text: SHA-256 of its NFC form, UTF-8, hex. */
export const fingerprint = (text) => crypto.createHash('sha256').update(Buffer.from(text.normalize('NFC'), 'utf8')).digest('hex')
export const fileSha = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')

/** The fixture's body from a built mushaf file (qurancomplex-uthmani.mjs `build(HAFS)`). */
export function fingerprints(mushaf) {
  return mushaf.suras.flatMap((s) => s.ayat.map((a) => `${s.sura}:${a.aya} ${fingerprint(ayahText(a))}`))
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const zip = path.join(RAW, HAFS.zip)
  if (!fs.existsSync(zip)) throw new Error(`${zip} not found (data/raw is outside git)`)
  const ayat = fingerprints(build(HAFS))
  if (ayat.length !== 6236) throw new Error(`${ayat.length} ayat`)
  const body = {
    about: 'RND-07: the SHA-256 of each ayah of the King Fahd Complex\'s Hafs 3.0 Word file (source أ٢), in order, «sura:aya hex». The hash is over the UTF-8 bytes of the ayah\'s text in Unicode NFC; the text is its words exactly as in the file joined by one U+0020, after «۞ » (U+06DE U+0020) where the ayah opens a quarter. Hashes only, no text. scripts/ingest/hafs-fingerprints.mjs; checked by worker/test/quran-fingerprints-rnd07.test.ts.',
    algorithm: 'sha256(utf8(NFC(text)))',
    source: { zip: HAFS.zip, zipSha256: fileSha(zip), doc: HAFS.doc, page: HAFS.page, file: HAFS.url },
    count: ayat.length,
    ayat,
  }
  fs.writeFileSync(OUT, JSON.stringify(body, null, 1) + '\n')
  console.log(`hafs-fingerprints: ${ayat.length} ayat → ${path.relative(ROOT, OUT)}`)
}
