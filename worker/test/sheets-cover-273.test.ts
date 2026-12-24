// Add-on 0072-add273 §4 on the phone (Talal 2 December 18:54 and 18:55, build 35): a move along «اختر تصميمك» in the
// cards sheet turned the name behind it. The rule, for the whole app: a sheet or a dialog open over a page that turns,
// no move of a finger reaches that page; and the cards sheet keeps the set it opened with.
//   - coveredBySheet / notMine (paging/covered.ts) and swipe.js's own: a modal dialog that does not hold the page covers it;
//     one that holds it (the ayah sheet's own ayat) does not; a dialog opened without showModal does not;
//   - every page that turns asks it: usePageTurn (names, the ayah sheet, the mushaf), swipe.js (the word sheet, the three
//     lessons), «أذكار المواقف»'s React handlers, the names page's `can`;
//   - the sheets stop React's touch and pointer events at their dialog (a portal's events pass up React's tree);
//   - the cards sheet is a portal in <body> and holds its set while open.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { coveredBySheet, notMine } from '../../web/src/paging/covered'
import { coveredBySheet as coveredJs } from '../../web/src/paging/swipe.js'

const web = (p: string) => fs.readFileSync(path.join(__dirname, '../../web', p), 'utf8')

type FakeEl = { tagName: string; kids: FakeEl[]; modal?: boolean; contains: (o: unknown) => boolean; matches: (q: string) => boolean }
const el = (tagName: string, kids: FakeEl[] = [], modal?: boolean): FakeEl => {
  const me: FakeEl = {
    tagName,
    kids,
    modal,
    contains: (o) => o === me || kids.some((k) => k.contains(o)),
    matches: (q) => (q === ':modal' ? !!modal : false),
  }
  return me
}
const withDom = (open: FakeEl[]) => {
  ;(globalThis as { document?: unknown }).document = { querySelectorAll: () => open }
}
afterEach(() => {
  delete (globalThis as { document?: unknown }).document
})

describe('a page under an open sheet never turns (paging/covered.ts, swipe.js)', () => {
  const page = el('DIV')
  const ayahBody = el('DIV')
  const ayahSheet = el('DIALOG', [ayahBody], true)
  const cards = el('DIALOG', [], true)
  for (const [name, f] of [['covered.ts', coveredBySheet], ['swipe.js', coveredJs]] as const) {
    it(`${name}: nothing open, nothing covered; a modal sheet over the page covers it`, () => {
      withDom([])
      expect(f(page as unknown as Element)).toBe(false)
      withDom([cards])
      expect(f(page as unknown as Element)).toBe(true)
    })
    it(`${name}: a page inside the open sheet still turns, until another sheet opens over that one`, () => {
      withDom([ayahSheet])
      expect(f(ayahBody as unknown as Element)).toBe(false)
      expect(f(page as unknown as Element)).toBe(true)
      withDom([ayahSheet, cards])
      expect(f(ayahBody as unknown as Element)).toBe(true)
    })
    it(`${name}: a dialog opened without showModal blocks nothing and covers nothing`, () => {
      withDom([el('DIALOG', [], false)])
      expect(f(page as unknown as Element)).toBe(false)
    })
  }
  it('notMine: a move from outside the page (a portal passing up React) or under a sheet is not the page’s', () => {
    const inner = el('SPAN')
    const pg = el('DIV', [inner])
    const NodeCtor = class {}
    ;(globalThis as { Node?: unknown }).Node = NodeCtor
    Object.setPrototypeOf(inner, NodeCtor.prototype)
    const outside = Object.setPrototypeOf({}, NodeCtor.prototype)
    withDom([])
    expect(notMine(pg as unknown as Element, inner as unknown as EventTarget)).toBe(false)
    expect(notMine(pg as unknown as Element, outside as EventTarget)).toBe(true)
    withDom([cards])
    expect(notMine(pg as unknown as Element, inner as unknown as EventTarget)).toBe(true)
    delete (globalThis as { Node?: unknown }).Node
  })
})

