// The English and Arabic names of the languages a reader can choose (shared/world-names.json, written with the list by
// scripts/anylang/world-langs-build.mjs): imported by the Worker (the prompts name the language in English) and by the
// tests; the app loads the JSON with the language picker (web/src/v2/lang/served.ts loadWorldNames), so its first
// screen does not carry them.
import data from './world-names.json'
import type { WorldNames } from './world-langs'

export const WORLD_NAMES = data.names as unknown as WorldNames
/** The language's English name (its code where the list has none). */
export const worldEnglish = (code: string): string => WORLD_NAMES[code]?.[0] ?? code
