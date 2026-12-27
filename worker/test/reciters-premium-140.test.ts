// «القرّاء» and «التنزيلات» in the premium design (relay/w1/topics/reciters-premium.md B22, with its addendum 03:05;
// web/src/v2/polish/reciters), behind VITE_POLISH_RECITERS:
//   - off (the switch unset, as here), both pages as they were: every branch reads VITE_POLISH_RECITERS === 'on' where it
//     is written, the premium modules are reached only lazily, and MushafDownload and «التنزيلات» render the markup of
//     ramadan-148 (e0c456d37), the base file rendered beside today's; nothing reads or writes the new key;
//   - nothing removed: the search, the chips, the star, the chosen mark, MushafDownload with «من سورة إلى سورة», every
//     action of the downloads page with its confirmation, the mobile-data warning, ReciterAvatar with its photos;
//   - «التنزيل على الواي فاي فقط»: on by default; on mobile data the queue pauses before its next sura and goes on by
//     itself on Wi-Fi, also after the app was closed; with the switch off nothing waits and the warning stays;
//   - «استمع لنموذج: الفاتحة»: the reciter's own recording, from the device when downloaded, else from his server as
//     «استمع» plays it; one at a time; stopped when the page is left; with no connection and no download, disabled;
//   - the words in all 32 languages, in the premium chunk only (no block in the packs), no exclamation mark;
//   - the two Gemini images byte for byte, registered in COMPONENTS.csv and AI_USE.md.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, String(v))
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
  key = (i: number) => [...this.m.keys()][i] ?? null
  get length() {
    return this.m.size
  }
}
const store = new MemStorage()
vi.stubGlobal('localStorage', store)
vi.stubGlobal('sessionStorage', new MemStorage())
vi.stubGlobal('location', new URL('https://example.invalid/'))
// al-Sudais (54) with two suras on the device, al-Afasy (123) with one
const INDEX = { '54': { '1': 812_000, '2': 68_200_000 }, '123': { '36': 6_900_000 } }
store.setItem('imuslim.downloads.v1', JSON.stringify(INDEX))
store.setItem('imuslim.reciter.v1', '54')

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const git = (...a: string[]) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' })

// the base file of ramadan-148, rendered beside today's (outside web/src, its relative imports pointed at today's files)
const BASE = 'e0c456d37'
const TMP = path.join(ROOT, 'web/.rcp140-base')
fs.mkdirSync(TMP, { recursive: true })
const baseCopy = (f: string, as: string) => {
  const dir = path.dirname(path.join(ROOT, f))
  const src = git('show', `${BASE}:${f}`).replace(/(from |import\(|import )'(\.{1,2}\/[^']+)'/g, (_, k, rel) => `${k}'${path.resolve(dir, rel)}'`)
  fs.writeFileSync(path.join(TMP, as), `import React from 'react'\n${src}`)
}
baseCopy('web/src/v2/reading/Downloads.tsx', 'Downloads.tsx')
afterAll(() => fs.rmSync(TMP, { recursive: true, force: true }))

const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const D = await import('../../web/src/v2/reading/Downloads')
const DB = await import('../../web/.rcp140-base/Downloads')
const { DOWNLOADS } = await import('../../web/src/quran/download-strings')
const { surasHere } = await import('../../web/src/quran/suras-here')
const { RECITERS_PREMIUM_TEXT, totalLabel } = await import('../../web/src/v2/polish/reciters/strings-reciters-premium')
const W = await import('../../web/src/v2/polish/reciters/wifi-only')
const { LANG_REGISTRY, PACK_LANGS } = await import('../../shared/langs')
const { isUserKey } = await import('../../web/src/storage/device')
const { CLOUD_KEYS } = await import('../../web/src/storage/cloud')
const { planErase, SETTINGS_KEYS } = await import('../../web/src/storage/erase')

type Lang = keyof typeof STRINGS
const ctx = (lang: Lang) => ({ lang, t: STRINGS[lang], content: lang, world: null })
const render = (lang: Lang, node: unknown) => renderToStaticMarkup(h(I18nContext.Provider, { value: ctx(lang) }, node as never))
const SWITCH = /import\.meta\.env\.VITE_POLISH_RECITERS === 'on'/

