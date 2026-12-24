// Android's back button (Testers Community report, Talal 9 Dec, coordinator 10 Dec; web/src/native/android/back.ts):
// one step back inside the app to the section before, and out (to the background) only from the home page, never with
// a question asked. Run against a small page of its own: a history the app's tabs and pages push to as App.tsx does,
// sheets as <dialog>s that close on «cancel», the welcome page, and an answer's «سؤال جديد» button.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const cap = vi.hoisted(() => ({
  listener: null as null | ((e: { canGoBack: boolean }) => void),
  minimized: 0,
  exited: 0,
  removed: 0,
}))
const appMock = vi.hoisted(() => () => ({
  App: {
    addListener: (name: string, cb: (e: { canGoBack: boolean }) => void) => {
      if (name === 'backButton') cap.listener = cb
      return Promise.resolve({ remove: () => void cap.removed++ })
    },
    minimizeApp: async () => void cap.minimized++,
    exitApp: async () => void cap.exited++,
  },
}))
vi.mock('@capacitor/app', appMock)
vi.mock('../../web/node_modules/@capacitor/app/dist/plugin.cjs.js', appMock)

import { installAndroidBack } from '../../web/src/native/android/back'

const WEB = path.resolve(import.meta.dirname, '../../web')

/** The page: one history, its open sheets, the welcome page and an answer on the home page. */
class Page {
  stack: string[] = ['/']
  i = 0
  sheets: { name: string; open: boolean; keep?: boolean; cancels: number; close(): void; dispatchEvent(e: Event): boolean }[] = []
  welcome = false
  answer = false
  get url() {
    return this.stack[this.i]
  }
  push(url: string) {
    this.stack.splice(this.i + 1)
    this.stack.push(url)
    this.i++
  }
  sheet(name: string, keep = false) {
    const s = {
      name,
      open: true,
      keep,
      cancels: 0,
      close() {
        s.open = false
      },
      dispatchEvent(e: Event) {
        s.cancels++
        if (s.keep) e.preventDefault()
        return !e.defaultPrevented
      },
    }
    this.sheets.push(s)
    return s
  }
  /** Android's back button, with Capacitor's canGoBack (the web view has an entry before this one). */
  back() {
    cap.listener!({ canGoBack: this.i > 0 })
  }
}

let page: Page
const confirmSpy = vi.fn(() => true)

beforeEach(() => {
  page = new Page()
  cap.listener = null
  cap.minimized = 0
  cap.exited = 0
  const loc = {
    get pathname() {
      return page.url.split('#')[0]
    },
    get hash() {
      const h = page.url.split('#')[1]
      return h ? `#${h}` : ''
    },
    set hash(v: string) {
      // as a browser does: a new entry, the same path
      page.push(v ? `${loc.pathname}#${v.replace(/^#/, '')}` : loc.pathname)
    },
    search: '',
  }
  vi.stubGlobal('location', loc)
  vi.stubGlobal('history', {
    pushState: (_s: unknown, _t: string, url: string) => page.push(url),
    replaceState: (_s: unknown, _t: string, url: string) => void (page.stack[page.i] = url),
    back: () => void (page.i > 0 && page.i--),
  })
  vi.stubGlobal('window', {
    dispatchEvent: (e: Event) => {
      if (e.type === 'muslim:answer-back') page.answer = false // App.tsx: setTurns([]), the page under it again
      return true
    },
  })
  vi.stubGlobal('confirm', confirmSpy)
  vi.stubGlobal('alert', confirmSpy)
  vi.stubGlobal('document', {
    querySelectorAll: (sel: string) => (sel === 'dialog[open]' ? page.sheets.filter((s) => s.open) : []),
    querySelector: (sel: string) => {
      if (sel === '.wl') return page.welcome ? {} : null
      // the shell's mark, in both designs of «اسأل»: the premium header has no «new-chat» button of App.tsx's
      if (sel === '.shell[data-answer]') return page.answer ? {} : null
      return null
    },
  })
  installAndroidBack()
})

afterEach(() => {
  vi.unstubAllGlobals()
  // never a question, never a sudden close
  expect(confirmSpy).not.toHaveBeenCalled()
  expect(cap.exited).toBe(0)
})

