// The tasbih in the premium design (relay/w1/topics/tasbih-premium.md B11; web/src/v2/polish/tasbih), behind
// VITE_POLISH_TASBIH: what is pure in it.
//   - item 3: the 33 dots on the board's circle, gold in proportion to the count and its limit, the current one glowing;
//     with no limit, a new round after the 33rd;
//   - item 6: the focus mode counts a tap anywhere but on its three buttons, and its limit goes 33 → 100 → none;
//   - item 8: the dhikr words and the steps after the prayer byte for byte as the current screen cuts them from their
//     hadiths (the same functions, the same rows), pinned as they are today;
//   - the count: one tap function for both designs, its saved state's shape unchanged (a reader's counts carry over);
//   - items 4 and 7 (current faults, fixed without the switch): the lone Arabic zero drawn large, the floating bar
//     stepping aside for «بعد الصلاة»;
//   - the new words in every language, and everything else behind the switch.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { isDotZero, TASBIH_DEFAULTS, TASBIH_HADITHS, tasbihSteps, tasbihTap, tasbihWords, type TasbihSaved } from '../../web/src/v2/daily/tasbih/tasbih-model'
import { countView, DOTS, dotCurrent, dotPlaces, dotsFilled, FOCUS_CONTROLS, focusCounts, nextLimit, roundDone, stepState } from '../../web/src/v2/polish/tasbih/tasbih-premium-model'
import { TASBIH_PREMIUM_TEXT } from '../../web/src/v2/polish/tasbih/strings-tasbih-premium'
import { COVER_ALWAYS, COVER_AVOID, coverAvoid } from '../../web/src/v2/nav/useBarAutoHide'
import { BASE_LANGS, PACK_LANGS } from '../../shared/langs'
import { HAS_HADITH, hadithLinesOf } from './hadith-data'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

const st = (o: Partial<TasbihSaved> = {}): TasbihSaved => ({ ...TASBIH_DEFAULTS, day: '2026-12-13', ...o })
const STEPS4 = [{ count: 33 }, { count: 33 }, { count: 33 }, { count: 1 }]

