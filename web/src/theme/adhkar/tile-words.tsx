import { Fragment } from 'react'
import type { Lang } from '../../../../shared/api'

// Where a tile's word that is longer than its column may be parted (adhkar-ink.css .ai-tile-t). Chromium parts no word that begins with a capital,
// Android has no rules for Russian, Swahili, Somali and others, and WebKit none for the last six below: there the word broke wherever the line
// ended («Congratulatin | g», the Android walk of 27 December 2026); and by their own rules both part a word that would go whole on the next line
// («matri- / monio»). So the places are written here, between two syllables, for every name of a situation with a word wider than the narrowest
// column, and no engine parts by itself: the word goes whole to a line of its own first, and is parted, with a hyphen drawn there, only where it
// is wider than its column.
/** The language and the words. (No table of translations: a language with no such word has no row.) */
const PLACES: [Lang, string][] = [
  ['en', 'Condo|lence Congratu|lating'],
  ['de', 'Fasten|brechen Kranken|besuch Versamm|lung Gräber|besuch Glück|wunsch'],
  ['fr', "L'éternue|ment condo|léances"],
  ['it', 'Condo|glianze un’assem|blea Congratu|larsi'],
  ['pt', 'Condo|lências'],
  ['ru', 'Пробуж|дение Разго|вение Ново|луние Несча|стье Соболез|нование Посе|щение Искуп|ление Снови|дения Поздрав|ление'],
  ['ms', 'perkah|winan'],
  ['tl', 'Pagla|lakbay Pakiki|ramay'],
  ['sw', 'Unapowa|ogopa Kumte|mbelea Kumpo|ngeza'],
  ['so', 'Istikhaa|rada Booqa|shada Dham|maynta Hambal|yada'],
  ['az', 'İnsan|lardan kəffa|rəsi Qəbir|ləri'],
  ['uz', 'Ҳожат|хона Одам|лардан қўрққа|нингизда каффо|рати Қабр|ларни табрик|лаш'],
]
const SOFT = '\u00ad'

/** A situation's name with its places in it; without a page (the units) it is as it is written. */
export function tileName(name: string, lang: Lang, page = typeof CSS !== 'undefined'): string {
  const words = page && PLACES.find((p) => p[0] === lang)?.[1]
  return words ? words.split(' ').reduce((s, p) => s.replace(p.replace('|', ''), p.replace('|', SOFT)), name) : name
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
