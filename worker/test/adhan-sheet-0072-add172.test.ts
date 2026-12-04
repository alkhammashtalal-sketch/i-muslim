// Add-on 0072-add172 §٣ (Talal's note of 14/11 22:34): «بأي صوت ينبّهك وقت الصلاة؟». The rules (web/src/native/
// adhan-sheet.ts): the sheet on the first switch of a prayer's alert; once only for a person whose alerts were on before
// the update, closing it keeping their choice; «مطلع الأذان» marked; «يُنزَّل الآن», then the choice applied when the
// download completes; «الأذان كاملًا» a fourth choice only when it is offered; no Critical Alerts anywhere; the words in
// the 32 languages; the line under «صوت تنبيه الصلاة».
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ALL_LANGS } from '../../shared/langs'
import { applySheetChoice, fullOffered, markedChoice, needsOpening, settingsOf, SHEET_EVENT, sheetChoices, shouldAsk, silentLine, type ApplyDeps } from '../../web/src/native/adhan-sheet'
import { ADHAN_SHEET_TEXT, type AdhanSheetText } from '../../web/src/native/adhan-sheet-strings'
import { ADHAN_DEFAULTS, PRAYERS, withMode, type AdhanPrefs } from '../../web/src/native/adhan-prefs'
import { loadSoundPrefs, markSoundSheetAsked, parseManifest, saveSoundPrefs, soundSheetAsked, type SoundChoice } from '../../web/src/native/alert-sounds'
import { loadPushPrefs } from '../../web/src/v2/daily/push'
import { registerPack } from '../../web/src/i18n/pack-core'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const store = new Map<string, string>()
beforeEach(() => {
  store.clear()
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k) })
})
afterEach(() => vi.unstubAllGlobals())

/** What NativeDevice.tsx asks at launch and on the times page's event. */
const due = () => shouldAsk(loadPushPrefs().bells, soundSheetAsked())

describe('when the sheet shows', () => {
  it('on the first switch of a prayer’s alert, and not for sunrise or the daily portion alone', () => {
    expect(shouldAsk([], false)).toBe(false)
    expect(shouldAsk(['sunrise'], false)).toBe(false)
    for (const p of PRAYERS) expect(shouldAsk([p], false)).toBe(true)
    expect(shouldAsk(['sunrise', 'maghrib'], false)).toBe(true)
    expect(shouldAsk(['fajr'], true)).toBe(false)
    // A new person: nothing stored, so nothing at launch; the times page's bell then asks for it.
    expect(due()).toBe(false)
    store.set('muslim.push.v1', JSON.stringify({ bells: ['dhuhr'], ward: false }))
    expect(due()).toBe(true)
  })

  it('the times page asks for it after a bell is switched on, in the app only; NativeDevice opens it once, never over the welcome page', () => {
    const times = read('web/src/v2/daily/PrayerTimes.tsx')
    expect(times).toMatch(/if \(isNative\(\) && next\.bells\.includes\(n\)\) window\.dispatchEvent\(new CustomEvent\(SHEET_EVENT, \{ detail: next\.bells \}\)\)/)
    const nd = read('web/src/native/NativeDevice.tsx')
    expect(nd).toContain('window.addEventListener(SHEET_EVENT, ask)')
    expect(nd).toMatch(/useState\(\(\) => shouldAsk\(loadPushPrefs\(\)\.bells, soundSheetAsked\(\)\)\)/)
    expect(nd).toMatch(/if \(!soundWanted \|\| welcomeUp\) return\s+markSoundSheetAsked\(\)/)
    expect(read('web/src/App.tsx')).toContain('<NativeDevice lang={lang} content={content} go={goNative} welcomeUp={welcomeUp} />')
    expect(SHEET_EVENT).toBe('muslim:adhan-sheet')
  })

  it('once only for a person whose alerts were on before the update; closing it keeps their choice', () => {
    store.set('muslim.push.v1', JSON.stringify({ bells: ['fajr', 'sunrise', 'isha'], ward: true }))
    store.set('muslim.alertSound.v1', JSON.stringify({ prayer: 'calm' }))
    expect(due()).toBe(true)
    markSoundSheetAsked() // as it opens
    expect(due()).toBe(false)
    // Closed: nothing else is written, the choice is as it was, and the mark rides in the same key.
    expect(loadSoundPrefs()).toEqual({ prayer: 'calm', timeSensitive: true })
    expect(store.get('muslim.alertSound.v1')).toBe('{"prayer":"calm","asked":true}')
    // A later change of the sound keeps the mark (and «حساس للوقت» off as before).
    saveSoundPrefs({ timeSensitive: false })
    expect(store.get('muslim.alertSound.v1')).toBe('{"prayer":"calm","timeSensitive":false,"asked":true}')
    saveSoundPrefs({ prayer: 'system', timeSensitive: true })
    expect(store.get('muslim.alertSound.v1')).toBe('{"prayer":"system","asked":true}')
    expect(due()).toBe(false)
  })

  it('a key from before the mark reads as before (no mark), and a person who never saw the sheet has none', () => {
    store.set('muslim.alertSound.v1', JSON.stringify({ prayer: 'adhan' }))
    expect(soundSheetAsked()).toBe(false)
    saveSoundPrefs({ prayer: 'calm' })
    expect(store.get('muslim.alertSound.v1')).toBe('{"prayer":"calm"}')
    store.set('muslim.alertSound.v1', 'not json')
    expect(soundSheetAsked()).toBe(false)
  })

  it('closing (×, Escape, the backdrop) changes nothing: only «تم» saves', () => {
    const src = read('web/src/native/AdhanSoundSheet.tsx')
    const close = src.slice(src.indexOf('const close = () => {'), src.indexOf('const done = () => {'))
    expect(close).not.toMatch(/chooseSound|saveSoundPrefs|saveAdhanPrefs/)
    expect(src).toContain('<Sheet open={open} onClose={close} title={t.title}>')
    expect(src.slice(src.indexOf('const done = () => {'))).toContain('d.chooseSound(c, lang)')
  })
})

