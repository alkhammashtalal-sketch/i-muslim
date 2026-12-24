// The interface strings that only a premium switch's code reads, kept out of a build without that switch (the Android
// app folder's limit, worker/test/budget-0072-add160.test.ts; the coordinator's size review of 15 Dec). The packs
// (src/i18n/packs/<code>.json) stay the one source of every string, as the gates read them (scripts/i18n); a build
// with the switch off drops these tables from each pack's chunk, and a build with it on keeps the pack byte for byte,
// so the strings are inside the app, offline, as before. The code that reads each table is itself behind its switch,
// loaded lazily (worker/test/size-fix-140.test.ts).
import type { Plugin } from 'vite'

/** A pack table's id ('<file>#<EXPORT>', src/i18n/pack-core.ts) and the switch whose code alone reads it: the variable
 *  and the value that turns it on. */
export const FLAG_TABLES: Readonly<Record<string, readonly [env: string, on: string]>> = {
  // B9 «الشاشات الفارغة» and B10 «المواقف» (both behind VITE_POLISH_EMPTY)
  'web/src/v2/polish/empty/strings-empty.ts#EMPTY_TEXT': ['VITE_POLISH_EMPTY', 'on'],
  'web/src/v2/polish/mawaqif/strings-mawaqif-premium.ts#MQ_PREMIUM_TEXT': ['VITE_POLISH_EMPTY', 'on'],
  // B11 «التسبيح»
  'web/src/v2/polish/tasbih/strings-tasbih-premium.ts#TASBIH_PREMIUM_TEXT': ['VITE_POLISH_TASBIH', 'on'],
  // B12 «المواقيت»
  'web/src/v2/polish/times/strings-times-premium.ts#TIMES_PREMIUM': ['VITE_POLISH_TIMES', 'on'],
  // B13 «المكتبة»
  'web/src/library/premium/strings-library-premium.ts#LBP_TEXT': ['VITE_POLISH_LIBRARY', 'on'],
  // B15 «خطتي» and «أهدافي»
  'web/src/v2/polish/goals/strings-goals-premium.ts#GOALS_PREMIUM_TEXT': ['VITE_POLISH_GOALS', 'on'],
  // B17 «المسلم الجديد»
  'web/src/starter/new-muslim/premium/strings-nm-premium.ts#NM_PREMIUM': ['VITE_POLISH_NEWMUSLIM', 'on'],
  // B18 «المساجد»
  'web/src/v2/polish/mosques/strings-mosques-premium.ts#MOSQUES_PREMIUM_TEXT': ['VITE_POLISH_MOSQUES', 'on'],
  // B19 «اسأل»
  'web/src/v2/polish/ask/strings-ask-premium.ts#ASK_PREMIUM_TEXT': ['VITE_POLISH_ASK', 'on'],
  // B20 «القبلة» (its screen, the Sun's card and «ذكّرني قبلها»'s words; read by QiblaPremium.tsx and
  // qibla-remind-device.ts, both loaded only under the switch)
  'web/src/v2/polish/qibla/strings-qibla-premium.ts#QIBLA_PREMIUM_TEXT': ['VITE_POLISH_QIBLA', 'on'],
  // the adhkar's focus mode (VITE_ADHKAR_FOCUS=1)
  'web/src/v2/daily/adhkar/focus/strings-focus.ts#FOCUS_TEXT': ['VITE_ADHKAR_FOCUS', '1'],
  // B16 «التقويم»: «مناسباتي», the seasons' reminders (calendar-plan.ts, SeasonReminderRows.tsx) and the screen's own
  'web/src/native/my-calendar-strings.ts#MY_CALENDAR_TEXT': ['VITE_POLISH_CALENDAR', 'on'],
  'web/src/native/season-reminder-strings.ts#SEASON_REMINDER_TEXT': ['VITE_POLISH_CALENDAR', 'on'],
  'web/src/v2/polish/calendar/strings-calendar-premium.ts#CALENDAR_PREMIUM': ['VITE_POLISH_CALENDAR', 'on'],
  // the occasions' look (islamic-art-1224.md): its switch, the home's line, the Ramadan page's two words
  'web/src/v2/occasions-art/strings.ts#OCC_ART': ['VITE_OCC_LANTERNS', 'on'],
  // B21 «الإعدادات»: the search, its count and suggestions, the groups' and the cards' own words (SettingsPremium.tsx)
  'web/src/v2/polish/settings/strings-settings-premium.ts#SETTINGS_PREMIUM_TEXT': ['VITE_POLISH_SETTINGS', 'on'],
  // «حبر»: «نمط التصميم», «المظهر» and Markazi Text's line on «المصادر والشكر» (read by theme/StyleSettings.tsx and
  // theme/InkCredit.tsx, both loaded only under the switch)
  'web/src/theme/strings-ink.ts#INK_TEXT': ['VITE_THEME_INK', 'on'],
}

const PACK_FILE = /\/src\/i18n\/packs\/[a-z]{2,3}\.json$/

/** A pack without the tables whose switch is off (null: nothing to drop). */
export function dropFlagTables(json: string, env: Readonly<Record<string, string | undefined>>): string | null {
  const off = Object.keys(FLAG_TABLES).filter((id) => env[FLAG_TABLES[id][0]] !== FLAG_TABLES[id][1])
  if (!off.length) return null
  const pack = JSON.parse(json) as Record<string, unknown>
  if (!off.some((id) => id in pack)) return null
  for (const id of off) delete pack[id]
  return JSON.stringify(pack)
}

export function flagPacks(env: Readonly<Record<string, string | undefined>>): Plugin {
  return {
    name: 'muslim-flag-packs',
    enforce: 'pre',
    transform(code, id) {
      if (!PACK_FILE.test(id.split('?')[0])) return null
      const out = dropFlagTables(code, env)
      return out === null ? null : { code: out, map: null }
    },
  }
}
