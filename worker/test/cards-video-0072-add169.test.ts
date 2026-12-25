// Add-on 0072-add169 §٢, «احفظ فيديو»: the video's timeline (web/src/v2/cards/video/timeline.ts) and the fan's places in
// its frame (video/paint.ts).
//   - 1080 × 1920 at 30 frames a second; each card about 3 s, the fan's turn to the next one in its last 0.6 s; the last
//     card of a clip held its whole 3 s; the set's closing card last;
//   - «تقليل الحركة»: plain cuts (no turn), each card 3 s;
//   - no limit to the cards, but no clip over 60 s (Meta: a story's video is 60 seconds at most), cut between cards, as
//     even as the cards allow;
//   - the fan as the sheet places it: the middle card upright in the middle, the next one 62 css px and 9° further at
//     the reading's end, 14 px lower and 7% smaller, none past 2.4 cards shown fully.
import { beforeAll, describe, expect, it } from 'vitest'
import { clipRanges, ease, nextFrame, placeAt, placesOf, shotsOf, timeline, VIDEO } from '../../web/src/v2/cards/video/timeline'
import { placesAt, videoCard } from '../../web/src/v2/cards/video/paint'
import { deckOf, draw, load, model } from './cards-harness'

const FAN = { step: 62, turn: 9, drop: 14, shrink: 0.07, gone: 2.4 }

describe('the timeline', () => {
  it('is 1080 × 1920 at 30 frames a second, each card 3 s, the turn 0.6 s, a clip 60 s at most', () => {
    expect(VIDEO).toMatchObject({ w: 1080, h: 1920, fps: 30, card: 3000, turn: 600, clip: 60_000 })
  })

  it('holds each card, turns to the next in its last 0.6 s, and holds the last card its whole 3 s', () => {
    const [c] = timeline(5)
    expect(c.first).toBe(0)
    expect(c.last).toBe(4)
    expect(c.frames).toBe(5 * 90)
    expect(c.ms).toBe(15_000)
    expect(c.steps.map((s) => s.kind)).toEqual(['hold', 'turn', 'hold', 'turn', 'hold', 'turn', 'hold', 'turn', 'hold'])
    for (const s of c.steps.slice(0, -1)) expect(s.frames).toBe(s.kind === 'hold' ? 72 : 18)
    expect(c.steps.at(-1)).toEqual({ kind: 'hold', at: 4, frames: 90 })
    // the cards in order, each turn from the card held before it
    c.steps.forEach((s, k) => expect(s.kind === 'hold' ? s.at : s.from).toBe(Math.floor(k / 2)))
  })

  it('a single card: one clip of 3 s', () => {
    expect(timeline(1)).toEqual([{ first: 0, last: 0, frames: 90, ms: 3000, steps: [{ kind: 'hold', at: 0, frames: 90 }] }])
    expect(timeline(0)).toEqual([])
  })

  it('«تقليل الحركة»: plain cuts, each card held 3 s, the same length', () => {
    const [c] = timeline(7, true)
    expect(c.steps.every((s) => s.kind === 'hold' && s.frames === 90)).toBe(true)
    expect(c.steps.map((s) => (s.kind === 'hold' ? s.at : -1))).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(c.ms).toBe(timeline(7)[0].ms)
  })

  it('a clip over 60 s is cut between cards, as even as the cards allow, none over 60 s, with no card lost or twice', () => {
    expect(clipRanges(20)).toEqual([{ first: 0, last: 19 }])
    expect(clipRanges(21)).toEqual([
      { first: 0, last: 10 },
      { first: 11, last: 20 },
    ])
    expect(clipRanges(41).map((r) => r.last - r.first + 1)).toEqual([14, 14, 13])
    for (const n of [1, 2, 19, 20, 21, 39, 40, 41, 60, 61, 100, 137, 400])
      for (const still of [false, true]) {
        const cs = timeline(n, still)
        expect(cs.length).toBe(Math.ceil(n / 20))
        let next = 0
        for (const c of cs) {
          expect(c.first).toBe(next)
          expect(c.ms).toBeLessThanOrEqual(VIDEO.clip)
          expect(c.ms).toBe((c.last - c.first + 1) * VIDEO.card)
          expect(c.frames).toBe(c.steps.reduce((a, s) => a + s.frames, 0))
          // a clip starts on its first card at rest and ends on its last card at rest, its whole 3 s
          expect(c.steps[0]).toMatchObject({ kind: 'hold', at: c.first })
          expect(c.steps.at(-1)).toEqual({ kind: 'hold', at: c.last, frames: 90 })
          next = c.last + 1
        }
        expect(next).toBe(n)
        // the clips' lengths differ by one card at most
        const lens = cs.map((c) => c.last - c.first + 1)
        expect(Math.max(...lens) - Math.min(...lens)).toBeLessThanOrEqual(1)
      }
  })

  it('the turn moves forward only, eased as the fan (cubic-bezier(.2,.8,.2,1)), and never lands on the next card itself', () => {
    expect(ease(0)).toBe(0)
    expect(ease(1)).toBe(1)
    const turn = { kind: 'turn' as const, from: 3, frames: 18 }
    let was = 3
    for (let f = 0; f < 18; f++) {
      const p = placeAt(turn, f)
      expect(p).toBeGreaterThan(was)
      expect(p).toBeLessThan(4)
      was = p
    }
    // the fan's ease-out: past half way in the first third
    expect(placeAt(turn, 5) - 3).toBeGreaterThan(0.5)
  })

  // a browser records in real time (video/export.ts webClip): the clip's length is the clock's, not the count of the
  // frames painted (on a busy machine a clip came out 14 s longer than its cards)
  it('in a browser, a machine that paints fewer than 30 a second leaves frames out: the clip keeps its length, every card is shown at rest', () => {
    for (const still of [false, true])
      for (const paint of [5, 33, 34, 50, 100, 400, 2000]) {
        const [c] = timeline(20, still)
        const places = placesOf(c)
        expect(places.length).toBe(c.frames)
        // the recorder's loop on a clock of its own: wait for the frame's time, paint it, go to the next one
        let f = 0
        let now = 0
        const shown: number[] = []
        const at: number[] = []
        for (;;) {
          now = Math.max(now, (f * 1000) / VIDEO.fps) + paint
          if (f === places.length) break
          shown.push(places[f])
          at.push(f)
          f = nextFrame(places, f, now)
        }
        // the end one frame's painting after the clip's own, whatever the machine
        expect(now).toBeGreaterThanOrEqual(c.ms)
        expect(now - c.ms).toBeLessThanOrEqual(2 * paint)
        // forward only, and all 20 cards at rest among the frames painted
        expect(at.every((x, i) => i === 0 || x > at[i - 1])).toBe(true)
        expect(new Set(shown.filter(Number.isInteger))).toEqual(new Set(Array.from({ length: 20 }, (_, i) => i)))
        // at 30 a second or faster every frame, none left out
        if (paint <= 33) expect(at.length).toBe(c.frames)
      }
    // a machine that needs longer than a card's 3 s for a frame: the next card at rest all the same, none passed over
    const places = placesOf(timeline(4)[0])
    expect([nextFrame(places, 0, 10_000), nextFrame(places, 90, 10_000), nextFrame(places, 180, 10_000), nextFrame(places, 270, 13_000)]).toEqual([90, 180, 270, 360])
  })

  it('the native writers get each picture once with its frames: a hold one picture, a turn one a frame', () => {
    for (const still of [false, true]) {
      const [c] = timeline(6, still)
      const shots = shotsOf(c)
      expect(shots.reduce((a, s) => a + s.frames, 0)).toBe(c.frames)
      expect(shots.length).toBe(still ? 6 : 6 + 5 * 18)
      expect(shots.at(-1)).toEqual({ place: 5, frames: 90 })
    }
  })
})