describe('every page that turns asks it (add-on 0072-add273 §4, Talal 18:55)', () => {
  it('usePageTurn: no drag starts from outside the page or under a sheet, a sheet mid-drag sends it back, no commit under one', () => {
    const s = web('src/paging/usePageTurn.ts')
    expect(s).toMatch(/if \(!page \|\| notMine\(page, \(event as Event\)\.target\)\) return/)
    expect(s).toMatch(/if \(coveredBySheet\(ref\.current\)\) \{\s*settleBack\(el\)/)
    expect(s).toMatch(/latest\.current\.can\(to as Step\) && !coveredBySheet\(ref\.current\)\) commit/)
    expect(s).toMatch(/lockAcross\(el, \{ mine: \(e\) => !notMine\(el, e\.target\) \}\)/)
  })
  it('the names page: `can` is false under any sheet', () => {
    expect(web('src/v2/daily/names/NamePage.tsx')).toMatch(/can: \(k\) => !sharing && !coveredBySheet\(pageRef\.current\)/)
  })
  it('swipe.js (the word sheet, the lessons): no swipe starts or ends under a sheet', () => {
    const s = web('src/paging/swipe.js')
    expect(s).toMatch(/!ownSwipe\(e\.target, el\) && !coveredBySheet\(el\)/)
    expect(s).toMatch(/if \(!s \|\| coveredBySheet\(el\)\) return/)
  })
  it('«أذكار المواقف»: its React touch handlers ignore a move from a sheet', () => {
    const s = web('src/v2/daily/mawaqif/Mawaqif.tsx')
    expect(s).toMatch(/touch\.current = notMine\(e\.currentTarget as Element, e\.target\) \? null/)
    expect(s).toMatch(/if \(!t \|\| notMine\(e\.currentTarget as Element, e\.target\)\) return/)
  })
  it('the sheets stop React’s touch and pointer events at their dialog', () => {
    for (const f of ['src/components/Sheet.tsx', 'src/v2/answer/SourceSheets.tsx']) {
      const s = web(f)
      for (const ev of ['onTouchStart', 'onTouchMove', 'onTouchEnd', 'onPointerDown', 'onPointerMove', 'onPointerUp']) expect(s, `${f} ${ev}`).toMatch(new RegExp(`${ev}=\\{stopUp\\}`))
    }
  })
  // React stops the event itself at its root with them: a listener on the window that waits for it to climb back never
  // hears a finger that is in a sheet («رتّب يومك»: no card could be dragged by its handle)
  it('a sheet’s own listeners on the window or the document take those events on their way down', () => {
    const files = (fs.readdirSync(path.join(__dirname, '../../web/src'), { recursive: true }) as string[]).filter((f) => f.endsWith('.tsx'))
    const heard: string[] = []
    for (const f of files) {
      const s = web(path.join('src', f))
      if (!/<Sheet\b/.test(s)) continue
      for (const m of s.matchAll(/(?<![\w)\]]\.)\b(?:window\.|document\.)?(?:add|remove)EventListener\('((?:pointer|touch)\w+)', \w+(.*)\)$/gm)) {
        heard.push(`${path.basename(f)} ${m[1]}`)
        expect(m[2], `${f}: ${m[0]}`).toMatch(/^, (?:true|\{[^}]*\bcapture: true\b[^}]*\})$/)
      }
    }
    // the drag of «رتّب يومك», put on and taken off
    for (const ev of ['pointermove', 'pointerup', 'pointercancel']) expect(heard.filter((x) => x === `ArrangeSheet.tsx ${ev}`)).toHaveLength(2)
  })
  it('the cards sheet: a portal in <body>, and the set it opened with held while open', () => {
    expect(web('src/v2/cards/LazyCardsSheet.tsx')).toMatch(/document\.body/)
    const s = web('src/v2/cards/CardsSheet.tsx')
    expect(s).toMatch(/if \(!open\) setHeld\(null\)\n\s*else if \(given\) setHeld\(\(h\) => h \?\? given\)/)
    expect(s).toMatch(/void Promise\.resolve\(held\)\.then/)
    expect(s).not.toMatch(/void Promise\.resolve\(given\)/)
  })
})
