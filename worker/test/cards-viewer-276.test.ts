// Add-on 0072-add276 (Talal 2 December 18:59 and 19:00): a card of «شارك العلم»'s fan on the whole screen.
//   - the set as saved: the cards left out taken away, each card numbered again among the kept ones, each post its count;
//   - each card's key, kept while the same card is laid out;
//   - the gestures: across by the reading's direction (right to left and left to right), a move down closes, the zoom
//     by two fingers and two taps, and while zoomed the finger moves the card and turns nothing;
//   - the viewer: its own <dialog> in <body>, every touch stopped at it, `touch-action: none`, 200 ms at most and
//     nothing under «تقليل الحركة», the very drawing «احفظ الكل» makes, the counter read aloud, every control named;
//   - the four new words in every finished language (decision 449), and in the world languages' sources.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { cardKeys, keepCards, layoutDeck, MIN_SCALE, numberIn, postRanges, postsOf, type Measure, type Page, type Section } from '../../web/src/v2/cards/model'
import { axisOf, clampPan, clampZoom, closes, dragX, fitBox, slideX, swipeTo, tapZoom, VIEWER } from '../../web/src/v2/cards/viewer-gesture'
import { registerPack } from '../../web/src/i18n/pack-core'
import { fanStrings } from '../../web/src/v2/cards/strings-fan'
import { BASE_LANGS, PACK_LANGS } from '../../shared/langs'

const web = (p: string) => fs.readFileSync(path.join(__dirname, '../../web', p), 'utf8')
const root = (p: string) => fs.readFileSync(path.join(__dirname, '../..', p), 'utf8')
for (const l of PACK_LANGS) registerPack(l, JSON.parse(web(`src/i18n/packs/${l}.json`)))

const est = (text: string) => Math.ceil(text.length / 30) * 40 + 60
const measure = (room = 400): Measure => ({ room, gap: 20, piece: (_b, text) => est(text), fits: (_b, text) => est(text) * MIN_SCALE <= room })
const sec = (id: string, text = `نص القسم ${id}.`): Section => ({ id, label: id, heading: id, blocks: [{ kind: 'note', text, lang: 'ar', dir: 'rtl' }] }) as unknown as Section
const bodyOf = (pages: Page[]) => pages.filter((p): p is Extract<Page, { kind: 'body' }> => p.kind === 'body')

describe('the set as saved, the cards left out (add-on 0072-add276 §8)', () => {
  it('none left out: the very same pages (nothing drawn again)', () => {
    const pages = layoutDeck([sec('a'), sec('b')], measure())
    expect(keepCards(pages, () => true)).toBe(pages)
  })

  it('one post: the card left out is gone and every card is numbered again among the kept ones', () => {
    const pages = layoutDeck([sec('a'), sec('b'), sec('c')], measure(), true)
    expect(pages.map((p) => p.kind)).toEqual(['cover', 'body', 'body', 'body', 'closing'])
    const kept = keepCards(pages, (i) => i !== 2)
    expect(kept).toHaveLength(4)
    expect(kept.map((p) => (p.kind === 'body' ? p.section.id : p.kind))).toEqual(['cover', 'a', 'c', 'closing'])
    expect(kept.map((_, i) => numberIn(kept, i))).toEqual([1, 2, 3, 4].map((i) => ({ i, n: 4 })))
    // the pages given are not changed
    expect(numberIn(pages, 4)).toEqual({ i: 5, n: 5 })
  })

  it('several posts: each post its own count, an empty post gone, the posts counted again', () => {
    const body = Array.from({ length: 40 }, (_, k) => ({ kind: 'body', section: sec(`s${k}`), pieces: [], head: true }) as Extract<Page, { kind: 'body' }>)
    const pages = postsOf(body)
    expect(postRanges(pages).map((p) => [p.from, p.to])).toEqual([[1, 20], [21, 40], [41, 46]])
    // two cards out of the first post: it holds 18
    const a = keepCards(pages, (i) => i !== 3 && i !== 4)
    expect(postRanges(a).map((p) => [p.from, p.to])).toEqual([[1, 18], [19, 38], [39, 44]])
    expect(numberIn(a, 17)).toEqual({ i: 18, n: 18 })
    expect(numberIn(a, 18)).toEqual({ i: 1, n: 20 })
    // the whole third post out: two posts left, «من ٢»
    const b = keepCards(pages, (i) => i < 40)
    expect(postRanges(b)).toHaveLength(2)
    expect(b.every((p) => p.pos?.posts === 2)).toBe(true)
    expect(b[20].pos).toEqual({ post: 2, posts: 2, at: 0, size: 20, first: 21 })
  })

  it("each card's key: one a card, the same for the same card laid out again", () => {
    const pages = layoutDeck([sec('a'), sec('b'), sec('a2', 'نص القسم a.')], measure(), true)
    const keys = cardKeys(pages)
    expect(new Set(keys).size).toBe(keys.length)
    expect(cardKeys(layoutDeck([sec('a'), sec('b'), sec('a2', 'نص القسم a.')], measure(), true))).toEqual(keys)
    // a section taken away: the other cards keep their keys
    const fewer = cardKeys(layoutDeck([sec('a'), sec('a2', 'نص القسم a.')], measure(), true))
    for (const k of fewer) expect(keys).toContain(k)
    expect(bodyOf(pages)).toHaveLength(3)
  })
})