describe('the choices', () => {
  it('«مطلع الأذان» first and marked by default; the person’s own sound stays marked if they had chosen one', () => {
    expect(sheetChoices(false)).toEqual(['adhan', 'calm', 'system'])
    expect(markedChoice('system', ADHAN_DEFAULTS, false)).toBe('adhan')
    expect(markedChoice('system', ADHAN_DEFAULTS, true)).toBe('adhan')
    expect(markedChoice('calm', ADHAN_DEFAULTS, false)).toBe('calm')
    expect(markedChoice('adhan', ADHAN_DEFAULTS, true)).toBe('adhan')
    const allFull = PRAYERS.reduce<AdhanPrefs>((p, x) => withMode(p, x, 'full'), ADHAN_DEFAULTS)
    expect(markedChoice('adhan', allFull, true)).toBe('full')
    expect(markedChoice('adhan', allFull, false)).toBe('adhan')
    // The sheet starts from the same rule (nothing stored: «مطلع الأذان»).
    expect(read('web/src/native/AdhanSoundSheet.tsx')).toContain('useState<SheetChoice>(() => markedChoice(loadSoundPrefs().prayer, loadAdhanPrefs(), false))')
  })

  it('the full adhan is a fourth choice only when the server offers it for the five prayers', () => {
    const shipped = parseManifest(JSON.parse(read('web/public/sounds/manifest.json')))
    expect(fullOffered(shipped, 'ios')).toBe(true)
    expect(fullOffered(shipped, 'android')).toBe(true)
    expect(fullOffered(shipped, 'web')).toBe(false)
    expect(sheetChoices(true)).toEqual(['adhan', 'calm', 'system', 'full'])
    // Without the full recordings (or one prayer missing, or not approved): three choices.
    const noFull = { ...shipped, sounds: shipped.sounds.filter((s) => !s.id.startsWith('adhan-full')) }
    expect(fullOffered(noFull, 'ios')).toBe(false)
    const noIsha = { ...shipped, sounds: shipped.sounds.filter((s) => s.id !== 'adhan-full-isha' && !s.id.startsWith('adhan-full--')) }
    expect(fullOffered(noIsha, 'android')).toBe(false)
    const unapproved = { ...shipped, sounds: shipped.sounds.map((s) => (s.id.startsWith('adhan-full') ? { ...s, approved: false } : s)) }
    expect(fullOffered(unapproved, 'ios')).toBe(false)
    expect(fullOffered({ v: 1, sounds: [] }, 'ios')).toBe(false)
  })

  it('a choice answers for the five prayers: the full adhan sets the five, another clears each prayer’s own (muezzin, volume, iqama stay)', () => {
    const own: AdhanPrefs = { ...withMode(ADHAN_DEFAULTS, 'asr', 'spoken'), muezzin: { dhuhr: 'egypt' }, volume: 0.5 }
    expect(settingsOf('calm', own)).toEqual({ sound: 'calm', prefs: { ...own, modes: {} } })
    expect(settingsOf('adhan', own).sound).toBe('adhan')
    const f = settingsOf('full', own)
    expect(f.sound).toBe('adhan')
    // add275: Fajr takes its «الصلاة خير من النوم»; the four the whole adhan
    for (const p of PRAYERS) expect(f.prefs.modes[p]).toBe(p === 'fajr' ? 'short' : 'full')
    expect(f.prefs.muezzin).toEqual({ dhuhr: 'egypt' })
    expect(f.prefs.volume).toBe(0.5)
    expect(needsOpening('adhan') && needsOpening('full') && !needsOpening('calm') && !needsOpening('system')).toBe(true)
  })
})

