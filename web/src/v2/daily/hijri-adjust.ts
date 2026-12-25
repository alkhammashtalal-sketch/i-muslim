// «ضبط التاريخ الهجري» (Ramadan 1.4.0; relay/w1/0072-review-queue/r140/spec.md §5): the one model behind the
// calendar's sheet and the Settings row that opens the same sheet (both drawn by HijriAdjust.tsx; Q8 settled: ±2 by
// one day, Talal 12 Dec 18:00 on recs-1212 no. 13). One store, `muslim.hijri.offset.v1`
// (store.ts loadHijriOffset/saveHijriOffset), never a second copy: saving it tells the widgets and the alerts
// («muslim:hijri», NativeDevice.tsx), so the suhoor's days (suhoor.ts) and the Ramadan page move with it.
// Pure: worker/test/hijri-adjust-148.test.ts.
import { hijriText, totalOffset } from '../../daily/hijri'
import type { Eids } from '../../occasions/eid-rule'

/** The person's offset goes from −HIJRI_RANGE to +HIJRI_RANGE by one day (Q8: ±2, Talal approved recs-1212 no. 13 on 12 Dec 18:00;
 *  one line to change). */
export const HIJRI_RANGE = 2

export type OffsetChoice = { key: 'minus' | 'reset' | 'plus'; value: number; disabled: boolean; pressed?: boolean }

/** The sheet's three choices from the person's offset now: a day before, none, a day after; out of range disabled. */
export function offsetChoices(user: number): OffsetChoice[] {
  const ok = (v: number) => v >= -HIJRI_RANGE && v <= HIJRI_RANGE
  return [
    { key: 'minus', value: user - 1, disabled: !ok(user - 1) },
    { key: 'reset', value: 0, disabled: false, pressed: user === 0 },
    { key: 'plus', value: user + 1, disabled: !ok(user + 1) },
  ]
}

/** What the adjustment applies to, by where the person is: in the Kingdom the suhoor alarm's Ramadan is by its calendar, whatever they
 *  set here (native/suhoor.ts ramadanFast); elsewhere it follows, and nothing is said to them of the Kingdom. */
export const appliesTo = (eids: Eids): 'appliesHere' | 'appliesTo' => (eids.kingdom === undefined ? 'appliesTo' : 'appliesHere')

export type HijriRow = { user: number; global: number; total: number; todayAfter: string | null }

/** What the Settings row shows: today's Hijri date after both offsets, and the two offsets (the server's after the
 *  Supreme Court's announcement, read-only). */
export function hijriRow(now: Date, user: number, global: number, lang: string): HijriRow {
  const total = totalOffset(user, global)
  return { user, global, total, todayAfter: hijriText(now, lang, total) }
}
