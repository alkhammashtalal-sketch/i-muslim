import { useEffect, useState } from 'react'
import { getAyah } from '../../quran/api'
import { firstWords } from './meta'
import { setOpening, useReading } from './store'

/** «محفوظاتي» writes anew the opening words that this device kept cut after four words (store.ts), one ayah after another,
 *  from the ayah itself. With no connection a row keeps its sura and its number, and asks again when the page next opens. */
export function useOpenings(): void {
  const { bookmarks, notes } = useReading()
  const [failed, setFailed] = useState<readonly string[]>([])
  const next = [...bookmarks, ...notes].map((x) => (x.first ? '' : `${x.sura}:${x.aya}`)).find((k) => k && !failed.includes(k))
  useEffect(() => {
    if (!next) return
    let alive = true
    const [sura, aya] = next.split(':').map(Number)
    const miss = () => alive && setFailed((f) => [...f, next])
    getAyah(sura, aya).then((p) => (p?.text ? alive && setOpening(sura, aya, firstWords(p.text)) : miss()), miss)
    return () => {
      alive = false
    }
  }, [next])
}
