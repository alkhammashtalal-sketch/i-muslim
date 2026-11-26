import { useCallback, useEffect, useState } from 'react'
import type { Lang } from '../../shared/api'
import { isLang } from './i18n'
import { isPackLang, isRegistered } from '../../shared/langs'
import { contentFor, isServed } from './v2/lang/served'
import { isWorldLang, supportOf } from '../../shared/world-langs'
import { deviceTimeZone, firstRunLanguage } from './v2/lang/first-run'
import { deviceStorage } from './storage/device'
import { designOf, draftOf, type Design, type Draft } from './v2/home/builder/model'
import { HOME_LOOK_DEFAULT, QIBLA_DEFAULT, archOf, crestOf, homeLookOf, lookHistoryOf, qiblaOf, type HomeLook, type MihrabArch, type MihrabCrest, type QiblaStyle } from './v2/home/sky/look'
// «مظهر يومك» (`look`): absent means «السماء», the default since add-on 0072-add220 §4 (homeLookOf), so a reader on
// the old default («الأصلي», never written) moves to it and a reader who chose a look keeps it; `lookHistory` the last
// three looks left (add222 §2); its qibla mark (`qibla`): absent means B

export type FontSize = 'sm' | 'md' | 'lg'
/** `lang` is the interface (one of the ten); `content` the language of the sources' translations (reply 0033 §أ1):
 *  the same as `lang`, or any other served language with the English interface. */
/** `world`: a world language of the any-language layer chosen as the interface (add-on 0072-add179 §1;
 *  web/src/anylang/overlay.ts): `lang` is then 'en' and `content` the support language. */
export type Settings = { lang: Lang; fontSize: FontSize; simple: boolean; content: string; look?: HomeLook; lookHistory?: HomeLook[]; qibla?: QiblaStyle; world?: string; arch?: MihrabArch; crest?: MihrabCrest; mine?: Design; mineOn?: boolean; draft?: Draft }
// «صمّم صفحتك» (add-on 0072-add256 §5): `mine` the saved design «تصميمي», `mineOn` while it is the look, `draft` the
// design left midway; kept with the other settings, so they travel with them to iCloud and the backup file

const KEY = 'imuslim.settings.v1'
const DEFAULTS: Settings = { lang: 'ar', fontSize: 'md', simple: false, content: 'ar' }

function load(): Settings {
  let stored: Partial<Settings> = {}
  let saved = false
  try {
    const raw = deviceStorage.getItem(KEY)
    saved = raw !== null
    stored = JSON.parse(raw ?? '{}')
  } catch {
    stored = {}
  }
  // The first run: the phone's language when it is one of the 32, else Arabic or English by the region (0048-add2 §6,
  // add-on 0072-add163 §٧); after it, the saved choice (and iCloud's, merged before this runs: main-native.tsx).
  if (!saved) stored = { ...stored, ...firstRunLanguage(typeof navigator === 'undefined' ? [] : navigator.languages?.length ? navigator.languages : [navigator.language], deviceTimeZone()) }
  // A theme kept from before the day-only version (reply 0043-add7) is dropped.
  const { theme: _theme, ...kept } = stored as Partial<Settings> & { theme?: unknown }
  const s: Settings = { ...DEFAULTS, ...kept }
  // URL override (?lang=en) lets a shared link or a screenshot open in a given language.
  const params = new URLSearchParams(location.search)
  const lang = params.get('lang')
  // …and a later language still waiting (shared/langs.ts) is shown by its link alone, for its reviewers (its pack where
  // it has strings, English where not); it is never kept as the choice: the next launch without it opens as saved.
  const preview = !isLang(lang) && isRegistered(lang) && isPackLang(lang)
  if (isLang(lang) || preview) s.lang = lang as Lang
  if (!isLang(s.lang) && !preview) s.lang = 'ar'
  // a world language (add-on 0072-add179 §1): by a link (?lang=km) or as kept; one of the 32 by the link lifts it
  const world = isWorldLang(lang) ? lang : isLang(lang) || preview ? undefined : isWorldLang(stored.world) ? stored.world : undefined
  if (world) {
    s.world = world
    s.lang = 'en'
    s.content = isServed(stored.content) && stored.world === world ? stored.content : supportOf(world)
  } else {
    delete s.world
    s.content = contentFor(stored.content, s.lang)
  }
  // «مظهر يومك»: «السماء» unless a known look was chosen (add220 §4), and the looks left before it (add222 §2)
  s.look = homeLookOf(stored.look)
  s.lookHistory = lookHistoryOf(stored.lookHistory)
  // the qibla's mark on the compass looks: B unless A was chosen (Talal's consolidated decision 1.2)
  s.qibla = qiblaOf(stored.qibla)
  // the default look's sub-options (add255 §3): the lobed mihrab and «فجر ذهبي» unless chosen
  s.arch = archOf(stored.arch)
  s.crest = crestOf(stored.crest)
  const mine = designOf(stored.mine)
  if (mine) s.mine = mine
  else delete s.mine
  if (mine && stored.mineOn === true) s.mineOn = true
  else delete s.mineOn
  const draft = draftOf(stored.draft)
  if (draft) s.draft = draft
  else delete s.draft
  return s
}

/** What is written to the device: the default look («السماء»), an empty history and the qibla's default B are left out,
 *  so for a user who never chose, the stored settings stay exactly as before. */
export function toStored(settings: Settings): Partial<Settings> {
  const { look, lookHistory, qibla, arch, crest, mine, mineOn, draft, ...rest } = settings
  const kept: Partial<Settings> = { ...rest }
  if (homeLookOf(look) !== HOME_LOOK_DEFAULT) kept.look = look
  const h = lookHistoryOf(lookHistory)
  if (h.length) kept.lookHistory = h
  if (qiblaOf(qibla) !== QIBLA_DEFAULT) kept.qibla = qibla
  if (archOf(arch) !== 'lobed') kept.arch = arch
  if (crestOf(crest) !== 'dawn') kept.crest = crest
  if (mine) kept.mine = mine
  if (mine && mineOn) kept.mineOn = true
  if (draft) kept.draft = draft
  return kept
}

/** The interface language the app opens in (main.tsx loads its strings before the first screen). */
export const initialLang = (): Lang => load().lang
/** The world language the app opens in, if any (main.tsx makes it the interface before the first screen). */
export const initialWorld = (): string | null => load().world ?? null

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(load)

  useEffect(() => {
    try {
      deviceStorage.setItem(KEY, JSON.stringify(toStored(settings)))
    } catch {
      // storage unavailable (private mode): settings live for this session only
    }
  }, [settings])

  const update = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), [])
  return [settings, update] as const
}
