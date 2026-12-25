// The ayah-end controls' «opens a panel» hint, left out in the Android app only (morning-1.2 §6 item 6): WebView 74
// (Android 10) turns role=button + aria-haspopup into a pop-up button that TalkBack announces as «Spinner». iOS and the
// browser keep aria-haspopup="dialog" exactly as before (CLAUDE.md §14).
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

const WEB = path.resolve(import.meta.dirname, '../../web/src')
let plat = 'web'
vi.mock('../../web/src/native/platform', () => ({ isAndroid: () => plat === 'android' }))

describe('ayahPopup (quran/ayah-popup.ts)', () => {
  afterEach(() => {
    plat = 'web'
  })
  it("'dialog' in the browser and the iOS app, nothing in the Android app", async () => {
    const { ayahPopup } = await import('../../web/src/quran/ayah-popup')
    plat = 'web'
    expect(ayahPopup()).toBe('dialog')
    plat = 'ios'
    expect(ayahPopup()).toBe('dialog')
    plat = 'android'
    expect(ayahPopup()).toBeUndefined()
  })
  it('the three ayah-end controls take it (the pages of the prints, the Indo-Pak pages, «بلا صفحات»)', () => {
    for (const [f, n] of [['quran/mushaf/MushafPage.tsx', 1], ['quran/mushaf/IndopakPage.tsx', 1], ['quran/AyahNumber.tsx', 1]] as const) {
      const s = fs.readFileSync(path.join(WEB, f), 'utf8')
      expect(s.split('aria-haspopup={ayahPopup()}').length - 1, f).toBe(n)
    }
    const sura = fs.readFileSync(path.join(WEB, 'quran/AyahNumber.tsx'), 'utf8')
    expect(sura).not.toMatch(/className="ayah-num"[^>]*aria-haspopup="dialog"/)
  })
})
