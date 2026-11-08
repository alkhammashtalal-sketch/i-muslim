import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error: plain .mjs scripts, used here for their lists and constants
import { ISLAMHOUSE_BOOKS, SHAMELA_TUHFA } from '../../scripts/ingest/tajweed-sources.mjs'
import { TAJWEED_STRINGS } from '../../web/src/lessons/tajweed/strings'
import { TAJWEED_META } from '../../web/src/lessons/tajweed/info'
import { TAJWEED_LESSONS } from '../../web/src/lessons/tajweed-flag'
import { LESSONS, loadLesson } from '../../web/src/lessons/registry'

// The tajweed lessons (add-ons 0072-add122 §3, 0072-add127 §3-§4, 0072-add147 §4): «تحفة الأطفال» with al-Dabbaa's
// commentary from shamela.ws book 9632, and the IslamHouse tajweed books per language. Every text is the source's
// own, byte for byte, with its reference; the page's own words are labels; the lessons are behind a build flag that
// is off by default. The source files are in data/raw/tajweed (outside git, CLAUDE.md §7): without them only the
// labels, the flag, the colours and the repository's contents are checked.
//
// The texts are read again from the fetched HTML here by a separate, simpler reading than the build script's (the
// paragraph after its anchor; the footer's notes by their marker), so a fault in the script's parser shows.
const ROOT = path.resolve(import.meta.dirname, '../..')
const RAW = path.join(ROOT, 'data/raw/tajweed')
const SHAMELA = path.join(RAW, `shamela-${SHAMELA_TUHFA.bookId}`)
const IH = path.join(RAW, 'islamhouse')
const PROCESSED = path.join(ROOT, 'data/processed/tajweed-tuhfa.json')
const APP = path.join(ROOT, 'web/public/tajweed/tuhfa.json')
const SAMPLE = path.join(ROOT, 'data/samples/tajweed-tuhfa.sample.jsonl')
const hasData = fs.existsSync(path.join(SHAMELA, 'manifest.jsonl')) && fs.existsSync(PROCESSED)

type Ref = { book: number; page_id: number; page: string; anchor: string | null; url: string }
type Item = { id: string; kind: string; text: string; ref: Ref; marker?: string; of?: string; notes?: string[] }
type Data = {
  book: { url: string; card: string[]; title_page: Item[]; pages: { page_id: number; url: string; sha256: string }[] }
  sections: { id: string; toc_title: string; items: Item[] }[]
  islamhouse: { lang: string; id: number; kind: string; url: string; title: string; lines: { label: string; names: string[]; kind: string }[]; sha256: string }[]
}

