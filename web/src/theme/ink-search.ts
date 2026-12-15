// «نمط التصميم» and «المظهر» as B21's search reads them (relay/w1/topics/settings-premium.md, addendum 15 Dec 07:05 §3:
// «البحث في الإعدادات يجد الصفّين»): each row's title, its value as chosen, and the other words that find it, in the
// reader's language. Loaded by v2/polish/settings/SettingsPremium.tsx only in a build with VITE_THEME_INK=on, so the
// strings (a flag table, web/flag-packs.ts) stay out of a build without it.
import type { Lang } from '../../../shared/api'
import { loadStylePrefs, onStylePrefs } from './ink-prefs'
import { INK_TEXT } from './strings-ink'

export type InkSearch = {
  style: { title: string; value: string; words: string[] }
  appearance: { title: string; value?: string; words: string[] }
}

const split = (s: string) => s.split(/\s*[,،、]\s*/).filter(Boolean)

/** The two rows' words now (the choice read as it is stored). */
export function inkSearch(lang: Lang): InkSearch {
  const s = INK_TEXT[lang] ?? INK_TEXT.ar
  const p = loadStylePrefs()
  const ink = p.style === 'ink'
  return {
    style: { title: s.styleTitle, value: ink ? s.ink : s.ornate, words: [s.ink, s.ornate, ...split(s.searchStyle)] },
    appearance: {
      title: s.appearanceTitle,
      // the choice shows with «حبر» only, as the page shows «المظهر»
      value: ink ? s[p.appearance] : undefined,
      // B21's suggested words («الخط», «الفجر», «القارئ», «نسخة») keep to their rows: not the cards' lines nor «تلقائي مع
      // الفجر والمغرب» here (its value, once chosen, still finds it; worker/test/settings-premium-140.test.ts)
      words: [s.system, s.day, s.night, ...split(s.searchAppearance)],
    },
  }
}

export { onStylePrefs }