describe('3 the 33 dots', () => {
  it('on the board’s circle: radius 76 in 300, the first at the top, clockwise (models_final.html .bd)', () => {
    // the board's own places, px in its 300 medallion
    const board = [
      [150.0, 74.0], [164.4, 75.4], [178.2, 79.4], [191.1, 86.1], [202.4, 95.0], [211.9, 105.9], [219.1, 118.4], [223.9, 132.1], [225.9, 146.4], [225.2, 160.8], [221.8, 174.9],
      [215.8, 188.0], [207.4, 199.8], [197.0, 209.7], [184.8, 217.6], [171.4, 222.9], [157.2, 225.7], [142.8, 225.7], [128.6, 222.9], [115.2, 217.6], [103.0, 209.7], [92.6, 199.8],
      [84.2, 188.0], [78.2, 174.9], [74.8, 160.8], [74.1, 146.4], [76.1, 132.1], [80.9, 118.4], [88.1, 105.9], [97.6, 95.0], [108.9, 86.1], [121.8, 79.4], [135.6, 75.4],
    ]
    const p = dotPlaces()
    expect(p.length).toBe(DOTS)
    expect(DOTS).toBe(33)
    p.forEach((d, i) => {
      expect(Math.abs((d.x * 300) / 100 - board[i][0]), `dot ${i} x`).toBeLessThan(0.1)
      expect(Math.abs((d.y * 300) / 100 - board[i][1]), `dot ${i} y`).toBeLessThan(0.1)
    })
  })
  it('a limit of 33: one gold dot a tap, the last one glowing; none at zero', () => {
    expect(dotsFilled(0, 33)).toBe(0)
    expect(dotCurrent(0, 33)).toBe(-1)
    for (let n = 1; n <= 33; n++) {
      expect(dotsFilled(n, 33)).toBe(n)
      expect(dotCurrent(n, 33)).toBe(n - 1)
    }
    // the board's shots: 12 of 33, 21 of 33, 27 of 33
    expect([12, 21, 27].map((n) => dotsFilled(n, 33))).toEqual([12, 21, 27])
  })
  it('a limit of 100: in proportion, one from the first tap, full only at the limit, never going back', () => {
    expect(dotsFilled(1, 100)).toBe(1)
    expect(dotsFilled(50, 100)).toBe(16)
    expect(dotsFilled(99, 100)).toBe(32)
    expect(dotsFilled(100, 100)).toBe(33)
    for (let n = 1; n < 100; n++) {
      expect(dotsFilled(n + 1, 100)).toBeGreaterThanOrEqual(dotsFilled(n, 100))
      expect(Math.abs(dotsFilled(n, 100) - (n * 33) / 100)).toBeLessThanOrEqual(1)
    }
    // «تمام المائة», a step of one: full at once
    expect(dotsFilled(1, 1)).toBe(33)
  })
  it('no limit: the dots fill one a tap, the 33rd shows the ring full, then a new round from one', () => {
    expect(dotsFilled(1, 0)).toBe(1)
    expect(dotsFilled(33, 0)).toBe(33)
    expect(dotsFilled(34, 0)).toBe(1)
    expect(dotsFilled(66, 0)).toBe(33)
    expect(dotsFilled(67, 0)).toBe(1)
    expect(dotsFilled(100, 0)).toBe(1)
    expect(dotCurrent(34, 0)).toBe(0)
    // counted through the tap itself: 70 taps with no limit
    let v = st({ limit: 0 })
    const seen: number[] = []
    for (let i = 0; i < 70; i++) seen.push(dotsFilled((v = tasbihTap(v, STEPS4).v).n, 0))
    expect(seen.slice(30, 36)).toEqual([31, 32, 33, 1, 2, 3])
    expect(v.n).toBe(70)
  })
  it('the whole ring lights once with the longer vibration, at the round’s end only', () => {
    let v = st()
    const lit: number[] = []
    for (let i = 1; i <= 34; i++) {
      const r = tasbihTap(v, STEPS4)
      if (roundDone(r.buzz)) lit.push(i)
      v = r.v
    }
    expect(lit).toEqual([33])
  })
})

describe('the count: one tap for both designs, the storage unchanged', () => {
  it('a free count of 33: 15 ms a tap, 200 at the 33rd, full at the limit, then one again', () => {
    let v = st()
    const buzz: (number | null)[] = []
    for (let i = 0; i < 34; i++) {
      const r = tasbihTap(v, STEPS4)
      buzz.push(r.buzz)
      v = r.v
    }
    expect(buzz.slice(0, 32)).toEqual(Array(32).fill(15))
    expect(buzz[32]).toBe(200)
    expect(v.n).toBe(1)
    expect(v.total).toBe(34)
  })
  it('after the prayer: 33, 33, 33, then the hundredth, each step on by itself, the last staying done', () => {
    let v = st({ after: true })
    for (let i = 0; i < 33; i++) v = tasbihTap(v, STEPS4).v
    expect([v.step, v.n]).toEqual([1, 0])
    for (let i = 0; i < 66; i++) v = tasbihTap(v, STEPS4).v
    expect([v.step, v.n]).toEqual([3, 0])
    const last = tasbihTap(v, STEPS4)
    expect(last.buzz).toBe(200)
    expect([last.v.step, last.v.n, last.v.total]).toEqual([3, 1, 100])
    const after = tasbihTap(last.v, STEPS4)
    expect(after.v).toBe(last.v)
    expect(after.buzz).toBeNull()
  })
  it('the saved state keeps its key and its nine fields; the screen in both designs reads and writes it the same', () => {
    expect(Object.keys(TASBIH_DEFAULTS).sort()).toEqual(['after', 'custom', 'day', 'limit', 'n', 'step', 'total', 'vibrate', 'word'])
    expect(Object.keys(tasbihTap(st(), STEPS4).v).sort()).toEqual(Object.keys(TASBIH_DEFAULTS).sort())
    const cur = read('web/src/v2/daily/tasbih/Tasbih.tsx')
    const prem = read('web/src/v2/polish/tasbih/TasbihPremium.tsx')
    for (const src of [cur, prem]) {
      expect(src).toMatch(/deviceStorage\.setItem\((KEY|TASBIH_KEY), JSON\.stringify\(st\)\)/)
      expect(src).toContain('tasbihTap(')
      expect(src).toMatch(/useState<TasbihSaved>\(load(Tasbih)?\)|useState<Saved>\(load\)/)
    }
    expect(read('web/src/v2/daily/tasbih/tasbih-model.ts')).toContain("TASBIH_KEY = 'muslim.tasbih.v1'")
  })
})

