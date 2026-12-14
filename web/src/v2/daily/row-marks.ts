// The marks of the prayer times screen's rows (PrayerTimes.tsx), pure so the tests call them as the screen does.
//   - current: the row of the prayer whose time is current, today's (add-on 0072-add271 §2), not yesterday's Isha after
//     midnight: a gold edge and «الآن»;
//   - next: the next prayer's row, today's, in its lapis tint. On the classic screen the two marks are two separate tests
//     (add271: «the next keeps its lapis tint»), so from Dhuhr to Asr, Asr to Maghrib and Maghrib to Isha two rows are
//     marked. The premium design behind VITE_POLISH_TIMES (relay/w1/topics/times-premium.md B12 item 1, the
//     coordinator's spec for the flagged design) marks one row at a time: the tint only while no row is current.
import type { Five, prayerState } from './prayer-state'

type State = ReturnType<typeof prayerState> | null
const SIX = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const

export const isCurrentRowOf = (state: State, n: string) =>
  !!state && state.now.current === n && state.now.currentStart!.getTime() === state.today[n as Five].getTime()

export const isNextRowOf = (state: State, n: string, oneMark: boolean) =>
  !!state &&
  (!oneMark || !SIX.some((k) => isCurrentRowOf(state, k))) &&
  state.next.name === n &&
  state.next.at.getTime() === state.today[n as Five].getTime()

/** One mark at a time only in a build with the premium times (VITE_POLISH_TIMES=on); off, the classic two marks. */
export const ONE_MARK = import.meta.env.VITE_POLISH_TIMES === 'on'
