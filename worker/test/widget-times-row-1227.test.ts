// «مواقيت اليوم» on the iPhone's Home Screen (TodayTimesView, the large widget): each row's prayer name stands whole beside its time,
// in every language (seen on 27 December 2026: in Malayalam «വൈകുന്നേരം 3:20» left «അസ്ര്» one letter to a line). The app's own file
// (buildWidgetData) through the widget's own measure, compiled on the Mac (skipped elsewhere).
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
vi.stubGlobal('localStorage', new MemStorage())
const ROOT = path.resolve(import.meta.dirname, '../..')
const IOS = path.join(ROOT, 'web/ios/App')
const { INTERFACE_LANGS, PACK_LANGS } = await import('../../shared/langs')
const { registerPack } = await import('../../web/src/i18n/pack-core')
for (const c of PACK_LANGS) registerPack(c, JSON.parse(fs.readFileSync(path.join(ROOT, `web/src/i18n/packs/${c}.json`), 'utf8')))
const { buildWidgetData } = await import('../../web/src/native/widget-data')

let swiftc = true
try {
  execFileSync('xcrun', ['--find', 'swiftc'], { stdio: 'ignore' })
} catch {
  swiftc = false
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'times-row-1227-'))
afterAll(() => {
  vi.unstubAllGlobals()
  fs.rmSync(dir, { recursive: true, force: true })
})

describe('a row of the large times', () => {
  it('its room is what the two columns leave (Views.swift `table`, TimeRow’s own padding)', () => {
    const v = fs.readFileSync(path.join(IOS, 'MuslimWidgets/Views.swift'), 'utf8')
    expect(v).toContain('static let room = (Board.large.width - 3 * 18) / 2 - 24')
    expect(v).toContain('return HStack(alignment: .top, spacing: 18 * s) {')
    expect(v).toMatch(/\.padding\(\.top, \(lines \? 10 : 14\) \* s\)\s*\.padding\(\.horizontal, 18 \* s\)/)
    expect(v).toMatch(/\.padding\(\.vertical, \(lineRoom \? 5 : 7\) \* s\)\s*\.padding\(\.horizontal, 12 \* s\)/)
  })
  it.skipIf(!swiftc)('the name whole on two lines at the most beside the time, in every language, neither ever too small to read', async () => {
    fs.copyFileSync(path.join(import.meta.dirname, 'swift/times-row-1227-main.swift'), path.join(dir, 'main.swift'))
    execFileSync('xcrun', ['swiftc', '-o', path.join(dir, 'row'), ...['Shared/SkyArt', 'Shared/PrayerPlan', ...['Theme', 'Views', 'WidgetData', 'NameViews', 'MoreViews', 'WeatherFetch', 'CountdownViews', 'Paging', 'PagedViews', 'NameAyahFit', 'AdhkarNav'].map((f) => `MuslimWidgets/${f}`)].map((f) => `${IOS}/${f}.swift`), path.join(dir, 'main.swift')], { stdio: 'pipe' })
    const room = (380 - 3 * 18) / 2 - 24
    const bad: string[] = []
    const small: string[] = []
    for (const lang of INTERFACE_LANGS) {
      localStorage.clear()
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang }))
      localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }))
      // a Wednesday and a Friday («الجمعة» in the Dhuhr's place)
      const d = await buildWidgetData(new Date('2027-02-10T12:00:00+03:00'))
      const rows = [d.days[0], d.days[2]].flatMap((x) => x.times.map((t) => [(t as { sunan?: { name?: string } }).sunan?.name ?? t.name, t.text]))
      expect(rows.length, lang).toBeGreaterThanOrEqual(14)
      const got = JSON.parse(execFileSync(path.join(dir, 'row'), [path.join(IOS, 'MuslimWidgets/Fonts'), String(room), JSON.stringify(rows)], { encoding: 'utf8' })) as [number, number, number, number][]
      got.forEach(([name, time, nw, tw], i) => {
        const at = `${lang} «${rows[i][0]}» ${rows[i][1]}: ${name.toFixed(1)}/${time.toFixed(1)}`
        if (nw + tw + 6 > room) bad.push(`${at}, ${(nw + tw + 6).toFixed(1)} of ${room}`)
        if (name < 9.5 || time < 9.5) bad.push(`${at}, too small`)
        if (name < 15) small.push(at)
      })
    }
    console.log(`brought down: ${[...new Set(small)].join(' | ')}`)
    expect(bad).toEqual([])
  }, 180_000)
})
