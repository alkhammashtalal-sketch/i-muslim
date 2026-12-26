// The adhkar's reading mode (relay/w1/topics/adhkar-focus.md G3, G4; web/src/v2/daily/adhkar/focus/):
//   - text identity first: every dhikr of the three lists (morning, evening, night), in Arabic, English, French and
//     Urdu, shows in the reading mode letter for letter what its card shows in today's list, in the same order: our
//     line, the words in the box, how to say it and its meaning, the narration of its wording, the grade and the
//     takhrij, the language row's line, «فضله» with its source, and the hadith whole with its translation and source
//     line. The list's own card (Adhkar.tsx PartCard) against the reading mode's card and its sheet (AdhkarFocus.tsx),
//     both rendered from the same answer of /api/adhkar/301 (as the server builds it from data/processed);
//   - the rules: a press counts one up to the hadith's number and the last brings the next after 0.6 s; the place kept
//     for today and gone the next day; which way a swipe goes in each direction; the progress; the sheet's drag;
//   - the vibration switch (on by default, kept, and no vibration when off);
//   - the flag: off unless VITE_ADHKAR_FOCUS=1, and the build's flag-off page is the list as it was.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { HAS_HADITH, hadithLinesOf } from './hadith-data'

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
vi.stubGlobal('localStorage', new MemStorage())

// the time light and its lazy layers are the page's decoration, not its words
vi.mock('../../web/src/v2/daily/day-clock', () => ({ useDaySky: () => ({ state: 'morning' }) }))
vi.mock('../../web/src/v2/daily/names/time-layers-lazy', () => ({ TimeLayer: () => null }))
const buzzed: number[] = []
vi.mock('../../web/src/native/haptics', () => ({ buzz: (ms: number) => void buzzed.push(ms), canBuzz: () => true }))

const ROOT = path.resolve(import.meta.dirname, '../..')
const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const { highlightFor, strip } = await import('../src/adhkar-rules')
const { partItems, boxText, countKey, loadCounts, saveCounts, adhkarToday } = await import('../../web/src/v2/daily/adhkar/adhkar-model')
const { Adhkar, PartCard } = await import('../../web/src/v2/daily/adhkar/Adhkar')
const { default: AdhkarFocus, SheetBody } = await import('../../web/src/v2/daily/adhkar/focus/AdhkarFocus')
const { loadSayFiles } = await import('../../web/src/v2/daily/mawaqif/say-load')
const { loadMethod2 } = await import('../../web/src/v2/method2/m2-cache')
const M = await import('../../web/src/v2/daily/adhkar/focus/focus-model')
const H = await import('../../web/src/v2/daily/adhkar/focus/haptics')
const F = await import('../../web/src/v2/daily/adhkar/focus/flag')
const { FOCUS_TEXT } = await import('../../web/src/v2/daily/adhkar/focus/strings-focus')
const { MOTION, MOTION_CAP } = await import('../../web/src/v2/motion/tokens')

type Lang = keyof typeof STRINGS
type Part = 'morning' | 'evening' | 'night'
const PARTS: Part[] = ['morning', 'evening', 'night']
const LANGS: Lang[] = ['ar', 'en', 'fr', 'ur']

