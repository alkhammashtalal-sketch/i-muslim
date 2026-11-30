// The files of the two lines under a dhikr (say-model.ts, add-on 0072-add264): the reader's Hisn al-Muslim meanings and
// readings, the English edition's for the fallback, and the rule's readings only when AUTO_SAY is on. Each language is
// its own chunk, read when it is the reader's (as hisn.tsx and data/mawaqif-grades): the main bundle carries none.
import { useEffect, useState } from 'react'
import { useI18n } from '../../../i18n'
import { loadHisn } from '../adhkar/hisn'
import { AUTO_SAY, type AutoFile, type PronFile, type SayFiles } from './say-model'

const PRON = import.meta.glob<PronFile>('../../../../../data/hisn-pron/*.json', { import: 'default' })
const pronOf = (lang: string) => PRON[`../../../../../data/hisn-pron/${lang}.json`]

const PRONS = new Map<string, Promise<PronFile | null>>()
function loadPron(lang: string): Promise<PronFile | null> {
  let p = PRONS.get(lang)
  if (!p) {
    const f = lang === 'ar' ? undefined : pronOf(lang)
    p = f ? f().catch(() => (PRONS.delete(lang), null)) : Promise.resolve(null)
    PRONS.set(lang, p)
  }
  return p
}

let AUTO: Promise<AutoFile | null> | null = null
const loadAuto = (): Promise<AutoFile | null> =>
  (AUTO ??= import('../../../../../data/mawaqif-say-auto.json').then((m) => m.default as unknown as AutoFile).catch(() => ((AUTO = null), null)))

/** The files for `lang` (a content language): none read in Arabic. */
export async function loadSayFiles(lang: string, auto = AUTO_SAY): Promise<SayFiles> {
  if (lang === 'ar') return { lang, hisn: null, hisnEn: null, pron: null, pronEn: null, auto: null }
  const [hisn, hisnEn, pron, pronEn, a] = await Promise.all([loadHisn(lang), loadHisn('en'), loadPron(lang), loadPron('en'), auto ? loadAuto() : null])
  return { lang, hisn, hisnEn, pron, pronEn, auto: a }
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
