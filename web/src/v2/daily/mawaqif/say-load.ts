// The files of the two lines under a dhikr (say-model.ts, add-ons 0072-add264 and 0072-add266): the reader's Hisn
// al-Muslim meanings and readings, HadeethEnc's titles, the English ones for the fallback, and the rule's readings in
// the reader's script. Each language (and each script) is its own chunk, read when it is the reader's (as hisn.tsx and
// data/mawaqif-grades): the main bundle carries none.
import { useEffect, useState } from 'react'
import { useI18n } from '../../../i18n'
import { loadHisn } from '../adhkar/hisn'
import type { HisnFile } from '../adhkar/hisn-model'
import { AUTO_SAY, SCRIPT_OF, type AutoFile, type BooksFile, type HdeFile, type PronFile, type SayFiles } from './say-model'

const PRON = import.meta.glob<PronFile>('../../../../../data/hisn-pron/*.json', { import: 'default' })
const HDE = import.meta.glob<HdeFile>('../../../../../data/hadeethenc-dhikr/*.json', { import: 'default' })
// add-on 0072-add269: second editions of Hisn al-Muslim in a language (the same shape as data/hisn-meanings)
const HISN2 = import.meta.glob<HisnFile>('../../../../../data/hisn-meanings-2/*.json', { import: 'default' })
// Talal, 1 Dec 2026 10:33: Hisn al-Muslim from its author's own site, binwahaf.com (the same shape)
const HISNBW = import.meta.glob<HisnFile>('../../../../../data/hisn-meanings-bw/*.json', { import: 'default' })
// add-on 0072-add269: other IslamHouse books of adhkar per language
const BOOKS = import.meta.glob<BooksFile>('../../../../../data/dhikr-books/*.json', { import: 'default' })
const AUTO = import.meta.glob<AutoFile>('../../../../../data/dhikr-say-auto/[A-Z]*.json', { import: 'default' })

/** One chunk of a glob, once (null: none for that name, or it could not be read: the next opening tries again). */
function once<T>(glob: Record<string, () => Promise<T>>, dir: string) {
  const memo = new Map<string, Promise<T | null>>()
  return (name: string): Promise<T | null> => {
    let p = memo.get(name)
    if (!p) {
      const f = glob[`../../../../../data/${dir}/${name}.json`]
      p = f ? f().catch(() => (memo.delete(name), null)) : Promise.resolve(null)
      memo.set(name, p)
    }
    return p
  }
}
const loadPron = once(PRON, 'hisn-pron')
const loadHisn2 = once(HISN2, 'hisn-meanings-2')
const loadHisnBw = once(HISNBW, 'hisn-meanings-bw')
const loadBooks = once(BOOKS, 'dhikr-books')
const loadHde = once(HDE, 'hadeethenc-dhikr')
const loadAuto = once(AUTO, 'dhikr-say-auto')

/** The files for `lang` (a content language): none read in Arabic. */
export async function loadSayFiles(lang: string, auto = AUTO_SAY): Promise<SayFiles> {
  if (lang === 'ar') return { lang, hisn: null, hisn2: null, hisnBw: null, hisnEn: null, pron: null, pronEn: null, hde: null, hdeEn: null, books: null, auto: null }
  const script = SCRIPT_OF[lang] ?? 'Latn'
  const [hisn, hisn2, hisnBw, hisnEn, pron, pronEn, hde, hdeEn, books, a] = await Promise.all([
    loadHisn(lang),
    loadHisn2(lang),
    loadHisnBw(lang),
    loadHisn('en'),
    loadPron(lang),
    loadPron('en'),
    loadHde(lang),
    loadHde('en'),
    loadBooks(lang),
    auto && script !== 'Arab' ? loadAuto(script) : null,
  ])
  return { lang, hisn, hisn2, hisnBw, hisnEn, pron, pronEn, hde, hdeEn, books, auto: a }
}

const READY = new Map<string, SayFiles>()

/** The reader's content language's files, once read (the Arabic shows at once; the lines join it). */
export function useSayFiles(): SayFiles | null {
  const { content } = useI18n()
  const [got, setGot] = useState<SayFiles | null>(() => READY.get(content) ?? null)
  useEffect(() => {
    let alive = true
    if (READY.has(content)) setGot(READY.get(content)!)
    else
      void loadSayFiles(content).then((f) => {
        READY.set(content, f)
        if (alive) setGot(f)
      })
    return () => {
      alive = false
    }
  }, [content])
  return got?.lang === content ? got : null
}
