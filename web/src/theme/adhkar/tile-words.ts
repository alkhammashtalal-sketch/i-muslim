import type { Lang } from '../../../../shared/api'

// Where a tile's word that is longer than its column may be parted (adhkar-ink.css .ai-tile-t). WebKit has the rules of these languages, and the
// sheet asks for them. Chromium parts no word that begins with a capital, and Android has no rules for Russian, Swahili, Somali and others: there
// the word broke wherever the line ended («Congratulatin | g», the Android walk of 27 December 2026). So each name of a situation with a word
// wider than the narrowest column has its place written here, between two syllables; the hyphen is drawn only where the word is parted.
const PLACES: Partial<Record<Lang, string>> = {
  en: 'Condo|lence Congratu|lating',
  de: 'Fasten|brechen Kranken|besuch Versamm|lung Gräber|besuch Glück|wunsch',
  fr: "L'éternue|ment condo|léances",
  it: 'Condo|glianze un’assem|blea Congratu|larsi',
  pt: 'Condo|lências',
  ms: 'perkah|winan',
  tl: 'Pagla|lakbay Pakiki|ramay',
  sw: 'Unapowa|ogopa Kumte|mbelea Kumpo|ngeza',
  so: 'Istikhaa|rada Booqa|shada Dham|maynta Hambal|yada',
  az: 'İnsan|lardan kəffa|rəsi Qəbir|ləri',
  ru: 'Пробуж|дение Разго|вение Ново|луние Несча|стье Соболез|нование Посе|щение Искуп|ление Снови|дения Поздрав|ление',
  uz: 'Ҳожат|хона Одам|лардан қўрққа|нингизда каффо|рати Қабр|ларни табрик|лаш',
  // (in the Arabic letter nothing is drawn, and the place is after a letter that joins no other)
  ku: 'لەخەو|هەستان هاوسەر|گیری',
}
const SOFT = '\u00ad'
const NOTHING = '\u200b'

type Engine = 'webkit' | 'other'
/** WebKit, which parts words by itself, has this property; null without a window (the units). */
const engine = (): Engine | null => (typeof CSS === 'undefined' ? null : CSS.supports('-webkit-hyphenate-limit-before', '5') ? 'webkit' : 'other')

/** A situation's name as its tile draws it. */
export function tileName(name: string, lang: Lang, by: Engine | null = engine()): string {
  // (Kurdish has no rules in any engine)
  if (!by || (by === 'webkit' && lang !== 'ku')) return name
  let out = name
  for (const p of PLACES[lang]?.split(' ') ?? []) out = out.replace(p.replace('|', ''), p.replace('|', lang === 'ku' ? NOTHING : SOFT))
  return out
}
