// The other pages of «حبر»'s seventh batch (the coordinator's order of 25 Dec): «اختبر حفظك» and «كلمات القرآن», after their approved
// boards (empty/ink/ink-m3-selftest.png, ink-m4-words.png), and a step of the starting path, a book of the creed and «تحقّق بنفسك», of
// the kit alone (all-pages-1224.md §5); in the way of ink-b6b-1224.test.ts:
//   1 nothing the ornate page says is missing from «حبر», and nothing new is said, in every interface language: both drawings of the
//     same state are rendered here (what comes after a request or a press is compared in the browser, e2e/ink-screens-1224.spec.ts);
//   2 the style sheets: every rule under a class of its own, no shadow, no gradient, no motion, nothing under 13 px, no letter-spacing,
//     no colour but the root's names, no word; and not a size or a line of the Quran's words or of the books';
//   3 each page comes in by one lazy way behind its switches, beside its ornate drawing.
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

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
vi.stubGlobal('location', new URL('https://example.invalid/today/selftest'))
vi.stubGlobal('navigator', { onLine: true, language: 'ar', languages: ['ar'], userAgent: 'node' })
const root = { dataset: { style: 'ink', ink: 'day' } as Record<string, string>, dir: 'rtl', style: { setProperty: () => undefined, removeProperty: () => undefined }, hasAttribute: () => false }
vi.stubGlobal('document', { documentElement: root, visibilityState: 'visible', addEventListener: () => undefined, removeEventListener: () => undefined, querySelector: () => null })
vi.stubGlobal('window', Object.assign(new EventTarget(), { location: globalThis.location, localStorage: store, matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }), setTimeout, clearTimeout }))
vi.stubGlobal('__APP_VERSION__', '1.4.0')
vi.stubGlobal('__API_BASE__', '')
vi.mock('../../web/src/v2/daily/day-clock', () => ({ useDaySky: () => ({ state: 'morning' }) }))
vi.mock('../../web/src/v2/daily/names/time-layers-lazy', () => ({ TimeLayer: () => null }))
// each page hands its two drawings to in-style.tsx: caught here, so what is compared is what the page gives
let given: { ink: { props: Record<string, unknown> }; ornate: unknown } | null = null
vi.mock('../../web/src/v2/in-style', async (orig) => ({ ...(await orig<object>()), InStyle: (p: never) => ((given = p), null) }))
// the switches as the build has them when each page's file is read
vi.stubEnv('VITE_THEME_INK', 'on')
vi.stubEnv('VITE_POLISH_EMPTY', 'on')

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const { registerPack } = await import('../../web/src/i18n/pack-core')
const { INTERFACE_LANGS, PACK_LANGS } = await import('../../shared/langs')
const { addPages } = await import('../../web/src/quran/mushaf/hifz-store')
const { SelfTest } = await import('../../web/src/v2/wird/SelfTest')
const { default: SelfTestEmpty } = await import('../../web/src/v2/polish/empty/SelfTestEmpty')
const { default: SelfTestInk } = await import('../../web/src/theme/selftest/SelfTestInk')
const { WordByWord } = await import('../../web/src/v2/daily/words/WordByWord')
const { default: WordsEmpty } = await import('../../web/src/v2/polish/empty/WordsEmpty')
const { default: WordsInk } = await import('../../web/src/theme/words/WordsInk')
const { StarterStep } = await import('../../web/src/starter/StarterStep')
const { STEPS } = await import('../../web/src/starter/progress')
const { default: StepInk } = await import('../../web/src/theme/starter/StepInk')
const { BookView } = await import('../../web/src/library/BookView')
const { default: BookInk } = await import('../../web/src/theme/library/BookInk')
const { Verify } = await import('../../web/src/verify/Verify')
const { default: VerifyInk } = await import('../../web/src/theme/verify/VerifyInk')
import type { Lang } from '../../shared/api'
import type { Pack } from '../../web/src/i18n/pack-core'

beforeAll(() => {
  for (const l of PACK_LANGS) registerPack(l, JSON.parse(read(`web/src/i18n/packs/${l}.json`)) as Pack)
})
beforeEach(() => {
  given = null
  store.clear()
})

