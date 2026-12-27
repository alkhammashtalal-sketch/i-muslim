// CLAUDE.md §11: a motion lasts 200 ms at most. Kept at that by the coordinator on 27 December 2026, on Talal's leave of the day
// (docs/DECISIONS.md; DELIVERY-1.4 2.16), and «اسأل»'s star stands still but for its turn of 45° at a step (ask-premium-140.test.ts). Every motion
// of the style sheets that ends is held to it; what is longer is named here with whose word or what it is. A motion without an end (a
// waiting mark, the sky's drift and rain, a recording's ring) is a state and not an answer to the finger, and each of them stops
// with «تقليل الحركة» by its own check.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const WEB = path.resolve(import.meta.dirname, '../../web')
const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))
const LIMIT = 200

const FAN = 'the cards’ fan turns in 300 ms (Talal’s 250 to 350, relay 0072-add253 §1), and its shade with it'
const DAY = 'the home’s own picture: the sun’s way drawn once as the page comes, 2.4 s and 1.1 s, and one glint (relay 0072-add255 §2.2 and §2.3)'
const SKY = 'the sky’s stars, a state'
const FEAST = 'the occasions’ layer alone, by Talal’s word «في مؤثرات» (topics/islamic-art-1224.md): its lanterns and stars come down once'
const ALLOWED: Record<string, string> = {
  'src/v2/cards/cards-fan.css|.cd-card::before, .cd-card::after': FAN,
  'src/v2/home/glass/arc.css|.g2-done': DAY,
  'src/v2/home/glass/arc.css|.g2-sun': DAY,
  'src/v2/home/mihrab/mihrab.css|.mh-done': DAY,
  'src/v2/home/mihrab/mihrab.css|.mh-sun': DAY,
  'src/v2/home/mihrab/mihrab.css|.mh-glint': DAY,
  'src/v2/home/sky/sky-top.css|.sky-twinkle.tw-1': SKY,
  'src/v2/home/sky/sky-top.css|.sky-twinkle.tw-2': SKY,
  'src/v2/occasions-art/occ-art.css|.oa-hang': FEAST,
  'src/v2/occasions-art/occ-art.css|.oa-glow': FEAST,
  "src/v2/occasions-art/occ-art.css|.oa[data-set='ramadan'] .oa-hang img": FEAST,
  'src/v2/occasions-art/occ-art.css|.oa-gold': FEAST,
  'src/v2/occasions-art/occ-art.css|.oa-gold i': FEAST,
  'src/v2/occasions-art/occ-art.css|.oa-lit': FEAST,
  'src/v2/polish/settings/settings-premium.css|.sp-ornate .sp-flash': 'the row a search led to stays lit a moment, and its light goes in the last 200 ms',
}

/** Each motion of a value of `transition` or `animation` that ends: its length in ms (its delay is not of it). */
export const lengths = (value: string): number[] =>
  value
    .replace(/var\(--motion-[a-z]+(?:, *\d+ms)?\)/g, `${LIMIT}ms`)
    .replace(/\([^()]*(\([^()]*\)[^()]*)*\)/g, '')
    .split(',')
    .filter((p) => !/\binfinite\b/.test(p))
    .map((p) => /(?:^|\s)(\d*\.?\d+)(ms|s)\b/.exec(p))
    .map((m) => (m ? Number(m[1]) * (m[2] === 's' ? 1000 : 1) : 0))

describe('motion', () => {
  it('reads a length and never a delay or a curve', () => {
    expect(lengths('rise 0.22s ease-out')).toEqual([220])
    expect(lengths('opacity 200ms ease 760ms, transform .3s cubic-bezier(0.2, 0, 0, 1)')).toEqual([200, 300])
    expect(lengths('pulse 1.2s infinite ease-in-out')).toEqual([])
    // (the premium screens' tokens are within the limit: the last check)
    expect(lengths('mq-glow-out var(--motion-slow) var(--ease-exit) 760ms forwards')).toEqual([200])
    expect(lengths('none')).toEqual([0])
  })

  it('no motion that ends is longer than 200 ms, but the named', () => {
    const found = new Map<string, number>()
    for (const f of walk(path.join(WEB, 'src')).filter((x) => x.endsWith('.css'))) {
      const css = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
      for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g))
        for (const d of m[2].matchAll(/(?:^|;)\s*(?:-webkit-)?(?:transition|animation)(?:-duration)?\s*:\s*([^;]+)/g)) {
          const long = Math.max(...lengths(d[1]))
          if (long > LIMIT) found.set(`${path.relative(WEB, f)}|${m[1].trim().replace(/\s+/g, ' ')}`, long)
        }
    }
    expect([...found.keys()].filter((k) => !(k in ALLOWED))).toEqual([])
    expect(Object.keys(ALLOWED).filter((k) => !found.has(k)), 'gone: drop it from ALLOWED').toEqual([])
  })

  // the motions the scripts write themselves, each by its constant; any other length there comes from the tokens below
  it('the scripts’ own: the turns of the fan and of the pages, and a design’s cards turning over', () => {
    const read = (f: string) => fs.readFileSync(path.join(WEB, 'src', f), 'utf8')
    const fan = read('v2/cards/CardsSheet.tsx')
    // the fan by the person 300 ms (Talal’s 250 to 350, 0072-add253 §1); by itself the board’s 700, its fade 600
    expect(fan).toMatch(/FAN_MOTION = \{ user: 300, auto: 700,/)
    expect(fan).toMatch(/const fade = mode === 'user' \? FAN_MOTION\.user : 600/)
    // the cards turned over to a design chosen (0072-add169 §١)
    expect(fan).toMatch(/FLIP = \{ stagger: 70, turn: 420, swap: 520, done: 1150 \}/)
    // the pages under the finger, as the fan
    expect(read('paging/drag.ts')).toMatch(/TURN_MOTION = \{ user: 300,/)
    const own = walk(path.join(WEB, 'src'))
      .filter((f) => /\.tsx?$/.test(f))
      .flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(/style\.(?:transition|animation) = [^\n]*?(\d+)ms|\bduration: (\d+)/g)].map((m) => [path.relative(WEB, f), Number(m[1] ?? m[2])] as const))
    expect(own.filter(([, ms]) => ms > LIMIT)).toEqual([])
  })

  it('the tokens the premium screens take their motions from are within it', () => {
    const css = fs.readFileSync(path.join(WEB, 'src/v2/motion/motion.css'), 'utf8')
    const tokens = [...css.matchAll(/--motion-[a-z]+:\s*(\d+)ms/g)].map((m) => Number(m[1]))
    expect(tokens.length).toBeGreaterThan(1)
    expect(Math.max(...tokens)).toBeLessThanOrEqual(LIMIT)
  })
})
