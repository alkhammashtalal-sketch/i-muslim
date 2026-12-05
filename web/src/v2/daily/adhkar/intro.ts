// Our line over a dhikr of the lists (0049 د: «تقول في الصباح ثلاث مرات:»), one function for the adhkar page and the
// iPhone's adhkar widget (add-on 0072-add279 §5: the same words in every place). Interface words only: the dhikr is
// the hadith's own.
import type { ToolStrings } from '../strings-tools'
import { fill } from '../format'
import type { AdhkarItem, AdhkarPart } from './adhkar-model'

export function introOf(h: Pick<AdhkarItem, 'quran' | 'read' | 'count'>, part: AdhkarPart, s: ToolStrings, num: (n: number) => string): string {
  const n = h.count?.n
  const times = n ? (s.times[n] ?? fill(s.times.n, { n: num(n) })) : ''
  if (h.quran) {
    if (h.read === 'night') return s.readNight
    if (h.read === 'sleep') return s.readSleep
    if (part === 'night') return s.readNight
    return n ? fill(s.readInTimes[part], { times }) : s.readIn[part]
  }
  // «أذكار الليل» holds recitations alone today (data/adhkar-split.json); a saying there would take the list's name.
  if (part === 'night') return s.nightAdhkar
  return n ? fill(s.sayInTimes[part], { times }) : s.sayIn[part]
}
