// The file the app writes for its widgets, as in Riyadh on 3 Ramadan 1448 at 13:00, in the languages of SEASON_LANGS, from a server with the
// names routes (v11, as worker/test/widget-names-0072.test.ts does): for the pictures of cloud.sh widgets. Put into worker/test by it.
import fs from 'node:fs'
import path from 'node:path'
import { expect, it, vi } from 'vitest'

vi.hoisted(() => {
  Object.assign(import.meta.env as Record<string, unknown>, { VITE_OCC_LANTERNS: 'on', VITE_OCC_WIDGETS: 'on' })
})
class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
vi.stubGlobal('localStorage', new MemStorage())
const realFetch = globalThis.fetch
const ROOT = path.resolve(__dirname, '../..')
const { buildWidgetData } = await import('../../web/src/native/widget-data')
const { PACK_LANGS } = await import('../../shared/langs')
const { registerPack } = await import('../../web/src/i18n/pack-core')
// the words of the languages that come in their own file, as the app has them before it writes (without them they read English)
for (const c of PACK_LANGS) registerPack(c, JSON.parse(fs.readFileSync(path.join(ROOT, `web/src/i18n/packs/${c}.json`), 'utf8')))

it('writes the samples', async () => {
  const out = process.env.SEASON_SAMPLES!
  fs.mkdirSync(out, { recursive: true })
  // the app's own files from its own folder, the rest from the server
  vi.stubGlobal('fetch', async (url: string) => {
    const p = new URL(url, 'https://x.test').pathname
    const f = path.join(ROOT, 'web/public', p)
    if (!p.startsWith('/api/') && fs.existsSync(f)) return new Response(fs.readFileSync(f), { headers: { 'content-type': 'application/json' } })
    return realFetch(new URL(url, 'https://i-muslim-v11.alkhammashtalal.workers.dev'))
  })
  vi.useFakeTimers({ toFake: ['Date'] })
  const now = new Date('2027-02-10T10:00:00Z')
  vi.setSystemTime(now)
  for (const lang of (process.env.SEASON_LANGS ?? 'ar en ml').split(' ')) {
    localStorage.clear()
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang }))
    localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: lang === 'ar' ? 'الرياض' : 'Riyadh', source: 'city' }))
    localStorage.setItem('muslim.wird.v1', JSON.stringify({ v: 1, what: { kind: 'juz', n: 30 }, lines: 5, after: { new: 'fajr', review: 'asr', khatma: 'isha' }, withKhatma: true, from: [78, 1], ends: [[78, 16], [78, 30], [78, 40], [79, 14], [79, 26], [79, 46]], done: 2, doneOn: '2027-02-09', start: '2027-02-08' }))
    localStorage.setItem('muslim.reading.v1', JSON.stringify({ ward: { days: 30, done: 11, reminder: false, since: '2027-02-01' } }))
    const data = await buildWidgetData(now)
    fs.writeFileSync(path.join(out, `sample-${lang}.json`), JSON.stringify(data))
    console.log(lang, 'season', JSON.stringify(data.season), 'days', data.days.length, 'names', data.nameDays.length, 'salaf', data.salafDays.length, 'more', Object.keys(data.more ?? {}).join())
    expect(data.season?.[0].kind).toBe('ramadan')
  }
  vi.useRealTimers()
}, 300_000)
