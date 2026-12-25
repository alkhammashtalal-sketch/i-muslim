// Talal 16 Dec (relay/w1/topics/talal-1216-review.md §1, P0): the sudden exit while scrolling «التصاميم الجاهزة».
// The previews (web/src/v2/home/builder/Thumbs.tsx) each held a whole copy of the home page; now each holds only the part
// it shows, and none is in the page while off screen. If iOS still ends the page's process, the app covers the reload with
// the launch screen and puts back the route, the sheet and the scroll (ios/App/App/AppViewController.swift,
// web/src/native/page-resume.ts), and counts it on the iPhone only. The device gate: scripts/ios-memory-gate.sh; the
// browser's: web/e2e/thumbs-memory-talal1216.spec.ts.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

class Mem implements Storage {
  m = new Map<string, string>()
  get length() {
    return this.m.size
  }
  clear() {
    this.m.clear()
  }
  getItem(k: string) {
    return this.m.has(k) ? (this.m.get(k) as string) : null
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
  setItem(k: string, v: string) {
    this.m.set(k, String(v))
  }
}

describe('page-resume: only the load that follows an ended process resumes, once', () => {
  const g = globalThis as Record<string, unknown>
  let ss: Mem
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    ss = new Mem()
    g.window = g
    g.sessionStorage = ss
  })
  afterEach(() => {
    vi.useRealTimers()
    delete g.__muslimPageEnded
    delete g.sessionStorage
    delete g.window
  })
  const fresh = async () => {
    const m = await import('../../web/src/native/page-resume')
    m._resetPageResume()
    return m
  }

  it('a load with no ended process: nothing to resume, the welcome as before', async () => {
    ss.setItem('muslim.pageResume', JSON.stringify({ path: '/', sheet: 'settings', scroll: { '.sheet@0': 900 } }))
    const m = await fresh()
    expect(m.followsEnd()).toBe(false)
    expect(m.resumeAfterEnd()).toBeNull()
  })

  it('the reload after an ended process gives back the sheet and the scrolls, and a later reload gives nothing', async () => {
    ss.setItem('muslim.pageResume', JSON.stringify({ path: '/', sheet: 'settings', scroll: { '.sheet@0': 900 } }))
    g.__muslimPageEnded = 1
    let m = await fresh()
    expect(m.followsEnd()).toBe(true)
    expect(m.resumeAfterEnd()).toEqual({ path: '/', sheet: 'settings', scroll: { '.sheet@0': 900 } })
    // the same run reloads again (the app's own reload): the count did not move, nothing resumes
    m = await fresh()
    expect(m.followsEnd()).toBe(false)
    expect(m.resumeAfterEnd()).toBeNull()
    // a second ended process in the same run, a minute later, resumes again
    vi.setSystemTime(Date.now() + m.LOOP_MS + 1000)
    g.__muslimPageEnded = 2
    m = await fresh()
    expect(m.followsEnd()).toBe(true)
    expect(m.resumeAfterEnd()?.sheet).toBe('settings')
  })

  it('a loop is broken: an end within a minute of a resume gives nothing back and goes to the home page, no welcome', async () => {
    const loc = { pathname: '/today/times', search: '' }
    g.location = loc
    g.history = { replaceState: (_a: unknown, _b: unknown, url: string) => void (loc.pathname = url) }
    ss.setItem('muslim.pageResume', JSON.stringify({ path: '/today/times', sheet: 'settings', scroll: { '.sheet@0': 900 } }))
    g.__muslimPageEnded = 1
    let m = await fresh()
    expect(m.resumeAfterEnd()?.sheet).toBe('settings')
    // the page given back ends again 20 s later
    vi.setSystemTime(Date.now() + 20_000)
    g.__muslimPageEnded = 2
    m = await fresh()
    expect(m.followsEnd()).toBe(true)
    expect(m.resumeAfterEnd()).toBeNull()
    expect(loc.pathname).toBe('/')
    expect(ss.getItem('muslim.pageResume')).toBeNull()
    delete g.location
    delete g.history
  })

