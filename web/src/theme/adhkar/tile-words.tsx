import { Fragment } from 'react'
import type { Lang } from '../../../../shared/api'

// Where a tile's word that is longer than its column may be parted (adhkar-ink.css .ai-tile-t). Chromium parts no word that begins with a capital,
// and Android has no rules for Russian, Swahili, Somali and others: there the word broke wherever the line ended («Congratulatin | g», the Android
// walk of 27 December 2026). WebKit has rules for the first six below, and none for the rest. So each name of a situation with a word wider than
// the narrowest column has its place written here, between two syllables; the word goes whole to a line of its own first, and is parted, with a
// hyphen drawn there, only where it is wider than its column.
const BY_WEBKIT_TOO: Partial<Record<Lang, string>> = {
  en: 'Condo|lence Congratu|lating',
  de: 'Fasten|brechen Kranken|besuch Versamm|lung Gräber|besuch Glück|wunsch',
  fr: "L'éternue|ment condo|léances",
  it: 'Condo|glianze un’assem|blea Congratu|larsi',
  pt: 'Condo|lências',
  ru: 'Пробуж|дение Разго|вение Ново|луние Несча|стье Соболез|нование Посе|щение Искуп|ление Снови|дения Поздрав|ление',
}
const BY_NONE: Partial<Record<Lang, string>> = {
  ms: 'perkah|winan',
  tl: 'Pagla|lakbay Pakiki|ramay',
  sw: 'Unapowa|ogopa Kumte|mbelea Kumpo|ngeza',
  so: 'Istikhaa|rada Booqa|shada Dham|maynta Hambal|yada',
  az: 'İnsan|lardan kəffa|rəsi Qəbir|ləri',
  uz: 'Ҳожат|хона Одам|лардан қўрққа|нингизда каффо|рати Қабр|ларни табрик|лаш',
}
const SOFT = '\u00ad'

type Engine = 'webkit' | 'other'
/** WebKit has this property; null without a window (the units), where a name is as it is written. */
const engine = (): Engine | null => (typeof CSS === 'undefined' ? null : CSS.supports('-webkit-hyphenate-limit-before', '5') ? 'webkit' : 'other')

/** A situation's name with its places in it. */
export function tileName(name: string, lang: Lang, by: Engine | null = engine()): string {
  const places = by && (BY_NONE[lang] ?? (by === 'other' ? BY_WEBKIT_TOO[lang] : undefined))
  return places ? places.split(' ').reduce((s, p) => s.replace(p.replace('|', ''), p.replace('|', SOFT)), name) : name
}

/** The name on its tile; the link itself is named by `name`, without the places. */
export function TileName({ name, lang }: { name: string; lang: Lang }) {
  const s = tileName(name, lang)
  if (s === name) return <>{name}</>
  return s.split(' ').map((w, i) => (
    <Fragment key={i}>
      {i > 0 && ' '}
      {w.includes(SOFT) ? <span className="ai-tile-w">{w}</span> : w}
    </Fragment>
  ))
}