describe('«يُنزَّل الآن», then the choice applied when the download completes', () => {
  const deps = (opening: boolean, result: Promise<boolean>) => {
    const log: string[] = []
    let saved: { sound: SoundChoice; prefs: AdhanPrefs } | null = null
    let has = opening
    const d: ApplyDeps = {
      save: (sound, prefs) => {
        saved = { sound, prefs }
        log.push(`save:${sound}`)
      },
      hasOpening: () => has,
      download: () => {
        log.push('download')
        return result.then((ok) => {
          has = ok
          log.push(`downloaded:${ok}`)
          return ok
        })
      },
      plan: async (full) => {
        log.push(`plan:${full}:${has}`)
      },
      onWaiting: (w) => log.push(`waiting:${w}`),
    }
    return { d, log, saved: () => saved }
  }

  it('the file not on the phone: saved at once, «يُنزَّل الآن» while it comes, then planned with it, nothing reopened', async () => {
    let finish!: (ok: boolean) => void
    const { d, log, saved } = deps(false, new Promise<boolean>((r) => (finish = r)))
    const run = applySheetChoice('adhan', ADHAN_DEFAULTS, d)
    await Promise.resolve()
    expect(saved()?.sound).toBe('adhan')
    expect(log).toEqual(['save:adhan', 'waiting:true', 'download'])
    finish(true)
    expect(await run).toBe('applied')
    expect(log).toEqual(['save:adhan', 'waiting:true', 'download', 'downloaded:true', 'waiting:false', 'plan:false:true'])
  })

  it('the file already there: planned at once, no waiting; the calm tone and the phone’s sound never wait', async () => {
    const a = deps(true, Promise.resolve(true))
    expect(await applySheetChoice('adhan', ADHAN_DEFAULTS, a.d)).toBe('applied')
    expect(a.log).toEqual(['save:adhan', 'plan:false:true'])
    for (const c of ['calm', 'system'] as const) {
      const b = deps(false, Promise.resolve(false))
      expect(await applySheetChoice(c, ADHAN_DEFAULTS, b.d)).toBe('applied')
      expect(b.log).toEqual([`save:${c}`, 'plan:false:false'])
    }
  })

  it('the full adhan waits for the opening too, then plans its alarms', async () => {
    const { d, log } = deps(false, Promise.resolve(true))
    expect(await applySheetChoice('full', ADHAN_DEFAULTS, d)).toBe('applied')
    expect(log.at(-1)).toBe('plan:true:true')
  })

  it('a download that cannot finish now: the choice stays saved (a later planning fetches it), the phone’s sound meanwhile', async () => {
    const { d, log, saved } = deps(false, Promise.resolve(false))
    expect(await applySheetChoice('adhan', ADHAN_DEFAULTS, d)).toBe('waiting')
    expect(saved()?.sound).toBe('adhan')
    expect(log).toEqual(['save:adhan', 'waiting:true', 'download', 'downloaded:false', 'waiting:false', 'plan:false:false'])
    const failing = { ...d, download: () => Promise.reject(new Error('offline')) }
    expect(await applySheetChoice('adhan', ADHAN_DEFAULTS, failing)).toBe('waiting')
  })

  it('the sheet shows «يُنزَّل الآن» beside the choices that need the opening while it is not on the phone', () => {
    const src = read('web/src/native/AdhanSoundSheet.tsx')
    expect(src).toContain('const waiting = needsOpening(c) && opening === false')
    expect(src).toMatch(/\{waiting && \(\s*<span className="dt-row-sub" id=\{`\$\{id\}-wait`\}[^>]*>\s*\{t\.downloading\}/)
    expect(src).toContain('const ok = await d.fetchOpening(lang)')
  })

  it('«استمع» only from a tap: nothing in the sheet plays on opening', () => {
    const src = read('web/src/native/AdhanSoundSheet.tsx')
    const effect = src.slice(src.indexOf('useEffect(() => {\n    if (!open) return'), src.indexOf('const stop = () =>'))
    expect(effect).not.toMatch(/preview|toggleAdhan|play/i)
    expect(src).toContain('onClick={() => void listen()}')
  })
})

describe('no Critical Alerts (add-on 0072-add163 §٣.2)', () => {
  it('never asked, never set, in the shared code, the iPhone app or the Android app', () => {
    const CRITICAL = /criticalAlert|critical-alerts|criticalSound|defaultCritical|interruptionLevel\s*[:=]\s*['".]?critical|\.critical\b|IMPORTANCE_CRITICAL/
    const hits: string[] = []
    const walk = (dir: string) => {
      if (!fs.existsSync(dir)) return
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name)
        if (e.isDirectory()) {
          if (!['node_modules', 'build', 'Pods', 'DerivedData', '.gradle', 'public'].includes(e.name)) walk(p)
        } else if (/\.(ts|tsx|swift|m|h|java|kt|xml|plist|entitlements|json)$/.test(e.name) && CRITICAL.test(fs.readFileSync(p, 'utf8'))) hits.push(path.relative(ROOT, p))
      }
    }
    for (const d of ['web/src', 'web/ios/App/App', 'web/android/app/src/main']) walk(path.join(ROOT, d))
    expect(hits).toEqual([])
  })
})

describe('the words', () => {
  const KEYS: (keyof AdhanSheetText)[] = ['title', 'downloading', 'done', 'later', 'silentNow', 'silentMaybe']

  it('the Arabic as add-on 0072-add172 §٣ writes it', () => {
    expect(ADHAN_SHEET_TEXT.ar.title).toBe('بأي صوت ينبّهك وقت الصلاة؟')
    expect(ADHAN_SHEET_TEXT.ar.downloading).toBe('يُنزَّل الآن')
    expect(ADHAN_SHEET_TEXT.ar.silentNow).toBe('جوالك على الصامت أو التركيز، فلن يُسمع الصوت')
  })

  it('in the 32 languages: every word there, the later ones from their packs, none left in English but English', () => {
    for (const f of fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs')).filter((x) => x.endsWith('.json'))) registerPack(f.replace('.json', ''), JSON.parse(read(`web/src/i18n/packs/${f}`)))
    expect(ALL_LANGS).toHaveLength(32)
    for (const l of ALL_LANGS) {
      const t = ADHAN_SHEET_TEXT[l]
      for (const k of KEYS) {
        expect(t[k], `${l}.${k}`).toBeTruthy()
        expect(t[k], `${l}.${k}`).not.toMatch(/[!！¡]/)
        if (l !== 'en') expect(t[k], `${l}.${k}`).not.toBe(ADHAN_SHEET_TEXT.en[k])
      }
    }
  })

  it('the line under «صوت تنبيه الصلاة»: the phone’s state when read; today the fixed line of guidance', () => {
    const t = ADHAN_SHEET_TEXT.ar
    expect(silentLine('silent', t)).toBe(t.silentNow)
    expect(silentLine('sound', t)).toBeNull()
    expect(silentLine(null, t)).toBe('إن كان جوالك على الصامت أو التركيز، فقد لا يُسمع الصوت')
    const src = read('web/src/native/AlertSettings.tsx')
    // shown while «الأذان يُسمع دائمًا» is off (add-on 0072-add284): with it on, the adhan's own settings say what silent does
    expect(src).toContain('const silent = loadAdhanPrefs().always !== false ? null : silentLine(null, ADHAN_SHEET_TEXT[lang] ?? ADHAN_SHEET_TEXT.ar)')
    expect(src).toContain('data-testid="alert-silent"')
  })
})
