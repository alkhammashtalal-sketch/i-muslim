// «الشاهد» on «العظيم»'s first page (item shahid140, Talal 6 Dec 13:37; CLAUDE.md §8 «لا يتلاصق سطران أبدًا»): the
// verses and hadiths of «هو الله» given room at run time for the ink past their line boxes (web/src/v2/ink-room.ts).
// The pixels are e2e/names-ink-gap-140.spec.ts's; here: the rounding, that both places watch their verses, that the
// style sheet reads the room, and that nothing of it is read before the first screen.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { roomPx } from '../../web/src/v2/ink-room'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const files = (dir: string): string[] =>
  fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []))

describe('shahid140: the room', () => {
  it('rounds up to half a device pixel, never less than the ink needs, and nothing for ink inside its line box', () => {
    expect(roomPx(0)).toBe(0)
    expect(roomPx(0.004, 2)).toBe(0)
    expect(roomPx(3.2, 2)).toBe(3.25)
    expect(roomPx(3.5, 2)).toBe(3.5)
    expect(roomPx(3.51, 2)).toBe(3.75)
    expect(roomPx(0.2, 1)).toBe(0.5)
    expect(roomPx(1.01, 3)).toBeCloseTo(1 + 1 / 6, 9)
    for (const v of [0.3, 1.7, 4.49, 9.99]) for (const d of [1, 2, 3]) expect(roomPx(v, d)).toBeGreaterThanOrEqual(v)
  })

  it('measures the words as they stand (a mark on its space) against the line box by the half-leading', () => {
    const src = read('web/src/v2/ink-room.ts')
    expect(src).toContain('const m = g.measureText(words)')
    expect(src).toContain('const half = (lh - r.height) / 2')
    expect(src).toContain('return { top: Math.max(0, lineTop - inkTop), bottom: Math.max(0, inkBottom - lineBottom) }')
  })
})

describe('shahid140: what is watched', () => {
  it('the verses of the name’s page and of the open card’s pages in «يومك»', async () => {
    const { ROOM_TEXTS } = await import('../../web/src/v2/daily/names/name-card-ink')
    expect(ROOM_TEXTS).toBe('.nd-ayah, .wc-ar')
    expect(read('web/src/v2/daily/names/NameCard.tsx')).toContain('<p className="nd-ayah" lang="ar" dir="rtl">')
    const card = read('web/src/v2/daily/names/NameWCard.tsx')
    expect(card).toContain('<span className="wc-ar is-center" lang="ar" dir="rtl" data-testid="wc-name-ayah" aria-hidden="true">')
    // the open card's page holds the paper light, which starts the watch on its parent
    expect(card).toMatch(/<span className="wc-page"[^>]*>\s*<TimeLayer part="paper"/)
    expect(read('web/src/v2/daily/names/TimeLayers.tsx')).toContain("return card?.matches('.nc, .wc-page') ? watchCardInk(card) : undefined")
    const css = read('web/src/v2/daily/names/name-card-ink.css')
    expect(css).toMatch(/\.nc \.nd-ayah,\s*\.wc-page \.wc-ar \{\s*padding-top: var\(--ink-room-top, 0px\);\s*padding-bottom: var\(--ink-room-bottom, 0px\);/)
  })

  it('nothing of it before the first screen: only the card’s lazy ink module imports it', () => {
    const users = files('web/src').filter((f) => /from ['"][./]*ink-room['"]/.test(read(f)))
    expect(users).toEqual(['web/src/v2/daily/names/name-card-ink.ts'])
    expect(read('web/src/v2/ink-room.ts')).not.toMatch(/import ['"][^'"]+\.css['"]/)
  })
})
