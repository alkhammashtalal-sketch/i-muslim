// Decision 105 (release 1.3): the Arabic «بـ{n} دقيقة» wrote «بـ٥ دقيقة». The noun now agrees with the number (arMinutes),
// and no Arabic string in the files keeps the old «{n} دقيقة»; the WIRD.afterPrayer of ml, ta, bs and ru keeps the prayer's name uninflected.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { arMinutes, num } from '../../web/src/v2/daily/format'
import { PUSH_TEXT } from '../../web/src/daily/notify-text'
import { PLAYER } from '../../web/src/v2/reading/player-strings'
import { ALERT_TEXT, withMin } from '../../web/src/native/alert-strings'
import { REMINDER_TEXT } from '../../web/src/native/reminder-strings'
import { ADHAN_TEXT } from '../../web/src/native/adhan-strings'
import { WIRD_REMINDER_TEXT } from '../../web/src/native/wird-reminder-strings'

describe('arMinutes', () => {
  it('gives the four forms over 1 to 60', () => {
    for (let n = 1; n <= 60; n++) {
      const want = n === 1 ? 'بدقيقة' : n === 2 ? 'بدقيقتين' : n <= 10 ? `بـ${num(n, 'ar')} دقائق` : `بـ${num(n, 'ar')} دقيقة`
      expect(arMinutes(n), String(n)).toBe(want)
    }
    expect(arMinutes(5)).toBe('بـ٥ دقائق')
    expect(arMinutes(15)).toBe('بـ١٥ دقيقة')
    expect(arMinutes(1, false)).toBe('دقيقة')
    expect(arMinutes(7, false)).toBe('٧ دقائق')
  })
  it('fills {min} in a string, and {n} for the others', () => {
    expect(withMin(ALERT_TEXT.ar.morningWhen, 10, 'ar')).toBe('بعد الشروق بـ١٠ دقائق')
    expect(withMin(ALERT_TEXT.ar.eveningWhen, 1, 'ar')).toBe('بعد العصر بدقيقة')
    expect(withMin(ALERT_TEXT.en.morningWhen, 10, 'en')).toContain('10')
  })
})

describe('no Arabic string keeps «{n} دقيقة»', () => {
  const ar = [ALERT_TEXT.ar, REMINDER_TEXT.ar, ADHAN_TEXT.ar, WIRD_REMINDER_TEXT.ar]
  it('in the Arabic tables', () => {
    for (const t of ar) for (const [k, v] of Object.entries(t)) if (typeof v === 'string') expect(v, k).not.toMatch(/\{n\}\s*دقيقة/)
  })
  it('in the source files', () => {
    for (const f of ['native/alert-strings.ts', 'native/reminder-strings.ts', 'native/adhan-strings.ts', 'native/wird-reminder-strings.ts'])
      expect(fs.readFileSync(path.join(__dirname, '../../web/src', f), 'utf8'), f).not.toMatch(/\{n\}\s*دقيقة/)
  })
  it('the Arabic «when» strings take {min}', () => {
    expect(ALERT_TEXT.ar.preWhen).toContain('{min}')
    expect(REMINDER_TEXT.ar.fridayWhen).toContain('{min}')
    expect(ADHAN_TEXT.ar.iqamaWhen).toContain('{min}')
    expect(WIRD_REMINDER_TEXT.ar.when).toContain('{min}')
  })
})

describe('no «{n} دقيقة» or «{p} دقيقة» anywhere in the app', () => {
  const walk = (d: string, out: string[] = []): string[] => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (['node_modules', 'build', 'Pods', 'DerivedData', 'dist', '.gradle'].includes(e.name)) continue
      const f = path.join(d, e.name)
      if (e.isDirectory()) walk(f, out)
      else if (/\.(ts|tsx|swift|kt|java|xml|strings|json)$/.test(e.name)) out.push(f)
    }
    return out
  }
  it('web/src (apart from three lines whose number cannot fall between 3 and 10: the adjust buttons' fixed one-minute step, the isha interval of 90 or 120, and the plural table's «many»/«other» forms) and the native projects', () => {
    const root = path.join(__dirname, '../..')
    const bad: string[] = []
    for (const d of ['web/src', 'web/ios', 'web/android']) {
      if (!fs.existsSync(path.join(root, d))) continue
      for (const f of walk(path.join(root, d))) {
        const lines = fs.readFileSync(f, 'utf8').split('\n')
        lines.forEach((l, i) => {
          if (/\{[np]\}\s*دقيقة/.test(l) && !/adjust(Earlier|Later)|ishaInterval|many: /.test(l)) bad.push(`${path.relative(root, f)}:${i + 1}`)
        })
      }
    }
    expect(bad).toEqual([])
  })
  it('the notification and the sleep timer say the noun with the number', () => {
    expect(PUSH_TEXT.ar.before).toContain('{min}')
    expect(PLAYER.ar.sleepMin).toBe('{min}')
  })
})

describe('WIRD.afterPrayer keeps {prayer} in its base form', () => {
  it('ml, ta, bs, ru', () => {
    for (const l of ['ml', 'ta', 'bs', 'ru']) {
      const j = JSON.parse(fs.readFileSync(path.join(__dirname, `../../web/src/i18n/packs/${l}.json`), 'utf8'))
      expect(j['web/src/v2/wird/strings.ts#WIRD'].afterPrayer, l).toMatch(/: \{prayer\}$/)
    }
  })
})
