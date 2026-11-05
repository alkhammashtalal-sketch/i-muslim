// The 1439 print's lines (add-on 0072-add144 §1, Talal 5 Nov 2026): which glyphs of a page sit on which of its fifteen
// lines, taken from QUL's «KFGQPC V4 layout (1441H print)» (https://qul.tarteel.ai/resources/mushaf-layout/19, its
// public page-by-page preview), because Quran Foundation's `line_number` for the V2/V4 codes puts an ayah's end mark at
// the start of the next line in 573 lines of 362 pages, which the printed 1439 (standard39-2.pdf) never does.
// The words and their glyph codes stay Quran Foundation's (code_v2, drawn in the V4 page font); only their line changes.
//
//   QF_DIR=<folder of /api/qf/page/:n answers, n.json>  node scripts/qf/lines-1439.mjs
//   BASE=http://localhost:8787 node scripts/qf/lines-1439.mjs        (or next with QF_EXTRAS on; never the live link)
//
// Reads data/sources/qul-layouts/v4-pages/p1.html … p604.html (outside git; fetched one request at a time, each with its
// SHA-256 in data/sources/qul-layouts/manifest.jsonl). Writes web/src/quran/mushaf/lines-1439.json: one string per page,
// one entry per line, separated by spaces:
//   «h» a sura's header line, «b» its bismillah line, «-» an empty line,
//   «s:a:p/n» an ayah line whose first glyph is the first glyph of QF's word (s, a, p) and which holds n glyphs,
//   «s:a:p+o/n» the same, starting at glyph o of that word (a word the print splits over two lines: 13:37 «بعد ما»).
// The glyphs are the code points of QF's `c` (spaces aside). QUL's page shows the same glyph codes for the V4 font; the
// script stops on any page where QUL's glyphs, in order, are not QF's glyphs, in order. Nothing of QF's is written:
// the file holds line numbers, word positions and counts.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = path.join(ROOT, 'web/src/quran/mushaf/lines-1439.json')
const LAYOUT = 19
// Vite from web/ (the repository root has no packages of its own).
const vitePkg = createRequire(path.join(ROOT, 'web/package.json')).resolve('vite/package.json')
const { runnerImport } = await import(pathToFileURL(path.join(path.dirname(vitePkg), 'dist/node/index.js')).href)
const URL_BASE = `https://qul.tarteel.ai/resources/mushaf-layout/${LAYOUT}`

/** A data folder here, or in the main checkout when this runs in a git worktree. */
function dataDir(rel) {
  const here = path.join(ROOT, rel)
  if (fs.existsSync(here)) return here
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim()
  const main = path.join(path.dirname(common), rel)
  return fs.existsSync(main) ? main : null
}
const QUL = dataDir('data/sources/qul-layouts')
if (!QUL) {
  console.error('data/sources/qul-layouts/ not found')
  process.exit(2)
}
const BASE = process.env.BASE
const QF_DIR = process.env.QF_DIR
if (!QF_DIR && (!BASE || !/^https?:\/\//.test(BASE) || /\/\/i-muslim\.alkhammashtalal\.workers\.dev/.test(BASE))) {
  console.error('QF_DIR, or BASE: a local worker or next with QF_EXTRAS on (never the live link, CLAUDE.md §13)')
  process.exit(2)
}

const glyphs = (s) => [...s].filter((ch) => ch.trim() !== '')

/** QUL's preview page: its lines, each with its kind and its items (location, word or end, glyph text). */
export function parseQul(html, page) {
  const i = html.indexOf(`<turbo-frame id="page_${page}_mushaf_${LAYOUT}"`)
  if (i < 0) throw new Error(`p${page}: no page frame`)
  const seg = html.slice(i, html.indexOf('</turbo-frame>', i))
  const parts = seg.split(/<div class="line-container" data-line="(\d+)">/)
  const lines = []
  for (let k = 1; k < parts.length; k += 2) {
    const line = Number(parts[k])
    const body = parts[k + 1]
    const cls = (body.match(/<div class="line([^"]*)"/)?.[1] ?? '').split(/\s+/).filter(Boolean)
    const items = []
    for (const m of body.matchAll(/<span class="char([^"]*)"([\s\S]*?)>\s*<a[^>]*>([\s\S]*?)<\/a>/g)) {
      const loc = m[2].match(/data-location="(\d+):(\d+):(\d+)"/)
      if (!loc) throw new Error(`p${page} line ${line}: an item with no location`)
      const kind = /\bchar-end\b/.test(m[1]) ? 'end' : /\bchar-word\b/.test(m[1]) ? 'word' : null
      if (!kind) throw new Error(`p${page} line ${line}: an item of kind «${m[1].trim()}»`)
      items.push({ s: +loc[1], a: +loc[2], p: +loc[3], kind, g: m[3].trim() })
    }
    const type = cls.includes('line--surah-name') ? 'h' : cls.includes('line--bismillah') ? 'b' : items.length ? 'ayah' : '-'
    lines.push({ line, type, items })
  }
  return lines
}

