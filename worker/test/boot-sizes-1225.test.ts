// The sizes of the recitations' files (web/src/config/recitation-sizes.json, 39 KB gzip) are read by the screens that show
// a size, not before the first screen (web/src/quran/downloads.ts readSizes; docs/PERFORMANCE.md). Until they are here
// nothing says «0»; then every size is the one it was. The first screen's budget itself: budget-0072-add160.test.ts.
import fs from 'node:fs'
import path from 'node:path'
import { createElement as h } from '../../web/node_modules/react'
import { renderToStaticMarkup } from '../../web/node_modules/react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const DATA = JSON.parse(read('web/src/config/recitation-sizes.json')) as Record<string, number[]>
const store = new Map<string, string>([
  ['imuslim.reciter.v1', '54'],
  // one sura on the device, with the bytes it was saved with
  ['imuslim.downloads.v1', JSON.stringify({ 54: { 1: 850_123 } })],
])
globalThis.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), clear: () => store.clear(), key: () => null, length: 0 } as Storage

const dl = await import('../../web/src/quran/downloads')
const D = await import('../../web/src/v2/reading/Downloads')
const { DOWNLOADS } = await import('../../web/src/quran/download-strings')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
type Lang = keyof typeof STRINGS
const render = (lang: Lang, node: unknown) =>
  renderToStaticMarkup(h(I18nContext.Provider, { value: { lang, t: STRINGS[lang], content: lang, world: null } as never }, node as never))

describe('the recitations\u2019 sizes, after the first screen', () => {
  it('no file reads the table with the app: one lazy import, in downloads.ts', () => {
    const src = read('web/src/quran/downloads.ts')
    expect(src).not.toMatch(/^import [^\n]*recitation-sizes/m)
    expect(src.match(/import\('\.\.\/config\/recitation-sizes\.json'\)/g)).toHaveLength(1)
    const all: string[] = []
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
        const p = `${dir}/${e.name}`
        if (e.isDirectory()) walk(p)
        else if (/\.tsx?$/.test(e.name) && /['"][^'"]*recitation-sizes\.json['"]/.test(read(p))) all.push(p)
      }
    }
    walk('web/src')
    expect(all).toEqual(['web/src/quran/downloads.ts'])
  })
  it('the four screens that show a size read it, and the confirmation waits for it', () => {
    const page = read('web/src/v2/reading/Downloads.tsx')
    expect(page.match(/^  useSizes\(\)$/gm)).toHaveLength(3)
    expect(page).toMatch(/const ask = async [^\n]*\n\s+await readSizes\(\)\n/)
    expect(read('web/src/v2/polish/reciters/DownloadsPremium.tsx')).toMatch(/^  useSizes\(\)$/m)
    // whoever else says a size says what is on the device, or a package's own
    for (const f of ['web/src/components/Sheets.tsx', 'web/src/v2/polish/settings/SettingsPremium.tsx', 'web/src/v2/reading/ReaderDisplay.tsx']) expect(read(f), f).not.toMatch(/suraBytes|reciterBytes|rangeLeft/)
  })
  it('before it is read: a sura on the device has its own bytes, another none, and no screen says «0»', () => {
    expect(dl.sizesHere(54)).toBe(false)
    expect(dl.suraBytes(54, 1)).toBe(850_123)
    expect(dl.suraBytes(54, 2)).toBe(0)
    for (const lang of ['ar', 'en', 'ur'] as Lang[]) {
      const t = DOWNLOADS[lang]
      const zero = dl.formatBytes(0, lang)
      expect(render(lang, h(D.SuraDownload, { sura: 2 }))).toContain(`>${t.download}<`)
      const card = render(lang, h(D.MushafDownload))
      expect(card).toContain('<p class="rd-row-sub">\u00a0</p>')
      for (const x of [card, render(lang, h(D.DownloadsPage)), render(lang, h(D.SuraDownload, { sura: 2 }))]) expect(x, lang).not.toContain(zero)
    }
  })
  it('once read: every size as the table has it, the screens drawn again with it', async () => {
    const was = dl.downloadsNow()
    await dl.readSizes()
    expect(dl.downloadsNow()).not.toBe(was) // useDownloads gives its screens a new state
    expect(dl.sizesHere(54)).toBe(true)
    for (const [r, list] of Object.entries(DATA)) {
      for (const [i, b] of list.entries()) if (dl.suraBytes(Number(r), i + 1) !== b) throw new Error(`${r}:${i + 1}`)
      expect(dl.reciterBytes(Number(r))).toBe(list.reduce((a, b) => a + b, 0))
    }
    for (const lang of ['ar', 'en', 'ur'] as Lang[]) {
      expect(render(lang, h(D.SuraDownload, { sura: 2 }))).toContain(dl.formatBytes(DATA['54'][1], lang))
      expect(render(lang, h(D.MushafDownload))).toContain(dl.formatBytes(dl.reciterBytes(54), lang))
    }
    // asked for again, nothing is read twice
    const now = dl.downloadsNow()
    await dl.readSizes()
    expect(dl.downloadsNow()).toBe(now)
  })
  it('a read that failed (the web, a connection that dropped): no question about «0», and asked for again when it is back', async () => {
    let fail = true
    vi.resetModules()
    vi.doMock('../../web/src/config/recitation-sizes.json', () => {
      if (fail) throw new Error('Failed to fetch dynamically imported module')
      return { default: DATA }
    })
    const web = await import('../../web/src/quran/downloads')
    await web.readSizes()
    expect(web.sizesHere(54)).toBe(false)
    fail = false
    await web.readSizes()
    expect(web.reciterBytes(54)).toBe(DATA['54'].reduce((a, b) => a + b, 0))
    vi.doUnmock('../../web/src/config/recitation-sizes.json')
    // the hook asks on «online», and the question opens on a known size alone
    expect(read('web/src/quran/downloads.ts')).toMatch(/window\.addEventListener\('online', read\)\n\s+return \(\) => window\.removeEventListener\('online', read\)/)
    expect(read('web/src/v2/reading/Downloads.tsx')).toMatch(/const known = sizesHere\(reciter\.read\)\n\s+setNoSizes\(!known\)\n\s+if \(known\) setConfirm\(/)
  })
})
