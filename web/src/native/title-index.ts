// The iPhone's own search (Spotlight; QUEUE 24 December 11:43 item 3, Talal «موافق» 11:36): «الكهف», «أذكار النوم»,
// «القبلة» from the phone's screen open their place, the app closed. Titles alone go to the system: the suras' names, the
// adhkar's situations and the app's pages, never the text of an ayah or a hadith, and nothing the person did or saved.
//   - The words are the app's own (their tables below), in the language of the interface, with the Arabic and English
//     ones to search by; a sura's name in Latin letters is a word to search by only (sura-latin.ts).
//   - Each item is the app's own link (NativeDevice.tsx widgetPath), as a widget's.
//   - web/ios/App/App/TitleIndexPlugin.swift keeps the mark beside the index, so the same list is not written again.
// iOS only; read a while after start (NativeDevice.tsx), as its own chunk.
import { registerPlugin } from '@capacitor/core'
import type { Lang, SuraSummary } from '../../../shared/api'
import mawaqifData from '../../../data/mawaqif.json'
import { STRINGS } from '../i18n'
import { localizeData } from '../i18n/pack-core'
import { LESSONS } from '../lessons/registry' // the entry's own; their meta.ts named here made a file of its own that every home page loaded
import { getSuras } from '../quran/api'
import { fmt, foldArabic, numFmt } from '../quran/format'
import { MAWAQIF } from '../v2/daily/mawaqif/strings-mawaqif'
import { RAMADAN } from '../v2/daily/ramadan/strings-ramadan'
import { SHORTCUTS } from '../v2/daily/shortcuts/strings-shortcuts'
import { TODAY } from '../v2/daily/strings-today'
import { VIRTUE_TEXT } from '../v2/daily/adhkar/strings-virtue'
import { ASK_LINK } from './quick-actions'
import { latinWords } from './sura-latin'

export type TitleItem = { url: string; title: string; keywords: string[] }
type Plugin = { update(o: { mark: string; items: TitleItem[] }): Promise<{ written: boolean }> }
const TitleIndex = registerPlugin<Plugin>('TitleIndex')

const DOT = ' • '
const TIMES = ['morning', 'evening', 'night'] as const
/** Each word as written, and folded with its «ال» and without: «القبلة», «القبله», «قبله». */
const words = (...w: string[]) =>
  [...new Set(w.map((x) => x.trim()).flatMap((x) => [x, foldArabic(x), ...(/^[اأإآٱ]ل/.test(x) ? [`ال${foldArabic(x)}`] : [])]))].filter(Boolean)
const link = (path: string) => `imuslim://${path}`
/** A name without the marks of where its words may be divided on the home's circles (U+00AD, U+200B): typed whole, it is found. */
const whole = (s: string) => s.replace(/[\u00AD\u200B]/g, '')

/** The app's pages, by the names their own buttons and heads carry. */
export function pageItems(lang: Lang): TitleItem[] {
  const pages: [string, (l: Lang) => string][] = [
    [link('quran'), (l) => SHORTCUTS[l].quran],
    [link('books'), (l) => STRINGS[l].navLibrary],
    [ASK_LINK, (l) => SHORTCUTS[l].ask],
    [link('today/lesson/prayer'), (l) => LESSONS.prayer.title[l]],
    [link('today/lesson/wudu'), (l) => LESSONS.wudu.title[l]],
    [link('today/lesson/hajj'), (l) => LESSONS.hajj.title[l]],
    [link('today/ramadan'), (l) => RAMADAN[l].title],
    ...(Object.keys(TODAY.en.tools) as (keyof typeof TODAY.en.tools)[]).map((k): [string, (l: Lang) => string] => [link(`today/${k}`), (l) => TODAY[l].tools[k]]),
  ]
  return pages.map(([url, name]) => ({
    url,
    title: whole(name(lang)),
    // «أذكار الصباح», «أذكار المساء», «أذكار الليل» find the adhkar's page, which opens on the list of the time
    keywords: words(name('ar'), name('en'), ...(url === link('today/adhkar') ? TIMES.flatMap((k) => (['ar', 'en', lang] as Lang[]).map((l) => `${MAWAQIF[l].title} ${VIRTUE_TEXT[l].timeName[k]}`)) : [])),
  }))
}

/** The adhkar's situations: «أذكار • النوم». */
export function adhkarItems(lang: Lang): TitleItem[] {
  const situations = (localizeData('data/mawaqif.json', mawaqifData) as unknown as { situations: { id: string; name: Record<Lang, string> }[] }).situations
  const item = (url: string, name: (l: Lang) => string): TitleItem => ({
    url,
    title: whole(`${MAWAQIF[lang].title}${DOT}${name(lang)}`),
    keywords: words(`${MAWAQIF.ar.title} ${name('ar')}`, `${name('en')} ${MAWAQIF.en.title}`),
  })
  return situations.map((s) => item(link(`mawaqif/${s.id}`), (l) => s.name[l]))
}

/** The suras: «سورة الكهف» in Arabic and Urdu, «Surah 18 • الكهف» elsewhere, as the reader names them. */
export function suraItems(lang: Lang, suras: SuraSummary[]): TitleItem[] {
  const num = numFmt(lang)
  const named = lang === 'ar' || lang === 'ur'
  return suras.map((s) => ({
    url: link(`quran/${s.n}`),
    title: named ? fmt(STRINGS[lang].suraNum, { n: s.name }) : `${fmt(STRINGS[lang].suraNum, { n: num(s.n) })}${DOT}\u2068${s.name}\u2069`,
    keywords: words(s.name, `سورة ${s.name}`, `Surah ${s.n}`, ...latinWords(s.n)),
  }))
}

/** A short mark of the list: the language and a sum of every word in it, so a changed name is written again. */
export function markOf(lang: Lang, items: TitleItem[]): string {
  let h = 0x811c9dc5
  for (const ch of JSON.stringify(items)) h = Math.imul(h ^ ch.codePointAt(0)!, 0x01000193) >>> 0
  return `${lang}|${items.length}|${h.toString(16)}`
}

/** Hands the titles to the phone's search, once for each list. */
export async function indexTitles(lang: Lang): Promise<boolean> {
  const suras = await getSuras().catch(() => [])
  // the suras not readable now: the next start writes the whole list
  if (suras.length !== 114) return false
  const items = [...suraItems(lang, suras), ...adhkarItems(lang), ...pageItems(lang)]
  try {
    return (await TitleIndex.update({ mark: markOf(lang, items), items })).written
  } catch {
    return false // an older build without the plugin
  }
}