describe('the set the video moves through', () => {
  beforeAll(load)

  it('ends on the set’s closing card, the cover first: the fan’s own pages', () => {
    for (const kind of ['ayah', 'name'] as const) {
      const deck = deckOf(kind, 'en')
      for (const shape of model.SHAPES) {
        const pages = draw.layoutFor(deck, shape, deck.sections, 'manuscript')
        const cs = timeline(pages.length)
        expect(pages[cs[0].first].kind).toBe('cover')
        const end = cs.at(-1)!
        expect(pages[end.last].kind).toBe('closing')
        expect(end.steps.at(-1)).toEqual({ kind: 'hold', at: pages.length - 1, frames: 90 })
      }
    }
  })
})

describe('the fan in the frame', () => {
  it('the middle card 760 px wide (1240 px tall for a story), inside the frame with room for the cards beside it', () => {
    expect(videoCard(1080, 1440)).toMatchObject({ w: 760, h: 1013 })
    expect(videoCard(1080, 1080)).toMatchObject({ w: 760, h: 760 })
    const st = videoCard(1080, 1920)
    expect(st.h).toBe(1240)
    expect(st.w).toBeLessThan(760)
    for (const [w, h] of [
      [1080, 1440],
      [1080, 1920],
      [1080, 1080],
    ]) {
      const v = videoCard(w, h)
      expect(v.w).toBeLessThanOrEqual(760)
      expect(v.h).toBeLessThanOrEqual(1240)
      expect(Math.abs(v.w / v.h - w / h)).toBeLessThan(0.005)
    }
  })

  for (const side of [1, -1] as const)
    it(`places the cards as the fan does (${side < 0 ? 'right to left: the next card on the left' : 'left to right'})`, () => {
      const css = { w: 214, h: 285 }
      const f = { css, w: 760, h: 1013, fan: FAN, side }
      const k = 760 / 214
      const ps = placesAt(6, 2, f)
      // farthest first, the middle card last (on top)
      expect(ps.at(-1)!.i).toBe(2)
      const mid = ps.find((p) => p.i === 2)!
      expect(Math.abs(mid.x)).toBe(0)
      expect(mid).toMatchObject({ y: 0, scale: 1, alpha: 1 })
      expect(Math.abs(mid.turn)).toBe(0)
      const next = ps.find((p) => p.i === 3)!
      expect(next.x).toBeCloseTo(side * 62 * k, 6)
      expect(next.y).toBeCloseTo(14 * k, 6)
      expect(next.turn).toBeCloseTo((side * 9 * Math.PI) / 180, 9)
      expect(next.scale).toBeCloseTo(0.93, 9)
      const prev = ps.find((p) => p.i === 1)!
      expect(prev.x).toBeCloseTo(-side * 62 * k, 6)
      // two away still shown; past 2.4 fading, gone by 2.9
      expect(ps.find((p) => p.i === 0)!.alpha).toBe(1)
      expect(ps.find((p) => p.i === 5)).toBeUndefined()
      const half = placesAt(6, 2.5, f)
      expect(half.find((p) => p.i === 5)!.alpha).toBeCloseTo(0.8, 6)
      expect(half.find((p) => p.i === 0)!.alpha).toBeCloseTo(0.8, 6)
      expect(placesAt(6, 2.6, f).find((p) => p.i === 5)!.alpha).toBe(1)
    })
})
