import fs from 'node:fs'
import path from 'node:path'
import type { Page } from '@playwright/test'

// The mushaf prints as packages in tests (Talal, 5 Nov 2026: optional downloads from Quran Foundation's documented
// CDN). Nothing is asked of QF's CDN in a test unless REAL_CDN=1: each request to https://verses.quran.foundation gets
// the same file from web/public/qcf (scripts/qf/mushaf-assets.mjs fetched them there from that CDN, byte for byte; the
// app's SHA-256 manifest checks them as it would the CDN's). The page words' Content Sync route (not on next yet: its
// QF_SYNC is off and the route is not deployed) answers either as next does today («sync_off») or, for the offline
// tests, with next's own page answers (GET /api/qf/page/:n through the dev server's proxy), the same rows.
const PUB = path.resolve(import.meta.dirname, '../../public')
export const fontsHere = ['qcf/v4/p604.woff2', 'qcf/v2/p604.woff2', 'qcf/v1/p604.woff2', 'qcf/surah-names-v1.woff2', 'mushaf/nashr/QCF4_QBSML.ttf', 'uthmani/hafs.json'].every((f) => fs.existsSync(path.join(PUB, f)))

export type Cdn = { urls: string[]; delayMs?: number; swap?: (url: string) => string | null }
/** QF's CDN, from the local copies. `swap`: answer a URL with another local file (an integrity test). */
export async function routeCdn(page: Page, o: Cdn = { urls: [] }) {
  if (process.env.REAL_CDN === '1') {
    page.on('request', (r) => r.url().startsWith('https://verses.quran.foundation/') && o.urls.push(r.url()))
    return o
  }
  await page.route('https://verses.quran.foundation/**', async (r) => {
    const url = r.request().url()
    o.urls.push(url)
    if (o.delayMs) await new Promise((x) => setTimeout(x, o.delayMs))
    const m = url.match(/\/hafs\/(v1|v2)\/woff2\/p(\d+)\.woff2$/) ?? url.match(/\/hafs\/(v4)\/colrv1\/woff2\/p(\d+)\.woff2$/)
    const rel = o.swap?.(url) ?? (m ? `qcf/${m[1]}/p${m[2]}.woff2` : url.endsWith('/surah-names/v1/sura_names.woff2') ? 'qcf/surah-names-v1.woff2' : null)
    if (!rel) return r.fulfill({ status: 404, body: '' })
    return r.fulfill({ status: 200, path: path.join(PUB, rel), headers: { 'content-type': 'font/woff2', 'access-control-allow-origin': '*' } })
  })
  return o
}

const wordsCache = new Map<string, unknown>()
/** The Content Sync route: 'off' as next answers today, or 'next' (next's page answers, the same rows). */
export async function routeSync(page: Page, mode: 'off' | 'next') {
  await page.route(/\/api\/qf\/mushaf\/(v1|v2)\?from=(\d+)&to=(\d+)$/, async (r) => {
    if (mode === 'off') return r.fulfill({ status: 404, json: { ok: false, error: 'sync_off' } })
    const [, codes, from, to] = r.request().url().match(/\/api\/qf\/mushaf\/(v1|v2)\?from=(\d+)&to=(\d+)$/)!
    const origin = new URL(r.request().url()).origin
    const pages: Record<string, unknown> = {}
    const ns = Array.from({ length: Number(to) - Number(from) + 1 }, (_, i) => Number(from) + i)
    for (let i = 0; i < ns.length; i += 10)
      await Promise.all(
        ns.slice(i, i + 10).map(async (n) => {
          const k = `${codes}:${n}`
          if (!wordsCache.has(k)) {
            const res = await page.request.get(`${origin}/api/qf/page/${n}${codes === 'v1' ? '?v=1' : ''}`)
            const j = (await res.json()) as { words?: unknown[]; font?: string }
            if (!res.ok() || j.font !== codes || !j.words?.length) throw new Error(`next page ${n} ${codes}: ${res.status()}`)
            wordsCache.set(k, j.words)
          }
          pages[String(n)] = wordsCache.get(k)
        }),
      )
    return r.fulfill({ json: { codes, resource: { group: 'mushafs', id: codes === 'v1' ? 2 : 1 }, sync_sequence: null, fetched: new Date().toISOString(), pages } })
  })
}

/** Downloads prints through the app's own package manager (the same code the sheet's button runs). */
export async function installPrints(page: Page, keys: ('v4' | 'v2' | 'v1')[]) {
  return page.evaluate(async (ks) => {
    const m = await import('/src/quran/mushaf/packages.ts')
    for (const k of ks) await m.packages().download(k)
    return ks.map((k) => m.packages().view(k))
  }, keys)
}
