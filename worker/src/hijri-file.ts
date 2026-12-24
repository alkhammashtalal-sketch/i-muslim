// The Hijri file as the server sends it (web/public/config/hijri.json; web/src/occasions/engine.ts): the deployed bytes,
// but an Eid's `on: true` only from its announcement's hour by the server's own clock, 19:00 in Riyadh on the day before its
// `date`. A phone whose clock runs ahead, a file deployed a day early, or a date typed before the Supreme Court has spoken,
// tells nobody «عيد» while a day of fasting may be due (the second review of 24 December). Turning one off, the offset and
// the rest are never held back. Pure: the clock is given (worker/test/eid-gate-1224.test.ts).

/** Nineteen o'clock in Riyadh (UTC+3, no summer time), in milliseconds of the UTC day: sixteen. */
export const ANNOUNCED_AT_MS = 16 * 3_600_000
const DAY_MS = 86_400_000
const EIDS = ['eidFitr', 'eidAdha'] as const

/** The first moment the server says `on: true` for an Eid of this civil day; null where it is no real day. */
export function announcedFrom(date: unknown): number | null {
  const m = typeof date === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(date) : null
  if (!m) return null
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return new Date(t).toISOString().slice(0, 10) === date ? t - DAY_MS + ANNOUNCED_AT_MS : null
}

/** The file's text at `now` (ms, the server's clock): the same text when nothing is to be held back. */
export function hijriFileAt(text: string, now: number): string {
  let file: { occasions?: Record<string, { on?: unknown; date?: unknown } | null | undefined> }
  try {
    file = JSON.parse(text)
  } catch {
    return text
  }
  let held = false
  for (const key of EIDS) {
    const e = file?.occasions?.[key]
    if (!e || typeof e !== 'object' || e.on !== true) continue
    const from = announcedFrom(e.date)
    if (from !== null && now >= from) continue
    e.on = false
    held = true
  }
  return held ? JSON.stringify(file) : text
}