const entities = (s: string) =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&amp;/g, '&')
const strip = (h: string) => entities(h.replace(/<a href="#p\d+" class="btn_tag[\s\S]*?<\/a>/g, '').replace(/<[^>]+>/g, '')).trim()
const manifest = (dir: string) =>
  fs
    .readFileSync(path.join(dir, 'manifest.jsonl'), 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l) as { file: string; url: string; sha256: string; http: number })
/** The text block of a fetched shamela page, and its footer. */
function pageOf(pageId: number) {
  const html = fs.readFileSync(path.join(SHAMELA, `${pageId}.html`), 'utf8')
  const start = html.indexOf(`data-page-id="${pageId}"`)
  const block = html.slice(start, html.indexOf('<div id="appended_pages"', start))
  const cut = block.indexOf('<hr>')
  return { main: cut < 0 ? block : block.slice(0, cut), foot: cut < 0 ? '' : block.slice(cut) }
}
/** The paragraph after its anchor, as the page holds it. */
function paragraph(pageId: number, anchor: string) {
  const { main } = pageOf(pageId)
  const m = main.match(new RegExp(`<span[^>]*id="${anchor}"[^>]*></span>([\\s\\S]*?)</p>`))
  return m ? strip(m[1]) : null
}
/** The note with this marker in the page's footer. */
function note(pageId: number, marker: string) {
  const { foot } = pageOf(pageId)
  const pieces = foot
    .replace(/^<hr>\s*<p class="hamesh">/, '')
    .replace(/<\/p>[\s\S]*$/, '')
    .split(/<br\s*\/?>/)
    .map(strip)
  return pieces.find((p) => p.startsWith(`(${marker}) `)) ?? null
}
const load = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8')) as Data
const allItems = (d: Data) => [...d.book.title_page, ...d.sections.flatMap((s) => s.items)]

/** WCAG contrast of two #rrggbb colours. */
function contrast(a: string, b: string) {
  const lum = (h: string) => {
    const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

describe('the tajweed lessons: in 1.2 (add-on 0072-add148), in every build that carries their data (the build switch removed, add158 §2.1)', () => {
  it('on in every build with the data, off only in one without it: no build switch', () => {
    const cfg = fs.readFileSync(path.join(ROOT, 'web/vite.config.ts'), 'utf8')
    expect(cfg).toContain("__TAJWEED_LESSONS__: JSON.stringify(fs.existsSync(path.resolve(here, 'public/tajweed/tuhfa.json'))),")
    expect(cfg).not.toMatch(/VITE_TAJWEED_LESSONS/)
    expect(fs.readFileSync(path.join(ROOT, 'scripts/ingest/tajweed-build.mjs'), 'utf8')).not.toMatch(/VITE_TAJWEED_LESSONS/)
  })
  it('puts the lesson in the registry, its page a lazy chunk; the lessons merged before stay', () => {
    expect(TAJWEED_LESSONS).toBe(true)
    expect(LESSONS.tajweed).toEqual(TAJWEED_META)
    expect(typeof loadLesson('tajweed')).toBe('function')
    for (const id of ['prayer', 'wudu']) if (fs.existsSync(path.join(ROOT, `web/src/lessons/${id}/meta.ts`))) expect(LESSONS[id], id).toBeTruthy()
  })
  it('keeps the lesson out of the glob of merged lessons, so the switch alone decides (info.ts and page-tajweed.tsx)', () => {
    const dir = path.join(ROOT, 'web/src/lessons/tajweed')
    const files = fs.readdirSync(dir)
    expect(files).not.toContain('meta.ts')
    expect(files.filter((f) => /^lesson-.*\.tsx$/.test(f))).toEqual([])
    // the build makes the data before vite reads __TAJWEED_DATA__, in each of the three builds
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/package.json'), 'utf8')) as { scripts: Record<string, string> }
    for (const k of ['build', 'build:native', 'build:native:android']) {
      const sc = pkg.scripts[k]
      expect(sc.indexOf('tajweed-build.mjs --if-raw'), k).toBeGreaterThan(-1)
      expect(sc.indexOf('tajweed-build.mjs'), k).toBeLessThan(sc.indexOf('vite build'))
    }
  })
})

describe('the tajweed lessons: our own words', () => {
  const langs = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const
  it('exist in the ten languages, with the machine-translation line in the eight and not in ar/en', () => {
    for (const l of langs) {
      expect(TAJWEED_STRINGS[l], l).toBeTruthy()
      expect(TAJWEED_META.title[l], l).toBeTruthy()
      expect(!!TAJWEED_STRINGS[l].mt, l).toBe(l !== 'ar' && l !== 'en')
    }
  })
  it('have no exclamation mark, and no Latin letter in the Arabic (CLAUDE.md §8, §11)', () => {
    for (const l of langs) for (const [k, v] of Object.entries(TAJWEED_STRINGS[l])) expect(String(v), `${l}.${k}`).not.toMatch(/[!！¡]/)
    const { dir: _dir, ...words } = TAJWEED_STRINGS.ar
    for (const v of [...Object.values(words), TAJWEED_META.title.ar]) expect(String(v).replace(/\{\w+\}/g, ''), String(v)).not.toMatch(/[A-Za-z]/)
  })
  it('hold no text of the source: the poem and the commentary are never typed into the code', () => {
    if (!hasData) return
    const d = load(PROCESSED)
    const code = ['web/src/lessons/tajweed', 'web/src/lessons/TajweedLessonsLink.tsx', 'scripts/ingest/tajweed-build.mjs', 'scripts/ingest/tajweed-sources.mjs']
      .flatMap((p) => {
        const f = path.join(ROOT, p)
        return fs.statSync(f).isDirectory() ? fs.readdirSync(f).map((x) => path.join(f, x)) : [f]
      })
      .map((f) => fs.readFileSync(f, 'utf8'))
      .join('\n')
    for (const it of allItems(d).filter((i) => i.kind === 'verse' || i.kind === 'note')) {
      const piece = it.text.split(' ... ')[0].slice(0, 16)
      expect(code.includes(piece), it.id).toBe(false)
    }
  })
})

describe('the tajweed lessons: colours', () => {
  it('reach AA (4.5:1) for every text colour on its background', () => {
    const css = fs.readFileSync(path.join(ROOT, 'web/src/lessons/tajweed/tajweed.css'), 'utf8')
    const tok = (k: string) => css.match(new RegExp(`--${k}: (#[0-9a-f]{6})`))?.[1] as string
    const pairs: [string, string][] = [
      ['text', 'card'], ['text', 'bg'], ['text', 'soft-box'],
      ['muted', 'card'], ['muted', 'bg'], ['muted', 'soft-box'],
      ['azure', 'card'], ['azure', 'bg'], ['azure', 'soft-box'],
      ['on-primary', 'primary'],
    ]
    for (const [f, b] of pairs) expect(contrast(tok(f), tok(b)), `${f} on ${b}`).toBeGreaterThanOrEqual(4.5)
  })
})

describe('the tajweed lessons: the repository', () => {
  it('keeps the built texts out of git (CLAUDE.md §7), the sample at 20 items at most', () => {
    expect(fs.readFileSync(path.join(ROOT, 'web/.gitignore'), 'utf8')).toMatch(/^public\/tajweed\/$/m)
    const tracked = execFileSync('git', ['ls-files', 'web/public/tajweed', 'data/raw', 'data/processed'], { cwd: ROOT, encoding: 'utf8' }).trim()
    expect(tracked).toBe('')
    if (fs.existsSync(SAMPLE)) expect(fs.readFileSync(SAMPLE, 'utf8').trim().split('\n').length).toBeLessThanOrEqual(20)
  })
})

describe.skipIf(!hasData)('the tajweed lessons: the texts are the source’s, each with its reference', () => {
  const d = hasData ? load(PROCESSED) : (null as unknown as Data)

  it('reads only the files fetched (each file’s SHA-256 is its manifest’s, every page answered 200)', () => {
    for (const dir of [SHAMELA, IH])
      for (const r of manifest(dir)) {
        expect(r.http, r.url).toBe(200)
        expect(crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, r.file))).digest('hex'), r.file).toBe(r.sha256)
      }
  })

  it('ships to the app exactly what was built (web/public/tajweed/tuhfa.json)', () => {
    if (!fs.existsSync(APP)) return
    const a = load(APP)
    expect(a.sections).toEqual(d.sections)
    expect(a.book).toEqual(d.book)
    expect(a.islamhouse).toEqual(d.islamhouse)
  })

  it('has every verse, heading and title line byte for byte as its paragraph on the page', () => {
    let n = 0
    for (const it of allItems(d).filter((i) => i.kind !== 'note')) {
      const want = paragraph(it.ref.page_id, it.ref.anchor!)
      expect(Buffer.from(it.text), it.id).toEqual(Buffer.from(want ?? '\u0000missing'))
      n++
    }
    expect(n).toBeGreaterThan(60)
  })

  it('has every note of al-Dabbaa byte for byte as in the page’s footer, under the paragraph that carries its marker', () => {
    const items = allItems(d)
    const notes = items.filter((i) => i.kind === 'note')
    expect(notes.length).toBeGreaterThan(0)
    for (const it of notes) {
      expect(Buffer.from(it.text), it.id).toEqual(Buffer.from(note(it.ref.page_id, it.marker!) ?? '\u0000missing'))
      const of = items.find((x) => x.id === it.of)!
      expect(of.ref.page_id, it.id).toBe(it.ref.page_id)
      expect(of.text, it.id).toContain(`(${it.marker})`)
    }
  })

  it('leaves nothing out: every paragraph and note of pages 1–8 is in the lesson once, in the page’s order', () => {
    const items = allItems(d)
    for (const p of d.book.pages) {
      const { main, foot } = pageOf(p.page_id)
      const anchors = [...main.matchAll(/<span[^>]*\bid="(p\d+)"/g)].map((m) => m[1])
      const mine = items.filter((i) => i.kind !== 'note' && i.ref.page_id === p.page_id).map((i) => i.ref.anchor)
      expect(mine, `page ${p.page_id}`).toEqual(anchors)
      const markers = [...foot.matchAll(/(?:^|<br \/>|<p class="hamesh">)\(([٠-٩]+)\) /g)].map((m) => m[1])
      const mineNotes = items.filter((i) => i.kind === 'note' && i.ref.page_id === p.page_id).map((i) => i.marker)
      expect([...mineNotes].sort(), `notes of page ${p.page_id}`).toEqual([...markers].sort())
    }
  })

  it('gives every item its reference: book 9632, its page, its paragraph anchor, and the page’s address', () => {
    const pages = new Map(manifest(SHAMELA).map((r) => [r.file, r.url]))
    for (const it of allItems(d)) {
      expect(it.ref.book, it.id).toBe(9632)
      expect(it.ref.page, it.id).toMatch(/^\d+$/)
      const pageUrl = `https://shamela.ws/book/9632/${it.ref.page_id}`
      expect(pages.get(`${it.ref.page_id}.html`), it.id).toBe(pageUrl)
      expect(it.ref.url, it.id).toBe(it.kind === 'note' ? pageUrl : `${pageUrl}#${it.ref.anchor}`)
      const printed = fs.readFileSync(path.join(SHAMELA, `${it.ref.page_id}.html`), 'utf8').match(/data-page-num="([^"]*)"/)?.[1]
      expect(it.ref.page, it.id).toBe(printed)
    }
  })

  it('splits the book by its own table of contents, and a verse has its two halves', () => {
    const html = fs.readFileSync(path.join(SHAMELA, 'index.html'), 'utf8')
    const toc = [...html.slice(html.indexOf('betaka-index')).matchAll(/href="https:\/\/shamela\.ws\/book\/9632\/(\d+)">([^<]*)<\/a>/g)].map((m) => m[2].trim())
    expect(d.sections.map((s) => s.toc_title)).toEqual(toc)
    for (const s of d.sections) expect(s.items[0].kind, s.id).toBe('heading')
    for (const it of allItems(d).filter((i) => i.kind === 'verse')) expect(it.text.split(' ... ').length, it.id).toBe(2)
  })

  it('shows the book’s card line for line as the book’s page writes it', () => {
    const html = fs.readFileSync(path.join(SHAMELA, 'index.html'), 'utf8')
    const card = html.slice(html.indexOf('بطاقة الكتاب وفهرس الموضوعات')).match(/<div style="line-height: 1.8;">([\s\S]*?)<\/div>/)![1]
    expect(d.book.card).toEqual(card.split(/<br \/>/).map(strip).filter(Boolean))
  })

  it('lists the inventory’s IslamHouse books, each title and contributor as its page shows it, with its link', () => {
    expect(d.islamhouse.map((b) => `${b.lang}-${b.id}`)).toEqual(ISLAMHOUSE_BOOKS.map((b: { lang: string; id: number }) => `${b.lang}-${b.id}`))
    const shown = (h: string) => entities(h.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()
    for (const b of d.islamhouse) {
      expect(b.url).toBe(`https://islamhouse.com/${b.lang}/books/${b.id}/`)
      const html = fs.readFileSync(path.join(IH, `${b.lang}-${b.id}.html`), 'utf8')
      expect(b.title, b.url).toBe(shown(html.match(/<h1[^>]*>\s*<b>([\s\S]*?)<\/b>/)![1]))
      const page = shown(html)
      for (const l of b.lines) {
        expect(page.includes(l.label), `${b.url} ${l.label}`).toBe(true)
        for (const n of l.names) expect(page.includes(n), `${b.url} ${n}`).toBe(true)
      }
      // no machine translation here: nothing but what the page says, and no language outside the ten
      expect(['en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']).toContain(b.lang)
    }
  })

  it('keeps the sample to items of the build, unchanged', () => {
    const ids = new Map(allItems(d).map((i) => [i.id, i.text]))
    const rows = fs.readFileSync(SAMPLE, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Item)
    expect(rows.length).toBeLessThanOrEqual(20)
    for (const r of rows) expect(ids.get(r.id), r.id).toBe(r.text)
  })
})
