// The instruments' sky fits the first screen (SkyTop.tsx, add-on 0072-add141 §2) with a ResizeObserver on the page's
// lines, the tab bar and the scrolling page, and asks again when the fonts are ready. The soak of add-on 0072-add252
// found these observers alive after the instrument had left (up to 18 at once, with their skies' canvases): when a font
// was still loading as the look changed, the fonts' promise called `soon` after the effect's clean-up, and `watch`
// observed a line that had come meanwhile (the full sky's rain line) with the disconnected observer. An observer that
// observes a live element stays alive; the heap's retainer was the observer's own callback, held at the root, its scope
// holding the effect. Reproduced in the simulator by holding `document.fonts.ready` across the look change: releasing it
// added two live observers with no instrument on the page. The effect now marks itself done, and `soon` does nothing
// after.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const src = fs.readFileSync(path.resolve(__dirname, '../../web/src/v2/home/sky/SkyTop.tsx'), 'utf8')
const start = src.indexOf('// the first screen (add-on 0072-add141 §2)')
const fit = src.slice(start, src.indexOf('}, [H, wx?.state, W])', start))

/** The effect's own steps (watch, soon, the fonts' promise, the clean-up) with stand-ins, `guarded` as in SkyTop.tsx. */
async function lateFonts(guarded: boolean) {
  const observing = new Set<string>()
  const ro = { observe: (e: string) => void observing.add(e), disconnect: () => observing.clear() }
  const page: (string | null)[] = ['scroll', 'nextline', null, 'nav']
  let done = false
  const seen: string[] = []
  const watch = () => {
    for (const e of page) if (e && !seen.includes(e)) (seen.push(e), ro.observe(e))
  }
  const soon = () => {
    if (guarded && done) return
    watch()
  }
  let fontsReady!: () => void
  const fonts = new Promise<void>((r) => (fontsReady = r))
  soon()
  void fonts.then(soon)
  // the look changes while a font loads: the clean-up, then the full sky's rain line, then the fonts are ready
  done = true
  ro.disconnect()
  page[2] = 'rain-line'
  fontsReady()
  await fonts
  await Promise.resolve()
  return [...observing] // what the observer still observes: anything here keeps it, and the sky behind it, alive
}

describe('the sky’s fit stops with its effect', () => {
  it('SkyTop.tsx: `soon` does nothing once the effect is cleaned up', () => {
    expect(start).toBeGreaterThan(0)
    expect(fit).toMatch(/let done = false/)
    expect(fit).toMatch(/const soon = \(\) => \{\s*if \(done\) return\s*watch\(\)/)
    expect(fit).toMatch(/fonts\.ready\.then\(soon, \(\) => \{\}\)\s*return \(\) => \{\s*done = true\s*ro\?\.disconnect\(\)\s*mo\?\.disconnect\(\)/)
  })
  it('the fonts ready after the clean-up: the observer observes nothing, so nothing keeps it', async () => {
    expect(await lateFonts(true)).toEqual([])
  })
  it('(the fault it guards against: unguarded, the observer came back on the rain line)', async () => {
    expect(await lateFonts(false)).toEqual(['rain-line'])
  })
})
