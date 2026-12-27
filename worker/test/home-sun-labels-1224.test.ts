import { describe, expect, it } from 'vitest'
import { dayTimes } from '../../web/src/daily/prayer'
import { registerPack } from '../../web/src/i18n/pack-core'
import { TODAY } from '../../web/src/v2/daily/strings-today'
import { BOX, SUN_CLEAR, clearOfSun, labelWidth, labelsOf, nextOf, pathOf, skyOf, sunOf, uOf, KINDS, type Box, type Label, type Times } from '../../web/src/v2/home/mihrab/sunpath'

// The sun beside the prayers' names on the home's path (24 Dec 2026): from about 10 to 2 of every day the disc stood on
// «الظهر ١٢:٠٧»'s first digits and on the D of «Dhuhr 12:04» (the occasions' shots, home-day-i13-ar.png and home-fitr-i13-en.png), and
// at Asr on «العصر»'s. Now a label it would touch steps aside by the least that clears it.
// Here: every 10 minutes from an hour before Fajr to Isha, six days through a year, in eight cities from the equator
// to 60° north and in the south, with the names as the 32 languages write them (a letter counted at half an em here, with no
// canvas: a little wider than IBM Plex draws it).
const CITIES: [string, number, number, string][] = [
  ['الرياض', 24.6877, 46.7219, 'Asia/Riyadh'],
  ['مكة', 21.427, 39.826, 'Asia/Riyadh'],
  ['Jakarta', -6.2, 106.8, 'Asia/Jakarta'],
  ['Istanbul', 41.01, 28.97, 'Europe/Istanbul'],
  ['London', 51.5, -0.12, 'Europe/London'],
  ['Oslo', 59.91, 10.75, 'Europe/Oslo'],
  ['Cape Town', -33.92, 18.42, 'Africa/Johannesburg'],
  ['Kuala Lumpur', 3.14, 101.69, 'Asia/Kuala_Lumpur'],
]
const PACKS = import.meta.glob('../../web/src/i18n/packs/*.json', { eager: true, import: 'default' }) as Record<string, never>
for (const [file, pack] of Object.entries(PACKS)) registerPack(file.match(/(\w+)\.json$/)![1] as never, pack)
const LANGS = [...new Set([...Object.keys(TODAY), ...Object.keys(PACKS).map((f) => f.match(/(\w+)\.json$/)![1])])] as (keyof typeof TODAY)[]
/** Each language's five names with a time beside them, as wide as they are written; the languages alike in all five once. */
const WRITTEN = [...new Map(LANGS.map((g) => {
  const w = Object.fromEntries(KINDS.map((k) => [k, labelWidth(`${TODAY[g].prayers[k]} ${k === 'dhuhr' ? '12:07' : '3:23'}`, 700, 13)])) as Record<string, number>
  return [JSON.stringify(w), { g, w }] as const
})).values()]
const dayOf = (i: number) => {
  const d = new Date(Date.UTC(2027, 0, 1 + i * 9))
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }
}
const SIZE = 13
const rect = (l: Label, w: number) => {
  const x0 = l.x - (l.anchor === 'start' ? 0 : l.anchor === 'end' ? w : w / 2)
  return { x0, x1: x0 + w, y0: l.y - SIZE * 0.78, y1: l.y + SIZE * 0.26 }
}
const LOOKS: [string, Box, (sky: string, kind: string) => number, readonly [number, number]][] = [
  ['mihrab', BOX, (sky, kind) => (kind === 'dim' ? 6 : sky === 'noon' ? 7 : 8), [BOX.x0 - 14, BOX.x1 + 14]],
  ['sky3', { x0: 30, x1: 400, hy: 536.5, ah: 126.5 }, (_, kind) => (kind === 'dim' ? 6 : 9.5), [10, 420]],
]

