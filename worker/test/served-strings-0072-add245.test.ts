// Add-on 0072-add245 §1.2 (Talal 23 November 12:17): every language whose interface is served in its own language has the
// 18 add241/add242 strings (PENDING_TR: the «الترجمة قيد التنفيذ» line, «غير واضح؟», «راسلنا», «ترجمة فورية» and theirs) in
// that language; only the nine whose whole interface is still English keep them in English.
//   - served = the eight inline languages, the 22 packs, the world languages whose interface the app carries (ready-ui and
//     the complete static packs of shared/static-ui.json: om lg ln rn ak ff, ko); Arabic and English are the originals;
//   - in each of them no string equals the English, and none holds Arabic letters, unless the language is written in the
//     Arabic script (ur fa ps ku), where it differs from both the Arabic and the English;
//   - the other world languages take their interface from the overlay built over worker/src/config/anylang-ui-source.json,
//     so the 18 English rows must be there for them.
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { BASE_LANGS, PACK_LANGS, langDir } from '../../shared/langs'
import { STATIC_UI_COMPLETE } from '../../shared/static-ui'
import { WORLD_LANGS, isEnglishUi } from '../../shared/world-langs'
import { registerPack, setOverlay, type Pack } from '../../web/src/i18n/pack-core'
import { PENDING_TR, PENDING_TR_TABLE_ID, type PendingStrings } from '../../web/src/v2/pending/strings'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const KEYS = Object.keys(PENDING_TR.en) as (keyof PendingStrings)[]
const ARABIC_LETTERS = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/
// the languages written in the Arabic script among the served ones
const ARABIC_SCRIPT = ['ur', 'fa', 'ps', 'ku']
// the nine world languages whose whole interface is still English (add-on 0072-add245 §1.2)
const ENGLISH_NINE = ['aa', 'dag', 'kbd', 'nqo', 'yao', 'mos', 'luy', 'ilp', 'mdh']
const READY_DIR = 'web/src/anylang/ready-ui'
const READY = fs.readdirSync(path.join(ROOT, READY_DIR)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5))
const WORLD_WITH_UI = [...new Set([...READY, ...STATIC_UI_COMPLETE])].sort()
const worldPack = (code: string): Pack =>
  JSON.parse(read(READY.includes(code) ? `${READY_DIR}/${code}.json` : `scripts/anylang/ui-human-1.3.1/${code}.json`)) as Pack

/** Every served interface language other than Arabic and English, with the 18 strings it reads now. */
function served(): Map<string, PendingStrings> {
  const out = new Map<string, PendingStrings>()
  for (const l of BASE_LANGS) if (l !== 'ar' && l !== 'en') out.set(l, { ...PENDING_TR[l] })
  for (const l of PACK_LANGS) {
    const f = path.join(ROOT, 'web/src/i18n/packs', `${l}.json`)
    if (fs.existsSync(f)) registerPack(l, JSON.parse(fs.readFileSync(f, 'utf8')) as Pack)
    out.set(l, { ...PENDING_TR[l] })
  }
  for (const l of WORLD_WITH_UI) {
    registerPack(l, worldPack(l))
    setOverlay(l)
    out.set(l, { ...PENDING_TR.en })
    setOverlay(null)
  }
  return out
}
afterAll(() => setOverlay(null))

describe('add245 §1.2: the 18 add241/add242 strings in every served interface language', () => {
  const strings = served()

  it('the served set: 8 inline, the packs, and every English-interface world language but the nine', () => {
    expect(KEYS).toHaveLength(18)
    expect(strings.size).toBe(BASE_LANGS.length - 2 + PACK_LANGS.length + WORLD_WITH_UI.length)
    const englishUi = WORLD_LANGS.filter((w) => w.englishUi).map((w) => w.code)
    expect(englishUi.filter((c) => !WORLD_WITH_UI.includes(c)).sort()).toEqual([...ENGLISH_NINE].sort())
    for (const l of ENGLISH_NINE) {
      expect(isEnglishUi(l), l).toBe(true)
      expect(strings.has(l), l).toBe(false)
    }
    // the Arabic-script list is exactly the served right-to-left languages
    expect([...strings.keys()].filter((l) => langDir(l) === 'rtl').sort()).toEqual([...ARABIC_SCRIPT].sort())
  })

  it('no string equals the English one, in any served language (ff included)', () => {
    const bad: string[] = []
    for (const [l, s] of strings) for (const k of KEYS) if (s[k] === PENDING_TR.en[k]) bad.push(`${l}.${k}`)
    expect(bad).toEqual([])
  })

  it('no Arabic letters outside the Arabic-script languages; in those, never the Arabic or the English text', () => {
    const bad: string[] = []
    for (const [l, s] of strings) {
      for (const k of KEYS) {
        const v = s[k]
        if (!v.trim()) bad.push(`${l}.${k} empty`)
        if (ARABIC_SCRIPT.includes(l)) {
          if (v === PENDING_TR.ar[k]) bad.push(`${l}.${k} = ar`)
          if (v === PENDING_TR.en[k]) bad.push(`${l}.${k} = en`)
        } else if (ARABIC_LETTERS.test(v)) bad.push(`${l}.${k} has Arabic letters`)
      }
    }
    expect(bad).toEqual([])
  })

  it('Fulfulde: its own words, {ref} kept in the four drafts only, labels start with the visible words, no exclamation', () => {
    const ff = strings.get('ff')!
    expect(ff.unclear).toBe('A faamaani?')
    for (const k of KEYS) {
      expect(ff[k].match(/\{\w+\}/g) ?? [], k).toEqual(k.startsWith('draft') ? ['{ref}'] : [])
      expect(ff[k], k).not.toMatch(/!/)
    }
    expect(ff.unclearLabel.startsWith(ff.unclear)).toBe(true)
    expect(ff.mailLabel.startsWith(ff.mail)).toBe(true)
    expect(ff.instantLabel.startsWith(ff.instant)).toBe(true)
    expect(ff.instantHideLabel.startsWith(ff.instantHide)).toBe(true)
    expect(ff.instantBusy.endsWith('…')).toBe(true)
  })

  it('the overlay world languages get the 18 rows from the UI source, in English to translate from', () => {
    const src = JSON.parse(read('worker/src/config/anylang-ui-source.json')) as { rows: { t: string; k: string; en: string }[] }
    const rows = new Map(src.rows.filter((r) => r.t === PENDING_TR_TABLE_ID).map((r) => [r.k, r.en]))
    for (const k of KEYS) expect(rows.get(k), k).toBe(PENDING_TR.en[k])
  })
})