describe('6 the focus mode', () => {
  // a tap's target: inside one of the focus mode's buttons, or anywhere else on its screen
  const at = (inButton: boolean) => ({ closest: (sel: string) => (inButton && sel === FOCUS_CONTROLS ? {} : null) })
  it('a tap anywhere counts; on its buttons (the limit, «إنهاء ملء الشاشة», «صفّر») it does not', () => {
    expect(FOCUS_CONTROLS).toContain('button')
    const taps = [at(false), at(false), at(true), at(false), at(true), at(false), null]
    let v = st({ n: 27 })
    for (const t of taps) if (focusCounts(t)) v = tasbihTap(v, STEPS4).v
    expect(v.n).toBe(31)
    expect(dotsFilled(v.n, 33)).toBe(31)
  })
  it('the limit button goes 33 → 100 → none → 33', () => {
    expect(nextLimit(33)).toBe(100)
    expect(nextLimit(100)).toBe(0)
    expect(nextLimit(0)).toBe(33)
  })
  it('the focus screen has the three buttons, Escape and the dialog’s keyboard loop', () => {
    const src = read('web/src/v2/polish/tasbih/TasbihPremium.tsx')
    for (const id of ['focus-limit', 'focus-end', 'focus-reset']) expect(src).toContain(`data-testid="${id}"`)
    expect(src).toContain('aria-modal="true"')
    expect(src).toContain("e.key === 'Escape'")
    expect(src).toContain('focusCounts(e.target as Element) && p.onTap()')
  })
})