describe('the gestures (add-on 0072-add276 §3, §5, §6)', () => {
  const RTL = -1
  const LTR = 1
  it('across: the next card toward the reading end, right to left and left to right', () => {
    // right to left (Arabic, Urdu, Persian): the finger to the right brings the next card
    expect(swipeTo(3, 21, 120, 0, 390, RTL)).toBe(4)
    expect(swipeTo(3, 21, -120, 0, 390, RTL)).toBe(2)
    // left to right: the finger to the left
    expect(swipeTo(3, 21, -120, 0, 390, LTR)).toBe(4)
    expect(swipeTo(3, 21, 120, 0, 390, LTR)).toBe(2)
    // a short slow move: the same card; a short quick flick: the next
    expect(swipeTo(3, 21, 40, 0.1, 390, RTL)).toBe(3)
    expect(swipeTo(3, 21, 40, 0.9, 390, RTL)).toBe(4)
    expect(swipeTo(3, 21, 10, 2, 390, RTL)).toBe(3)
    // never past the first or the last
    expect(swipeTo(0, 21, -200, 0, 390, RTL)).toBe(0)
    expect(swipeTo(20, 21, 200, 0, 390, RTL)).toBe(20)
  })

  it('the next card waits on the reading end side, and the row gives a little past the ends', () => {
    expect(slideX(1, 390, RTL)).toBe(-390)
    expect(slideX(1, 390, LTR)).toBe(390)
    expect(slideX(-1, 390, RTL)).toBe(390)
    expect(dragX(100, 3, 21, RTL)).toBe(100)
    expect(dragX(100, 20, 21, RTL)).toBeCloseTo(100 * VIEWER.rubber)
    expect(dragX(-100, 0, 21, RTL)).toBeCloseTo(-100 * VIEWER.rubber)
  })

  it('a first move across turns, down closes, up does nothing, and zoomed it only moves the card', () => {
    expect(axisOf(30, 5, false)).toBe('swipe')
    expect(axisOf(5, 30, false)).toBe('down')
    expect(axisOf(5, -30, false)).toBe('none')
    expect(axisOf(30, 5, true)).toBe('pan')
    expect(axisOf(5, 30, true)).toBe('pan')
    expect(closes(VIEWER.down + 1, 0)).toBe(true)
    expect(closes(60, 0.1)).toBe(false)
    expect(closes(60, 1)).toBe(true)
  })

  it('the zoom: never under the whole card nor over four times it; two taps in and out; the card never off its edges', () => {
    expect(clampZoom(0.5)).toBe(1)
    expect(clampZoom(9)).toBe(VIEWER.maxZoom)
    const card = { w: 358, h: 477 }
    const stage = { w: 390, h: 600 }
    const z = tapZoom(1, 100, -50, card, stage)
    expect(z.s).toBe(VIEWER.tapZoom)
    expect(Math.abs(z.x)).toBeLessThanOrEqual((card.w * z.s - stage.w) / 2)
    expect(tapZoom(z.s, 0, 0, card, stage)).toEqual({ s: 1, x: 0, y: 0 })
    expect(clampPan(1000, -1000, 2, card, stage)).toEqual({ x: (358 * 2 - 390) / 2, y: -(477 * 2 - 600) / 2 })
    expect(clampPan(50, 50, 1, card, stage)).toEqual({ x: 0, y: 0 })
  })

  it("the card at its own proportions, as large as the room allows", () => {
    expect(fitBox({ w: 1080, h: 1440 }, { w: 358, h: 600 })).toEqual({ w: 358, h: 477 })
    expect(fitBox({ w: 1080, h: 1920 }, { w: 358, h: 520 })).toEqual({ w: 293, h: 520 })
  })

  it('every motion 200 ms at most (CLAUDE.md §11)', () => {
    expect(VIEWER.ms).toBeLessThanOrEqual(200)
  })
})

