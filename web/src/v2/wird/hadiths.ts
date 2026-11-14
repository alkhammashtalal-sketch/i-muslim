// The hadiths of «يومك وحفظك», as our data has them (./wird-hadiths.json and ./forty.json, written by
// scripts/wird/build-hadiths.mjs from data/processed/hadith.jsonl; worker/test/wird-0072.test.ts checks every field
// byte for byte against the rows). Shown: the Arabic always, with its grade and attribution as written and the
// al-Bukhari and Muslim numbers of its references; beside it, HadeethEnc's own translation in the reader's language
// when it has one, else its English (CLAUDE.md §4), else a line saying that the Arabic is shown.
//
// Two hadiths only on the plan's screens (add-on 0072-add154 §٣): «تعاهدوا» once when the plan is set, and «أدومها
// وإن قل» on the five-minute session. The Forty: HadeethEnc's where it has the hadith, else IslamHouse.com's edition
// (add-on 0072-add165 §١), each with its number in the Forty. The khatma's hadiths, al-Bukhari's number for «تعاهدوا»
// and Ibn Rajab's words are in ./pending.ts.
import data from './wird-hadiths.json'

import type { Tr } from './state-sources'
export { trFor, type Tr } from './state-sources'
export type Quote = { id: string; text: string; grade: string; attribution: string; bukhari: number | null; muslim: number | null; tr: Record<string, Tr>; cut?: string }
/** The edition a hadith of the Forty was taken from when HadeethEnc does not have it (IslamHouse.com, item 5271): its
 *  page, the Word file's name, IslamHouse's update time of it and its SHA-256. */
export type FortySource = { name: string; url: string; file: string | null; updated: string | null; sha256: string | null }
/** A hadith of the Forty: `n` its number in the Forty. From IslamHouse (`source`): no grade of the edition's own
 *  (`grade` empty), its takhrij line as written in `attribution`, no translation. */
export type FortyItem = { id: string; n: number; part: 'agreed' | 'others'; title: string; text: string; grade: string; attribution: string; bukhari: number | null; muslim: number | null; tr: Record<string, Tr>; source?: FortySource }

export const TAAHADU = data.taahadu as Quote
export const ADWAMUHA = data.adwamuha as Quote
export const FORTY_IDS = data.fortyIds as string[]
export const DATA_VERSION = data.version as string

/** The Forty, read when their screen opens. */
export const loadForty = () => import('./forty.json').then((m) => (m.default as { forty: FortyItem[] }).forty)
