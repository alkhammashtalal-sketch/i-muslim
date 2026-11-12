// al-Saʿdi's tafsir in the reader's language (decision 10, relay/w1/0072-review-queue/decisions-1.3.md; source ط):
// each ayah's text exactly as QuranEnc shows it, never edited, with the version and the translation's page.
//
//   node scripts/ingest/quranenc-saadi-build.mjs     writes data/processed/saadi-translations.jsonl and .sql (outside git)
//   cd worker && ../scripts/wr.sh d1 execute imuslim-next --env next --remote --file ../data/processed/saadi-translations.sql
//   (the second step is the coordinator's: INSERT OR REPLACE into tafsir_translations, source 'quranenc-saadi')
//
// The five languages read from QuranEnc's pages (scripts/ingest/quranenc-saadi-fetch.mjs): each sura page holds, in
// order, «passage» articles (the ayat's meanings for a group, «Verse: a - b»: not tafsir, not taken), the tafsir
// articles of one ayah («Verse n», anchor aya-n) or of a group of ayat («Verse a - b», anchor aya-b, its text opening
// with «[a - b]»), and unlabelled articles: a lead-in to the next tafsir article («Then He said:»), or after the last
// one the sura's closing words. These are placed as the Arabic al-Saʿdi (source أ, data/processed/quran.jsonl) places
// them: a lead-in opens the next tafsir article (2:3, 2:7, 2:119 in the Arabic open with it), the closing words end the
// last (1:7), and a group's tafsir stands on each ayah of the group, as the Arabic repeats «تفسير الآيات من 50 الى 55»
// on 2:50–2:55. Each piece is the article's text as the page shows it (its tags dropped, its entities read, the
// whitespace at its two ends trimmed); pieces are joined by a line break. Anything else on a page (an unknown tag in a
// text, a label that does not match its anchor, an ayah out of range, a sura whose ayat count is not
// the Quran's) stops that language: it is reported, never guessed.
// Persian (persian_saadi) comes from QuranEnc's API (staged with its MANIFEST and SHA-256): `translation` as given.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
export const CONFIG = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/config/saadi-translations.json'), 'utf8'))
export const SOURCE = 'quranenc-saadi'
export const OUT_JSONL = path.join(ROOT, 'data/processed/saadi-translations.jsonl')
export const OUT_SQL = path.join(ROOT, 'data/processed/saadi-translations.sql')

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
/** An HTML fragment's text: tags dropped, character references read (the way a browser's textContent reads them). */
export function textOf(frag) {
  return frag
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
      if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
      const v = ENT[e.toLowerCase()]
      if (v === undefined) throw new Error(`unknown entity ${m}`)
      return v
    })
}
const trim = (s) => s.replace(/^\s+|\s+$/g, '')
const DIGITS = { '۰': 0, '۱': 1, '۲': 2, '۳': 3, '۴': 4, '۵': 5, '۶': 6, '۷': 7, '۸': 8, '۹': 9, '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9 }
/** The ayat a tafsir text opens with («[8 - 9]», «(5)», «[27,26]», «[18، 19]», «21-22.»), or null when it opens otherwise. */
export function markOf(text) {
  // bracketed («[8 - 9]», «(5)»), or the Turkish «21-22. » / «19. »
  const m = /^[[(]\s*([0-9۰-۹٠-٩][0-9۰-۹٠-٩\s,،\-–—]*)[\])]/.exec(text) ?? /^(\d{1,3}(?:[ \t]*[-–][ \t]*\d{1,3})?)\.(?=\s)/.exec(text)
  if (!m) return null
  const ns = (m[1].replace(/[۰-۹٠-٩]/g, (d) => DIGITS[d]).match(/\d+/g) ?? []).map(Number)
  return { raw: m[0], min: Math.min(...ns), max: Math.max(...ns) }
}

/**
 * One sura page → { ayat: Map<aya, { text, from, to, parts }>, problems: string[] }. parts: [{ kind: 'lead-in' |
 * 'tafsir' | 'end', text, from, to }] in page order. A page with any problem gives no ayat.
 */
export function parseSura(html, sura, count) {
  const problems = []
  const notes = []
  const fail = (m) => (problems.push(`${sura}: ${m}`), { ayat: new Map(), problems, notes })
  const start = html.indexOf('<div class="saadi-content">')
  if (start < 0) return fail('no saadi-content')
  const body = html.slice(start)
  const sel = /<select id="saadi-aya-select">([\s\S]*?)<\/select>/.exec(html)
  const options = sel ? [...sel[1].matchAll(/<option value="(\d+)">/g)].length : -1
  if (options !== count) return fail(`the page lists ${options} ayat, the Quran ${count}`)
  const re = /(<span id="aya-(\d+)" class="saadi-anchor"><\/span>\s*)?<article([^>]*)>([\s\S]*?)<\/article>/g
  const arts = [...body.matchAll(re)]
  if (arts.length !== (body.match(/<article\b/g) ?? []).length) return fail('an article the parser does not read')
  const blocks = [] // { from, to, text } tafsir articles
  let pending = [] // lead-ins waiting for the next tafsir article
  for (const m of arts) {
    const cls = /class="([^"]*)"/.exec(m[3])?.[1] ?? ''
    const inner = m[4]
    if (/\bsaadi-passage\b/.test(cls)) {
      if (!/class="saadi-block-label">\s*Verse:\s*\d+(\s*-\s*\d+)?\s*<\/span>/.test(inner)) return fail('a passage without its label')
      continue
    }
    if (cls.trim() !== 'saadi-block') return fail(`an article of class «${cls}»`)
    const t = /<div class="saadi-text">([\s\S]*)<\/div>\s*$/.exec(inner)
    if (!t) return fail('an article without saadi-text')
    if (/<(?!\/?span\b)[a-z/!]/i.test(t[1])) return fail(`a tag other than span in a text: ${/<(?!\/?span\b)[a-z/!][^>]*>/i.exec(t[1])[0]}`)
    const text = trim(textOf(t[1]))
    const lab = /class="saadi-aya-label">\s*Verse\s+(\d+)(?:\s*-\s*(\d+))?\s*<\/span>/.exec(inner)
    if (!lab) {
      if (m[1] || /saadi-(aya|block)-label/.test(inner)) return fail('an anchor or label in an unlabelled article')
      if (text) pending.push(text)
      continue
    }
    const from = Number(lab[1])
    const to = Number(lab[2] ?? lab[1])
    if (!m[1] || Number(m[2]) !== to) return fail(`«Verse ${from}${to !== from ? ` - ${to}` : ''}» with anchor ${m[2] ?? 'none'}`)
    // An article stands on every ayah its label names; the page's order is kept within an ayah. al-Saʿdi sometimes
    // treats an ayah apart (22:18 after 22:24 in the Urdu, as «جملہ معترضہ»), runs one ayah on in a second article
    // (2:143), or opens a group with the ayah just before it (47:20, then 47:20–21): the labels say so, each one
    // checked against the anchor and against the ayat the text itself opens with («[26-27]», «(5)», «[18، 19]»).
    if (from > to || from < 1 || to > count) return fail(`«Verse ${from} - ${to}» out of range`)
    const mark = markOf(text)
    // where they differ the label (QuranEnc's own placing) is followed and the text kept as it is; each is reported
    // (a text naming only the group's first ayah, «102.» on «Verse 102 - 103», is the translator's numbering, not counted)
    if (mark && (mark.min < from || mark.max > to)) notes.push(`${sura}: «Verse ${from}${to !== from ? ` - ${to}` : ''}» opens with «${mark.raw}»`)
    blocks.push({ from, to, parts: [...pending.map((x) => ({ kind: 'lead-in', text: x })), { kind: 'tafsir', text }] })
    pending = []
  }
  if (pending.length) {
    if (!blocks.length) return fail('closing words and no tafsir')
    blocks.at(-1).parts.push(...pending.map((x) => ({ kind: 'end', text: x })))
  }
  const ayat = new Map()
  for (const b of blocks) {
    const parts = b.parts.filter((p) => p.text).map((p) => ({ ...p, from: b.from, to: b.to }))
    if (!parts.length) continue
    for (let a = b.from; a <= b.to; a++) {
      const x = ayat.get(a)
      if (x) ayat.set(a, { from: Math.min(x.from, b.from), to: Math.max(x.to, b.to), parts: [...x.parts, ...parts] })
      else ayat.set(a, { from: b.from, to: b.to, parts })
    }
  }
  for (const x of ayat.values()) x.text = x.parts.map((p) => p.text).join('\n')
  return { ayat, problems, notes }
}

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex')

