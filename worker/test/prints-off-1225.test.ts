// The printed mushafs' downloads while our server says their pages are off (branch prints-off-1225; QF_PAGES,
// docs/REMOTE-SWITCHES.md): 48 to 98 MB of fonts that no page could be drawn with. The sheet itself, as React writes it, for each
// answer of GET /api/qf/extras; in a browser: web/e2e/qf-compliance-140.spec.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.hoisted(() => void ((globalThis as { __ASK_MOCK__?: boolean }).__ASK_MOCK__ = false))

type Kept = { have: string; extras: string[]; bytes: number }
const says = (status: number, body: unknown) => async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })
const OFF = says(200, { reciters: true, pages: false, sync: true })

/** The sheet «المصاحف» once the server has answered `f`, with `kept` of the 1422 print on the device; and the server asked again. */
async function sheet(f: () => Promise<Response>, kept?: Kept) {
  vi.resetModules()
  const asked = vi.fn(f)
  vi.stubGlobal('fetch', asked)
  const { deviceBlobStore, putJson } = await import('../../web/src/quran/mushaf/blob-store')
  if (kept) await putJson(deviceBlobStore(), 'v2/state.json', { v: 1, ...kept })
  const { packages } = await import('../../web/src/quran/mushaf/packages')
  await packages().load()
  const { getQfExtras } = await import('../../web/src/quran/qf-extras')
  await getQfExtras()
  const { createElement: h } = await import('../../web/node_modules/react')
  const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
  const { I18nContext, STRINGS } = await import('../../web/src/i18n')
  const { MasahifSheet } = await import('../../web/src/quran/mushaf/MushafSheets')
  const none = () => undefined
  const html = renderToStaticMarkup(h(I18nContext.Provider, { value: { lang: 'ar', t: STRINGS.ar, content: 'ar' } }, h(MasahifSheet, { open: true, onClose: none, onAbout: none, onTajweed: none, page: 1 })))
  const n = asked.mock.calls.length
  await getQfExtras()
  return { has: (id: string) => html.includes(`data-testid="${id}"`), html, again: asked.mock.calls.length - n }
}

describe('the prints’ downloads and the server’s switch for their pages', () => {
  beforeEach(() => {
    vi.stubGlobal('location', { origin: 'https://x', search: '', pathname: '/quran/1' })
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined })
  })
  afterEach(() => vi.unstubAllGlobals())
  const LINE = 'صفحات هذه الطبعة لا تصل الآن. يُعرض نص المجمع بخطه.'
  // (the 1439 print is listed only where the browser draws its colour fonts, which is asked of a document: not here)
  const PRINTS = ['v2', 'v1']

  it('off, or no such pages at all (404): no print’s download and no preview, and the line in their place', async () => {
    for (const f of [OFF, says(404, { ok: false, error: 'off' })]) {
      const s = await sheet(f)
      expect([...s.html.matchAll(/data-testid="print-(v\d)"/g)].map((m) => m[1]).sort()).toEqual([...PRINTS].sort())
      for (const k of PRINTS) expect([k, s.has(`download-${k}`), s.has(`preview-btn-${k}`), s.has(`pkg-${k}`), s.has(`pages-off-${k}`)]).toEqual([k, false, false, false, true])
      expect(s.html.split(LINE).length - 1).toBe(PRINTS.length)
      expect(s.again, 'what the server said is kept for the visit').toBe(0)
    }
  })

  it('on: each offered, with no such line', async () => {
    const s = await sheet(says(200, { reciters: true, pages: true, sync: true }))
    for (const k of PRINTS) expect([k, s.has(`download-${k}`), s.has(`preview-btn-${k}`)]).toEqual([k, true, true])
    expect(s.html).not.toContain('pages-off-')
  })

  it('no connection, or a fault of the server (429, 5xx, its keys missing), is no «off»: offered as always, and asked again', async () => {
    const faults: [string, () => Promise<Response>][] = [
      ['no line', () => Promise.reject(new TypeError('Failed to fetch'))],
      ['429', says(429, { ok: false, error: 'rate_limited' })],
      ['500', says(500, '<html>')],
      ['503', says(503, { ok: false, error: 'not_configured' })],
    ]
    for (const [name, f] of faults) {
      const s = await sheet(f)
      expect([name, s.has('download-v2'), s.has('pages-off-v2'), s.again]).toEqual([name, true, false, 1])
    }
  })

  it('off with half of one here: what came can be deleted, and the rest is not offered', async () => {
    const half = { have: '1'.repeat(300) + '0'.repeat(304), extras: [], bytes: 24_000_000 }
    const off = await sheet(OFF, half)
    expect([off.has('pkg-v2'), off.has('delete-v2'), off.has('resume-v2'), off.has('pages-off-v2')]).toEqual([true, true, false, true])
    const on = await sheet(says(200, { reciters: true, pages: true, sync: true }), half)
    expect([on.has('delete-v2'), on.has('resume-v2')]).toEqual([true, true])
  })
})
