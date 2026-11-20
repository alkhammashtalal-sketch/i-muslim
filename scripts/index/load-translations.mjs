// Load the translations of the meanings into D1's ayah_translations, as one SQL file of multi-row INSERT OR REPLACE
// statements: data/processed/meanings.jsonl (QuranEnc and the Ayat archive, scripts/ingest/quranenc-build.mjs; with
// version, footnotes and source_key, migration 0007) when present, else ayah_translations.jsonl (ksu-build.mjs):
//
//   node scripts/index/load-translations.mjs            writes data/processed/ayah_translations.sql
//   cd worker && npx wrangler d1 execute imuslim --remote --file ../data/processed/ayah_translations.sql
//
// 43,652 rows (7 × 6,236), written once; reads by primary key afterwards.
//
// The 28 languages of add-on 0072-add60 §7 alone (data/processed/meanings-add60.jsonl, quranenc-build.mjs), so the 29
// already on the database are not written again (174,608 rows):
//   node scripts/index/load-translations.mjs --add60    writes data/processed/ayah_translations-add60.sql
//
// Russian and Italian alone (add-on 0072-add158 §1.6; data/processed/meanings-add158.jsonl), 12,472 new rows:
//   node scripts/index/load-translations.mjs --add158   writes data/processed/ayah_translations-add158.sql
//
// The seven of add-on 0072-add216 §1 alone (dag, ilp, kbd, ko, lg, luy, yao; data/processed/meanings-add216.jsonl),
// 43,652 new rows:
//   node scripts/index/load-translations.mjs --add216   writes data/processed/ayah_translations-add216.sql
//
// The rows of shared/meaning-exclusions.json (decisions-1.3 #202 (ب): a meaning that belongs to another ayah) are left
// out of the SQL; the .jsonl stays as the source gave it. Rows already on a D1 are not deleted: the Worker does not
// serve them (worker/src/meaning.ts).
import fs from 'node:fs';
import path from 'node:path';
import { meaningExcluded } from './meaning-exclusions.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const ADD60 = process.argv.includes('--add60');
const ADD158 = process.argv.includes('--add158');
const ADD216 = process.argv.includes('--add216');
const PART = ADD60 ? '-add60' : ADD158 ? '-add158' : ADD216 ? '-add216' : '';
const MEANINGS = path.join(ROOT, PART ? `data/processed/meanings${PART}.jsonl` : 'data/processed/meanings.jsonl');
if (PART && !fs.existsSync(MEANINGS)) throw new Error(`data/processed/meanings${PART}.jsonl is missing: run scripts/ingest/quranenc-build.mjs`);
const v7 = fs.existsSync(MEANINGS);
const read = fs.readFileSync(v7 ? MEANINGS : path.join(ROOT, 'data/processed/ayah_translations.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const rows = read.filter((r) => !meaningExcluded(r));
if (rows.length < read.length) console.log(`${read.length - rows.length} rows left out by shared/meaning-exclusions.json`);
const n = (x) => (x == null ? 'NULL' : q(x));
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const out = [];
for (let i = 0; i < rows.length; i += 40) {
  const chunk = rows.slice(i, i + 40);
  out.push(
    v7
      ? `INSERT OR REPLACE INTO ayah_translations (lang, sura, aya, text, translator, version, footnotes, source_key) VALUES\n${chunk.map((r) => `(${q(r.lang)}, ${r.sura}, ${r.aya}, ${q(r.text)}, ${q(r.translator)}, ${n(r.version)}, ${n(r.footnotes)}, ${n(r.source_key)})`).join(',\n')};`
      : `INSERT OR REPLACE INTO ayah_translations (lang, sura, aya, text, translator) VALUES\n${chunk.map((r) => `(${q(r.lang)}, ${r.sura}, ${r.aya}, ${q(r.text)}, ${q(r.translator)})`).join(',\n')};`,
  );
}
const FILES = { '': 'data/processed/ayah_translations.sql', '-add60': 'data/processed/ayah_translations-add60.sql', '-add158': 'data/processed/ayah_translations-add158.sql', '-add216': 'data/processed/ayah_translations-add216.sql' };
const file = path.join(ROOT, FILES[PART]);
fs.writeFileSync(file, out.join('\n') + '\n');
const byLang = {};
for (const r of rows) byLang[r.lang] = (byLang[r.lang] ?? 0) + 1;
console.log(`${rows.length} rows ${JSON.stringify(byLang)} → ${path.relative(ROOT, file)} (${(fs.statSync(file).size / 1e6).toFixed(1)} MB, ${out.length} statements)`);