/** The Quran's ayat count per sura, from quran.jsonl. */
export function suraCounts() {
  const counts = new Array(115).fill(0)
  for (const l of fs.readFileSync(path.join(ROOT, 'data/processed/quran.jsonl'), 'utf8').trim().split('\n')) {
    const r = JSON.parse(l)
    if (r.kind === 'ayah') counts[r.sura]++
  }
  return counts
}

/** One language's rows (non-empty ayat) and its empty ayat, or { problems } when a page or file fails a check. */
export function rowsOf(lang, counts = suraCounts()) {
  const c = CONFIG.langs[lang]
  const dir = path.join(ROOT, c.staged)
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'MANIFEST.json'), 'utf8'))
  if (manifest.key !== c.key) return { problems: [`manifest key ${manifest.key}, config ${c.key}`] }
  const card = manifest.card ?? manifest.home_card
  for (const k of ['version', 'date', 'title'])
    if (card?.[k] !== c[k]) return { problems: [`manifest ${k} «${card?.[k]}», config «${c[k]}»`] }
  const rows = []
  const empty = []
  const problems = []
  const notes = []
  for (let s = 1; s <= 114; s++) {
    const f = `${s}.${c.via === 'api' ? 'json' : 'html'}`
    const buf = fs.readFileSync(path.join(dir, f))
    const want = typeof manifest.files[f] === 'string' ? manifest.files[f] : manifest.files[f]?.sha256
    if (sha(buf) !== want) return { problems: [`${f}: SHA-256 is not the manifest's`] }
    let ayat
    if (c.via === 'api') {
      ayat = new Map()
      for (const a of JSON.parse(buf.toString('utf8')).result ?? []) {
        if (Number(a.sura) !== s) problems.push(`${s}: a row of sura ${a.sura}`)
        if (typeof a.footnotes === 'string' && a.footnotes.trim()) problems.push(`${s}:${a.aya}: footnotes the build does not carry`)
        if (typeof a.translation === 'string' && a.translation.trim()) {
          const aya = Number(a.aya)
          ayat.set(aya, { text: a.translation, from: aya, to: aya, parts: [{ kind: 'tafsir', text: a.translation, from: aya, to: aya }] })
        }
      }
    } else {
      const r = parseSura(buf.toString('utf8'), s, counts[s])
      problems.push(...r.problems)
      notes.push(...r.notes)
      ayat = r.ayat
    }
    for (let a = 1; a <= counts[s]; a++) {
      const x = ayat.get(a)
      if (!x) {
        empty.push(`${s}:${a}`)
        continue
      }
      rows.push({ source: SOURCE, lang, source_key: c.key, sura: s, aya: a, text: x.text, from: x.from, to: x.to, parts: x.parts, version: c.version, date: c.date, url: `${c.page}/${s}` })
    }
    for (const a of ayat.keys()) if (a < 1 || a > counts[s]) problems.push(`${s}:${a} is not an ayah`)
  }
  return problems.length ? { problems } : { rows, empty, notes }
}

