// The texts of «المسلم الجديد» as our data has them (./texts/, written by scripts/new-muslim/build-texts.mjs from
// data/processed and checked byte for byte by worker/test/new-muslim-1.3.test.ts): base.json, the ayat and the
// hadiths' Arabic rows, read with the page; <code>.json, each ayah's human meaning and each hadith's HadeethEnc row in
// the reader's language (else its English), read when that language is the reader's.
import type { Meaning } from '../../../../shared/api'
import base from './texts/base.json'

export type Ayah = { sura: number; aya: number; sura_name: string; ref: string; url: string; text: string; text_en: string; muyassar: string }
export type HadithRow = { lang: string; text: string; grade: string; attribution: string; version: string; url: string }
export type LangTexts = { lang: string; ayat: Record<string, Meaning & { lang: string }>; hadith: Record<string, HadithRow> }

export const AYAT = base.ayat as Record<string, Ayah>
export const HADITH = base.hadith as Record<string, HadithRow & { id: string }>

const FILES = import.meta.glob<LangTexts>(['./texts/*.json', '!./texts/base.json'], { import: 'default' })
const memo = new Map<string, Promise<LangTexts | null>>()

/** The reader's language's file, or null (Arabic, or a language without one). */
export function loadLangTexts(lang: string): Promise<LangTexts | null> {
  if (lang === 'ar') return Promise.resolve(null)
  let p = memo.get(lang)
  if (!p) {
    const f = FILES[`./texts/${lang}.json`]
    p = f ? f().catch(() => null) : Promise.resolve(null)
    memo.set(lang, p)
  }
  return p
}

export const isAyah = (id: string) => id.startsWith('quran:')
export const hadithIdOf = (id: string) => (id.startsWith('hadith:') ? id.slice(7) : null)
