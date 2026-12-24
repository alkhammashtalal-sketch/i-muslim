// How «منبّه السحور» comes on the phone as it stands (web/src/native/suhoor-way.ts; the review of ramadan-screens-1224,
// 24 December, §1): no ring promised where none would come, and what to allow said for as long as it is missing.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const { suhoorNeedText, suhoorWay } = await import('../../web/src/native/suhoor-way')
const { RAMADAN_PARTS } = await import('../../web/src/v2/daily/ramadan/parts/strings')
const { LANG_REGISTRY } = await import('../../shared/langs')
type Lang = import('../../shared/api').Lang

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const LANGS = LANG_REGISTRY.map((l) => l.code) as Lang[]

describe('what the screens may promise', () => {
  const k26 = (auth: string) => ({ supported: true, auth })
  const k18 = { supported: false, auth: 'notDetermined' }
  it.each([
    ['iOS 26, alarms allowed', 'ios', k26('authorized'), true, { as: 'alarm', needs: null }],
    ['iOS 26, alarms allowed, notifications refused', 'ios', k26('authorized'), false, { as: 'alarm', needs: null }],
    ['iOS 26, alarms refused', 'ios', k26('denied'), true, { as: 'notification', needs: 'alarms' }],
    ['iOS 26, both refused', 'ios', k26('denied'), false, { as: 'none', needs: 'alarms' }],
    ['iOS 26, never asked', 'ios', k26('notDetermined'), true, { as: 'notification', needs: null, unasked: true }],
    ['iOS 26, never asked, notifications refused', 'ios', k26('notDetermined'), false, { as: 'none', needs: 'notifications', unasked: true }],
    ['iOS 18', 'ios', k18, true, { as: 'notification', needs: null, old: true }],
    ['iOS 18, notifications refused', 'ios', k18, false, { as: 'none', needs: 'notifications', old: true }],
    ['Android, all allowed', 'android', k26('authorized'), true, { as: 'alarm', needs: null }],
    ['Android 14 as installed, without «Alarms & reminders»', 'android', k26('inexact'), true, { as: 'alarm', needs: 'exact' }],
    ['Android, notifications refused', 'android', k26('authorized'), false, { as: 'none', needs: 'notifications' }],
    ['Android, both refused', 'android', k26('inexact'), false, { as: 'none', needs: 'notifications' }],
    ['the plugin did not answer', 'ios', null, true, { as: 'none', needs: null }],
    ['the web', 'web', null, true, { as: 'none', needs: null }],
  ] as const)('%s', (_, os, alarm, notifications, way) => {
    expect(suhoorWay(os, alarm, notifications)).toEqual(way)
  })
})

describe('the words', () => {
  it('what to allow has its line in the 32 languages, each need its own', () => {
    for (const l of LANGS) {
      const lines = (['notifications', 'alarms', 'exact'] as const).map((n) => suhoorNeedText(n, l))
      expect(new Set(lines).size, l).toBe(3)
      for (const s of lines) expect(s.length, l).toBeGreaterThan(8)
    }
  })
  it('with alarms refused it is a notification, never by «this version of the system»', () => {
    for (const l of LANGS) {
      expect(RAMADAN_PARTS[l].suhoorNote, l).toBeTruthy()
      expect(RAMADAN_PARTS[l].suhoorNote, l).not.toBe(RAMADAN_PARTS[l].suhoorOld)
    }
    expect(RAMADAN_PARTS.ar.suhoorNote).toBe('يصلك إشعار، وصوته يتبع وضع الصامت.')
    expect(RAMADAN_PARTS.ar.suhoorOld).toBe('في هذا الإصدار من نظام الجوال ' + RAMADAN_PARTS.ar.suhoorNote)
  })
})

describe('where it is used', () => {
  it('the phone is asked again on every return and after every change, by both screens', () => {
    const w = read('web/src/native/suhoor-way.ts')
    for (const e of ["document.addEventListener('visibilitychange', read)", "document.addEventListener('resume', read)", 'window.addEventListener(SUHOOR_EVENT, read)']) expect(w).toContain(e)
    expect(read('web/src/native/SuhoorSettings.tsx')).toContain('const way = useSuhoorWay(true)')
    expect(read('web/src/v2/daily/ramadan/parts/RamadanParts.tsx')).toContain('const way = useSuhoorWay(isNative() && prefs.on)')
  })
  it('refused or not, the choice is saved and the days planned at the tap; «denied» wherever nothing can come', () => {
    const d = read('web/src/native/device.ts')
    const f = d.slice(d.indexOf('export async function applySuhoor'), d.indexOf('\n}\n', d.indexOf('export async function applySuhoor')))
    expect(f.match(/return 'denied'|: 'denied'/g)).toHaveLength(1)
    expect(f).toContain("return comes ? 'ok' : 'denied'")
    expect(f.indexOf('saveSuhoorPrefs(next)')).toBeLessThan(f.indexOf('await reschedule('))
    expect(f.match(/saveSuhoorPrefs\(/g)).toHaveLength(1)
  })
})
