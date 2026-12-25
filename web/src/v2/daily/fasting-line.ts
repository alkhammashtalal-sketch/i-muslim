// The words of a fasting day (add-on 0072-add156 §2): its status («يُستحب صيامه», «لا يُصام», «يُكره إفراده…») and the
// «غدًا» line of the date card and the evening reminder: «غدًا الاثنين: يُستحب صيامه», «غدًا عيد الفطر: لا يُصام». The day
// is named by its most particular reason (fasting-model.ts). Pure: shared by the app and the reminders' planner.
import type { Lang } from '../../../../shared/api'
import type { FastDay } from './fasting-model'
import { FAST, type FastNameKey, type FastStatusKey } from './strings-fasting'

const fill = (s: string, vars: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? `{${k}}`)
const NOT_NAMES = ['eid_fitr', 'eid_adha', 'tashreeq', 'doubt'] as const

/** The name the line gives the day, or null for a day with nothing to say. */
export function nameOf(d: FastDay, weekday: number): FastNameKey | null {
  if (d.ramadan) return d.ramadan === 'first' ? 'ramadanFirst' : 'ramadanLast'
  if (d.kind === 'single') return 'fri'
  if (d.kind === 'not') {
    const n = NOT_NAMES.find((r) => d.reasons.includes(r))
    return n ?? (d.beforeRamadan === 1 ? 'before1' : 'before2')
  }
  if (d.kind === 'recommended') {
    const r = d.reasons[0]
    if (r === 'mon_thu') return weekday === 1 ? 'mon' : 'thu'
    return r as FastNameKey
  }
  // no mark: an Arafah nobody has vouched for, or a thirtieth of Sha'ban, by its name and the sighting line alone
  // (fasting-model.ts)
  return (d.reasons[0] as FastNameKey | undefined) ?? null
}

/** The status's words, or null (no mark; Ramadan's edges say the sighting line instead). The day or two before Ramadan and the
 *  thirtieth of Sha'ban, once Ramadan is announced, have one ruling and one sentence (HadeethEnc 4508; the coordinator, 25 December). */
export function statusOf(d: FastDay): FastStatusKey | null {
  if (d.kind === 'recommended') return d.reasons[0] === 'six_shawwal' ? 'recSix' : d.reasons[0] === 'muharram' || d.reasons[0] === 'shaban' ? 'recMore' : 'rec'
  if (d.kind === 'not') return d.reasons.every((r) => r === 'before_ramadan' || r === 'doubt') ? 'notHabit' : 'not'
  if (d.kind === 'single') return 'single'
  return null
}

/** A line's first letter in capitals where the script has them (the sighting line standing alone). */
export const capital = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1)

/** «غدًا الاثنين: يُستحب صيامه», and the sighting line under it when the day hangs on the moon's sighting (the Eids, the
 *  days before Ramadan); on Ramadan's first and last day the sighting line is the status itself. Null: nothing to say. */
export function tomorrowLine(d: FastDay | null, weekday: number, lang: Lang): { text: string; sighting?: string } | null {
  if (!d) return null
  const s = FAST[lang] ?? FAST.ar
  const name = nameOf(d, weekday)
  if (!name) return null
  const st = statusOf(d)
  const text = fill(s.tomorrow, { day: s.names[name], status: st ? s.status[st] : s.sighting })
  return st && d.sighting ? { text, sighting: capital(s.sighting) } : { text }
}