describe('off: «القرّاء» and «التنزيلات» as they were (ramadan-148)', () => {
  it('the premium modules are reached only lazily, behind the switch, from two files', () => {
    const hits = git('grep', '-lE', '--untracked', "(from |import\\()'[./]+(v2/)?polish/reciters/", '--', 'web/src').trim().split('\n')
    // and the same pages in «حبر», a lazy chunk of their own behind this switch and VITE_THEME_INK (quran/Quran.tsx)
    const INK = ['web/src/theme/reciters/DownloadsInk.tsx', 'web/src/theme/reciters/RecitersInk.tsx']
    expect(hits.filter((f) => !f.startsWith('web/src/v2/polish/reciters/')).sort()).toEqual(['web/src/quran/Quran.tsx', 'web/src/quran/downloads.ts', ...INK])
    for (const f of INK) expect(read('web/src/quran/Quran.tsx')).toContain(`import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_RECITERS === 'on' ? lazy(() => import('../theme/reciters/${path.basename(f, '.tsx')}')) : null`)
    for (const f of ['web/src/quran/Quran.tsx', 'web/src/quran/downloads.ts']) {
      const src = read(f)
      expect(src, f).not.toMatch(/^import [^\n]*polish\/reciters/m)
      for (const line of src.split('\n').filter((l) => /import\('[./]+(v2\/)?polish\/reciters/.test(l))) expect(line, f).toMatch(SWITCH)
    }
    const q = read('web/src/quran/Quran.tsx')
    expect(q).toMatch(/const RecitersPremium = import\.meta\.env\.VITE_POLISH_RECITERS === 'on' \? lazy\(\(\) => import\('\.\.\/v2\/polish\/reciters\/RecitersPremium'\)\) : null/)
    expect(q).toMatch(/const DownloadsPremium = import\.meta\.env\.VITE_POLISH_RECITERS === 'on' \? lazy\(\(\) => import\('\.\.\/v2\/polish\/reciters\/DownloadsPremium'\)\) : null/)
    expect(q).toMatch(/const ornate =\n\s+import\.meta\.env\.VITE_POLISH_RECITERS === 'on' && RecitersPremium \? \(/)
    expect(q).toMatch(/const ornate =\n\s+import\.meta\.env\.VITE_POLISH_RECITERS === 'on' && DownloadsPremium \? \(/)
    // downloads.ts: the gate in the queue and the module's start, each behind the switch
    const dl = read('web/src/quran/downloads.ts')
    expect(dl).toMatch(/if \(import\.meta\.env\.VITE_POLISH_RECITERS === 'on' && wifiHold && \(await wifiHold\(\)\)\) break/)
    expect(dl).toMatch(/if \(import\.meta\.env\.VITE_POLISH_RECITERS === 'on'\) void import\('\.\.\/v2\/polish\/reciters\/wifi-only'\)/)
    // MushafDownload: the slot, its context and both its uses behind the switch
    const dn = read('web/src/v2/reading/Downloads.tsx')
    expect(dn).toMatch(/export const RecitersSlot = import\.meta\.env\.VITE_POLISH_RECITERS === 'on' \? createContext/)
    expect(dn).toMatch(/const P = import\.meta\.env\.VITE_POLISH_RECITERS === 'on' && RecitersSlot \? useContext\(RecitersSlot\) : null/)
    expect(dn.match(/import\.meta\.env\.VITE_POLISH_RECITERS === 'on' && P\?\.(waiting|cellular)/g)).toEqual(['import.meta.env.VITE_POLISH_RECITERS === \'on\' && P?.waiting', 'import.meta.env.VITE_POLISH_RECITERS === \'on\' && P?.cellular'])
    // the base page itself is untouched
    expect(git('diff', '--name-only', BASE, '--', 'web/src/v2/reading/ReciterAvatar.css', 'web/src/v2/reading/downloads.css').trim()).toBe('')
    // the avatar's letter is the name's as the list writes it, with no title before it (the council of 25 December 2026, item 19)
    expect(
      read('web/src/v2/reading/ReciterAvatar.tsx')
        .replace("import { reciterLabel, type Reciter } from '../../quran/recitation'", "import type { Reciter } from '../../quran/recitation'")
        .replace("reciterLabel(reciter, 'ar').trim().charAt(0)", 'reciter.name.ar.trim().charAt(0)'),
    ).toBe(git('show', `${BASE}:web/src/v2/reading/ReciterAvatar.tsx`))
    // but for a long word's break in the words Android 10's web view knows (leftovers-1225.test.ts): the same line on every other
    expect(read('web/src/v2/reading/Reciters.tsx').replace("overflowWrap: 'anywhere', wordBreak: 'break-word'", "overflowWrap: 'anywhere'")).toBe(git('show', `${BASE}:web/src/v2/reading/Reciters.tsx`))
    // reading.css but for two things outside the page: the opening words of an ayah, which wrap since the council of 24 Dec
    // 2026 (item 9), and the ayat inside Ibn Kathir's English in the app's Naskh, by the language their paragraphs carry
    // (gate-rest-1225; arabic-type-talal1216.test.ts); and, by «لا نصّين أو زرّين بينهما أقل من 8pt» (Talal, 16 December, CLAUDE.md §8),
    // the chips 8 points apart where they were 6, «اشرح لي بلغتي» 8 under the source's line, and the words of two reciters' rows 8
    // where a name takes two lines (rules-screens-1225.spec.ts)
    const css = (s: string) => s.replace(/\/\*(?:(?!\*\/)[\s\S])*\*\/\s*\.rd-first \{[^}]*\}/, '')
    const was = git('show', `${BASE}:web/src/v2/reading/reading.css`)
    const [amiri, naskh] = [".rd-qf p[dir='rtl'] {\n  font-family: 'Amiri', var(--font-ar, serif);", ".rd-qf p[lang='ar'] {\n  font-family: var(--font-text);"]
    const [six, eight] = [6, 8].map((n) => `.rd-chips {\n  display: flex;\n  flex-wrap: wrap;\n  gap: ${n}px;\n}`)
    const source = '/* The source line under every part (V2 rule 1) and its «about the source» facts. */\n'
    const explain = '/* «Explain in my language» 8 points under the source\'s line, two lines long on a narrow phone (CLAUDE.md §8, 16 December). */\n.rd-section .explain-btn {\n  margin-top: 8px;\n}\n'
    const row = '.rd-reciter {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  min-height: 68px;\n'
    const apart = '  /* a name on two lines makes its row taller, so the words of two rows keep 8 px between them (CLAUDE.md §8); a row of one\n     line stays 68 with these and its line */\n  padding: 4px 0 3px;\n'
    for (const x of [amiri, six, source, row]) expect(was.split(x)).toHaveLength(2)
    // …and the search's box, whose line shows where the writing is, as the languages' search has it (27 December 2026: it showed nothing)
    const field = '.rd-search input {'
    const focus = '/* where the writing is: the box\'s own line, as the languages\' search has it (lang.css); the field draws no ring */\n.rd-search:focus-within {\n  border-color: var(--primary);\n}\n'
    expect(css(was).split(field)).toHaveLength(2)
    expect(css(read('web/src/v2/reading/reading.css'))).toBe(css(was).replace(amiri, naskh).replace(six, eight).replace(source, explain + source).replace(row, row + apart).replace(field, focus + field))
    expect(import.meta.env.VITE_POLISH_RECITERS).toBeUndefined()
  })
  for (const lang of ['ar', 'en', 'ur'] as Lang[]) {
    it(`${lang}: MushafDownload and «التنزيلات» render as on ramadan-148`, async () => {
      // the table of sizes is read by the page now, not before the first screen (boot-sizes-1225.test.ts): once it is here
      await (await import('../../web/src/quran/downloads')).readSizes()
      expect(render(lang, h(D.MushafDownload))).toBe(render(lang, h(DB.MushafDownload)))
      // «١١٤ سورة، ١٫٢ غ.ب»: the comma for the dot beside a number (the council of 24 Dec 2026, item 2)
      // and in Arabic a reciter's suras counted, «سورتان، ١٨ م.ب», for the label «السور: ٢، ١٨ م.ب» (the council of 25 Dec 2026, item 15)
      const apart = (html: string) =>
        html
          .replace(/ · |، /g, ' | ')
          .replace(/السور: ([٠-٩]+) \| ([^<]*)/g, (_, n: string, size: string) => surasHere(DOWNLOADS.ar, Number(n.replace(/./g, (d) => String(d.charCodeAt(0) - 0x660))), size, 'ar').replace('، ', ' | '))
      expect(apart(render(lang, h(D.DownloadsPage)))).toBe(apart(render(lang, h(DB.DownloadsPage))))
      expect(render(lang, h(D.SuraDownload, { sura: 1 }))).toBe(render(lang, h(DB.SuraDownload, { sura: 1 })))
      // the page still lists what is downloaded, with its delete
      expect(render(lang, h(D.DownloadsPage))).toContain(DOWNLOADS[lang].removeReciter)
    })
  }
  it('off, the base pages never touch the new key', () => {
    const touched: string[] = []
    const { getItem, setItem } = store
    store.getItem = (k) => (k === W.WIFI_KEY && touched.push(k), getItem(k))
    store.setItem = (k, v) => (k === W.WIFI_KEY && touched.push(k), setItem(k, v))
    try {
      for (const lang of ['ar', 'en'] as Lang[]) {
        render(lang, h(D.MushafDownload))
        render(lang, h(D.DownloadsPage))
      }
      expect(touched).toEqual([])
      W.loadWifiPref(store)
      expect(touched).toEqual([W.WIFI_KEY]) // the watch sees the module's own read
    } finally {
      Object.assign(store, { getItem, setItem })
    }
    // its literal lives in the premium module, and in erase.ts's settings (kept by «احذف نشاطي», decision 104)
    expect(git('grep', '-l', '--untracked', 'imuslim.downloads.wifiOnly.v1', '--', 'web/src').trim().split('\n').sort()).toEqual(['web/src/storage/erase.ts', 'web/src/v2/polish/reciters/wifi-only.ts'])
  })
})

describe('nothing removed', () => {
  const rp = read('web/src/v2/polish/reciters/RecitersPremium.tsx')
  const dp = read('web/src/v2/polish/reciters/DownloadsPremium.tsx')
  it('«القرّاء»: the search, the chips, the favourites, the star, the chosen mark, the whole-sura group, MushafDownload, the notes', () => {
    for (const x of [
      'role="search"',
      'id="reciter-q"',
      '<Chips<string>',
      "value: 'fav'",
      'riwayat.map',
      'toggleFavReciter(x.read)',
      'aria-pressed={isChosen}',
      'r.chosenReciter',
      'setReciter(x.read)',
      'reciters-whole',
      '<MushafDownload />',
      'r.noReciters',
      'r.recitersNote',
      'qf-reciters-credit',
      '<ReciterAvatar reciter={x} />',
      '<ReciterAvatar reciter={chosen} large />',
    ])
      expect(rp, x).toContain(x)
  })
  it('«التنزيلات»: open a reciter, delete a sura, delete all with the same confirmation; pause, resume, cancel', () => {
    for (const x of ['aria-expanded={open === read}', 'deleteSura(opened.read, s)', 't.removeSura', 't.removeReciter', 't.removeReciterConfirm', 'deleteReciter(read)', 'onClick={pauseAll}', 'onClick={resumeAll}', 'onClick={cancelAll}', 'disabled={!online}', 'downloads-delete-', '<ReciterAvatar reciter={r} />'])
      expect(dp, x).toContain(x)
  })
  it('the mobile-data warning stays when the switch is off: the slot gives a note only while it is on', () => {
    expect(rp).toMatch(/cellular: wifi\.on \? \(/)
    expect(read('web/src/v2/reading/Downloads.tsx')).toContain("fmt(t.cellular, { size: formatBytes(confirm.range ? range.bytes : left, lang) })")
  })
})

describe('«التنزيل على الواي فاي فقط»: the rule', () => {
  beforeEach(() => store.removeItem(W.WIFI_KEY))
  it('on by default; kept under one user key, on this device (not iCloud), kept by «احذف نشاطي»', () => {
    expect(W.loadWifiPref(store)).toEqual({ on: true, wait: null })
    store.setItem(W.WIFI_KEY, 'garbage')
    expect(W.loadWifiPref(store)).toEqual({ on: true, wait: null })
    W.saveWifiPref({ on: false, wait: null }, store)
    expect(W.loadWifiPref(store)).toEqual({ on: false, wait: null })
    expect(isUserKey(W.WIFI_KEY)).toBe(true)
    expect(Object.keys(CLOUD_KEYS)).not.toContain(W.WIFI_KEY)
    const plan = planErase(new Map([[W.WIFI_KEY, '{"on":false,"wait":null}']]), { withLangPlace: true })
    expect(plan.keep).toContain(W.WIFI_KEY)
    expect(SETTINGS_KEYS).toContain(W.WIFI_KEY)
  })
  it('mobile data pauses a running queue and waits; Wi-Fi resumes only the queue that waited', () => {
    const on = { on: true, wait: null }
    const run = { read: 54, paused: false }
    expect(W.wifiStep(on, run, 'cellular')).toEqual({ pause: true, resume: false, next: { on: true, wait: 54 } })
    expect(W.wifiStep({ on: true, wait: 54 }, { read: 54, paused: true }, 'wifi')).toEqual({ pause: false, resume: true, next: { on: true, wait: null } })
    // a queue the person paused (no wait) stays paused on Wi-Fi
    expect(W.wifiStep(on, { read: 54, paused: true }, 'wifi')).toEqual({ pause: false, resume: false, next: on })
    // the switch off: nothing waits, the queue runs on mobile data
    expect(W.wifiStep({ on: false, wait: null }, run, 'cellular')).toEqual({ pause: false, resume: false, next: { on: false, wait: null } })
    // no connection: nothing changes; unknown (a browser that cannot tell): nothing waits
    expect(W.wifiStep(on, run, 'none').pause).toBe(false)
    expect(W.wifiStep(on, run, 'unknown').pause).toBe(false)
    // no queue: an old wait is dropped
    expect(W.wifiStep({ on: true, wait: 54 }, null, 'wifi').next).toEqual({ on: true, wait: null })
    // another reciter's queue never takes an old wait
    expect(W.wifiStep({ on: true, wait: 123 }, { read: 54, paused: true }, 'wifi').resume).toBe(false)
  })
})

describe('«التنزيل على الواي فاي فقط»: the queue, with the switch on (the module as a build with it on runs it)', () => {
  type Conn = { type: string } & EventTarget
  // a new connection and window for each opening of the app: the modules of an earlier opening keep their listeners
  let conn = Object.assign(new EventTarget(), { type: 'cellular' }) as Conn
  let win = new EventTarget()
  const fetched: string[] = []
  // each file's answer may take a moment, so a change of connection can come while a sura is on its way
  let delay = 0
  const cache = new Map<string, Response>()
  const setup = async () => {
    vi.resetModules()
    vi.stubEnv('VITE_POLISH_RECITERS', 'on')
    conn = Object.assign(new EventTarget(), { type: conn.type }) as Conn
    win = new EventTarget()
    vi.stubGlobal('navigator', { onLine: true, connection: conn, userAgent: 'node' })
    vi.stubGlobal('window', Object.assign(win, { dispatchEvent: win.dispatchEvent.bind(win) }))
    vi.stubGlobal('caches', {
      open: async () => ({
        put: async (u: string, r: Response) => void cache.set(u, r.clone()),
        match: async (u: string) => cache.get(u)?.clone(),
        delete: async (u: string) => cache.delete(u),
      }),
    })
    vi.stubGlobal('fetch', async (u: string) => {
      fetched.push(String(u))
      if (delay) await new Promise((r) => setTimeout(r, delay))
      if (/\.json$/.test(String(u))) return new Response('{"ayat":[]}', { status: 200 })
      return new Response(new Uint8Array(1000), { status: 200, headers: { 'content-length': '1000' } })
    })
    const dl = await import('../../web/src/quran/downloads')
    const w = await import('../../web/src/v2/polish/reciters/wifi-only')
    // the module started with downloads.ts (its lazy import behind the switch)
    await vi.waitFor(() => expect(w.useWifiPref).toBeTruthy())
    await new Promise((r) => setTimeout(r, 20))
    return { dl, w }
  }
  const settle = () => new Promise((r) => setTimeout(r, 60))
  afterAll(() => {
    vi.unstubAllEnvs()
  })

  it('on mobile data the range waits before its first sura; Wi-Fi resumes it by itself; done', async () => {
    store.clear()
    conn.type = 'cellular'
    fetched.length = 0
    const { dl, w } = await setup()
    dl.downloadRange(92, 1, 3)
    await settle()
    expect(dl.downloadsNow().queue).toMatchObject({ read: 92, paused: true, left: [1, 2, 3] })
    expect(fetched.filter((u) => u.endsWith('.mp3'))).toEqual([])
    expect(w.loadWifiPref()).toEqual({ on: true, wait: 92 })
    // Wi-Fi: the change event, then the queue goes on with no press
    conn.type = 'wifi'
    conn.dispatchEvent(new Event('change'))
    await vi.waitFor(() => expect(dl.downloadsNow().queue).toBeNull(), { timeout: 2000 })
    expect(dl.downloadedSuras(92)).toEqual([1, 2, 3])
    expect(w.loadWifiPref().wait).toBeNull()
  })
  it('mobile data while it runs: it pauses after the sura on its way, and goes on on Wi-Fi', async () => {
    store.clear()
    conn.type = 'wifi'
    delay = 40
    const { dl } = await setup()
    dl.downloadRange(92, 10, 14)
    await vi.waitFor(() => expect(dl.downloadsNow().job?.sura).toBe(10))
    conn.type = 'cellular'
    conn.dispatchEvent(new Event('change'))
    // the queue is paused as soon as the change is read, and the sura on its way finishes
    await vi.waitFor(() => expect(dl.downloadsNow().queue?.paused).toBe(true))
    await vi.waitFor(() => expect(dl.downloadsNow().job).toBeNull())
    const before = dl.downloadedSuras(92).length
    expect(before).toBeLessThanOrEqual(2)
    await settle()
    await settle()
    expect(dl.downloadedSuras(92).length).toBe(before)
    expect(dl.downloadsNow().queue).toMatchObject({ read: 92, paused: true })
    conn.type = 'wifi'
    conn.dispatchEvent(new Event('change'))
    await vi.waitFor(() => expect(dl.downloadedSuras(92)).toEqual([10, 11, 12, 13, 14]), { timeout: 3000 })
    delay = 0
  })
  it('the switch off: nothing waits on mobile data (the warning of the confirmation stays); turned off while waiting, it goes on', async () => {
    store.clear()
    conn.type = 'cellular'
    const { dl, w } = await setup()
    dl.downloadRange(92, 20, 21)
    await settle()
    expect(dl.downloadsNow().queue?.paused).toBe(true)
    w.setWifiOnly(false)
    await vi.waitFor(() => expect(dl.downloadedSuras(92)).toEqual([20, 21]), { timeout: 2000 })
    expect(w.loadWifiPref()).toEqual({ on: false, wait: null })
    dl.downloadRange(92, 30, 30)
    await vi.waitFor(() => expect(dl.downloadedSuras(92)).toContain(30), { timeout: 2000 })
  })
  it('after the app was closed: a queue that waited for Wi-Fi goes on by itself; one the person paused stays paused', async () => {
    store.clear()
    conn.type = 'cellular'
    let { dl } = await setup()
    dl.downloadRange(92, 40, 41)
    await settle()
    expect(dl.downloadsNow().queue?.paused).toBe(true)
    // closed; opened again on Wi-Fi: the stored queue and the stored wait
    conn.type = 'wifi'
    ;({ dl } = await setup())
    await vi.waitFor(() => expect(dl.downloadedSuras(92)).toEqual([40, 41]), { timeout: 2000 })
    // the person's own pause: kept across a relaunch, as before
    conn.type = 'wifi'
    dl.downloadRange(92, 50, 60)
    dl.pauseAll()
    await settle()
    const had = dl.downloadedSuras(92).length
    ;({ dl } = await setup())
    await settle()
    expect(dl.downloadsNow().queue?.paused).toBe(true)
    expect(dl.downloadedSuras(92).length).toBe(had)
    dl.resumeAll()
    await vi.waitFor(() => expect(dl.downloadsNow().queue).toBeNull(), { timeout: 3000 })
  })
})

describe('«استمع لنموذج: الفاتحة»: his own recording', () => {
  const src = read('web/src/v2/polish/reciters/sample.ts')
  it('from the device when downloaded, else his server\'s file as «استمع» plays it; never a machine voice', () => {
    // a downloaded al-Fatiha is read from the device first, awaited, never his server (which fails offline)
    expect(src).toMatch(/localUrl\(r\.read, FATIHA\) \?\? \(isDownloaded\(r\.read, FATIHA\) \|\| r\.qf \? null : `\$\{r\.server\}001\.mp3`\)/)
    expect(src).toMatch(/const local = await prepareSample\(r\)\n {2}if \(local\) return local\n {2}if \(!r\.qf\) return `\$\{r\.server\}001\.mp3`/)
    // the player's own address for the same sura (recitation.ts audioUrl)
    expect(read('web/src/quran/recitation.ts')).toContain("`${reciter.server}${String(sura).padStart(3, '0')}.mp3`")
    expect(src).not.toMatch(/speechSynthesis|SpeechSynthesisUtterance/)
    expect(src).toMatch(/window\.addEventListener\('recitation-start'/)
  })
  it('stopped when the page is left (both pages), one at a time, the player stopped first', () => {
    expect(read('web/src/v2/polish/reciters/RecitersPremium.tsx')).toMatch(/useEffect\(\(\) => \(\) => stopSample\(\), \[\]\)/)
    expect(read('web/src/v2/polish/reciters/DownloadsPremium.tsx')).toMatch(/useEffect\(\(\) => \(\) => stopSample\(\), \[\]\)/)
    expect(src).toMatch(/export function playSample\(r: Reciter\) \{\n {2}stopSample\(\)/)
    expect(src).toMatch(/if \(getRecitation\(\)\.status !== 'idle'\) stopRecitation\(\)/)
  })
  it('with no connection and no download: disabled, with t.failed', () => {
    const rp = read('web/src/v2/polish/reciters/RecitersPremium.tsx')
    expect(rp).toMatch(/const sampleOff = \(x: Reciter\) => !canSample\(x\) \|\| \(!online && !sampleHere\(x\)\)/)
    expect(rp).toMatch(/\{t\.failed\}/)
  })
})

describe('the words: 32 languages, in the premium chunk only, no exclamation mark', () => {
  const keys = Object.keys(RECITERS_PREMIUM_TEXT.ar)
  it('every key in every language; the placeholders kept; no «!»', () => {
    expect(keys.length).toBe(17)
    const all = LANG_REGISTRY.map((l) => l.code)
    expect(all.length).toBe(32)
    expect(Object.keys(RECITERS_PREMIUM_TEXT).sort()).toEqual([...all].sort())
    for (const l of all) {
      const s = (RECITERS_PREMIUM_TEXT as Record<string, Record<string, string>>)[l]
      expect(Object.keys(s).sort(), l).toEqual([...keys].sort())
      for (const k of keys) {
        expect(s[k].trim().length > 0, `${l}.${k}`).toBe(true)
        expect(s[k], `${l}.${k}`).not.toMatch(/[!！¡]/)
      }
      expect(s.downloadedN, l).toContain('{n}')
      expect(s.sampleOf, l).toContain('{name}')
      // a pack language has its own words, not English's
      if (l !== 'en') expect(s.wifiTitle, l).not.toBe(RECITERS_PREMIUM_TEXT.en.wifiTitle)
    }
  })
  it('«المجموع» is t.total\'s own words in each language', () => {
    for (const l of LANG_REGISTRY.map((x) => x.code) as Lang[]) {
      const label = totalLabel(DOWNLOADS[l].total)
      expect(label.length, l).toBeGreaterThan(0)
      expect(label, l).not.toMatch(/\{size\}|[:：]$/)
    }
    expect(totalLabel(DOWNLOADS.ar.total)).toBe('المجموع')
    expect(totalLabel(DOWNLOADS.en.total)).toBe('Total')
  })
  it('no block in the 22 packs (a build with the switch off carries none of them); read only by the premium modules', () => {
    for (const l of PACK_LANGS) expect(read(`web/src/i18n/packs/${l}.json`), l).not.toContain('reciters-premium')
    const readers = git('grep', '-l', '--untracked', 'strings-reciters-premium', '--', 'web/src').trim().split('\n').sort()
    expect(readers.every((f) => f.startsWith('web/src/v2/polish/reciters/') || /^web\/src\/theme\/reciters\/(Reciters|Downloads)Ink\.tsx$/.test(f))).toBe(true)
  })
})

describe('the images and the look', () => {
  const sha = (f: string) => createHash('sha1').update(fs.readFileSync(path.join(ROOT, f))).digest('hex')
  const css = read('web/src/v2/polish/reciters/reciters-premium.css')
  it('the two Gemini images byte for byte; in COMPONENTS.csv and AI_USE.md', () => {
    expect(sha('web/src/v2/polish/reciters/art/rc_wave.jpg')).toBe('767148ebaf885ae3fc7a0596c556be9bcc18d6fa')
    expect(sha('web/src/v2/polish/reciters/art/rc_empty.jpg')).toBe('7cd41e0a885b07b0a43d29dc3ebc8a5c7c481a06')
    const comp = read('docs/COMPONENTS.csv')
    for (const f of ['rc_wave.jpg', 'rc_empty.jpg']) expect(comp).toMatch(new RegExp(`^asset,[^\\n]*${f.replace('.', '\\.')}[^\\n]*Gemini`, 'm'))
    const ai = read('docs/AI_USE.md')
    const section = ai.slice(ai.indexOf('## صور التصميم'))
    expect(section).toContain('rc_wave.jpg')
    expect(section).toContain('rc_empty.jpg')
  })
  it('the waves as the board places them; the empty painting whole at 2:1, never cut', () => {
    // the board's size, 170% of the card's width, from the card's top; its foot melts, so a tall head shows no edge of it
    expect(css).toMatch(/\.rcp \.rcp-cur-bg::before \{[^}]*padding-top: 85%;[^}]*url\('\.\/art\/rc_wave\.jpg'\) center top \/ 170% auto no-repeat;[^}]*mask-image: linear-gradient\(180deg, #000 76%, transparent\)/)
    expect(css).toMatch(/\.rcp-emp-img \{[^}]*aspect-ratio: 2 \/ 1;/)
    expect(css).not.toMatch(/object-fit:\s*cover/)
  })
  it('every rule under the one root class .rcp', () => {
    const selectors = css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/@media[^{]*\{/g, '')
      .split('}')
      .map((b) => b.split('{')[0].trim())
      .filter((s) => s && !s.startsWith('@'))
    expect(selectors.length).toBeGreaterThan(100)
    for (const group of selectors) for (const s of group.split(',').map((x) => x.trim())) expect(s, s).toMatch(/^(\[dir='rtl'\] )?\.rcp( |$)/)
  })
  it('motion on the shared tokens (≤ 200 ms), never endless; none with «تقليل الحركة»; text ≥ 13 px', () => {
    for (const m of css.matchAll(/(?:transition|animation):\s*([^;]+);/g)) {
      for (const ms of m[1].matchAll(/(\d+)ms/g)) expect(Number(ms[1]), m[0]).toBeLessThanOrEqual(200)
      expect(m[1]).not.toMatch(/infinite/)
    }
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*transition: none;/)
    for (const m of css.matchAll(/font-size:\s*([\d.]+)(rem|px)/g)) expect((m[2] === 'rem' ? Number(m[1]) * 16 : Number(m[1])) >= 13, m[0]).toBe(true)
  })
  it('nothing in web/ios nor web/android', () => {
    // The branch's own work (its head as merged, bcecc1726^2), not the tree: later iOS work (the adhan check 20 Dec) is not B22's.
    expect(git('diff', '--name-only', BASE, 'c266f4fa0', '--', 'web/ios', 'web/android').trim()).toBe('')
  })
})
