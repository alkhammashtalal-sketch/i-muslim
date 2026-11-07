// Proves every lexicon target exists in our fixed sources (command 05). Exits 1 if any is missing.
//   node scripts/index/check-lexicon.mjs
// Arabic targets are searched in the Quran text, al-Muyassar, al-Saadi (HTML removed), the creed books and HadeethEnc's
// Arabic hadiths, sahih and hasan (source ب; their keyword table hadith_fts takes the lexicon's terms too, reply 0048 —
// add-on 0072-add157 §4.4: «صوموا لرؤيته» and «فإن لم تستطع فقاعدا» are found in the hadiths alone); English targets in
// the Sahih International meanings. Same tokenizer as the search index.
import fs from 'node:fs';
import path from 'node:path';
import { stripTags, tokenize } from '../../worker/src/lib/normalize.ts';

const ROOT = path.resolve(import.meta.dirname, '../..');
const P = path.join(ROOT, 'data/processed');
const read = (f) =>
  fs.readFileSync(path.join(P, f), 'utf8').trim().split('\n').map((l) => JSON.parse(l));

const quran = read('quran.jsonl');
const aqeedah = read('aqeedah.jsonl');
// HadeethEnc's Arabic rows that are passages (sahih and hasan), read line by line: the file is large.
const hadiths = [];
for (const line of fs.readFileSync(path.join(P, 'hadith.jsonl'), 'utf8').split('\n')) {
  if (!line) continue;
  const h = JSON.parse(line);
  if (h.lang === 'ar' && ['sahih', 'hasan'].includes(h.class)) hadiths.push(`${h.title ?? ''} ${h.hadeeth ?? ''}`);
}
const join = (texts) => ` ${texts.map((t) => tokenize(t ?? '').join(' ')).join(' | ')} `;
const corpus = {
  ar: join([...quran.flatMap((r) => [r.text, r.muyassar, stripTags(r.saadi ?? '')]), ...aqeedah.map((r) => r.text), ...hadiths]),
  en: join(quran.map((r) => r.text_en)),
};

let failed = 0;
for (const [lang, file] of [['ar', 'lexicon.ar.json'], ['en', 'lexicon.en.json'], ['ar', 'lexicon.multi.json']]) {
  const lex = JSON.parse(fs.readFileSync(path.join(ROOT, 'worker/src/config', file), 'utf8'));
  let targets = 0;
  for (const e of lex.entries) {
    if (!e.topic || !e.when?.length || !e.add?.length) {
      console.error(`${file}: malformed entry ${JSON.stringify(e)}`);
      failed++;
    }
    for (const t of e.add) {
      targets++;
      const n = tokenize(t).join(' ');
      // An English entry may carry Arabic targets (they reach the Arabic keyword index): check each in its own script.
      const where = /[\u0600-\u06FF]/.test(t) ? 'ar' : lang;
      if (!n || !corpus[where].includes(` ${n} `)) {
        console.error(`${file}: [${e.topic}] target not found in sources: «${t}»`);
        failed++;
      }
    }
  }
  console.log(`${file}: ${lex.entries.length} entries, ${targets} targets checked`);
  if (lex.entries.length > 150) {
    console.error(`${file}: more than 150 entries`);
    failed++;
  }
}
if (failed) {
  console.error(`FAILED: ${failed} problem(s)`);
  process.exit(1);
}
console.log('OK: every lexicon target occurs in the fixed sources');