async function qfWords(page) {
  if (QF_DIR) return JSON.parse(fs.readFileSync(path.join(QF_DIR, `${page}.json`), 'utf8')).words
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(`${BASE}/api/qf/page/${page}`).catch(() => null)
    const j = r?.ok ? await r.json().catch(() => null) : null
    if (j?.words?.length && j.font === 'v2') return j.words
    if (attempt >= 3) throw new Error(`p${page}: QF words ${r?.status ?? 'no connection'}`)
    await new Promise((res) => setTimeout(res, 2000 * attempt))
  }
}

const { module: layout } = await runnerImport(path.join(ROOT, 'web/src/quran/mushaf/layout.ts'), { configFile: false, root: path.join(ROOT, 'web'), logLevel: 'warn' })
const { module: lines1439 } = await runnerImport(path.join(ROOT, 'web/src/quran/mushaf/lines-1439.ts'), { configFile: false, root: path.join(ROOT, 'web'), logLevel: 'warn' })
const { module: qcfMatch } = await runnerImport(path.join(ROOT, 'web/src/quran/qcf-match.ts'), { configFile: false, root: path.join(ROOT, 'web'), logLevel: 'warn' })
const { module: diffs } = await runnerImport(path.join(ROOT, 'web/src/quran/accepted-diffs.ts'), { configFile: false, root: path.join(ROOT, 'web'), logLevel: 'warn' })
// The Complex's text, for the reader's own check before the lines (as pages.ts drawPage): web/public/uthmani/hafs.json.
const hafs = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/uthmani/hafs.json'), 'utf8'))
const SURA_AYAT = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/v2/reading/quran-meta.json'), 'utf8')).suraAyat

