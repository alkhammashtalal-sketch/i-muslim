import { test, type Page } from '@playwright/test'
import { ORNATE } from '../playwright.config'
// A probe, never merged: how many screens of picture layers each page asks for at once. Android's web view keeps twenty screens of
// tiles (browser_view_renderer.cc kMemoryMultiplier); past that «some content may not draw».
//   npx vite build && npx vite preview
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', viewport: { width: 412, height: 915 } })
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }
type Layer = { layerId: string; parentLayerId?: string; backendNodeId?: number; offsetX: number; offsetY: number; width: number; height: number; transform?: number[]; drawsContent: boolean; invisible?: boolean }
async function layers(page: Page, name: string, ms = 2500) {
  const cdp = await page.context().newCDPSession(page)
  let last: Layer[] = []
  let most = 0
  const [W, H] = [412, 915]
  const seen = (all: Layer[]) => {
    const by = new Map(all.map((l) => [l.layerId, l]))
    const at = (l: Layer): [number, number] => {
      let [x, y] = [0, 0]
      for (let p: Layer | undefined = l; p; p = p.parentLayerId ? by.get(p.parentLayerId) : undefined) {
        const t = p.transform
        ;[x, y] = [x + p.offsetX + (t ? t[12] : 0), y + p.offsetY + (t ? t[13] : 0)]
      }
      return [x, y]
    }
    return all
      .filter((l) => l.drawsContent)
      .map((l) => {
        const [x, y] = at(l)
        const w = Math.max(0, Math.min(W, x + l.width) - Math.max(0, x))
        const h = Math.max(0, Math.min(H, y + l.height) - Math.max(0, y))
        return { l, x: Math.round(x), y: Math.round(y), a: (w * h) / (W * H) }
      })
  }
  cdp.on('LayerTree.layerTreeDidChange' as never, ((e: { layers?: Layer[] }) => {
    if (!e.layers) return
    last = e.layers
    most = Math.max(most, seen(last).reduce((s, r) => s + r.a, 0))
  }) as never)
  await cdp.send('DOM.enable')
  await cdp.send('LayerTree.enable' as never)
  await page.waitForTimeout(ms)
  const rows = seen(last).sort((a, b) => b.a - a.a)
  const total = rows.reduce((s, r) => s + r.a, 0)
  console.log('LAYERS', JSON.stringify({ name, layers: last.length, drawing: rows.length, screens: +total.toFixed(2), most: +most.toFixed(2) }))
  for (const r of rows.slice(0, 34)) {
    let who = '?'
    try {
      const { node } = (await cdp.send('DOM.describeNode', { backendNodeId: r.l.backendNodeId! })) as { node: { nodeName: string; attributes?: string[] } }
      const a = node.attributes ?? []
      const get = (k: string) => (a.indexOf(k) >= 0 ? a[a.indexOf(k) + 1] : '')
      who = `${node.nodeName.toLowerCase()}.${get('class').slice(0, 60)}#${get('data-testid')}`
    } catch {
      /* gone */
    }
    let why = ''
    try {
      why = ((await cdp.send('LayerTree.compositingReasons' as never, { layerId: r.l.layerId } as never)) as { compositingReasonIds?: string[] }).compositingReasonIds?.join(',') ?? ''
    } catch {
      /* gone */
    }
    console.log('  L', r.a.toFixed(3), `${Math.round(r.l.width)}x${Math.round(r.l.height)}@${r.x},${r.y}`, r.l.invisible ? 'invisible' : '', who, why)
  }
  await cdp.detach()
}
for (const [when, at] of [['day', '2027-01-25T10:00:00+03:00'], ['night', '2027-01-25T21:00:00+03:00']] as const)
  test(`layers ${when}`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'the phone')
    test.setTimeout(400_000)
    await page.clock.install({ time: new Date(at) })
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
    await page.addInitScript((p) => localStorage.setItem('muslim.place.v1', JSON.stringify(p)), RIYADH)
    await page.goto('/?lang=ar', { waitUntil: 'commit' })
    await layers(page, `${when}: the welcome at launch`, 5000)
    await page.addInitScript(() => localStorage.setItem('muslim.welcome.v1', '1'))
    for (const to of ['/', '/today/times', '/quran', '/ask', '/today/ramadan', '/books', '/today/adhkar']) {
      await page.goto(`${to}?lang=ar`)
      await page.waitForTimeout(2500)
      await layers(page, `${when}: ${to}`)
    }
  })
