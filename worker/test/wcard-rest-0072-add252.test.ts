// The home cards' twinkling stars rest with the sky (add-on 0072-add252 §1–§2, the soak's idle home): the three stars of
// each card's lapis sky (WSky, web/src/v2/home/wcard/WCard.tsx) ran forever, so at rest the web view kept drawing every
// frame (about 20 % of a core in the iOS simulator, with the sky itself already paused). They now follow the sky's own
// rest clock (web/src/v2/home/sky/idle.ts, add-on 0072-add150 §2): paused where they are after 30 s without a sign of the
// reader, and going on at the next one. Nothing else of the card changes.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const { IDLE_MS, watchIdle } = await import('../../web/src/v2/home/sky/idle')

const wcard = read('web/src/v2/home/wcard/WCard.tsx')
const css = read('web/src/v2/home/wcard/wcard.css')

/** The part of WSky between its name and the next export: the component itself. */
const wsky = wcard.slice(wcard.indexOf('export function WSky('), wcard.indexOf('export const GoldBand'))

describe('the cards’ stars rest with the sky', () => {
  it('WSky starts the rest clock on its own sky and marks it while at rest', () => {
    expect(wcard).toMatch(/import \{ watchIdle \} from '\.\.\/sky\/idle'/)
    expect(wsky).toMatch(/useEffect\(\(\) => \{\s*const el = box\.current/)
    expect(wsky).toMatch(/return watchIdle\(\(rest\) => \{\s*if \(rest\) el\.dataset\.idle = '1'\s*else delete el\.dataset\.idle\s*\}\)/)
    // once per card, its clean-up the clock's own (the listeners and the timer go with the card)
    expect(wsky).toMatch(/\}\)\s*\}, \[\]\)/)
  })
  it('at rest the twinkle is paused where it is, not removed', () => {
    expect(css).toMatch(/\.wc-tw \{\s*animation: wc-twinkle 4\.6s ease-in-out infinite;\s*\}/)
    expect(css).toMatch(/\.wc-sky\[data-idle\] \.wc-tw \{\s*animation-play-state: paused;\s*\}/)
    // the design is the same while the reader is there: no other rule touches the twinkle
    expect(css.match(/\.wc-tw\b/g)?.length).toBe(3) // the animation, the rest, and reduced motion's none
  })
  it('the clock the cards share with the sky: the mark comes after 30 s with no sign and goes at the next one', () => {
    expect(IDLE_MS).toBe(30_000)
    const listeners = new Map<string, Set<() => void>>()
    const doc = {
      visibilityState: 'visible' as DocumentVisibilityState,
      addEventListener: (t: string, f: () => void) => void (listeners.get(t) ?? listeners.set(t, new Set()).get(t)!).add(f),
      removeEventListener: (t: string, f: () => void) => void listeners.get(t)?.delete(f),
    }
    let now = 0
    const due = new Map<number, { at: number; f: () => void }>()
    let id = 1
    const timers = {
      set: (f: () => void, ms: number) => (due.set(id, { at: now + ms, f }), id++),
      clear: (i: unknown) => void due.delete(i as number),
    }
    const run = (ms: number) => {
      const end = now + ms
      for (;;) {
        const first = [...due.entries()].filter(([, d]) => d.at <= end).sort((a, b) => a[1].at - b[1].at)[0]
        if (!first) break
        due.delete(first[0])
        now = first[1].at
        first[1].f()
      }
      now = end
    }
    const el = { dataset: {} as Record<string, string> }
    const stop = watchIdle((rest) => {
      if (rest) el.dataset.idle = '1'
      else delete el.dataset.idle
    }, doc as never, IDLE_MS, timers)
    run(29_999)
    expect(el.dataset.idle).toBeUndefined()
    run(1)
    expect(el.dataset.idle).toBe('1')
    for (const f of listeners.get('scroll') ?? []) f()
    expect(el.dataset.idle).toBeUndefined()
    stop()
    expect([...listeners.values()].every((s) => s.size === 0)).toBe(true)
    expect(due.size).toBe(0)
  })
})
