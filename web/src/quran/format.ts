import { digitsIn, numberLocale, numberingSystem } from '../i18n'
import { countSepOf } from '../i18n/digits'
import type { Lang } from '../../../shared/api'

/** Fill {name} placeholders. */
export const fmt = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`))

export const numFmt = (lang: Lang) => {
  const nf = new Intl.NumberFormat(numberLocale(lang), { useGrouping: false })
  return (n: number) => nf.format(n)
}

// Ayah markers inside the Arabic text always use Eastern Arabic digits, as in the Mushaf.
const arab = new Intl.NumberFormat('ar-u-nu-arab', { useGrouping: false })
export const arabicDigits = (n: number) => arab.format(n)

/** Search-only folding of an Arabic name: drop harakat/tatweel, unify alef, ya, ta marbuta. */
export const foldArabic = (s: string) =>
  s
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
    .replace(/[آأإٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/^ال/, '')
    .trim()

/** References are composed by us (e.g. "البقرة: 255"): in the Arabic UI show Eastern Arabic digits (DECISIONS 14), and
 *  in the other interface written in the Arabic script, Urdu, its own (۲۵۵, add-on 0072-add152 §1). In a Latin, Bengali
 *  or Devanagari interface the Arabic reference keeps its digits, as quoted. Display only. */
export const displayRef = (ref: string, lang: Lang) => (/^arab/.test(numberingSystem(lang)) ? digitsIn(ref, lang) : ref)

/** 'ar' for a block of Arabic letters with no Latin in it (an ayah or a hadith quoted inside an English tafsir), so a
 *  screen reader reads it in an Arabic voice (B8 of 1.3); nothing for any other text. */
export const arabicBlockLang = (text: string) => (/[\u0621-\u064A]/.test(text) && !/[A-Za-z]/.test(text) ? 'ar' : undefined)
/** An ayah's reference of its sura's name and its number, each as the page writes it: «البقرة: ٢٥٥» in Arabic wherever it is, as the
 *  title of the ayah's panel and the stored sources have it (the council of 25 December 2026); elsewhere the two parted as every
 *  line parts its numbers. */
export const suraAya = (name: string, aya: string, lang: Lang) => (lang === 'ar' ? `${name}: ${aya}` : `${name}${countSepOf(lang)}${aya}`)
/** «سورة البقرة» from a reference such as "البقرة: 255", for the cartouche on an ayah frame (Arabic in every language). */
export const suraTitle = (ref: string) => `سورة ${ref.split(':')[0].trim()}`
/** The ayah number of an id such as quran:2:255. */
export const ayahOf = (id: string) => Number(id.split(':')[2])