  it('a scroll event only notes its scroller: it is named and read in the save, a quarter second later', () => {
    const src = fs.readFileSync(path.join(ROOT, 'web/src/native/page-resume.ts'), 'utf8')
    const listener = src.slice(src.indexOf("'scroll',"), src.indexOf('{ capture: true, passive: true }'))
    expect(listener).toMatch(/moved\.add\(el\)\n\s+save\(\)/)
    expect(listener).not.toMatch(/nameOf|scrollTop|Object\.keys/)
    const saver = src.slice(src.indexOf('const save = () => {'), src.indexOf("/** A scroller's name"))
    expect(saver).toMatch(/for \(const el of moved\)[\s\S]*nameOf\(el\)[\s\S]*}, 250\)/)
  })

  it('a broken record resumes nothing and throws nothing', async () => {
    ss.setItem('muslim.pageResume', '{not json')
    g.__muslimPageEnded = 1
    const m = await fresh()
    expect(m.followsEnd()).toBe(true)
    expect(m.resumeAfterEnd()).toBeNull()
  })

  it('App.tsx: the sheet comes back, no welcome over it, and the page says when it has drawn (on the phone only)', () => {
    const app = read('web/src/App.tsx')
    expect(app).toMatch(/useState<SheetName>\(\(\) => \(resumeAfterEnd\(\)\?\.sheet as SheetName\) \?\? null\)/)
    expect(app).toMatch(/return l !== 'first' && followsEnd\(\) \? null : l/)
    expect(app).toMatch(/if \(!isNative\(\)\) return\n\s+keepScrolls\(\)\n\s+sayDrawn\(pageReady\(\)\.then\(\(\) => restoreScrolls\(resumeAfterEnd\(\)\)\)\)/)
    // this run's sessionStorage only: no key of the person's data (storage/device.ts) and nothing sent
    const pr = read('web/src/native/page-resume.ts')
    expect(pr).not.toMatch(/deviceStorage|localStorage|fetch\(|sendBeacon/)
  })
})

