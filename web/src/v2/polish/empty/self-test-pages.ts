// «اختر سورًا أحفظها» (B9 item 3): the Medina mushaf's pages a surah stands on, from its first ayah's page to its last's
// (reading/meta.ts, the same table the review cards and the self-test read). Pure, tested in
// worker/test/empty-premium-140.test.ts.
import { pageOf, SURA_AYAT } from '../../reading/meta'

export function suraPages(sura: number): number[] {
  if (!(sura >= 1 && sura <= 114)) return []
  const out: number[] = []
  for (let p = pageOf(sura, 1); p <= pageOf(sura, SURA_AYAT[sura]); p++) out.push(p)
  return out
}