// Lines whose first glyph the print puts elsewhere than QUL's table (relay/w1/0072-review-queue/reader-build/lines-1439/
// README.md, «where QUL's table is not the print»): page:line → the QF word (and glyph) that starts it in
// standard39-2.pdf. Each one seen on the print's page and matched by its glyph's image; nothing else is moved.
const PRINT_STARTS = {
  // 4:91: the print ends line 12 with «كُلَّ مَا» (PDF page 95); QUL and QF start line 13 with «مَا».
  '92:13': '4:91:10',
  // 13:37: the print ends line 6 with «بَعۡدَ» and starts line 7 with «مَا» (PDF page 257); QF's one code «بعدما» holds
  // the two glyphs, and QUL keeps both on line 6.
  '254:7': '13:37:8+1',
}
const pages = []
const stats = { fromPrint: [], notMatched: [], pages: 0, lines: 0, qfStartEnd: 0, qfStartEndPages: 0, startEnd: 0, moved: 0, movedLines: 0, movedPages: 0, split: [], slotsDiffer: [] }
for (let page = 1; page <= 604; page++) {
  const html = fs.readFileSync(path.join(QUL, 'v4-pages', `p${page}.html`), 'utf8')
  const qul = parseQul(html, page)
  const words = (await qfWords(page)).slice().sort((x, y) => x.s - y.s || x.a - y.a || x.p - y.p)
  // QF's glyphs in reading order, against QUL's.
  const flat = words.flatMap((w, i) => glyphs(w.c).map((g, o) => ({ i, o, g })))
  const qulFlat = qul.flatMap((l) => l.items.flatMap((x) => glyphs(x.g)))
  if (flat.length !== qulFlat.length || flat.some((x, k) => x.g !== qulFlat[k])) {
    const k = flat.findIndex((x, k) => x.g !== qulFlat[k])
    throw new Error(`p${page}: QUL's glyphs are not QF's (QF ${flat.length}, QUL ${qulFlat.length}, first difference at ${k})`)
  }
  // Each ayah line's first glyph (an index into `flat`): QUL's, or the print's where they differ (PRINT_STARTS).
  const firsts = []
  let at = 0
  for (const l of qul) {
    if (l.type !== 'ayah') continue
    const fix = PRINT_STARTS[`${page}:${l.line}`]
    if (fix) {
      const m = fix.match(/^(\d+):(\d+):(\d+)(?:\+(\d+))?$/)
      const k = flat.findIndex((x) => { const w = words[x.i]; return w.s === +m[1] && w.a === +m[2] && w.p === +m[3] && x.o === +(m[4] ?? 0) })
      if (k < 0) throw new Error(`p${page} line ${l.line}: the print's start ${fix} is not on the page`)
      stats.fromPrint.push(`${page}:${l.line} QUL ${flat[at] ? `${words[flat[at].i].s}:${words[flat[at].i].a}:${words[flat[at].i].p}+${flat[at].o}` : '?'} → print ${fix}`)
      firsts.push({ line: l.line, k })
    } else firsts.push({ line: l.line, k: at })
    at += l.items.reduce((a, x) => a + glyphs(x.g).length, 0)
  }
  for (let j = 1; j < firsts.length; j++) if (firsts[j].k <= firsts[j - 1].k) throw new Error(`p${page}: lines out of order`)
  const entries = qul.map((l) => (l.type === 'ayah' ? null : l.type))
  firsts.forEach((f, j) => {
    const n = (j + 1 < firsts.length ? firsts[j + 1].k : flat.length) - f.k
    const { i, o } = flat[f.k]
    const w = words[i]
    entries[f.line - 1] = `${w.s}:${w.a}:${w.p}${o ? `+${o}` : ''}/${n}`
    if (o) stats.split.push(`${page}:${f.line} ${w.s}:${w.a}:${w.p}+${o}`)
    if (w.t === 'end' && o === 0) stats.startEnd++
    stats.lines++
  })
  const spec = entries.join(' ')
  pages.push(spec)
  // QF's own lines, for the counts before.
  const byLine = new Map()
  for (const w of words) byLine.set(w.l, [...(byLine.get(w.l) ?? []), w])
  const qfStart = [...byLine.values()].filter((ws) => ws[0].t === 'end').length
  stats.qfStartEnd += qfStart
  if (qfStart) stats.qfStartEndPages++
  // The reader's own relayout, and its slots against QUL's kinds of line.
  const m = qcfMatch.checkPrintPage(words, (s, a) => hafs.suras[s - 1]?.ayat[a - 1]?.words ?? null, (s, a) => !!hafs.suras[s - 1]?.ayat[a - 1]?.hizb, diffs.acceptedFor('v4', page))
  if (!m.ok) stats.notMatched.push(page)
  const laid = lines1439.relayout(page, words, m.draw, spec)
  if (!laid) throw new Error(`p${page}: the reader's relayout refused the page's own entry`)
  const before = new Map(words.map((w) => [`${w.s}:${w.a}:${w.p}`, w.l]))
  const movedLines = new Set()
  let moved = 0
  for (const w of laid) {
    if (before.get(`${w.s}:${w.a}:${w.o?.[0] ?? w.p}`) !== w.l) {
      moved++
      movedLines.add(w.l)
    }
  }
  stats.moved += moved
  stats.movedLines += movedLines.size
  if (moved) stats.movedPages++
  const slots = layout.pageSlots(page, laid, undefined, (s) => SURA_AYAT[s] ?? 0)
  const kinds = slots.map((x) => (x.kind === 'header' ? 'h' : x.kind === 'bismillah' ? 'b' : x.kind === 'empty' ? '-' : 'ayah'))
  const want = entries.slice(0, kinds.length).map((x) => (x === 'h' || x === 'b' || x === '-' ? x : 'ayah'))
  if (kinds.join() !== want.join() || entries.slice(kinds.length).some((x) => x !== '-')) stats.slotsDiffer.push(`${page}: reader ${kinds.join('')} QUL ${want.join('')}`)
  stats.pages++
}
const manifest = fs.readFileSync(path.join(QUL, 'manifest.jsonl'), 'utf8').trim().split('\n').map((x) => JSON.parse(x))
const fetched = manifest.filter((x) => x.file?.startsWith('v4-pages/')).map((x) => x.fetched).sort()
const out = {
  about: 'The 1439 print\'s lines: QUL «KFGQPC V4 layout (1441H print)», page by page, checked against standard39-2.pdf, and the print\'s own start where it differs (92:13, 254:7) (scripts/qf/lines-1439.mjs; add-on 0072-add144 §1). Entries per line: h header, b bismillah, - empty, s:a:p[+o]/n the first glyph (QF word, glyph offset) and the glyph count.',
  source: URL_BASE,
  fetched: [fetched[0], fetched.at(-1)],
  pages,
}
const { pages: _p, ...head } = out
fs.writeFileSync(OUT, `${JSON.stringify(head).slice(0, -1)},"pages":[\n${pages.map((x) => JSON.stringify(x)).join(',\n')}\n]}\n`)
console.log(JSON.stringify(stats, null, 1))
if (stats.startEnd || stats.slotsDiffer.length) process.exit(1)
