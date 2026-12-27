// The occasions' look ahead, for what shows it with the app closed: the widgets and the watch (Talal, 27 December 2026 15:30: «وطبعا
// هذا الشيء يكون ماشي على كل حاجة احنا مسوينها، الوجت وغيره»). The same engine that dresses the pages, asked at every Fajr and
// Maghrib of the days ahead, where alone it changes: no second reckoning, so a widget and the page never disagree. Ramadan from
// the Maghrib of its first night (on a night nobody has spoken for yet, from its Fajr), an Eid from its Fajr to its Maghrib and
// by the server's announcement alone. No clock and no storage here. Tested in worker/test/occasion-everywhere-1227.test.ts.
import { ymdIn } from '../daily/prayer'
import { addDays } from '../native/add-days'
import { activeKeys, occasionsAt, type OccasionContext } from './engine'

export type SeasonKind = 'ramadan' | 'eidFitr' | 'eidAdha'
export type SeasonWindow = { kind: SeasonKind; from: number; to: number }

/** The windows of the look from `c.now` for `days` days, in order, none empty and no two of a kind that touch. With no place there is
 *  no Fajr and no Maghrib: none. */
export function seasonWindows(c: OccasionContext, days: number): SeasonWindow[] {
  if (!c.times) return []
  const today = ymdIn(c.now, c.timeZone)
  const edges: number[] = []
  // (from the day before: the window up now has begun; one more after: the last ends at its own edge)
  for (let k = -1; k <= days; k++) {
    const t = c.times(addDays(today, k))
    if (t && Number.isFinite(t.fajr) && Number.isFinite(t.maghrib)) edges.push(t.fajr, t.maghrib)
  }
  edges.sort((a, b) => a - b)
  const out: SeasonWindow[] = []
  for (let i = 0; i + 1 < edges.length; i++) {
    const [from, to] = [edges[i], edges[i + 1]]
    if (to <= from) continue
    const keys = activeKeys(occasionsAt({ ...c, now: new Date(from) }))
    const kind: SeasonKind | null = keys.includes('eidFitr') ? 'eidFitr' : keys.includes('eidAdha') ? 'eidAdha' : keys.includes('ramadan') ? 'ramadan' : null
    if (!kind) continue
    const last = out[out.length - 1]
    if (last && last.kind === kind && last.to === from) last.to = to
    else out.push({ kind, from, to })
  }
  return out.filter((w) => w.to > c.now.getTime())
}
