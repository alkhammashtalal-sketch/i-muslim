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
  /** What covers the page and is no <dialog>, the last on top: its own Esc closes it (the sky, the builder, the focus). */
  over: { name: string; keys: string[]; back?: string; arrow?: () => void }[] = []
  /** «يتوفر إصدار جديد» over all of it: its «لاحقًا», or none where the update must be taken. */
  update: { later?: () => void } | null = null
  /** the question of the occasion's icon, of the same class, drawn before the update's page */
  icon: { later?: () => void } | null = null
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
  // in the order App.tsx draws them
  const upPages = () => [page.icon, page.update].filter((x) => x !== null).map((x) => ({ querySelector: (q: string) => (q === '.up-later' && x.later ? { click: x.later } : null) }))
  vi.stubGlobal('document', {
    querySelectorAll: (sel: string) =>
      sel === 'dialog[open]'
        ? page.sheets.filter((s) => s.open)
        : sel === '[data-back]'
          ? page.over.map((o) => ({
              dataset: { back: o.back ?? 'true' },
              querySelector: (q: string) => (q === o.back ? { click: () => o.arrow?.() } : null),
              dispatchEvent: (e: KeyboardEvent) => {
                o.keys.push(e.key)
                if (e.type === 'keydown' && e.key === 'Escape' && e.bubbles) page.over = page.over.filter((x) => x !== o)
                return true
              },
            }))
          : sel === '.up-page'
            ? upPages()
            : [],
    querySelector: (sel: string) => {
      if (sel === '.wl') return page.welcome ? {} : null
      if (sel === '.up-page') return upPages()[0] ?? null
      // the shell's mark, in both designs of «اسأل»: the premium header has no «new-chat» button of App.tsx's
      if (sel === '.shell[data-answer]') return page.answer ? {} : null
      return null
    },
  })
  vi.stubGlobal(
    'KeyboardEvent',
    class extends Event {
      key: string
      constructor(type: string, init: KeyboardEventInit) {
        super(type, init)
        this.key = init.key!
      }
    },
  )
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

  it('the sky opened whole over the home page: a star’s card closes, then the sky, and only then the app goes to the background', () => {
    page.over = [{ name: 'sky', keys: [] }, { name: 'card', keys: [] }]
    page.back()
    expect(page.over.map((o) => o.name)).toEqual(['sky'])
    page.back()
    expect(page.over).toEqual([])
    expect(cap.minimized).toBe(0)
    page.back()
    expect(cap.minimized).toBe(1)
  })

  it('the tasbih’s focus closes and its page stays', () => {
    page.push('/today/tasbih')
    page.over = [{ name: 'focus', keys: [] }]
    page.back()
    expect(page.over).toEqual([])
    expect(page.url).toBe('/today/tasbih')
    page.back()
    expect(page.url).toBe('/')
  })

  it('the builder past its first step goes back one step, as its own arrow does, and closes from the first', () => {
    let step = 2
    const b: (typeof page.over)[number] = { name: 'builder', keys: [], back: '.bd-back', arrow: () => ((step -= 1), step === 0 && (b.back = 'true')) }
    page.over = [b]
    page.back()
    expect([step, page.over.length]).toEqual([1, 1])
    page.back()
    expect([step, page.over.length, b.keys.length]).toEqual([0, 1, 0])
    page.back()
    expect(page.over).toEqual([])
    expect(cap.minimized).toBe(0)
    // the mark names the arrow only while it means one step: not with one of its two questions open, nor at «صفحتك جاهزة»
    const src = fs.readFileSync(path.join(WEB, 'src/v2/home/builder/Builder.tsx'), 'utf8')
    expect(src).toContain("data-back={step > 0 && step < total && !ask && !editing ? '.bd-back' : true}")
    expect(src).toContain('className="bd-back" onClick={() => (step === 0 || step === total ? onClose() : setStep(step - 1))}')
  })

  it('«يتوفر إصدار جديد»: the button is its «لاحقًا», whatever stands open under it', () => {
    let later = 0
    page.over = [{ name: 'sky', keys: [] }]
    page.update = { later: () => ((later += 1), (page.update = null)) }
    page.back()
    expect([later, page.over.length, cap.minimized]).toEqual([1, 1, 0])
    page.back()
    expect([page.over.length, cap.minimized]).toEqual([0, 0])
    page.back()
    expect(cap.minimized).toBe(1)
  })

  it('the update that must be taken: the app goes to the background on whatever page it stands, and nothing under it moves', () => {
    page.push('/ask')
    page.answer = true
    page.over = [{ name: 'sky', keys: [] }]
    page.update = {}
    page.back()
    page.back()
    expect([cap.minimized, page.url, page.answer, page.over.length, page.over[0].keys.length]).toEqual([2, '/ask', true, 1, 0])
  })

  it('an update that must be taken over the question of the occasion’s icon: the question under it is not answered', () => {
    let no = 0
    page.icon = { later: () => ((no += 1), (page.icon = null)) }
    page.update = {}
    page.back()
    expect([no, cap.minimized]).toEqual([0, 1])
    // and alone on the home, the question is
    page.update = null
    page.back()
    expect([no, page.icon, cap.minimized]).toEqual([1, null, 1])
  })

  it('a sheet opened over the builder closes before it', () => {
    page.over = [{ name: 'builder', keys: [] }]
    const s = page.sheet('place')
    page.back()
    expect(s.open).toBe(false)
    expect(page.over).toHaveLength(1)
  })

  it('every covering layer that closes with Esc and is no <dialog> carries the mark, and those with no Esc do not', () => {
    const src = path.join(WEB, 'src')
    const files = (fs.readdirSync(src, { recursive: true }) as string[]).filter((f) => f.endsWith('.tsx'))
    const marked: string[] = []
    const unmarked: string[] = []
    for (const f of files) {
      const s = fs.readFileSync(path.join(src, f), 'utf8')
      // the element's own tag, from «<» to the attributes around role=
      for (const m of s.matchAll(/<(\w+)\s(?:(?!<\w)[\s\S])*?role="(?:dialog|alertdialog)"[^\n]*/g)) {
        if (m[1] === 'dialog') continue
        ;(/data-back/.test(m[0]) ? marked : unmarked).push(path.basename(f, '.tsx'))
      }
    }
    expect([...new Set(marked)].sort()).toEqual(['Builder', 'SkyCard', 'SkyViewer', 'SkyWhole', 'TafsirBox', 'TasbihInk', 'TasbihPremium'])
    // the builder's own two questions are inside it, and its Esc answers them; the new version's page is asked for before every
    // mark, and so is «أيقونة المناسبات»'s one question, which is that page (its «أبقِ أيقونتي» the back button's answer); the rest are
    // left as the welcome is
    expect([...new Set(unmarked)].sort()).toEqual(['Builder', 'Journey', 'JourneyInk', 'OccasionIcon', 'UpdatePrompt', 'Welcome'])
    expect(fs.readFileSync(path.join(src, 'native/OccasionIcon.tsx'), 'utf8')).toMatch(/className=\{`up-page [\s\S]*className="up-later" onClick=\{\(\) => onAnswer\(false\)\}/)
    for (const f of new Set(marked)) expect(fs.readFileSync(path.join(src, files.find((x) => x.endsWith(`/${f}.tsx`))!), 'utf8'), f).toContain("'Escape'")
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
    expect(app).toMatch(/<div ref=\{pageInk\} className=\{`shell[^\n]+data-answer=\{turns\.length > 0 \|\| undefined\}>/)
    expect(app).toContain('const answerBack = () => setTurns([])')
    expect(app).toContain(`addEventListener('${back.match(/ANSWER_BACK = '([^']+)'/)![1]}', answerBack)`)
    // Android only: mounted behind isAndroid() (iOS has no back button and keeps its path)
    expect(fs.readFileSync(path.join(WEB, 'src/native/NativeDevice.tsx'), 'utf8')).toContain('useEffect(() => (isAndroid() ? installAndroidBack() : undefined), [])')
  })
})