describe('the viewer (add-on 0072-add276 §1, §2, §9, §10)', () => {
  const v = web('src/v2/cards/CardViewer.tsx')
  const css = web('src/v2/cards/card-viewer.css')
  const sheet = web('src/v2/cards/CardsSheet.tsx')

  it('its touches are its own: a <dialog> of its own in <body>, every pointer, touch, wheel and key stopped at it', () => {
    expect(v).toMatch(/return createPortal\(<Viewer \{\.\.\.props\}[^\n]*\/>, document\.body\)/)
    expect(v).toMatch(/d\.showModal\?\.\(\)/)
    for (const ev of ['onPointerDown', 'onPointerMove', 'onPointerUp', 'onPointerCancel', 'onTouchStart', 'onTouchMove', 'onTouchEnd', 'onWheel', 'onClick'])
      expect(v, ev).toMatch(new RegExp(`\\n      ${ev}=\\{stop\\}`))
    expect(v).toMatch(/e\.stopPropagation\(\)\n    const fwd/)
    expect(v).toMatch(/addEventListener\('gesturestart', no\)/)
    expect(css).toMatch(/\.cv \{[^}]*touch-action: none;[^}]*\}/)
    expect(css).toMatch(/\.cv \{[^}]*overscroll-behavior: contain;/)
    expect(css).toMatch(/\.cv-stage \{[^}]*touch-action: none;/)
  })

  it('what it shows is the file saved: the drawing makeFiles makes, at its full size, the same PNG saved and shared', () => {
    expect(sheet).toMatch(/drawers\.current\.set\(o, \(d = cardDrawer\(o, 1\)\)\)/)
    expect(sheet).toMatch(/const blob = await toPng\(canvas\)/)
    expect(sheet).toMatch(/const blobs = await makeFiles\(finalOpts!/)
    expect(sheet).toMatch(/saveImages\(\[\{ blob: c\.blob, name: c\.name \}\]/)
    expect(sheet).toMatch(/shareImages\(\[\{ blob: c\.blob, name: c\.name \}\]/)
    // the video and «احفظ الكل» and «شارك» make the kept cards
    expect(sheet).toMatch(/makeVideos\(\{ o: finalOpts,/)
    // the fan is drawn from every card, as before
    expect(sheet).toMatch(/void drawCards\(opts, PREVIEW\)/)
  })

  it('200 ms at most, none under «تقليل الحركة»; the dark ground its own', () => {
    expect(v).toMatch(/const ms = still \? 0 : VIEWER\.ms/)
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.cv,\s*\.cv \* \{\s*transition: none !important;/)
    expect(css).toMatch(/--cv-ground: #0d1016;/)
    expect(css).not.toMatch(/prefers-color-scheme/)
  })

  it('every control named, the mark a checkbox, the counter read aloud', () => {
    expect(v).toMatch(/aria-label=\{labels\.close\}/)
    expect(v).toMatch(/aria-label=\{labels\.prev\}/)
    expect(v).toMatch(/aria-label=\{labels\.next\}/)
    expect(v).toMatch(/role="checkbox"\s+aria-checked=\{k\}\s+aria-label=\{labels\.inSet\}/)
    expect(v).toMatch(/<p className="sr-only" aria-live="polite" aria-atomic="true">\s*\{labels\.spoken\(at\)\}/)
    expect(v).toMatch(/aria-label=\{labels\.spoken\(at\)\}/)
  })

  it('a tap on a card opens the viewer; the fan itself and its turning over are untouched', () => {
    expect(sheet).toMatch(/setOrigin\(fanRef\.current\?\.querySelector\(`\[data-card="\$\{k\}"\]`\)\?\.getBoundingClientRect\(\) \?\? null\)/)
    expect(sheet).toMatch(/<CardViewer\n/)
    expect(sheet).not.toMatch(/cards-card-sheet/)
    expect(sheet).toMatch(/export const FAN = \{ step: 62, turn: 9, drop: 14, shrink: 0\.07, gone: 2\.4, every: 3400, tap: 8 \} as const/)
    expect(sheet).toMatch(/export const FLIP = \{ stagger: 70, turn: 420, swap: 520, done: 1150 \} as const/)
  })
})

describe('the new words, in every finished language (decision 449)', () => {
  const KEYS = ['saveThis', 'shareThis', 'inSet', 'savedOne'] as const
  it('the ten and the 22 packs: each its own, none left in English', () => {
    const en = fanStrings('en')
    for (const l of [...BASE_LANGS, ...PACK_LANGS]) {
      const f = fanStrings(l)
      for (const k of KEYS) {
        expect(f[k], `${l} ${k}`).toBeTruthy()
        if (l !== 'en') expect(f[k], `${l} ${k}`).not.toBe(en[k])
      }
    }
    expect(fanStrings('ar')).toMatchObject({ saveThis: 'احفظ هذه البطاقة', shareThis: 'شارك هذه البطاقة', inSet: 'ضمن المجموعة' })
  })

  it("the world languages: the Worker's source, Korean's ready pack and the six static packs", () => {
    const src = JSON.parse(root('worker/src/config/anylang-ui-source.json')) as { rows: { t: string; k: string; en: string }[] }
    const T = 'web/src/v2/cards/strings-fan.ts#CARDS_FAN'
    for (const k of KEYS) expect(src.rows.find((r) => r.t === T && r.k === k)?.en, k).toBe(fanStrings('en')[k])
    for (const f of ['web/src/anylang/ready-ui/ko.json', ...['ak', 'ff', 'lg', 'ln', 'om', 'rn'].map((l) => `scripts/anylang/ui-human-1.3.1/${l}.json`)]) {
      const pack = JSON.parse(root(f))[T] as Record<string, string>
      for (const k of KEYS) {
        expect(pack[k], `${f} ${k}`).toBeTruthy()
        expect(pack[k], `${f} ${k}`).not.toBe(fanStrings('en')[k])
      }
    }
  })
})
