// The memorisation's review cards by juz (add-on 0072-add163 §٢.8): the keys, and the pages due, read without the
// scheduler (the home page's «وِردي اليوم» reads them; ./hifz-store.ts writes them).
import { deviceStorage } from '../../storage/device'
import { juzOf, PAGES } from '../../v2/reading/meta'

/** The cards, one key per juz, so that each stays far under iCloud's 64 KB a value (add-on 0072-add163 §٢.8, «بطاقات
 *  المراجعة مقسومة بالجزء»; storage/cloud.ts). A page's juz is the juz of its first ayah. */
export const JUZ_KEYS = [
  'imuslim.hifz.j01.v1', 'imuslim.hifz.j02.v1', 'imuslim.hifz.j03.v1', 'imuslim.hifz.j04.v1', 'imuslim.hifz.j05.v1',
  'imuslim.hifz.j06.v1', 'imuslim.hifz.j07.v1', 'imuslim.hifz.j08.v1', 'imuslim.hifz.j09.v1', 'imuslim.hifz.j10.v1',
  'imuslim.hifz.j11.v1', 'imuslim.hifz.j12.v1', 'imuslim.hifz.j13.v1', 'imuslim.hifz.j14.v1', 'imuslim.hifz.j15.v1',
  'imuslim.hifz.j16.v1', 'imuslim.hifz.j17.v1', 'imuslim.hifz.j18.v1', 'imuslim.hifz.j19.v1', 'imuslim.hifz.j20.v1',
  'imuslim.hifz.j21.v1', 'imuslim.hifz.j22.v1', 'imuslim.hifz.j23.v1', 'imuslim.hifz.j24.v1', 'imuslim.hifz.j25.v1',
  'imuslim.hifz.j26.v1', 'imuslim.hifz.j27.v1', 'imuslim.hifz.j28.v1', 'imuslim.hifz.j29.v1', 'imuslim.hifz.j30.v1',
] as const
export const pageJuz = (page: number) => juzOf(...(PAGES[Math.max(0, Math.min(603, page - 1))] as [number, number]))

/** The pages due by `now` (oldest first), from the stored cards. */
export function duePages(now = new Date(), storage: Pick<Storage, 'getItem'> = deviceStorage): number[] {
  const out: { page: number; due: number }[] = []
  // before the first write of 1.3 the cards are still in the one key of 1.2 (hifz-store.ts moves them)
  const keys = JUZ_KEYS.some((k) => storage.getItem(k) !== null) ? JUZ_KEYS : (['imuslim.hifz.v1'] as const)
  for (const k of keys) {
    try {
      const j = JSON.parse(storage.getItem(k) ?? 'null') as { cards?: Record<string, { due?: string }> } | null
      for (const [p, c] of Object.entries(j?.cards ?? {})) {
        const due = Date.parse(c?.due ?? '')
        if (Number.isFinite(due) && due <= now.getTime()) out.push({ page: Number(p), due })
      }
    } catch {
      // unreadable: none from this juz
    }
  }
  return out.sort((a, b) => a.due - b.due).map((x) => x.page)
}