describe('the sun never stands on a prayer’s name', () => {
  for (const [look, box, radius, room] of LOOKS)
    it(`${look}: the whole day, the whole year, eight cities, the 32 languages`, () => {
      const bad: string[] = []
      let moved = 0
      let seen = 0
      let far = 0
      for (const [name, lat, lng, zone] of CITIES)
        for (let i = 0; i < 41; i += 7) {
          const t = dayTimes({ lat, lng } as never, dayOf(i) as never, { timeZone: zone } as never) as unknown as Times
          if (!(t.fajr instanceof Date) || Number.isNaN(t.fajr.getTime()) || Number.isNaN(t.isha.getTime())) continue
          for (let x = t.fajr.getTime() - 3_600_000; x <= t.isha.getTime(); x += 600_000) {
            const now = new Date(x)
            const sky = skyOf(t, now)
            const sun = sky === 'night' ? null : sunOf(t, now, box)
            if (!sun) continue
            const r = radius(sky, sun.kind)
            const before = labelsOf(t, uOf(t, now), nextOf(t, now), false, box)
            for (const { g, w } of WRITTEN) {
              seen++
              const after = clearOfSun(before, sun, r, (l) => w[l.k], SIZE, room)
              after.forEach((l, k) => {
                const b = rect(l, w[l.k])
                const gap = Math.hypot(Math.max(b.x0 - sun.x, 0, sun.x - b.x1), Math.max(b.y0 - sun.y, 0, sun.y - b.y1)) - r
                if (gap < SUN_CLEAR - 0.05) bad.push(`${name} ${now.toISOString()} ${g} ${l.k}: ${gap.toFixed(1)}`)
                const step = Math.hypot(l.x - before[k].x, l.y - before[k].y)
                if (step) moved++
                far = Math.max(far, step)
                // it goes with its own mark: the anchor and the order of the names stay
                expect(l.anchor).toBe(before[k].anchor)
              })
              // and no name it moved stands on another
              for (let a = 0; a < after.length; a++)
                for (let c = a + 1; c < after.length; c++) {
                  if (after[a] === before[a] && after[c] === before[c]) continue
                  const [p, q] = [rect(after[a], w[after[a].k]), rect(after[c], w[after[c].k])]
                  if (p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1) bad.push(`${name} ${now.toISOString()} ${g}: «${after[a].k}» on «${after[c].k}»`)
                }
            }
          }
        }
      expect(seen).toBeGreaterThan(50_000)
      expect(moved).toBeGreaterThan(1000)
      expect([...new Set(bad)].slice(0, 12), `${bad.length} in all`).toEqual([])
      // at the most half the line's height, the disc and the air beside it
      expect(far, 'a step, never a leap').toBeLessThanOrEqual((SIZE * 1.04) / 2 + (look === 'sky3' ? 9.5 : 8) + SUN_CLEAR)
      expect(LANGS.length).toBeGreaterThanOrEqual(32)
    }, 120_000)

  it('Riyadh at ten on 9 March 2027, as the shot had it: «الظهر» steps right of the sun, every other name stays', () => {
    const at = (hm: string) => new Date(`2027-03-09T${hm}:00+03:00`)
    const T: Times = { fajr: at('04:51'), sunrise: at('06:09'), dhuhr: at('12:04'), asr: at('15:27'), maghrib: at('17:59'), isha: at('19:29') }
    const now = at('10:00')
    const before = labelsOf(T, uOf(T, now), 'dhuhr', false)
    const after = clearOfSun(before, sunOf(T, now), 7, (l) => (l.k === 'dhuhr' ? 62 : 56))
    const dhuhr = after.find((l) => l.k === 'dhuhr')!
    expect(dhuhr.x + dhuhr.y).toBeGreaterThan(before[1].x + before[1].y)
    expect(after.filter((l) => l.k !== 'dhuhr')).toEqual(before.filter((l) => l.k !== 'dhuhr'))
  })

  it('the path goes down beside «المغرب» clear of its first letter, long hero and short, in the 32 languages', () => {
    for (const [, box] of LOOKS) for (const dip of [1, 0.3]) {
      const b = { ...box, dip }
      const at = (hm: string) => new Date(`2027-02-10T${hm}:00+03:00`)
      const T: Times = { fajr: at('05:11'), sunrise: at('06:31'), dhuhr: at('12:07'), asr: at('15:21'), maghrib: at('17:44'), isha: at('19:44') }
      const pts = pathOf(0.06, 0.95, b, 600).d.slice(1).split(' L').map((p) => p.split(' ').map(Number))
      for (const { g, w } of WRITTEN)
        for (const l of labelsOf(T, uOf(T, at('21:30')), 'fajr', true, b).filter((x) => x.k === 'maghrib')) {
          const r = rect(l, w[l.k])
          const air = Math.min(...pts.map(([x, y]) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.y0 - y, 0, y - r.y1))))
          expect(air, `${g} ${l.k} dip ${dip}`).toBeGreaterThan(2)
        }
    }
  })

  it('no sun, no move; and a name that nothing touches is the board’s own', () => {
    const at = (hm: string) => new Date(`2026-11-20T${hm}:00+03:00`)
    const T: Times = { fajr: at('04:51'), sunrise: at('06:11'), dhuhr: at('11:39'), asr: at('14:44'), maghrib: at('17:05'), isha: at('18:35') }
    const L = labelsOf(T, uOf(T, at('08:00')), 'dhuhr', false)
    expect(clearOfSun(L, null, 7, () => 60)).toBe(L)
    expect(clearOfSun(L, sunOf(T, at('08:00')), 7, () => 60)).toEqual(L)
  })
})
