// The hadiths of «يومك وحفظك», as our data has them (./wird-hadiths.json and ./forty.json, written by
// scripts/wird/build-hadiths.mjs from data/processed/hadith.jsonl; worker/test/wird-0072.test.ts checks every field
// byte for byte against the rows). Shown: the Arabic always, with its grade and attribution as written and the
// al-Bukhari and Muslim numbers of its references; beside it, HadeethEnc's own translation in the reader's language
// when it has one, else its English (CLAUDE.md §4), else a line saying that the Arabic is shown.
//
// Two hadiths only on the plan's screens (add-on 0072-add154 §٣): «تعاهدوا» once when the plan is set, and «أدومها
// وإن قل» on the five-minute session. What waits for the coordinator's file (add-on 0072-add163 §٢.1: the two
// khatma hadiths, al-Bukhari's number for «تعاهدوا», the rest of the Forty, hadith 41 and Ibn Rajab's words) has its
// slot in ./pending.ts, with no text: when the file comes, its text goes into the data and these screens show it.
import data from './wird-hadiths.json'

import type { Tr } from './state-sources'
export { trFor, type Tr } from './state-sources'
export type Quote = { id: string; text: string; grade: string; attribution: string; bukhari: number | null; muslim: number | null; tr: Record<string, Tr>; cut?: string }
export type FortyItem = { id: string; part: 'agreed' | 'others'; title: string; text: string; grade: string; attribution: string; bukhari: number | null; muslim: number | null; tr: Record<string, Tr> }

export const TAAHADU = data.taahadu as Quote
export const ADWAMUHA = data.adwamuha as Quote
export const FORTY_IDS = data.fortyIds as string[]
export const DATA_VERSION = data.version as string

/** The Forty, read when their screen opens. */
export const loadForty = () => import('./forty.json').then((m) => (m.default as { forty: FortyItem[] }).forty)