// ── The rendered HTML read back as its runs of text, in order, without the subtrees a predicate drops. ──
// The words that a line's end does not part stand in spans of their own inside one text (hadith/adab.tsx: a span with no name round the
// whole, and one with its two lines of style round each piece): such a span begins no new run, so a dhikr is read as the one text it is.
type Tag = { name: string; attrs: string }
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])
const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
const cls = (t: Tag, c: string) => new RegExp(`\\bclass="(?:[^"]* )?${c}(?: [^"]*)?"`).test(t.attrs)
const held = (t: Tag) => t.name === 'span' && ['', ' style="display:inline-block;max-width:100%"'].includes(t.attrs)
const attr = (t: Tag, a: string, v: string) => t.attrs.includes(` ${a}="${v}"`)
function runs(html: string, opts: { within?: (t: Tag) => boolean; drop?: (t: Tag) => boolean } = {}): string[] {
  const out: string[] = []
  const stack: { inside: boolean; dropped: boolean; held?: boolean }[] = [{ inside: !opts.within, dropped: false }]
  let on = false // nothing but such a span's edge since the text before
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w:-]*)((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g
  for (const m of html.matchAll(re)) {
    const top = stack[stack.length - 1]
    if (m[5] !== undefined) {
      if (top.inside && !top.dropped) {
        if (on) out[out.length - 1] += decode(m[5])
        else out.push(decode(m[5]))
        on = true
      }
      continue
    }
    if (!m[2]) continue
    const tag = { name: m[2].toLowerCase(), attrs: m[3] ?? '' }
    if (m[1]) {
      if (!stack.pop()!.held) on = false
      continue
    }
    if (!held(tag)) on = false
    const inside = top.inside || !!opts.within?.(tag)
    const dropped = top.dropped || !!opts.drop?.(tag)
    if (!m[4] && !VOID.has(tag.name)) stack.push({ inside, dropped, held: held(tag) })
  }
  return out.map((x) => x.trim()).filter(Boolean)
}

const ctx = (lang: Lang) => ({ lang, t: STRINGS[lang], content: lang, world: null })
const render = (lang: Lang, node: unknown) => renderToStaticMarkup(h(I18nContext.Provider, { value: ctx(lang) }, node as never))
const notesOf = (lang: Lang) => {
  const f = path.join(ROOT, 'data/adhkar-notes', `${lang}.json`)
  return lang !== 'ar' && fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null
}

// ── /api/adhkar/301 as the server answers it for the lists' hadiths (worker/src/adhkar.ts; the e2e helpers' adhkarOut,
//    which Vite's test transform cannot read): HadeethEnc's rows of data/processed, the reviewed highlights and counts. ──
const read = <T>(f: string) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')) as T
const split = read<{ items: { id: string }[] }>('data/adhkar-split.json')
const counts = read<{ counts: { id: string; count: number; evidence: string }[] }>('data/adhkar-counts.json')
const HL = new Map(read<{ highlights: { id: string; segments: string[] }[] }>('data/adhkar-highlights.json').highlights.map((x) => [x.id, x]))
type HRow = { id: string; lang: string; title: string | null; hadeeth: string; grade: string; attribution: string; tier: string; version: string | null }
const ROWS = new Map<string, HRow>()
for (const l of hadithLinesOf(split.items.map((x) => x.id))) {
  const r = JSON.parse(l) as HRow
  ROWS.set(`${r.id}:${r.lang}`, r)
}
function served(lang: string) {
  return split.items
    .map((x) => ROWS.get(`${x.id}:ar`))
    .filter((r): r is HRow => !!r && ['1', '2', '3'].includes(String(r.tier)))
    .map((ar) => {
      const tr = lang !== 'ar' ? ROWS.get(`${ar.id}:${lang}`) : undefined
      const text = String(ar.hadeeth)
      const n = counts.counts.find((x) => x.id === ar.id && strip(text).includes(strip(x.evidence)))
      return {
        id: String(ar.id), title: ar.title, text, grade: ar.grade, attribution: ar.attribution, tier: String(ar.tier), version: ar.version,
        highlights: highlightFor(text, HL.get(String(ar.id)) as never).segments,
        count: n ? { n: n.count, evidence: n.evidence } : null,
        ...(tr ? { translation: { lang: tr.lang, title: tr.title, text: tr.hadeeth, grade: tr.grade, attribution: tr.attribution, version: tr.version } } : {}),
      }
    })
}
const HAS_DATA = HAS_HADITH && served('ar').length > 0

describe.skipIf(!HAS_DATA)('text identity: the reading mode shows the list’s card letter for letter (G3, first)', () => {
  for (const lang of LANGS)
    for (const part of PARTS)
      it(`${part} in ${lang}: each dhikr, the card and its sheet, as in the list`, async () => {
        const items = partItems(served(lang) as never, part)
        expect(items.length).toBeGreaterThan(0)
        const say = await loadSayFiles(lang)
        const m2 = lang === 'ar' ? null : await loadMethod2(lang)
        const notes = notesOf(lang)
        for (const it of items) {
          // the list's card, its hadith opened (as a link to it opens it); without its counter, the fold's button and
          // «شارك كبطاقة» (all-pages-1224 §3: a button of both, at the card's end in each, no text of the dhikr)
          const list = runs(render(lang, h(PartCard, { h: it, part, say, notes, m2, open: true })), {
            drop: (t) => cls(t, 'tool-count') || cls(t, 'cd-make-row') || (t.name === 'button' && cls(t, 'dhikr-more')),
          })
          // the reading mode opened on the same dhikr: its card without «فضله وشرحه»; then its sheet, the fold opened
          const focus = render(lang, h(AdhkarFocus, { part, items, error: false, onRetry: () => {}, opened: it.id, say, notes, m2, onList: () => {} }))
          const card = runs(focus, { within: (t) => attr(t, 'data-testid', 'focus-card'), drop: (t) => cls(t, 'fx-more') || cls(t, 'cd-make-row') })
          const sheet = runs(render(lang, h(SheetBody, { h: it, part, notes, fold: true })), {
            drop: (t) => cls(t, 'fx-rule') || (t.name === 'button' && cls(t, 'dhikr-more')),
          })
          expect([...card, ...sheet], `${part} ${lang} ${it.id}`).toEqual(list)
          // and what is identical is the dhikr itself: its words, its grade and takhrij, its hadith
          const all = [...card, ...sheet].join('\n')
          if (!it.quran) expect(all).toContain(boxText(it.box))
          if (it.grade) expect(card).toContain(it.grade)
          if (it.attribution) expect(card).toContain(it.attribution)
          expect(sheet.join('\n')).toContain(it.text.trim().slice(0, 40))
          if (lang !== 'ar' && it.translation?.text) expect(sheet.join('\n')).toContain(it.translation.text.trim().slice(0, 40))
        }
      })

  it('the reading mode shows the list’s dhikrs in the list’s order, none added or dropped (the progress has one part per dhikr)', () => {
    for (const part of PARTS) {
      const items = partItems(served('ar') as never, part)
      const ids = items.map((x) => x.id)
      const shown = ids.map((id) => {
        const html = render('ar', h(AdhkarFocus, { part, items, error: false, onRetry: () => {}, opened: id, say: null, notes: null, m2: null, onList: () => {} }))
        expect(html.match(/<div class="fx-prog"[^>]*>(.*?)<\/div>/)![1].match(/<i/g)).toHaveLength(ids.length)
        return html.match(/data-hadith="(\d+)"/)![1]
      })
      expect(shown).toEqual(ids)
    }
  })
})

describe('the reading mode’s rules (focus-model.ts)', () => {
  it('a press counts one, up to the hadith’s number; the press that reaches it is the complete one; 0.6 s to the next', () => {
    expect(M.press(0, 3)).toEqual({ n: 1, complete: false })
    expect(M.press(1, 3)).toEqual({ n: 2, complete: false })
    expect(M.press(2, 3)).toEqual({ n: 3, complete: true })
    expect(M.press(3, 3)).toEqual({ n: 3, complete: false })
    expect(M.press(0, 1)).toEqual({ n: 1, complete: true })
    // three presses of a dhikr said three times: one complete, on the third
    let n = 0
    const done: boolean[] = []
    for (let i = 0; i < 3; i++) {
      const r = M.press(n, 3)
      n = r.n
      done.push(r.complete)
    }
    expect(done).toEqual([false, false, true])
    expect(M.ADVANCE_MS).toBe(600)
  })

  it('the place in each list is kept for today, with the dhikrs without a number said, and is gone the next day (with the counts)', () => {
    vi.useFakeTimers()
    // the counts tell the widget (adhkar-model.ts saveCounts: window's «muslim:widgets»)
    vi.stubGlobal('window', new EventTarget())
    try {
      vi.setSystemTime(new Date('2026-12-13T05:00:00'))
      localStorage.clear()
      expect(M.loadPlace('morning')).toEqual({ at: 0, said: [] })
      M.savePlace('morning', { at: 4, said: ['3006'] })
      M.savePlace('evening', { at: 2, said: [], ended: true })
      expect(M.loadPlace('morning')).toEqual({ at: 4, said: ['3006'] })
      expect(M.loadPlace('evening')).toEqual({ at: 2, said: [], ended: true })
      expect(JSON.parse(localStorage.getItem(M.FOCUS_KEY)!).day).toBe(adhkarToday())
      saveCounts({ [countKey('6093', 'morning')]: 2 })
      expect(loadCounts()[countKey('6093', 'morning')]).toBe(2)
      // the next day: from the start, the counts too
      vi.setSystemTime(new Date('2026-12-14T05:00:00'))
      expect(M.loadPlace('morning')).toEqual({ at: 0, said: [] })
      expect(M.loadPlace('evening')).toEqual({ at: 0, said: [] })
      expect(loadCounts()[countKey('6093', 'morning')]).toBeUndefined()
      // a broken value: from the start
      localStorage.setItem(M.FOCUS_KEY, '{')
      expect(M.loadPlace('night')).toEqual({ at: 0, said: [] })
    } finally {
      vi.useRealTimers()
      vi.unstubAllGlobals()
      vi.stubGlobal('localStorage', new MemStorage())
    }
  })

  it('the list opens on the dhikr a link names, else where it was left today, else the first; ended: the closing screen', () => {
    const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    expect(M.startAt(items, { at: 0, said: [] }, null)).toBe(0)
    expect(M.startAt(items, { at: 2, said: [] }, null)).toBe(2)
    expect(M.startAt(items, { at: 9, said: [] }, null)).toBe(2)
    expect(M.startAt(items, { at: 1, said: [] }, 'c')).toBe(2)
    expect(M.startAt(items, { at: 1, said: [] }, 'zz')).toBe(1)
    expect(M.startAt(items, { at: 1, said: [], ended: true }, null)).toBe(3)
    expect(M.startAt(items, { at: 1, said: [], ended: true }, 'a')).toBe(0)
  })

  it('the progress: one part per dhikr, said ones done (count complete, or «تمّ» where no number), the shown one current', () => {
    const items = [
      { id: '1', count: { n: 3, evidence: '' } },
      { id: '2', count: null },
      { id: '3', count: null },
      { id: '4', count: { n: 3, evidence: '' } },
    ]
    const counts = { [countKey('1', 'morning')]: 3, [countKey('4', 'morning')]: 2, [countKey('4', 'evening')]: 3 }
    expect(M.segments(items, 'morning', 2, counts, ['2'])).toEqual(['done', 'done', 'cur', ''])
    expect(M.segments(items, 'evening', 0, counts, [])).toEqual(['cur', '', '', 'done'])
  })

  it('a swipe: across, a fifth of the width or a flick; «next» comes from the reading’s end side (RTL: the finger right)', () => {
    const W = 390
    // right to left: the finger moves right for the next, left for the previous
    expect(M.swipeOf(100, 5, 300, W, true)).toBe(1)
    expect(M.swipeOf(-100, 5, 300, W, true)).toBe(-1)
    // left to right: the other way
    expect(M.swipeOf(-100, 5, 300, W, false)).toBe(1)
    expect(M.swipeOf(100, 5, 300, W, false)).toBe(-1)
    // short and slow: none; short and quick: a flick
    expect(M.swipeOf(40, 0, 400, W, true)).toBe(0)
    expect(M.swipeOf(40, 0, 60, W, true)).toBe(1)
    // more down than across: the words scroll, no swipe
    expect(M.swipeOf(120, 110, 200, W, true)).toBe(0)
    expect(M.swipeOf(10, 0, 5, W, true)).toBe(0)
  })

  it('the sheet closes past a quarter of its height or on a flick down, and settles back otherwise', () => {
    expect(M.closesAt(150, 600, 500)).toBe(true)
    expect(M.closesAt(100, 600, 500)).toBe(false)
    expect(M.closesAt(60, 80, 500)).toBe(true)
    expect(M.closesAt(-80, 80, 500)).toBe(false)
  })
})

describe('the vibration (G4.4) and the motion tokens (G4.1)', () => {
  it('«اهتزاز الأذكار» is on by default, kept, and when off nothing vibrates', () => {
    localStorage.clear()
    buzzed.length = 0
    expect(H.adhkarHaptics()).toBe(true)
    H.feel('tap')
    H.feel('done')
    H.feel('end')
    expect(buzzed).toEqual([H.FEEL_MS.tap, H.FEEL_MS.done, H.FEEL_MS.end])
    // light under 50 ms (the press), the success notification from 100 (complete, the end): native/haptics.ts buzz
    expect(H.FEEL_MS.tap).toBeLessThan(50)
    expect(H.FEEL_MS.done).toBeGreaterThanOrEqual(100)
    H.setAdhkarHaptics(false)
    expect(H.adhkarHaptics()).toBe(false)
    expect(JSON.parse(localStorage.getItem(H.HAPTICS_KEY)!)).toEqual({ adhkar: false })
    buzzed.length = 0
    H.feel('tap')
    H.feel('end')
    expect(buzzed).toEqual([])
    H.setAdhkarHaptics(true)
    expect(H.adhkarHaptics()).toBe(true)
  })

  it('the tokens stay within the 200 ms of CLAUDE.md §11, and the reading mode’s motion is all on them', () => {
    expect(Object.values(MOTION).every((ms) => ms > 0 && ms <= MOTION_CAP)).toBe(true)
    expect(MOTION_CAP).toBe(200)
    const css = fs.readFileSync(path.join(ROOT, 'web/src/v2/daily/adhkar/focus/focus.css'), 'utf8') + fs.readFileSync(path.join(ROOT, 'web/src/v2/motion/motion.css'), 'utf8')
    // no duration written by hand over 200 ms
    for (const m of css.matchAll(/(\d+)ms/g)) expect(Number(m[1]), m[0]).toBeLessThanOrEqual(200)
    // «تقليل الحركة»: both sheets answer it
    expect(css.match(/prefers-reduced-motion: reduce/g)!.length).toBeGreaterThanOrEqual(2)
  })

  it('the new lines are in every language of the 32 (the ten here, the 22 packs), with no exclamation mark', () => {
    const keys = Object.keys(FOCUS_TEXT.ar)
    for (const lang of Object.keys(STRINGS) as Lang[]) for (const k of keys) expect(FOCUS_TEXT[lang]?.[k as keyof (typeof FOCUS_TEXT)['ar']], `${lang} ${k}`).toBeTruthy()
    const packs = path.join(ROOT, 'web/src/i18n/packs')
    const files = fs.readdirSync(packs).filter((f) => /^[a-z]{2}\.json$/.test(f))
    expect(files).toHaveLength(22)
    for (const f of files) {
      const p = JSON.parse(fs.readFileSync(path.join(packs, f), 'utf8'))
      const t = p['web/src/v2/daily/adhkar/focus/strings-focus.ts#FOCUS_TEXT']
      expect(t, f).toBeTruthy()
      for (const k of ['list', 'ofN', 'more', 'prev', 'next', 'markHint', 'markAria', 'closing.morning', 'closing.evening', 'closing.night', 'back', 'again', 'hapticsTitle', 'haptics', 'hapticsHint']) {
        expect(t[k], `${f} ${k}`).toBeTruthy()
        expect(t[k], `${f} ${k}`).not.toMatch(/[!！¡]/)
      }
      expect(t.ofN, f).toContain('{n}')
      expect(t.ofN, f).toContain('{of}')
    }
  })
})

describe('the flag: off unless VITE_ADHKAR_FOCUS=1, and off the page is the list as it was', () => {
  it('only «1» turns it on; unset (a test, a tool) it is off', () => {
    expect(F.adhkarFocusOn('1')).toBe(true)
    for (const v of [undefined, '', '0', 'true', 'on']) expect(F.adhkarFocusOn(v)).toBe(false)
    expect(F.ADHKAR_FOCUS).toBe(false)
    expect(fs.readFileSync(path.join(ROOT, 'web/src/v2/daily/adhkar/focus/flag.ts'), 'utf8')).toContain("export const ADHKAR_FOCUS: boolean = import.meta.env.VITE_ADHKAR_FOCUS === '1'")
  })

  it('the page reaches the reading mode only through the flag: a lazy chunk, the motion class and the switch behind it', () => {
    const src = fs.readFileSync(path.join(ROOT, 'web/src/v2/daily/adhkar/Adhkar.tsx'), 'utf8')
    // the chunks' imports behind the build's own value (Vite writes it in: off, no import and no chunk in the build)
    expect(src).toContain("const AdhkarFocus = import.meta.env.VITE_ADHKAR_FOCUS === '1' ? lazy(() => import('./focus/AdhkarFocus')) : null")
    expect(src).toContain("if (import.meta.env.VITE_ADHKAR_FOCUS === '1') void import('../../motion/motion.css')")
    expect(src).toContain("if (AdhkarFocus && part && view === 'focus')")
    expect(src).toContain("className={ADHKAR_FOCUS ? 'tool scroll adhkar-motion' : 'tool scroll'}")
    expect(src).toContain('if (next === total && (!ADHKAR_FOCUS || adhkarHaptics())) buzz(60)')
    // nothing of the reading mode is imported by the page itself, but its flag and its switch's reader
    expect([...src.matchAll(/from '\.\/focus\/([\w-]+)'/g)].map((m) => m[1]).sort()).toEqual(['flag', 'haptics'])
    const entry = fs.readFileSync(path.join(ROOT, 'web/src/v2/daily/adhkar/focus/settings-entry.tsx'), 'utf8')
    expect(entry).toContain("const Lazy = import.meta.env.VITE_ADHKAR_FOCUS === '1' ? lazy(() => import('./HapticsSetting')) : null")
  })

  it('off, the page is the list as before: its chips and its class, no reading mode', () => {
    vi.stubGlobal('location', { search: '?part=morning', pathname: '/today/adhkar' })
    try {
      const html = render('ar', h(Adhkar, {}))
      expect(html).toContain('<main id="main" class="tool scroll">')
      expect(html).toContain('data-testid="chip-morning"')
      expect(html).not.toContain('adhkar-focus')
      expect(html).not.toContain('adhkar-motion')
      expect(html).not.toContain('fx-')
    } finally {
      vi.unstubAllGlobals()
      vi.stubGlobal('localStorage', new MemStorage())
    }
  })
})