describe('8 the words letter for letter', () => {
  const rows = (() => {
    if (!HAS_HADITH) return null
    const out: Record<string, { text: string }> = {}
    for (const l of hadithLinesOf(TASBIH_HADITHS)) {
      const r = JSON.parse(l)
      if (r.lang === 'ar') out[String(r.id)] = { text: r.hadeeth }
    }
    return out
  })()
  // as the current screen cuts them today (13 Dec 2026), pinned: any change of a letter fails here
  // (escaped, so no editor or font can change a mark unseen)
  const WORDS = [
    'سُبْحَانَ اللهِ',
    'الْحَمْدُ لِلهِ',
    'اللهُ أَكْبَرُ',
    'لَا إِلَهَ إِلَّا اللهُ',
    'أَسْتَغْفِرُ اللهَ',
  ]
  const STEPS = [
    { words: 'سَبَّحَ اللهَ', label: null, count: 33 },
    { words: 'حَمِدَ اللهَ', label: null, count: 33 },
    { words: 'كَبَّرَ اللهَ', label: null, count: 33 },
    {
      words:
        'لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
      label: 'تَمَامَ الْمِائَةِ',
      count: 1,
    },
  ]
  it.skipIf(!rows)('the words and steps cut from hadiths 5475, 10947 and 10948 are byte for byte the pinned ones', () => {
    const w = tasbihWords(rows!)
    const s = tasbihSteps(rows!)
    expect(w).toEqual(WORDS)
    expect(s).toEqual(STEPS)
    for (let i = 0; i < w.length; i++) expect(Buffer.from(w[i]!, 'utf8').equals(Buffer.from(WORDS[i], 'utf8')), `word ${i}`).toBe(true)
    // each one a part of its hadith's own text, as served
    for (const x of w) expect(Object.values(rows!).some((r) => r.text.includes(x!))).toBe(true)
  })
  it.skipIf(!rows)('the premium screen shows those very strings: the current word and each step’s, unchanged', () => {
    const w = tasbihWords(rows!)
    const s = tasbihSteps(rows!)
    for (let i = 0; i < w.length; i++) expect(countView(st({ word: i }), w, s).current).toBe(w[i])
    for (let i = 0; i < s.length; i++) expect(countView(st({ after: true, step: i }), w, s).current).toBe(s[i].label ?? s[i].words)
    expect(countView(st({ word: w.length, custom: 'x' }), w, s).current).toBe('x')
    expect(countView(st({ after: true, step: 1 }), w, s).limit).toBe(33)
    expect(countView(st({ after: true, step: 3 }), w, s).limit).toBe(1)
  })
  it('the premium screen takes the words from the current screen’s functions, and transforms none', () => {
    const src = read('web/src/v2/polish/tasbih/TasbihPremium.tsx')
    expect(src).toMatch(/import \{[^}]*tasbihSteps[^}]*tasbihWords[^}]*\} from '\.\.\/\.\.\/daily\/tasbih\/tasbih-model'/)
    expect(src).toContain('tasbihWords(texts)')
    expect(src).toContain('tasbihSteps(texts)')
    expect(src).not.toMatch(/\.(normalize|replace|trim|toLowerCase)\(/)
  })
  it('a step’s state on the running head: done, current, to come', () => {
    const v = st({ after: true, step: 1, n: 21 })
    expect([0, 1, 2, 3].map((i) => stepState(v, i, false))).toEqual(['done', 'cur', 'next', 'next'])
    expect(stepState(st({ after: true, step: 3, n: 1 }), 3, true)).toBe('done')
    expect(stepState(st(), 0, false)).toBe('next')
  })
})

describe('4 and 7: the current faults, fixed without the switch', () => {
  it('4: the lone Arabic zero is drawn large («٠», «۰»), never another number', () => {
    expect(isDotZero('٠')).toBe(true)
    expect(isDotZero('۰')).toBe(true)
    for (const x of ['0', '١٠', '٠٠', '০', '०', '1', '']) expect(isDotZero(x), x).toBe(false)
    const src = read('web/src/v2/daily/tasbih/Tasbih.tsx')
    expect(src).toMatch(/isDotZero\(num\(st\.n\)\) \? \(\s*<span className="n is-zero" style=\{ZERO\}>/)
    // inline, so the first screen's style sheet (at its budget) gains nothing
    expect(read('web/src/v2/daily/tools.css')).not.toMatch(/is-zero/)
    const size = Number(src.match(/const ZERO = \{ fontSize: '([\d.]+)rem'/)![1])
    // 3.625rem the digits: the zero at more than twice their size
    expect(size).toBeGreaterThan(2 * 3.625)
  })
  it('7: the floating bar steps aside for «بعد الصلاة» by day and by night, in both designs', () => {
    expect(COVER_ALWAYS).toContain('.tasbih-after')
    expect(COVER_ALWAYS).toContain('.tb-after')
    expect(coverAvoid(false)).toBe(COVER_ALWAYS)
    expect(coverAvoid(true)).toContain(COVER_AVOID)
    expect(coverAvoid(true)).toContain(COVER_ALWAYS)
    const src = read('web/src/v2/daily/tasbih/Tasbih.tsx')
    expect(src).toContain('className="tool-card pad tasbih-after"')
    // the page's parts are watched (main#main.scroll is of fixed size: its own size never changes), anew with each
    // content, and the bar asked to look at once (a page reached inside the app, review of B11)
    expect(src).not.toContain('coverWatch(mainRef.current)')
    expect(src).toContain('[...(mainRef.current?.children ?? [])].map((el) => coverWatch(el))')
    expect(src).toContain('window.dispatchEvent(new Event(COVER_RECHECK))')
    expect(src).toMatch(/\}, \[texts, error, say\]\)/)
  })
})