describe('AppViewController: the launch screen over the reload, and the count on the iPhone only', () => {
  const s = read('web/ios/App/App/AppViewController.swift')
  it('stands in front of Capacitor’s delegate, tells the app first, then lets Capacitor reload', () => {
    expect(s).toMatch(/webView\.navigationDelegate = watch/)
    expect(s).toMatch(/func webViewWebContentProcessDidTerminate\(_ webView: WKWebView\) \{\n\s+ended\(\)\n\s+inner\.webViewWebContentProcessDidTerminate\?\(webView\)/)
    expect(s).toMatch(/override func forwardingTarget\(for aSelector: Selector!\) -> Any\? \{\n\s+inner\.responds\(to: aSelector\) \? inner/)
  })
  it('covers with the launch screen until the page has drawn (or 8 s), tells the page, counts locally', () => {
    expect(s).toMatch(/UIStoryboard\(name: "LaunchScreen", bundle: nil\)/)
    expect(s).toMatch(/window\.__muslimDrawn === true/)
    expect(s).toMatch(/pageCoverMax = 8\.0/)
    expect(s).toMatch(/WKUserScript\(source: "window\.__muslimPageEnded = \\\(pageEnded\)", injectionTime: \.atDocumentStart/)
    expect(s).toMatch(/UserDefaults\.standard/)
    expect(s).toMatch(/isReduceMotionEnabled/)
    // nothing leaves the iPhone
    expect(s).not.toMatch(/URLSession|URLRequest|Analytics|Crashlytics|Sentry/)
  })
  it('the layer count of the memory gate is in debug builds only', () => {
    const i = s.indexOf('final class LayerCount')
    expect(i).toBeGreaterThan(0)
    expect(s.lastIndexOf('#if DEBUG', i)).toBeGreaterThan(s.lastIndexOf('#endif', i))
    expect(s).toMatch(/#if DEBUG\n\s+\/\/ The memory gate's layer count[^\n]*\n\s+webView\?\.configuration\.userContentController\.add\(LayerCount/)
  })
})

describe('Thumbs: a ready look is its ground (one picture with no word, in the app) and its words set live over it; what is drawn live holds only what it shows', () => {
  const t = read('web/src/v2/home/builder/Thumbs.tsx')
  const tx = read('web/src/v2/home/builder/thumb-text.tsx')
  const css = read('web/src/v2/home/builder/thumbs.css')
  type Node = { st: Record<string, string>; s?: string; k?: Node[]; tx?: 1 }
  type Frame = { at: Record<string, number>; n: Node }
  type Stored = { html: number[]; arc: { s: string }[] }
  const pics = JSON.parse(read('web/src/v2/home/builder/pictures.json')) as { sources: string; dict: string[]; size: number[]; frames: Frame[]; looks: Record<string, { parts: string } & Record<'rtl' | 'ltr', { day: Stored; night?: Stored }>> }
  const slots = (n: Node): string[] => [...(n.s ? [n.s] : []), ...(n.k ?? []).flatMap(slots)]
  const count = (n: Node): number => 1 + (n.k ?? []).reduce((a, k) => a + count(k), 0)
  it('the pictures were drawn from this code: every file of a look’s ground or of its words’ places (the unit suite’s own check)', async () => {
    const { sourcesHash, groundFiles, GROUND, warnsOnly } = await import('../../web/scripts/looks-pictures-hash.mjs')
    // on a work branch at GitHub they are told of, and drawn once at the end; everywhere else they must be this code's
    if (warnsOnly() && pics.sources !== sourcesHash()) console.log('::warning title=The looks’ pictures wait to be drawn::They were drawn from other code. Before any store build: BASE_URL=… npx tsx web/scripts/looks-pictures.ts')
    else expect(pics.sources, 'draw them again: BASE_URL=… npx tsx web/scripts/looks-pictures.ts (web/scripts/looks-pictures.ts)').toBe(sourcesHash())
    // wider than the home's code: the shell's styles, the shared parts, and the art and the sky's pictures
    for (const g of ['src/v2/home', 'src/styles', 'src/components/BrandMarks.tsx', 'src/components/Ornaments.tsx', 'public/art', 'public/sky']) expect(GROUND).toContain(g)
    const files = (groundFiles() as string[]).map((f) => path.relative(path.join(ROOT, 'web'), f))
    expect(files).toContain('src/v2/home/mihrab/mihrab.css')
    expect(files).toContain('src/styles/tokens.css')
    expect(files.some((f) => f.startsWith('public/art/'))).toBe(true)
    // a change to any file the home draws with changes the fingerprint (the second review's list included)
    const base = sourcesHash()
    for (const f of ['src/v2/daily/today.css', 'src/v2/daily/icons.tsx', 'src/v2/daily/names/NameOfDay.tsx', 'src/components/Composer.tsx', 'src/v2/cards/cards.css', 'src/v2/home/mihrab/mihrab.css', 'src/styles/tokens.css']) {
      expect(files, f).toContain(f)
      expect(sourcesHash((rel: string, b: Buffer) => (rel === f ? Buffer.concat([b, Buffer.from(' ')]) : b)), f).not.toBe(base)
    }
    // the previews' own files draw nothing of a page
    for (const f of ['src/v2/home/builder/Thumbs.tsx', 'src/v2/home/builder/thumb-text.tsx', 'src/v2/home/builder/pictures.json']) expect(files).not.toContain(f)
  })
  it('pictures drawn from other code are a warning on a work branch at GitHub alone; a release’s branch and both stores’ builds refuse them', async () => {
    const { warnsOnly } = await import('../../web/scripts/looks-pictures-hash.mjs')
    const on = (LOOKS_REF?: string) => warnsOnly({ GITHUB_ACTIONS: 'true', LOOKS_REF })
    for (const b of ['fin-1225', 'tree-1225', 'city-names-1225', 'ink-foundation-140', 'widget-144', 'ramadan-rest-1224', 'rnd-02', 'qf-pages']) expect(on(b), b).toBe(true)
    for (const b of ['ramadan-148', 'main', 'next', 'hotfix-1216', 'release-134', 'rel-1.4.0', 'candidate-20', '12/merge', '584c43e68ef29aaa410ebb704038f552f01d30fb', '', undefined]) expect(on(b), String(b)).toBe(false)
    // (a run started by hand takes a branch's long name too)
    for (const b of ['refs/heads/hotfix-1216', 'origin/hotfix-1216', 'refs/tags/release-1225', 'release/1.4.0-1225']) expect(on(b), b).toBe(false)
    expect(warnsOnly({ LOOKS_REF: 'tree-1225' })).toBe(false) // this Mac
    expect(read('.github/workflows/gate-web.yml')).toContain("LOOKS_REF: '${{ inputs.ref || github.base_ref || github.ref_name }}'")
    // the store's builds, before anything is compiled
    const ios = read('web/scripts/ios-build.sh')
    const stores = ios.slice(ios.indexOf('  archive | archive-signed | upload)'))
    expect(stores.indexOf('node "$WEB/scripts/looks-pictures-hash.mjs" --check || exit 1')).toBeGreaterThan(0)
    expect(stores.indexOf('looks-pictures-hash.mjs')).toBeLessThan(stores.indexOf('xcodebuild'))
    const android = read('web/scripts/android-build.sh')
    const release = android.slice(android.indexOf('  release)'))
    expect(release.indexOf('node "$WEB/scripts/looks-pictures-hash.mjs" --check || exit 1')).toBeGreaterThan(0)
    expect(release.indexOf('looks-pictures-hash.mjs')).toBeLessThan(release.indexOf('bundleRelease'))
  })
  it('nor does an app go to a store with the pictures it was built with before they were drawn again: each script compares those it packs', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'looks-'))
    try {
      const [web, app] = [path.join(tmp, 'web'), path.join(tmp, 'app/public')]
      const put = (dir: string, f: string, text: string) => (fs.mkdirSync(path.join(dir, 'looks'), { recursive: true }), fs.writeFileSync(path.join(dir, 'looks', f), text))
      const files = ['mihrab-ltr-day.webp', 'mihrab-rtl-day.webp']
      for (const [script, packs] of [['web/scripts/ios-build.sh', 'xcodebuild'], ['web/scripts/android-build.sh', 'bundleRelease']] as const) {
        const s = read(script)
        const store = s.slice(s.indexOf('looks-pictures-hash.mjs" --check'))
        const loop = /^ +for f in "\$WEB"\/public\/looks\/\*\.webp; do\n[\s\S]*?^ +done$/m.exec(store)
        expect(loop, script).not.toBeNull()
        expect(loop!.index, script).toBeLessThan(store.indexOf(packs))
        const run = () => spawnSync('bash', ['-c', `set -euo pipefail\n${loop![0]}`], { env: { ...process.env, WEB: web, INDEX: path.join(app, 'index.html') }, encoding: 'utf8' })
        for (const f of files) put(path.join(web, 'public'), f, 'new'), put(app, f, 'new')
        expect(run().status, script).toBe(0)
        put(app, files[1], 'old')
        expect(run(), script).toMatchObject({ status: 1, stderr: expect.stringContaining(files[1]) })
        fs.rmSync(path.join(app, 'looks', files[1]))
        expect(run().status, `${script}: one missing`).toBe(1)
      }
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true })
    }
  })
  it('one picture per ready look and reading direction, no more, small, in the app; only looks of the app, with their parts', async () => {
    const { HOME_LOOKS, NEW_LOOKS } = await import('../../web/src/v2/home/sky/look')
    const { lookOf } = await import('../../web/src/v2/home/sections/registry')
    const ready = HOME_LOOKS.filter((l) => (NEW_LOOKS as readonly string[]).includes(l))
    expect(Object.keys(pics.looks).sort()).toEqual([...ready].sort())
    const files = fs.readdirSync(path.join(ROOT, 'web/public/looks')).sort()
    // the day's grounds; the night's only where pictures.json has its frames (they are over the Android folder's limit
    // today: looks-pictures.ts LOOK_PHASES)
    expect(files).toEqual(ready.flatMap((l) => (['ltr', 'rtl'] as const).flatMap((d) => [`${l}-${d}-day.webp`, ...(pics.looks[l][d].night ? [`${l}-${d}-night.webp`] : [])])).sort())
    let bytes = 0
    for (const f of files) bytes += fs.statSync(path.join(ROOT, 'web/public/looks', f)).size
    expect(bytes).toBeLessThan(70_000)
    // the offline web app keeps them (Workbox precache), and only them of the app's webp
    expect(read('web/vite.config.ts')).toMatch(/globPatterns: \['\*\*\/\*\.\{js,css,html,woff2,png,jpg,svg,webmanifest\}', 'looks\/\*\.webp'\]/)
    for (const [look, p] of Object.entries(pics.looks)) expect(p.parts, look).toBe(Object.values(lookOf(look as never).skins).join(','))
    expect(pics.size).toEqual([288, 432])
    // the apps carry them: no build drops them, nothing is fetched, no server path
    expect(read('web/vite.config.ts')).not.toMatch(/'looks'/)
    expect(read('web/public/_headers')).not.toMatch(/\/looks\//)
    expect(fs.existsSync(path.join(ROOT, 'web/src/v2/home/builder/look-pictures.ts'))).toBe(false)
    expect(t + tx).not.toMatch(/fetch\(|API_BASE|deviceBlobStore/)
  })
  it('the words: the reader’s city, day, Hijri date and next prayer, a few boxes each (under 60 a preview), no word drawn in the picture', () => {
    const known = /^(lang|city|hday|hmonth|gdate|occ|qlabel|nextTitle|nextName|nextNameAt|nextIn|sunan|now|arc:(fajr|dhuhr|asr|maghrib|isha))$/
    for (const [look, p] of Object.entries(pics.looks))
      for (const d of ['rtl', 'ltr'] as const)
        for (const ph of ['day', 'night'] as const) {
          const st = p[d][ph]
          if (!st) continue
          const html = st.html.map((i) => pics.frames[i])
          const all = [...html.flatMap((f) => slots(f.n)), ...st.arc.map((a) => a.s)]
          for (const s of all) expect(s, `${look} ${d} ${ph}`).toMatch(known)
          for (const s of ['city', 'hday', 'hmonth', 'gdate']) expect(all, `${look} ${d} ${ph}`).toContain(s)
          // the overlay's boxes: its root, each frame's boxes, the path's drawing and its words
          const nodes = 1 + html.reduce((a, f) => a + count(f.n), 0) + (st.arc.length ? 1 + st.arc.length : 0)
          expect(nodes, `${look} ${d} ${ph}`).toBeLessThan(60)
        }
    // the fonts: the page's faces, then the reader's interface stack; never a bare system font (bn and hi on iOS 26.3)
    const fams = pics.frames.flatMap((f) => { const o: string[] = []; const w = (n: Node) => { if (n.st.fontFamily) o.push(n.st.fontFamily.startsWith('@') ? pics.dict[Number(n.st.fontFamily.slice(1))] : n.st.fontFamily); n.k?.forEach(w) }; w(f.n); return o })
    expect(fams.length).toBeGreaterThan(0)
    for (const f of fams) {
      expect(f).toMatch(/, var\(--font-ui\)$/)
      expect(f).not.toMatch(/system-ui|sans-serif/)
    }
    expect(tx).toMatch(/fontFamily="'IBM Plex Sans Arabic', var\(--font-ui\)"/)
    expect(css).toMatch(/\.bd-thumb-words:is\(\[lang='am'\], \[lang='gu'\], \[lang='kn'\], \[lang='pa'\]\) \{\s*--font-ui: 'IBM Plex Sans Arabic', sans-serif;/)
    // a line that has one line on the page keeps it: shrunk, then an ellipsis
    expect(css).toMatch(/\.bd-thumb-words \.is-one \{[^}]*white-space: nowrap;[^}]*text-overflow: ellipsis;/)
    expect(tx).toMatch(/const ONE_LINE: ReadonlySet<string> = new Set\(\['city', 'hmonth', 'gdate'\]\)/)
    expect(tx).toMatch(/const one = !!n\.s && !n\.k && \(a\.h != null \|\| ONE_LINE\.has\(n\.s\)\)/)
    expect(tx).toMatch(/const one = !!n\.s && !n\.k && ONE_LINE\.has\(n\.s\)\n/)
    // the sizes the page sets in rem grow with the reader's text size here too
    expect(pics.frames.some((f) => { const w = (n: Node): boolean => !!n.tx || (n.k ?? []).some(w); return w(f.n) })).toBe(true)
    expect(tx).toMatch(/calc\(\$\{st\[k\]\} \* var\(--bd-tx, 1\)\)/)
    // with what the server announced of the two Eids (24 Dec 2026), as the page's own card reads it
    expect(tx).toMatch(/cardHijri\(lang, now, offset, eids\)/)
    expect(tx).toMatch(/prayerState\(place, now, line\.prefs, line\.today\)/)
    expect(tx).toMatch(/usePlaceName\(place\)/)
    // nothing inherited from the grid (its centred text), and the language kept for the shaping (no `all: initial`)
    expect(css).toMatch(/\.bd-thumb-words \{[^}]*text-align: start;[^}]*font: 400 16px \/ normal sans-serif;/)
    expect(css).not.toMatch(/all: initial/)
  })
  it('a picture only for a ready look drawn with its very parts, by the reading direction; else drawn live', async () => {
    const { pictureOf } = await import('../../web/src/v2/home/builder/Thumbs')
    const { lookOf } = await import('../../web/src/v2/home/sections/registry')
    const [look] = Object.keys(pics.looks)
    expect(pictureOf(lookOf(look as never), 'page', 'ur')?.src).toBe(`/looks/${look}-rtl`)
    expect(pictureOf(lookOf(look as never), 'page', 'fr')?.src).toBe(`/looks/${look}-ltr`)
    expect(pictureOf(lookOf(look as never), 'page', 'fr')?.words.day.arc).toEqual(pics.looks[look].ltr.day.arc)
    expect(pictureOf(lookOf(look as never), 'page', 'fr')?.words.day.html.length).toBe(pics.looks[look].ltr.day.html.length)
    expect(!!pictureOf(lookOf(look as never), 'page', 'fr')?.words.night).toBe(!!pics.looks[look].ltr.night)
    // the ground by the home's own light of the day (sunpath.ts phaseOf), the night's where one was drawn
    expect(t).toMatch(/const ph = pic\.words\[phase\] \? phase : 'day'/)
    expect(t).toMatch(/src=\{`\$\{pic\.src\}-\$\{ph\}\.webp`\}/)
    expect(tx).toMatch(/phase: phaseOf\(times, now\)/)
    expect(pictureOf(lookOf(look as never), 'hero', 'ur')).toBeNull()
    const other = { ...lookOf(look as never), skins: { ...lookOf(look as never).skins, hero: 'another-hero' } }
    expect(pictureOf(other as never, 'page', 'ur')).toBeNull()
    // the long values kept once are put back
    const f = pictureOf(lookOf(look as never), 'page', 'ar')!.words.day.html[0].n.st
    expect(Object.values(f).some((v) => v.startsWith('@'))).toBe(false)
    expect(t).toMatch(/return pic \? <PicThumb pic=\{pic\} lang=\{p\.lang\} w=\{p\.w\} h=\{p\.h\} \/> : <LiveThumb \{\.\.\.p\} \/>/)
  })
  it('drawn live: the still is the shown part of the page, let go off screen, its own box with nothing moving inside', () => {
    expect(t).not.toMatch(/html: el\.innerHTML/)
    expect(t).toMatch(/const PAGE_SHOWN = 860/)
    expect(t).toMatch(/shown\(el, top, to\)/)
    expect(t).toMatch(/\{shot && seen && <Still/)
    expect(t).toMatch(/rootMargin: `\$\{h \+ 10\}px \$\{w \+ 10\}px`/)
    expect(css).toMatch(/\.bd-thumb \{[^}]*contain: strict;/)
    expect(css).toMatch(/animation: none !important;[^}]*filter: none !important;[^}]*backdrop-filter: none !important;/)
  })
  it('the device gate is there, documented, for the three iPhones, and refuses pictures drawn from other code', () => {
    const g = read('scripts/ios-memory-gate.sh')
    expect(g).toMatch(/iPhone 17 Pro Max,iPhone 13 mini,iPhone SE \(3rd generation\)/)
    expect(g).toMatch(/PASSES="\$\{PASSES:-30\}"/)
    expect(g).toMatch(/LOOKS="\$\{LOOKS:-5\}"/)
    expect(g).toMatch(/RUNS="\$\{RUNS:-3\}"/)
    expect(g).toMatch(/for RUN in \$\(seq 1 "\$RUNS"\); do/)
    expect(g).toMatch(/node "\$ROOT\/scripts\/ios-memory-gate-judge\.mjs" "\$D" "\$DEV" "\$CAP" "\$\(layer_cap_of "\$DEV"\)"/)
    expect(read('scripts/ios-memory-gate-judge.mjs')).toMatch(/WebView process terminated/)
    // the caps under the base on every device (c8f3c5830: web content 248, 363, 305 MB; layers 910, 482, 339 MB)
    const cap = (re: RegExp) => Number(g.match(re)?.[1])
    expect(cap(/\*"Pro Max"\*\) echo "\$\{CAP_PROMAX:-(\d+)\}"/)).toBeLessThan(248)
    expect(cap(/\*"13 mini"\*\) echo "\$\{CAP_MINI:-(\d+)\}"/)).toBeLessThan(363)
    expect(cap(/\*SE\*\) echo "\$\{CAP_SE:-(\d+)\}"/)).toBeLessThan(305)
    expect(cap(/\*"Pro Max"\*\) echo "\$\{LAYER_CAP_PROMAX:-(\d+)\}"/)).toBeLessThan(910)
    expect(cap(/\*"13 mini"\*\) echo "\$\{LAYER_CAP_MINI:-(\d+)\}"/)).toBeLessThan(482)
    expect(cap(/\*SE\*\) echo "\$\{LAYER_CAP_SE:-(\d+)\}"/)).toBeLessThan(339)
    // the build carries this code's grounds; nothing is fetched
    expect(g).toMatch(/does not carry this code's/)
    expect(g).not.toMatch(/curl /)
    expect(g).toMatch(/looks-pictures-hash\.mjs" --check/)
    expect(read('web/src/thumbs-probe.ts')).toMatch(/blankAgain/)
  })

  it('the gate’s verdict: the layers strict on every run, the web content process by the median of the runs', async () => {
    const { judge, median, readRun } = await import('../../scripts/ios-memory-gate-judge.mjs')
    const end = { over1s: 0, blankAgain: 0, maxWait: 0 }
    const log = (layerMB: number, extra = '') =>
      `SKYPROBE boot {"at":1}\nLAYERS home {"layers":20,"backed":5,"mb":${layerMB}}\n${extra}SKYPROBE end ${JSON.stringify(end)}\n`
    const mem = (wc: number) => `t\tpid\tname\tmb\n1\t10\tcom.apple.WebKit.WebContent\t${wc}\n1\t11\tApp\t20\n`
    const run = (wc: number, layerMB = 100, extra = '') => readRun(log(layerMB, extra), mem(wc))
    expect(run(201).peakWebContentMB).toBe(201)
    expect(run(201, 122).peakLayerMB).toBe(122)
    expect(median([250, 199, 205])).toBe(205)
    // one launch peak over the cap: the median under it passes (the 13 mini's cap 240, layers 140)
    expect(judge([run(252), run(208), run(211)], 240, 140)).toMatchObject({ pass: true, medianWebContentMB: 211 })
    // two of three over: fails
    expect(judge([run(252), run(245), run(211)], 240, 140).pass).toBe(false)
    // the layers over their cap on a single run: fails, whatever the median
    const v = judge([run(200), run(200, 141), run(200)], 240, 140)
    expect(v.pass).toBe(false)
    expect(v.why).toEqual(['run 2: layers 141 MB ≥ 140'])
    // a termination on any run fails
    expect(judge([run(200), run(200, 100, 'WebView process terminated\n'), run(200)], 240, 140).why).toEqual(['run 2: 1 terminated'])
    // no layer count (not a debug TEST build), no run: fails
    expect(judge([readRun('SKYPROBE boot {}\nSKYPROBE end {}\n', mem(200))], 240, 140).why).toEqual(['run 1: layers not counted (a debug TEST build counts them)'])
    expect(judge([], 240, 140).pass).toBe(false)
  })

  it('the kill test ends the page twice within a minute: the second reload is the home page, no sheet, sessionStorage kept', () => {
    const k = read('scripts/ios-page-end-test.sh')
    expect(k.match(/kill -9 "\$WC2?"/g)?.length).toBe(2)
    expect(k).toMatch(/\[ "\$WC2" != "\$WC" \]/)
    expect(k).toMatch(/t2 < 60/)
    expect(k).toMatch(/back2\.path === "\/" && !back2\.settingsOpen && !back2\.welcome && back2\.kept === String\(held\)/)
    expect(k).toMatch(/back2\.pageEnded >= 2/)
  })
})
