// Add-on 0072-add281 (Talal's notes on the site's preview, 4 Dec 09:12, seen on his iPhone): what the files must say so
// the notes cannot come back. The page itself is driven on WebKit at an iPhone's width in web/e2e-site/site281.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PUBLIC = path.join(ROOT, 'site/public')
const app = fs.readFileSync(path.join(PUBLIC, 'app.js'), 'utf8')
const css = fs.readFileSync(path.join(PUBLIC, 'tour.css'), 'utf8')
const home = fs.readFileSync(path.join(ROOT, 'site/src/home.html'), 'utf8')
const list = (name: string) => JSON.parse(app.match(new RegExp(`var ${name} = (\\[[^\\]]*\\]);`))![1].replace(/'/g, '"')) as string[]

describe('the site after add-on 0072-add281', () => {
  it('§1: no icon is mirrored by CSS; the arrows are drawn for each direction; the ink of an icon is not read from getScreenCTM', () => {
    expect(css).not.toMatch(/\.flip\s*\{[^}]*scaleX\(-1\)/)
    expect(home).not.toMatch(/<svg class="flip"/)
    expect(home.match(/<svg class="arw"[^>]*><path class="ltr"[^>]*\/><path class="rtl"[^>]*\/><\/svg>/g)?.length).toBe(4)
    expect(css).toMatch(/html\[dir=rtl\] \.arw \.ltr,html:not\(\[dir=rtl\]\) \.arw \.rtl\{display:none\}/)
    expect(app).not.toMatch(/getScreenCTM\s*\(/)
  })

  it('§2: every one of the 18 features has its icon', () => {
    const order = list('FEAT_ORDER')
    expect(order.length).toBe(18)
    const ic = app.slice(app.indexOf('var IC = {'), app.indexOf('function icon('))
    expect(order.filter((k) => !new RegExp(`\\n\\s+${k}: '<`).test(ic))).toEqual([])
  })

  it('§3: the fan’s pictures are not lazy; it turns no faster than every 5 s; the designs’ pictures keep their shape', () => {
    const fan = app.slice(app.indexOf('function fanHTML('), app.indexOf('var cardsDone'))
    expect(fan).not.toMatch(/loading="lazy"/)
    expect(Number(app.match(/var FAN_MS = (\d+)/)![1])).toBeGreaterThanOrEqual(5000)
    expect(Number(app.match(/var LIVE_MS = (\d+)/)![1])).toBeGreaterThanOrEqual(5000)
    expect(css).toMatch(/\.mini img\{[^}]*height:auto;aspect-ratio:3\/4/)
  })

  it('§4: the welcome screen of «حمّل التطبيق» at its own shape, never cut by object-fit: cover', () => {
    const rule = css.match(/\.painting img\{([^}]*)\}/)![1]
    expect(rule).toMatch(/height:auto/)
    expect(rule).not.toMatch(/object-fit:cover/)
  })

  it('§5: the language names in one weight: the visitor’s own is marked by colour and rule, not bold', () => {
    expect(css.match(/\.colophon \.cur\{([^}]*)\}/)![1]).not.toMatch(/font-weight/)
    expect(app).toMatch(/function nameFace\(/)
  })
})