const LANGS = INTERFACE_LANGS as readonly Lang[]
const render = (lang: Lang, node: unknown) => {
  root.dir = lang === 'ar' || lang === 'ur' ? 'rtl' : 'ltr'
  return renderToStaticMarkup(h(I18nContext.Provider, { value: { lang, t: STRINGS[lang], content: lang, world: null } as never }, node as never))
}
/** The two drawings a page gives (in-style.tsx). */
const drawn = (lang: Lang, page: unknown) => {
  given = null
  render(lang, page)
  return given!
}
const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
const flat = (s: string) => s.replace(/[\s\u00a0\u202f]+/g, ' ').trim()
/** What a page says: its runs of text, its whole text as it is read, and the names it gives a screen reader. */
function says(html: string) {
  const runs = [...html.matchAll(/>([^<]+)</g)].map((m) => flat(decode(m[1]))).filter((x) => x && !/^[·✦|–—-]$/.test(x))
  const text = flat(decode(html.replace(/<(\/?)(small|b|i|em|span|bdi|a|strong|svg|path|circle|g)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' \u0001 ')))
  const names = [...html.matchAll(/aria-label="([^"]*)"/g)].map((m) => flat(decode(m[1]))).filter(Boolean)
  return { runs, text, names }
}
const times = (hay: string, needle: string) => hay.split(needle).length - 1
/** The runs and the names of `was` that `now` does not have as many times (in its text, or as a name). */
function missing(was: string, now: string): string[] {
  const a = says(was)
  const b = says(now)
  const said = `${b.text} \u0001 ${b.names.join(' \u0001 ')}`
  const out: string[] = []
  for (const r of new Set([...a.runs, ...a.names])) {
    const n = a.runs.filter((x) => x === r).length || 1
    if (times(said, r) < n) out.push(`«${r}» ${n} → ${times(said, r)}`)
  }
  return out
}
/** The runs of `now` that are nowhere in `was`. */
const added = (was: string, now: string) => {
  const a = says(was)
  const all = `${a.text} \u0001 ${a.names.join(' \u0001 ')}`
  return [...new Set(says(now).runs)].filter((r) => !all.includes(r))
}
/** Both drawings of a screen, in every language: what the second leaves out, and what it says of its own. */
function compare(what: string, pair: (lang: Lang) => readonly [was: string, now: string, own?: readonly string[]], min: number): string[] {
  const bad: string[] = []
  for (const lang of LANGS) {
    const [was, now, own = []] = pair(lang)
    expect(says(was).runs.length, `${what} ${lang}: the ornate screen speaks`).toBeGreaterThanOrEqual(min)
    for (const m of missing(was, now)) bad.push(`${what} ${lang}: ${m}`)
    for (const a of added(was, now)) if (!own.map(flat).includes(a)) bad.push(`${what} ${lang}: new «${a}»`)
  }
  return bad
}
const filled = (html: string) => html.match(/class="(ik-btn(?![^"]*is-line)[^"]*|[^"]*dt-btn-primary[^"]*)"/g)?.length ?? 0
const ids = (html: string) => [...html.matchAll(/data-testid="([^"]+)"/g)].map((m) => m[1])

