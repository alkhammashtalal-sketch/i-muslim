// Decision 425 (Talal 1 Dec 15:32: «حطهم كلهم بأسمائهم وصورهم … زي ما احنا مسويين مع القراء»): the Two Holy Mosques'
// muezzins of decision 411 are choices beside Doha (the default), each his regular and Fajr recordings; Hakim for the full
// adhan only (his tathwib clip takes 43 s). Named in every language, with their mosque; the medallion until a licensed
// photo comes; credited on «عن التطبيق». Their files stay on the server (downloaded on the phone when chosen).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { MAX_ALARM_SECONDS, MAX_ALERT_SECONDS, parseManifest, usable } from '../../web/src/native/alert-sounds'
import { alarmId, entrySound, fullId, isComplete, muezzinsFor, shortId } from '../../web/src/native/adhan-sound'
import { ADHAN_DEFAULTS, DEFAULT_MUEZZIN, FULL_ONLY, MUEZZINS, PRAYERS, muezzinFor } from '../../web/src/native/adhan-prefs'
import { MUEZZIN_CREDITS, MUEZZIN_INFO, muezzinName } from '../../web/src/native/muezzins'
import { ADHAN_TEXT } from '../../web/src/native/adhan-strings'
import { BASE_LANGS, PACK_LANGS } from '../../shared/langs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const M = parseManifest(JSON.parse(read('web/public/sounds/manifest.json')))
const NAMED = ['daghriri', 'khoj', 'afifi', 'surayhi', 'hakim'] as const

describe('the recordings', () => {
  it('each named muezzin is complete on both systems; Hakim without a Fajr clip, so never offered for «مطلع الأذان»', () => {
    for (const os of ['ios', 'android'] as const)
      for (const z of NAMED) {
        expect(isComplete(M, z, os), `${z} ${os}`).toBe(true)
        for (const p of PRAYERS) {
          expect(usable(M, fullId(p, z), os), `${z} ${p}`).toBeTruthy()
          if (os === 'ios') expect(usable(M, alarmId(p, z), os)!.files.ios!.seconds).toBeLessThan(MAX_ALARM_SECONDS)
          const clip = usable(M, shortId(p, z), os)
          // add275: Hakim's Fajr clip is his first tathwib alone (15.2 s); both take 39.7 s, past 30
          expect(clip!.files[os]!.seconds, `${z} ${p}`).toBeLessThan(MAX_ALERT_SECONDS)
        }
      }
    expect(FULL_ONLY).toEqual(['hakim'])
    // full-only no more, once his Fajr clip is offered (adhan-sound.ts fullOnly)
    expect(muezzinsFor(M, 'fajr', 'ios', 'short')).toContain('hakim')
    expect(muezzinsFor(M, 'fajr', 'ios', 'full')).toContain('hakim')
  })

  it('Fajr is Fajr in every voice: his Fajr files carry «fajr», never his regular ones', () => {
    for (const z of NAMED) {
      expect(fullId('fajr', z)).toBe(`adhan-fajr-full--${z}`)
      expect(alarmId('fajr', z)).toBe(`adhan-fajr-alarm--${z}`)
      expect(shortId('fajr', z)).toBe(`adhan-fajr-short--${z}`)
      expect(usable(M, fullId('fajr', z), 'ios')!.files.ios!.sha256).not.toBe(usable(M, fullId('dhuhr', z), 'ios')!.files.ios!.sha256)
    }
  })

  it('the default stays Doha until the person chooses; a Hakim Fajr clip falls back to Doha’s Fajr clip, never silence', () => {
    expect(DEFAULT_MUEZZIN).toBe('doha')
    for (const p of PRAYERS) expect(muezzinFor(ADHAN_DEFAULTS, p)).toBe('doha')
    const ready = { 'adhan-fajr-short': 'muslim-adhan-fajr-short-8c660457408b.caf', 'adhan-short': 'muslim-adhan-short-6dee51f16e84.caf' }
    const e = entrySound({ prayer: 'fajr', mode: 'short', muezzin: 'hakim', lang: 'ar', os: 'ios', ready, caps: { alarm: {} }, own: true })
    expect(e.sound).toBe('muslim-adhan-fajr-short-8c660457408b.caf')
  })
})

describe('the picker and its words', () => {
  it('each named muezzin has his name (Arabic in Arabic letters, the list’s Latin spelling elsewhere) and his mosque in the 32 languages', () => {
    expect(Object.keys(MUEZZIN_INFO).sort()).toEqual([...NAMED].sort())
    expect(MUEZZINS.filter((z) => !MUEZZIN_INFO[z])).toEqual(['doha', 'egypt'])
    expect(muezzinName('afifi', 'ar')).toBe('أحمد عفيفي')
    expect(muezzinName('afifi', 'ur')).toBe('أحمد عفيفي')
    expect(muezzinName('afifi', 'en')).toBe('Ahmed Afifi')
    expect(muezzinName('doha', 'ar')).toBeNull()
    expect(ADHAN_TEXT.ar.mosques).toEqual({ makkah: 'المسجد الحرام', madinah: 'المسجد النبوي' })
    for (const l of BASE_LANGS) {
      expect(ADHAN_TEXT[l].mosques.makkah, l).toBeTruthy()
      expect(ADHAN_TEXT[l].sourcesPermission, l).toBeTruthy()
    }
    for (const l of PACK_LANGS) {
      const t = JSON.parse(read(`web/src/i18n/packs/${l}.json`))['web/src/native/adhan-strings.ts#ADHAN_TEXT'] as Record<string, string>
      for (const k of ['mosques.makkah', 'mosques.madinah', 'sourcesPermission']) expect(t[k], `${l} ${k}`).toBeTruthy()
      // The Prophet's Mosque as the cards already name it in the language.
      expect(t['mosques.madinah'], l).toBe(JSON.parse(read(`web/src/i18n/packs/${l}.json`))['web/src/v2/cards/strings.ts#CARDS'].madinah)
    }
  })

  it('the settings list them like the reciters: a medallion with the initial, the name, the mosque, «الأذان كاملًا» under Hakim, and «استمع»', () => {
    const src = read('web/src/native/AdhanSettings.tsx')
    expect(src).toContain('muezzinsFor(m, p, nos, shown)')
    expect(src).toContain(`className="rd-avatar is-small" aria-hidden="true" data-initial={name.trim().replace(/^ال/, '').charAt(0)}`)
    expect(src).toContain('{info && <span className="muezzin-sub">{t.mosques[info.mosque]}</span>}')
    expect(src).toContain('{fullOnly(m, y, nos) && <span className="muezzin-sub">{t.modes.full}</span>}')
    expect(src).toContain('data-testid={`${id}-muezzin-${y}-listen`}')
    // The sound rows' own row and radio (44 px to touch), with the medallion and the mosque.
    expect(src).toContain('<div className="sound-rows" role="radiogroup" aria-labelledby={`${id}-muezzin`}')
    expect(src).toContain('className="sound-pick muezzin-pick"')
  })

  it('«عن التطبيق» credits each with his recordings’ pages, under «used with permission»', () => {
    expect(MUEZZIN_CREDITS.map((c) => c.key).sort()).toEqual([...NAMED].sort())
    for (const c of MUEZZIN_CREDITS) {
      expect(c.mosque).toBe(MUEZZIN_INFO[c.key]!.mosque)
      for (const u of c.pages) expect(M.sounds.some((s) => s.id.endsWith(`--${c.key}`) && s.credit.url === u), `${c.key} ${u}`).toBe(true)
    }
    expect(read('web/src/components/About.tsx')).toContain('data-testid="about-adhan-permission"')
  })
})
