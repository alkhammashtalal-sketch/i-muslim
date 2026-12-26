import { expect, test } from '@playwright/test'
// A probe, never merged: why the counting line stands under the prayers' table in Russian on Linux (390 by 844), and in which face
// each language's next prayer is drawn there.
test.skip(({ isMobile }) => !isMobile, 'one project')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }
const EIDS = { eidFitr: { on: true, date: '2027-03-09' }, eidAdha: { on: true, date: '2027-05-16' } }
for (const lang of ['ru', 'uz', 'ta', 'en', 'id', 'ml', 'bs'])
  test(`the counting line, ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: 47, topMax: 47, bottom: 34, bottomMax: 34 } } as never)
    await page.clock.install({ time: new Date('2027-01-20T10:00:00+03:00') })
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
    await page.route('**/config/hijri.json', (r) => r.fulfill({ json: { offset: 0, occasions: EIDS } }))
    await page.addInitScript((p) => {
      localStorage.setItem('muslim.place.v1', JSON.stringify(p))
      localStorage.setItem('muslim.welcome.v1', '1')
    }, RIYADH)
    await page.goto(`/?lang=${lang}`)
    await page.waitForSelector('[data-testid=mihrab-occasion]')
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(600)
    const r = await page.evaluate(() => {
      const b = (q: string) => {
        const e = document.querySelector(q)
        const r = e?.getBoundingClientRect()
        return r ? [r.left, r.top, r.right, r.bottom].map((x) => +x.toFixed(2)) : null
      }
      const pg = document.querySelector<HTMLElement>('.mh-page')!
      const cs = getComputedStyle(pg)
      return { low: !!document.querySelector('.mh-occ-low > .mh-occ'), line: b('[data-testid=mihrab-occasion]'), hint: b('[data-testid=mihrab-kaaba-label]'), band: b('.mh-next .mh-band-svg > rect'), name: b('.mh-next-name'), when: b('.mh-next-in'), main: b('.mh-next-main'), bar: b('.v2-nav'), vars: ['--mh-when', '--mh-main', '--mh-under', '--mh-name', '--mh-cut'].map((v) => `${v} ${cs.getPropertyValue(v)}`), day: document.querySelector<HTMLElement>('.mh-next-in')?.dataset.day }
    })
    // what each of the day's five lines takes under the band, and what the phone has for it, with the line of the occasion under the hint
    const day = await page.evaluate(async () => {
      const foot = await import('/src/v2/home/mihrab/foot.ts' as string)
      const ink = await import('/src/v2/ink-centre.ts' as string)
      const pg = document.querySelector<HTMLElement>('.mh-page')!
      const [name, when, main] = ['.mh-next-name', '.mh-next-in', '.mh-next-main'].map((q) => pg.querySelector<HTMLElement>(q)!)
      const g = ink.canvas()
      const px = (el: HTMLElement, v: string) => parseFloat(getComputedStyle(el).fontSize) / (parseFloat(getComputedStyle(pg).getPropertyValue(v)) || 1)
      const reach = (el: HTMLElement, words: string, size: number) => {
        const cs = getComputedStyle(el)
        const font = ink.fontOf(cs).replace(cs.fontSize, `${size}px`)
        const dir = cs.direction === 'rtl' ? 'rtl' : 'ltr'
        g.font = font; g.direction = dir; g.textAlign = 'left'; g.textBaseline = 'alphabetic'
        const m = g.measureText(words)
        const l = ink.lettersOf(words, font, dir, m, size)
        return { wide: m.width, up: l.ascent, down: l.descent }
      }
      const room = main.clientWidth
      const gap = parseFloat(getComputedStyle(main).columnGap) || 0
      const N = px(name, '--mh-name'), W = px(when, '--mh-when')
      const rows = when.dataset.day!.split('\n').map((x) => {
        const [p, w] = x.split('\t')
        const [a, b] = [reach(name, p, N * foot.NAME_LEAST), reach(when, w, W)]
        const laid = foot.whenLaid(room, a.wide, gap, b.wide, foot.NAME_LEAST)
        const r = (v: number) => +v.toFixed(2)
        return { p, name: [r(a.wide), r(a.up), r(a.down)], wait: [r(b.wide), r(b.up), r(b.down)], k: laid.k, own: laid.own, takes: r(foot.dayLine([{ name: a, wait: b }], room, gap, foot.NAME_LEAST)) }
      })
      const s = pg.querySelector('.mh-hero svg, svg')!.getBoundingClientRect().width
      const line = pg.querySelector<HTMLElement>('[data-testid=mihrab-occasion]')!
      return { rows, room, gap, N, W, bar: foot.barTop(pg), line: line.offsetHeight, svg: s, vars: pg.getAttribute('style'), hero: (pg.querySelector('.mh-hero') as HTMLElement)?.getAttribute('style') }
    })
    await cdp.send('DOM.enable')
    await cdp.send('CSS.enable')
    const { root } = await cdp.send('DOM.getDocument')
    const faces: Record<string, string> = {}
    for (const q of ['.mh-next-name', '.mh-next-in', '[data-testid=mihrab-occasion]', '.mh-next .mh-band-title']) {
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: q })
      if (nodeId) faces[q] = (await cdp.send('CSS.getPlatformFontsForNode', { nodeId })).fonts.map((f) => `${f.familyName} ${f.glyphCount}`).join(', ')
    }
    console.log('FOUND ' + JSON.stringify({ page: 'line', lang, r, day, faces }))
    expect(true).toBe(true)
  })
