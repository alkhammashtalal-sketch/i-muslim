import { chromium, test } from '@playwright/test'

// A probe (never merged): which of Chrome's switches on Linux gives the letters' measures in parts of a point, as a phone's web view does.
const SETS: Record<string, string[]> = {
  none: [],
  hinting: ['--font-render-hinting=none'],
  scale2: ['--force-device-scale-factor=2'],
  scale3: ['--force-device-scale-factor=3'],
  subpixel: ['--enable-font-subpixel-positioning'],
  both: ['--enable-font-subpixel-positioning', '--font-render-hinting=none'],
  antialias: ['--enable-font-antialiasing', '--force-device-scale-factor=2', '--font-render-hinting=none'],
}
test('the measures', async () => {
  test.setTimeout(240_000)
  if (test.info().project.name !== 'mobile') return
  for (const [name, args] of Object.entries(SETS)) {
    const b = await chromium.launch({ channel: 'chrome', args })
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    const p = await c.newPage()
    await p.goto(process.env.BASE_URL!)
    await p.waitForTimeout(1500)
    const r = await p.evaluate(async () => {
      await document.fonts.ready
      const g = document.createElement('canvas').getContext('2d')!
      const out: Record<string, number[]> = {}
      for (const [k, f, t] of [['ur', '600 15px "IBM Plex Sans Arabic"', 'مقررہ مدت'], ['ar', '700 21px "Amiri Arabic"', 'الصلاة القادمة'], ['en', '700 21px "Amiri Arabic"', 'Next prayer'], ['n', '700 14px "IBM Plex Sans Arabic"', '٢']] as const) {
        await document.fonts.load(f, t)
        g.font = f
        const m = g.measureText(t)
        out[k] = [m.width, m.fontBoundingBoxAscent, m.fontBoundingBoxDescent, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent]
      }
      const s = document.createElement('span')
      s.textContent = 'الصلاة القادمة'
      s.style.cssText = 'position:fixed;top:0;left:0;font:700 21px "Amiri Arabic";white-space:nowrap'
      document.body.append(s)
      out.dom = [s.getBoundingClientRect().width, s.getBoundingClientRect().height, devicePixelRatio, innerWidth]
      return out
    })
    console.log(`FONTS ${name} ${b.version()} ${JSON.stringify(r)}`)
    await b.close()
  }
})