describe('1. nothing missing, nothing new', () => {
  it('«اختبر حفظك» before anything is memorised: its title, its three steps, its two buttons and the line on the phone', () => {
    const pair = (lang: Lang): [string, string] => {
      const { ink } = drawn(lang, h(SelfTest))
      return [render(lang, h(SelfTestEmpty, { onAdded: () => undefined })), render(lang, h(SelfTestInk as never, ink.props as never))]
    }
    expect(compare('self-test empty', pair, 14)).toEqual([])
    const now = pair('ar')[1]
    for (const id of ['self-test-empty', 'self-test-steps', 'self-test-pick', 'self-test-plan']) expect(ids(now), id).toContain(id)
    expect(filled(now)).toBe(1)
  })
  it('«اختبر حفظك» with a memorised page: the page’s own elements, «أظهر الآية التالية» its one filled button', () => {
    addPages([1])
    const pair = (lang: Lang): [string, string] => {
      const { ink, ornate } = drawn(lang, h(SelfTest))
      return [render(lang, ornate), render(lang, h(SelfTestInk as never, ink.props as never))]
    }
    expect(compare('self-test', pair, 5)).toEqual([])
    const now = pair('ar')[1]
    expect(ids(now)).toContain('show-next')
    expect(filled(now)).toBe(1)
  })
  it('«كلمات القرآن» while its data has not come: what waits, whose it is, and no meaning', () => {
    const pair = (lang: Lang): [string, string] => {
      expect(drawn(lang, h(WordByWord)).ink).toBeTruthy()
      return [render(lang, h(WordsEmpty)), render(lang, h(WordsInk))]
    }
    expect(compare('words', (lang) => {
      const [was, now] = pair(lang)
      // (the line of the waiting is drawn a second time out of sight, to be measured: WordsInk.tsx useRoom)
      expect(now).toMatch(/<span class="wdi-wait wdi-probe" aria-hidden="true">/)
      return [was, now]
    }, 6)).toEqual([])
    expect(ids(pair('ar')[1])).toEqual(expect.arrayContaining(['words-waiting', 'words-sample', 'words-panel', 'words-later']))
  })
  it('a step of the starting path, the first, one in the middle and the last: its question, its lesson, its end and the steps beside it', () => {
    expect(STEPS.length).toBeGreaterThan(2)
    for (const step of [STEPS[0], STEPS[Math.floor(STEPS.length / 2)], STEPS[STEPS.length - 1]]) {
      const pair = (lang: Lang): [string, string] => {
        const { ink, ornate } = drawn(lang, h(StarterStep, { id: step.id, onAsk: () => undefined }))
        return [render(lang, ornate), render(lang, h(StepInk as never, ink.props as never))]
      }
      expect(compare(step.id, pair, 6)).toEqual([])
      const now = pair('ar')[1]
      expect(filled(now), step.id).toBe(1)
      // the steps beside it stand at the foot, out of what moves
      const foot = now.slice(now.indexOf('<footer class="ik-foot">'))
      expect(foot).toContain('class="ss-pn')
      expect(now.slice(0, now.indexOf('<footer class="ik-foot">'))).not.toContain('class="ss-pn')
      expect(now.indexOf('class="dt-btn dt-btn-wide ss-done')).toBeLessThan(now.indexOf('<footer class="ik-foot">'))
    }
  })
  it('a book of the creed: its own elements, under the head with the way back to the books and the settings', () => {
    const pair = (lang: Lang): [string, string, string[]] => {
      const { ink, ornate } = drawn(lang, h(BookView, { book: 'usul', onOpen: () => undefined }))
      return [render(lang, ornate), render(lang, h(BookInk as never, ink.props as never)), [STRINGS[lang].tabBooks]]
    }
    expect(compare('book', pair, 1)).toEqual([])
    const [was, now] = pair('ar')
    expect(now).toContain(was)
    expect(ids(now)).toEqual(expect.arrayContaining(['ik-back', 'ik-settings']))
  })
  it('«تحقّق بنفسك»: every case, every figure, every table and every report', () => {
    const pair = (lang: Lang): [string, string] => {
      const { ink, ornate } = drawn(lang, h(Verify, { onTry: () => undefined }))
      return [render(lang, ornate), render(lang, h(VerifyInk as never, ink.props as never))]
    }
    expect(compare('verify', pair, 200)).toEqual([])
    const [was, now] = pair('ar')
    for (const tag of ['<li class="card verify-case"', '<button type="button" class="btn verify-try"', '<tr>', '<td>', 'class="text-link"', 'role="heading"']) expect(times(now, tag), tag).toBe(times(was, tag))
    // its title is the page's one h1, in the head
    expect(times(now, '<h1')).toBe(1)
    expect(ids(now)).toEqual(expect.arrayContaining(['ik-back', 'ik-settings']))
  })
})

/** The CSS as [selector, declarations] pairs, the conditional groups (@media, @supports, @container) opened. */
function rules(css: string): { sel: string; decl: [string, string][] }[] {
  const out: { sel: string; decl: [string, string][] }[] = []
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@(media|supports|container)[^{]+\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g, '$2')
  for (const m of src.matchAll(/([^{}]+)\{([^{}]*)\}/g))
    out.push({ sel: m[1].trim().replace(/\s+/g, ' '), decl: m[2].split(/;(?![^(]*\))/).map((d) => d.trim()).filter(Boolean).map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]) })
  return out
}
const each = (sel: string) => sel.split(/,(?![^(]*\))/).map((x) => x.trim())
const SHEETS = ['selftest/self-test-ink.css', 'words/words-ink.css', 'starter/step-ink.css', 'library/book-ink.css', 'verify/verify-ink.css'].map((f) => `web/src/theme/${f}`)

