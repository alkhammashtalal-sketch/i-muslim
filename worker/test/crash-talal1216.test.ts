// Talal 16 Dec (relay/w1/topics/talal-1216-review.md §1, P0): the sudden exit while scrolling «التصاميم الجاهزة».
// The previews (web/src/v2/home/builder/Thumbs.tsx) each held a whole copy of the home page; now each holds only the part
// it shows, and none is in the page while off screen. If iOS still ends the page's process, the app covers the reload with
// the launch screen and puts back the route, the sheet and the scroll (ios/App/App/AppViewController.swift,
// web/src/native/page-resume.ts), and counts it on the iPhone only. The device gate: scripts/ios-memory-gate.sh; the
// browser's: web/e2e/thumbs-memory-talal1216.spec.ts.
import fs from 'node:fs'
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

describe('Thumbs: the ready looks are kept pictures in the reader’s language; what is drawn live holds only what it shows', () => {
  const t = read('web/src/v2/home/builder/Thumbs.tsx')
  const css = read('web/src/v2/home/builder/thumbs.css')
  const pics = JSON.parse(read('web/src/v2/home/builder/pictures.json')) as { sources: string; langs: string[]; looks: Record<string, string>; size: number[] }
  it('every look of the list has its picture in every language of the list, and only looks of the app are listed', async () => {
    const { HOME_LOOKS } = await import('../../web/src/v2/home/sky/look')
    const { LANGS } = await import('../../web/src/i18n')
    const { lookOf } = await import('../../web/src/v2/home/sections/registry')
    expect(pics.langs.length).toBe(LANGS.length)
    for (const [look, parts] of Object.entries(pics.looks)) {
      expect((HOME_LOOKS as readonly string[]).includes(look), look).toBe(true)
      expect(parts, look).toBe(Object.values(lookOf(look as never).skins).join(','))
      for (const lang of pics.langs) expect(fs.existsSync(path.join(ROOT, `web/public/looks/${lang}/${look}.webp`)), `${lang}/${look}`).toBe(true)
    }
    expect(pics.size).toEqual([432, 648])
  })
  it('a picture only for a ready look drawn with its very parts, in a language of the list; else drawn live', async () => {
    const { pictureOf } = await import('../../web/src/v2/home/builder/Thumbs')
    const { lookOf } = await import('../../web/src/v2/home/sections/registry')
    const [look] = Object.keys(pics.looks)
    expect(pictureOf(lookOf(look as never), 'page', 'ur')).toBe(`/looks/ur/${look}.webp`)
    expect(pictureOf(lookOf(look as never), 'page', 'xx')).toBeNull()
    expect(pictureOf(lookOf(look as never), 'hero', 'ur')).toBeNull()
    const other = { ...lookOf(look as never), skins: { ...lookOf(look as never).skins, hero: 'another-hero' } }
    expect(pictureOf(other as never, 'page', 'ur')).toBeNull()
  })
  it('neither app carries them (no room under either folder limit): the phones fetch the reader’s language’s once and keep them; else drawn live', async () => {
    expect(read('web/vite.config.ts')).toMatch(/for \(const f of NATIVE_DROPPED_ICONS\)[^\n]*\n(?:\s*\/\/[^\n]*\n)*\s*fs\.rmSync\(path\.resolve\(outDir, 'looks'\), \{ recursive: true, force: true \}\)/)
    const lp = read('web/src/v2/home/builder/look-pictures.ts')
    expect(lp).toMatch(/fetch\(`\$\{API_BASE\}\$\{path\}\?v=\$\{PICTURES\.sources\}`/)
    expect(lp).toMatch(/image\\\/webp/)
    expect(lp).toMatch(/deviceBlobStore\(\)/)
    // the apps' origins may read them (the Worker's static files take their CORS from _headers)
    expect(read('web/public/_headers')).toMatch(/\n\/looks\/\*\n {2}Access-Control-Allow-Origin: \*/)
    expect(lp).toMatch(/data:image\/webp;base64,/)
    // the web: its own file, at once
    const { pictureNow } = await import('../../web/src/v2/home/builder/look-pictures')
    expect(pictureNow('/looks/ur/mihrab.webp')).toBe('/looks/ur/mihrab.webp')
    expect(t).toMatch(/failed !== path \? <PicThumb[^:]*: <LiveThumb \{\.\.\.p\} \/>/)
    expect(t).toMatch(/onError=\{onFail\}/)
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
    expect(g).toMatch(/WebView process terminated/)
    expect(g).toMatch(/looks-pictures-hash\.mjs" --check/)
    expect(read('web/src/thumbs-probe.ts')).toMatch(/blankAgain/)
  })
})
