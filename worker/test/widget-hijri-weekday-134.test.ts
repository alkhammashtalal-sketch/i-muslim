import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

// The sun path widget's manuscript footer (relay/w1/topics/widget-manuscript.md; coordinator 7 Dec 19:40): in English
// «Friday, 10 Jumada II 1448 AH», and in every Latin-script language of the app the weekday, a comma, then the day
// before the month (web/src/native/widget-data.ts hijriWeekdayText). Other scripts keep «weekday date».
const ROOT = path.resolve(__dirname, '../..')
const LATIN = ['en', 'es', 'fr', 'id', 'ms', 'tr', 'az', 'bs', 'de', 'ha', 'it', 'pt', 'so', 'sw', 'tl', 'vi', 'yo'] as const

async function fileFor(lang: string) {
  const m = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), clear: () => m.clear() })
  vi.stubGlobal('fetch', async () => new Response('', { status: 404 }))
  const { buildWidgetData } = await import('../../web/src/native/widget-data')
  m.set('imuslim.settings.v1', JSON.stringify({ lang, content: lang }))
  m.set('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'Riyadh', source: 'city' }))
  return buildWidgetData(new Date())
}

describe('the manuscript footer: weekday, comma, day before month in the Latin-script languages', () => {
  it('writes «Friday, 10 Jumada II 1448 AH» in English, and the day before the month in every Latin-script language', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-20T06:00:00Z'))   // Friday 10 Jumada II 1448 in Riyadh
    try {
      const en = await fileFor('en')
      expect(en.days[0].hijri.withWeekday).toBe('Friday, 10 Jumada II 1448 AH')
      for (const lang of LATIN) {
        const d = (await fileFor(lang)).days[0]
        const line = d.hijri.withWeekday!
        expect(line.startsWith(`${d.weekday}, ${d.hijri.day}`), `${lang}: ${line}`).toBe(true)
        expect(line.indexOf(d.hijri.month), `${lang}: ${line}`).toBeGreaterThan(line.indexOf(`, ${d.hijri.day}`))
        expect(line.indexOf(d.hijri.year), `${lang}: ${line}`).toBeGreaterThan(line.indexOf(d.hijri.month))
        expect(line, lang).not.toMatch(/\s{2}|\s$|,\s*$/)
      }
      const exact: Record<string, string> = {
        tl: 'Biyernes, 10 Jumada II 1448 AH',
        so: 'Jimco, 10 jumada al-thani 1448 AH',
        tr: 'Cuma, 10 Cemaziyelahir 1448 Hicri',
        yo: 'Ẹtì, 10 Jumada II 1448 AH',
        de: 'Freitag, 10. Dschumada II 1448 AH',
        fr: 'vendredi, 10 joumada ath-thania 1448 AH',
      }
      for (const [lang, want] of Object.entries(exact)) expect((await fileFor(lang)).days[0].hijri.withWeekday, lang).toBe(want)
      // Arabic (and the other scripts) as before: the weekday, a space, the date
      const ar = (await fileFor('ar')).days[0]
      expect(ar.hijri.withWeekday).toBe(`${ar.weekday} ${ar.hijri.text}`)
    } finally {
      vi.useRealTimers()
    }
  }, 120_000)

  it('the widget reads the line from the file, and an older file without it keeps the old composition', () => {
    const ms = fs.readFileSync(path.join(ROOT, 'web/ios/App/MuslimWidgets/ManuscriptSun.swift'), 'utf8')
    expect(ms).toContain('hijri: d.day.hijri.withWeekday ?? "\\(d.day.weekday) \\(d.day.hijri.text)"')
    const wd = fs.readFileSync(path.join(ROOT, 'web/ios/App/MuslimWidgets/WidgetData.swift'), 'utf8')
    expect(wd).toMatch(/var withWeekday: String\?/)
  })
})
