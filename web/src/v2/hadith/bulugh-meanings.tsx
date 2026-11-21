// The hadith's translation from Bulugh al-Maram on IslamHouse (add-ons 0072-add232 §1, 0072-add234 §2.2): the same wiring
// as Riyad al-Salihin (./riyad-meanings.tsx), from data/processed/bulugh-meanings/<code>.json (outside git;
// scripts/ingest/islamhouse-bulugh-build.py), matched by number and Arabic text, verbatim, credited and linked.
import { useEffect, useState } from 'react'
import { useI18n } from '../../i18n'
import type { RiyadFile } from './riyad-meanings-model'

const FILES = import.meta.glob<RiyadFile>('../../../../data/processed/bulugh-meanings/*.json', { import: 'default' })

/** The reader's content language's Bulugh al-Maram, once read (null: Arabic, or no book matched in the language). */
export function useBulughMeanings(): RiyadFile | null {
  const { content } = useI18n()
  const [got, setGot] = useState<{ lang: string; file: RiyadFile | null } | null>(null)
  useEffect(() => {
    let alive = true
    const f = content === 'ar' ? undefined : FILES[`../../../../data/processed/bulugh-meanings/${content}.json`]
    if (!f) setGot({ lang: content, file: null })
    else
      f().then(
        (file) => alive && setGot({ lang: content, file }),
        () => alive && setGot({ lang: content, file: null }),
      )
    return () => {
      alive = false
    }
  }, [content])
  return got?.lang === content ? got.file : null
}