/** INSERT OR REPLACE statements, each under D1's 100 KB statement limit (a long ayah of al-Saʿdi is near 60 KB). */
export function sqlOf(rows, maxBytes = 90_000) {
  const q = (s) => `'${String(s).replace(/'/g, "''")}'`
  const head = 'INSERT OR REPLACE INTO tafsir_translations (source, lang, sura, aya, text, version, source_key) VALUES\n'
  const out = []
  let batch = []
  let size = 0
  const flush = () => {
    if (batch.length) out.push(`${head}${batch.join(',\n')};`)
    batch = []
    size = 0
  }
  for (const r of rows) {
    const v = `(${q(SOURCE)}, ${q(r.lang)}, ${r.sura}, ${r.aya}, ${q(r.text)}, ${q(r.version)}, ${q(r.source_key)})`
    const n = Buffer.byteLength(v) + 2
    if (Buffer.byteLength(head) + n + 1 > maxBytes) throw new Error(`${r.lang} ${r.sura}:${r.aya}: one row is over ${maxBytes} bytes`)
    if (size + n + Buffer.byteLength(head) + 1 > maxBytes) flush()
    batch.push(v)
    size += n
  }
  flush()
  return out.join('\n') + '\n'
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const counts = suraCounts()
  if (counts.reduce((a, b) => a + b, 0) !== 6236) throw new Error('quran.jsonl is not 6,236 ayat')
  const all = []
  const summary = {}
  let stopped = false
  for (const l of Object.keys(CONFIG.langs)) {
    const r = rowsOf(l, counts)
    if (r.problems) {
      stopped = true
      summary[l] = { key: CONFIG.langs[l].key, stopped: r.problems.slice(0, 20), problems: r.problems.length }
      console.log(`${l} ${CONFIG.langs[l].key}: STOPPED, ${r.problems.length} problems; first: ${r.problems.slice(0, 5).join(' | ')}`)
      continue
    }
    all.push(...r.rows)
    const groups = r.rows.filter((x) => x.to > x.from).length
    const leads = r.rows.filter((x) => x.parts.some((p) => p.kind !== 'tafsir')).length
    summary[l] = { key: CONFIG.langs[l].key, version: CONFIG.langs[l].version, held: CONFIG.langs[l].held ?? null, ayat: r.rows.length, empty: r.empty.length, empty_ayat: r.empty, in_groups: groups, with_lead_in_or_end: leads, label_vs_text: r.notes }
    console.log(`${l} ${CONFIG.langs[l].key} v${CONFIG.langs[l].version}: ${r.rows.length} ayat, ${r.empty.length} empty (${r.empty.slice(0, 12).join(' ')}${r.empty.length > 12 ? ' …' : ''}); ${groups} in groups; ${leads} with a lead-in or closing words; ${r.notes.length} labels narrower than the ayat the text opens with`)
  }
  fs.writeFileSync(OUT_JSONL, all.map((r) => JSON.stringify(r)).join('\n') + '\n')
  // a held language (`held` in the config: an obvious defect, add-on 0072-add158 §1.6) is kept in the JSONL, not loaded
  const held = Object.keys(CONFIG.langs).filter((l) => CONFIG.langs[l].held)
  fs.writeFileSync(OUT_SQL, sqlOf(all.filter((r) => !held.includes(r.lang))))
  if (held.length) console.log(`held, not in the SQL: ${held.join(', ')}`)
  fs.writeFileSync(path.join(ROOT, 'data/processed/saadi-translations-summary.json'), JSON.stringify(summary, null, 1))
  console.log(`${all.length} rows → ${path.relative(ROOT, OUT_JSONL)}; ${all.filter((r) => !held.includes(r.lang)).length} → ${path.relative(ROOT, OUT_SQL)} (${(fs.statSync(OUT_SQL).size / 1e6).toFixed(1)} MB)`)
  if (stopped) process.exitCode = 2
}
