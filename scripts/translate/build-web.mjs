// Method 2 wired (add-on 0072-add163 §ب): what the app shows of the two sets, per language, for the screens to read.
//
//   node scripts/translate/build-web.mjs
//
// From data/method2/grade-takhrij/<lang>.json and data/method2/salaf/<lang>.json, only the rows the independent review
// passed (`status: "reviewed"`) and the human rows (HadeethEnc's own words, card 35); drafts stay out until reviewed,
// so the languages still in draft (am, yo, so, ta, ml, ha, ps, ku) keep today's display. One file per language,
// data/method2/web/<lang>.json, read by the app with the language (web/src/v2/method2/m2-load.ts), never in the main
// bundle; and data/method2/web/index.json, the languages that have the salaf card, read at once (a few bytes) so the
// card knows whether to show before its words arrive.
//
//   mark: the interface's own «ترجمة آلية» in the language (for the notifications' text);
//   grade / takhrij: the Arabic exactly as the app shows it (trimmed) → its marked translation;
//   salaf: the card's labels, and per card its topic, saying, «قال …» line, source line and quoted explanation; a
//          saying HadeethEnc translates (`human`) carries its source.
// Checked by worker/test/method2-wired-0072-add163.test.ts.
import fs from 'node:fs'
import path from 'node:path'
import { P, targetLangs } from './sources.mjs'

const OUT = P('data/method2/web')
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const shown = (r) => r && (r.status === 'reviewed' || r.mark === 'human')

export function webOf(lang) {
  const gt = readJson(P('data/method2/grade-takhrij', `${lang}.json`))
  const sl = readJson(P('data/method2/salaf', `${lang}.json`))
  const grade = {}
  const takhrij = {}
  for (const r of gt.rows) if (r.status === 'reviewed') (r.field === 'grade' ? grade : takhrij)[r.ar] = r.tr
  const byId = new Map(sl.rows.map((r) => [r.id, r]))
  const labels = {}
  for (const k of ['title', 'shamela', 'proof', 'explain']) {
    const r = byId.get(`salaf.label.${k}`)
    if (shown(r)) labels[k] = r.tr
  }
  const cards = {}
  // the title, the Shamela name and «التوضيح» are needed for the card; «ثبوت الإسناد» may wait for its review (add-on
  // 0072-add181 §5: in the eight drafts the other model could not confirm it), and the card then shows no proof link
  if (labels.title && labels.shamela && labels.explain)
    for (const r of sl.rows) {
      const m = r.id.match(/^salaf-(\d+)\.text$/)
      if (!m || !shown(r)) continue
      const n = m[1]
      const c = { text: r.tr }
      if (r.mark === 'human') c.human = { source: 'hadeethenc', hadith: r.humanSource.hadith, url: r.humanSource.url }
      for (const part of ['topic', 'sayer', 'source', 'explain']) {
        const p = byId.get(`salaf-${n}.${part}`)
        if (shown(p)) c[part] = p.tr
      }
      cards[n] = c
    }
  return { lang, mark: markOf(lang), grade, takhrij, salaf: Object.keys(cards).length ? { labels, cards } : null }
}

/** The interface's own «ترجمة آلية» in the language (its `badgeMT`): the mark a line carries where no React component
 *  draws it (the notifications' text, web/src/native/reminders.ts). */
export function markOf(lang) {
  const ts = P('web/src/i18n', `${lang}.ts`)
  const pack = P('web/src/i18n/packs', `${lang}.json`)
  if (fs.existsSync(ts)) {
    const m = fs.readFileSync(ts, 'utf8').match(/badgeMT:\s*(['"])(.*?)\1/)
    if (m) return m[2]
  }
  if (fs.existsSync(pack)) return readJson(pack)['web/src/i18n#STRINGS']?.badgeMT ?? null
  return null
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true })
  const index = { about: 'The languages whose salaf card is wired (scripts/translate/build-web.mjs).', salaf: [], gradeTakhrij: [] }
  for (const { code } of await targetLangs()) {
    const w = webOf(code)
    const file = path.join(OUT, `${code}.json`)
    const n = Object.keys(w.grade).length + Object.keys(w.takhrij).length
    if (!n && !w.salaf) {
      if (fs.existsSync(file)) fs.rmSync(file)
      console.log(`${code}: nothing reviewed yet (today's display)`)
      continue
    }
    if (n) index.gradeTakhrij.push(code)
    if (w.salaf) index.salaf.push(code)
    fs.writeFileSync(file, JSON.stringify(w) + '\n')
    console.log(`${code}: ${n} grade/takhrij lines, ${w.salaf ? Object.keys(w.salaf.cards).length : 0} salaf cards, ${fs.statSync(file).size} bytes`)
  }
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index, null, 1) + '\n')
}

if (import.meta.url === `file://${process.argv[1]}`) await main()