describe('2. the style sheets', () => {
  it('every rule names a class of its page', () => {
    const own = /(^|[\s>+~(\]]|[a-z])\.(sti|wdi|ssi|bki|vfi)(-[a-z-]+)?(?![\w-])/
    for (const f of SHEETS) for (const { sel } of rules(read(f))) for (const one of each(sel)) expect(own.test(one), `${f}: ${one}`).toBe(true)
  })
  it('no shadow but a hairline drawn inside, no gradient, no motion, no letter-spacing, nothing under 13 px, no colour but the root’s names, no word', () => {
    for (const f of SHEETS)
      for (const { sel, decl } of rules(read(f)))
        for (const [k, v] of decl) {
          const at = `${f} ${sel} { ${k}: ${v} }`
          if (k === 'box-shadow') expect(v, at).toMatch(/^(none|inset 0 (0 0 [\d.]+px|1px 0) )/)
          expect(v, at).not.toMatch(/gradient|#[0-9a-f]{3,8}\b|rgba?\(/i)
          expect(`${k}: ${v}`, at).not.toMatch(/^(animation|letter-spacing|transition(?!: none$))/)
          if (k === 'content') expect(v, at).toMatch(/^(''|none)$/)
          if (k !== 'font-size' || v === 'inherit') continue
          const n = /^([\d.]+)rem$/.exec(v)
          expect(n, at).not.toBeNull()
          expect(Number(n![1]) * 16, at).toBeGreaterThanOrEqual(13)
        }
  })
  it('the words of the books keep their face, their size and their line, in the book and in a passage’s sheet', () => {
    for (const f of [...SHEETS, 'web/src/theme/reader/sheets-ink.css'])
      for (const { sel, decl } of rules(read(f))) for (const one of each(sel)) if (/\.(segment-text|footnotes-text)$/.test(one)) expect(decl.map(([k]) => k).filter((k) => !k.startsWith('margin')), `${f} ${one}`).toEqual([])
  })
})

describe('3. the one way in', () => {
  it('each page beside its ornate drawing, lazily, its switches written in the line', () => {
    const INK = "import.meta.env.VITE_THEME_INK === 'on'"
    const ways: [file: string, name: string, on: string, from: string, ends: string[]][] = [
      ['web/src/v2/wird/SelfTest.tsx', 'SelfTestInk', INK, '../../theme/selftest/SelfTestInk', ['ornate={empty} /> : empty', '{page.props.children}</SelfTestInk>} ornate={page} /> : page']],
      ['web/src/v2/daily/words/WordByWord.tsx', 'WordsInk', `${INK} && import.meta.env.VITE_POLISH_EMPTY === 'on'`, '../../../theme/words/WordsInk', ['<InStyle ink={<WordsInk />} ornate={page} /> : page']],
      ['web/src/starter/StarterStep.tsx', 'StepInk', INK, '../theme/starter/StepInk', ['{page.props.children}</StepInk>} ornate={page} /> : page']],
      ['web/src/library/BookView.tsx', 'BookInk', INK, '../theme/library/BookInk', ['ornate={failed} /> : failed', 'ornate={none} /> : none', 'ornate={page} /> : page']],
      ['web/src/verify/Verify.tsx', 'VerifyInk', INK, '../theme/verify/VerifyInk', ['{page.props.children}</VerifyInk>} ornate={page} /> : page']],
    ]
    for (const [f, X, on, from, ends] of ways) {
      expect(read(f), f).toContain(`const ${X} = ${on} ? lazy(() => import('${from}')) : null`)
      for (const end of ends) expect(read(f), f).toContain(end)
    }
  })
  it('a page that takes the whole shell keeps the app bar’s settings, its button pressed for the reader', () => {
    for (const f of ['library/BookInk.tsx', 'verify/VerifyInk.tsx']) {
      expect(read(`web/src/theme/${f}`), f).toContain('  useWholeShell()\n')
      expect(read(`web/src/theme/${f}`), f).toContain('end={<InkSettings />}')
    }
    expect(read('web/src/theme/kit/settings.tsx')).toContain("document.querySelector<HTMLElement>('.column > .topbar .v2-actions > button:last-child')?.click()")
  })
})