describe('the words in every language, and the switch', () => {
  it('the six new words in the ten and in every pack, «{n}» kept', () => {
    const keys = Object.keys(TASBIH_PREMIUM_TEXT.ar)
    expect(keys).toEqual(['focus', 'endFocus', 'focusHint', 'start', 'limit', 'limitIs'])
    for (const l of BASE_LANGS) for (const k of keys) expect(TASBIH_PREMIUM_TEXT[l][k as keyof (typeof TASBIH_PREMIUM_TEXT)['ar']], `${l}.${k}`).toBeTruthy()
    for (const l of PACK_LANGS) {
      const t = JSON.parse(read(`web/src/i18n/packs/${l}.json`))['web/src/v2/polish/tasbih/strings-tasbih-premium.ts#TASBIH_PREMIUM_TEXT']
      expect(t, l).toBeTruthy()
      expect(Object.keys(t), l).toEqual(keys)
      for (const k of keys) expect(String(t[k]).trim(), `${l}.${k}`).not.toBe('')
      expect(t.limitIs, l).toContain('{n}')
      expect(t.focus, l).not.toBe(TASBIH_PREMIUM_TEXT.en.focus)
    }
    for (const l of BASE_LANGS) expect(TASBIH_PREMIUM_TEXT[l].limitIs).toContain('{n}')
  })
  it('off by default: every way in reads VITE_POLISH_TASBIH === "on" where it is written', () => {
    const cur = read('web/src/v2/daily/tasbih/Tasbih.tsx')
    expect(cur).toContain("const Premium = import.meta.env.VITE_POLISH_TASBIH === 'on' ? lazy(() => import('../../polish/tasbih/TasbihPremium')) : null")
    expect(cur).toContain("if (import.meta.env.VITE_POLISH_TASBIH === 'on' && Premium)")
    expect(read('web/src/App.tsx')).toContain("const premiumTasbih = import.meta.env.VITE_POLISH_TASBIH === 'on' && view === 'chat' && route.view === 'tools' && route.tool === 'tasbih'")
    // nothing else in the app reaches the premium screen's files; «حبر»'s drawing of it (web/src/theme/, out of a build
    // without VITE_THEME_INK: ink-foundation-140.test.ts) and a type alone, which the build erases, apart
    const hits: string[] = []
    const walk = (d: string) => {
      for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
        const p = `${d}/${e.name}`
        if (e.isDirectory()) walk(p)
        else if (/\.(tsx?|css)$/.test(e.name) && !p.startsWith('web/src/v2/polish/tasbih/') && !p.startsWith('web/src/theme/') && /(import\(|from )['"][^'"]*polish\/tasbih\//.test(read(p).replace(/^import type .*$/gm, ''))) hits.push(p)
      }
    }
    walk('web/src')
    expect(hits).toEqual(['web/src/v2/daily/tasbih/Tasbih.tsx'])
  })
  it('motion within CLAUDE.md §11: the flash on the 120 ms token, the ring’s light on the 200 ms one, fades with less motion', () => {
    const css = read('web/src/v2/polish/tasbih/tasbih-premium.css')
    expect(css).toMatch(/\.tb-dot\.flash \{\s*animation: tb-flash var\(--motion-fast, 120ms\)/)
    expect(css).toMatch(/\.tb-glow \{[^}]*animation: tb-glow var\(--motion-slow, 200ms\)/)
    for (const ms of css.match(/\b\d+ms\b/g) ?? []) expect(parseInt(ms), ms).toBeLessThanOrEqual(200)
    expect(css).toContain('@media (prefers-reduced-motion: reduce)')
  })
})
