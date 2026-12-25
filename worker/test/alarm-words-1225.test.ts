// The sentence iOS shows when the app asks to set alarms (NSAlarmKitUsageDescription) says what they are for: Apple asks
// for a purpose text that is complete. Four parts of the app set an AlarmKit alarm (the prayers' adhan, «منبّه الفجر»,
// «منبّه السحور», a goal's own alarm), and a person may meet the question from any of them; until 1.4.0 the sentence
// named the first two. Here: a fifth such part cannot arrive without the sentence being looked at again; the two alarms
// are called what the app calls them, in each of the 32 languages; and the table the later languages' files are written
// from (scripts/i18n/native-later.json) holds the very words of the files, so writing them again loses nothing.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { LANG_REGISTRY, isPackLang, langTag, type Lang } from '../../shared/langs'
import { ALARM_TEXT } from '../../web/src/native/alarm-strings'
import { SUHOOR_TEXT } from '../../web/src/native/suhoor-strings'

const APP = path.resolve(import.meta.dirname, '../../web/ios/App/App')
const KEY = 'NSAlarmKitUsageDescription'
/** The two names in a language: the ten's in the app's tables, the later ones' in their packs. */
const names = (code: Lang) => {
  if (!isPackLang(code)) return { suhoor: SUHOOR_TEXT[code].name, fajr: ALARM_TEXT[code].alarm }
  const pack = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, `../../web/src/i18n/packs/${code}.json`), 'utf8'))
  return { suhoor: pack['web/src/native/suhoor-strings.ts#SUHOOR_TEXT'].name as string, fajr: pack['web/src/native/alarm-strings.ts#ALARM_TEXT'].alarm as string }
}
const CODES = LANG_REGISTRY.map((l) => l.code) as Lang[]
const later = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../scripts/i18n/native-later.json'), 'utf8'))
const inFile = (code: string) =>
  fs.readFileSync(path.join(APP, `${langTag(code)}.lproj/InfoPlist.strings`), 'utf8').match(new RegExp(`^"${KEY}" = "([^"]+)";$`, 'm'))?.[1] ?? ''

/** A name inside a sentence takes the language's endings («Будильник сухура», «будильника сухура»), so its words are
 *  looked for by their first four letters, whatever their case; the shortest words (an article) are left out. */
const roots = (name: string, code: string) =>
  (name.toLocaleLowerCase(langTag(code)).match(/[\p{L}\p{M}]+/gu) ?? []).filter((w) => [...w].length >= 3 || !/\p{Script=Latin}/u.test(w)).map((w) => [...w].slice(0, 4).join(''))
const missing = (name: string, code: string) => {
  const said = inFile(code).toLocaleLowerCase(langTag(code))
  return roots(name, code).filter((r) => !said.includes(r))
}

describe('why the app asks to set alarms', () => {
  it('four parts of the app set one, and no other', () => {
    const sets = fs.readdirSync(APP).filter((f) => f.endsWith('.swift') && fs.readFileSync(path.join(APP, f), 'utf8').includes('AlarmManager.shared.schedule('))
    expect(sets.sort()).toEqual(['AdhanAlarm.swift', 'FajrAlarm.swift', 'GoalReminders.swift', 'SuhoorAlarm.swift'])
  })
  it('Arabic and English as written: the four, and that each can be turned off', () => {
    expect(inFile('ar')).toBe(
      'ليُسمع أذان كل صلاة في وقتها بصوت المؤذن الذي اخترته ولو كان الجوال صامتًا أو في وضع التركيز، ولـ«منبّه الفجر» و«منبّه السحور» ومنبّهات أهدافك إن شغّلتها. ويمكنك إطفاء أي منها من التطبيق متى شئت.',
    )
    expect(inFile('en')).toBe(
      'So each prayer’s adhan is heard at its time in the voice of the muezzin you chose, even when the phone is on silent or in a Focus, and for the Fajr alarm, the suhoor alarm and your goals’ alarms if you turn them on. You can turn any of them off in the app at any time.',
    )
    expect(fs.readFileSync(path.join(APP, 'Info.plist'), 'utf8')).toContain(`<key>${KEY}</key>\n\t<string>${inFile('en')}</string>`)
  })
  it('the two alarms by the app’s own names, in the 32 languages', () => {
    expect(CODES).toHaveLength(32)
    const wrong = CODES.flatMap((c) => [
      [c, names(c).suhoor, missing(names(c).suhoor, c)] as const,
      [c, names(c).fajr, missing(names(c).fajr, c)] as const,
    ]).filter(([, , m]) => m.length)
    expect(wrong).toEqual([])
    for (const c of CODES) for (const n of Object.values(names(c))) expect(roots(n, c).length, `${c} ${n}`).toBeGreaterThan(0)
  })
  it('the later languages’ files hold their table’s words', () => {
    for (const c of CODES) if (isPackLang(c)) expect(inFile(c), c).toBe(later[c][`ios:InfoPlist.strings#${KEY}`].t)
  })
})