describe('Android back button (Testers Community report, 10 Dec)', () => {
  it('an open sheet closes first, and only the top one; the page stays', () => {
    page.push('/quran/2')
    const ayah = page.sheet('ayah')
    const note = page.sheet('note')
    page.back()
    expect(note.open).toBe(false)
    expect(ayah.open).toBe(true)
    expect(page.url).toBe('/quran/2')
    page.back()
    expect(ayah.open).toBe(false)
    expect(page.url).toBe('/quran/2')
    expect(cap.minimized).toBe(0)
  })

  it('a sheet that keeps itself open on «cancel» (the card viewer) is not forced shut', () => {
    const v = page.sheet('cards', true)
    page.back()
    expect(v.cancels).toBe(1)
    expect(v.open).toBe(true)
    expect(page.url).toBe('/')
    expect(cap.minimized).toBe(0)
  })

  it('a sheet on the home page closes, and the app stays open', () => {
    const settings = page.sheet('settings')
    page.back()
    expect(settings.open).toBe(false)
    expect(cap.minimized).toBe(0)
  })

  it('a sub-page goes back to the page it was opened from', () => {
    page.push('/today/times')
    page.back()
    expect(page.url).toBe('/')
    page.push('/quran')
    page.push('/quran/2')
    page.push('/hadith/4196')
    page.back()
    expect(page.url).toBe('/quran/2')
    page.back()
    expect(page.url).toBe('/quran')
    expect(cap.minimized).toBe(0)
  })

  it('a page the app was opened on (a widget, a shortcut) goes to the home page, not out', () => {
    page.stack = ['/today/qibla']
    page.i = 0
    page.back()
    expect(page.url).toBe('/')
    expect(page.stack).toEqual(['/'])
    expect(cap.minimized).toBe(0)
  })

  it('a tab goes back to the tab before: Library, then About, then Library, then home', () => {
    page.push('/quran') // «المكتبة»
    location.hash = 'about' // «حول»
    expect(page.url).toBe('/quran#about')
    page.back()
    expect(page.url).toBe('/quran')
    page.back()
    expect(page.url).toBe('/')
    expect(cap.minimized).toBe(0)
  })

  it('About opened from the home page goes back to the home page, not out (it went out before 10 Dec)', () => {
    location.hash = 'about'
    expect(page.url).toBe('/#about')
    page.back()
    expect(page.url).toBe('/')
    expect(cap.minimized).toBe(0)
    page.back()
    expect(cap.minimized).toBe(1)
  })

  it('About as the first page, on another page: closed once, and the next back leaves that page, not into About again', () => {
    page.stack[0] = '/quran#about'
    page.back()
    expect(page.url).toBe('/quran')
    page.back()
    expect(page.url).toBe('/')
    expect(cap.minimized).toBe(0)
  })

  it('About as the first page (no entry before it) closes itself', () => {
    page.stack = ['/#about']
    page.i = 0
    page.back()
    expect(location.hash).toBe('')
    expect(location.pathname).toBe('/')
    expect(cap.minimized).toBe(0)
  })

  it('an answer goes back to the home page; then the home page goes to the background', () => {
    page.answer = true
    page.back()
    expect(page.answer).toBe(false)
    expect(cap.minimized).toBe(0)
    page.back()
    expect(cap.minimized).toBe(1)
  })

  it('an answer on /ask goes back to the start screen of «اسأل», then the home page, then the background', () => {
    page.push('/ask')
    page.answer = true
    page.back()
    expect(page.answer).toBe(false)
    expect(page.url).toBe('/ask')
    page.back()
    expect(page.url).toBe('/')
    expect(cap.minimized).toBe(0)
    page.back()
    expect(cap.minimized).toBe(1)
  })

  it('a hadith opened from an answer goes back to the answer, not to an empty home page', () => {
    page.answer = true
    page.push('/hadith/4196')
    page.back()
    expect(page.url).toBe('/')
    expect(page.answer).toBe(true)
    expect(cap.minimized).toBe(0)
  })

  it('the home page and the welcome page go to the background (minimizeApp), with no question', () => {
    page.back()
    expect(cap.minimized).toBe(1)
    page.welcome = true
    page.push('/language')
    page.back()
    expect(cap.minimized).toBe(2)
    expect(page.url).toBe('/language')
  })

  it('the code: no confirm, no exitApp; the answer button it presses is the one that clears the conversation', () => {
    const back = fs.readFileSync(path.join(WEB, 'src/native/android/back.ts'), 'utf8')
    expect(back).not.toMatch(/confirm\(|exitApp|alert\(/)
    const app = fs.readFileSync(path.join(WEB, 'src/App.tsx'), 'utf8')
    expect(app).toMatch(/onClick=\{\(\) => setTurns\(\[\]\)\} aria-label=\{t\.newChat\} data-testid="new-chat"/)
    // the shell carries the mark whichever design draws the answer (VITE_POLISH_ASK hides App.tsx's header), and hears it
    expect(app).toMatch(/<div className=\{`shell[^\n]+data-answer=\{turns\.length > 0 \|\| undefined\}>/)
    expect(app).toContain('const answerBack = () => setTurns([])')
    expect(app).toContain(`addEventListener('${back.match(/ANSWER_BACK = '([^']+)'/)![1]}', answerBack)`)
    // Android only: mounted behind isAndroid() (iOS has no back button and keeps its path)
    expect(fs.readFileSync(path.join(WEB, 'src/native/NativeDevice.tsx'), 'utf8')).toContain('useEffect(() => (isAndroid() ? installAndroidBack() : undefined), [])')
  })
})
