// Add-on 0072-add231 §2 (1.3.1): the static interface packs of the englishUi languages and the rule for leaving English.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import src from '../src/config/anylang-ui-source.json'
import { hasStaticUi, STATIC_UI_COMPLETE, usesEnglishUi } from '../../shared/static-ui'
import { isEnglishUi, isPaidWorldLang } from '../../shared/world-langs'
import { activateWorld } from '../../web/src/anylang/overlay'
import { loadStaticUi } from '../../web/src/anylang/static-ui'
import { overlayLang, packTable } from '../../web/src/i18n/pack-core'

const dir = path.resolve(__dirname, '../../scripts/anylang/ui-human-1.3.1')
const rows = src.rows as { t: string; k: string; en: string }[]
const en = new Map(rows.map((r) => [`${r.t}\t${r.k}`, r.en]))
const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',')
const SAME_OK = new Set(['appName', 'assistant', 'srcAqeedahBy', 'cardLabel', 'occ.names.ramadan', 'occ.names.eid_fitr', 'occ.names.eid_adha', 'dhikr', 'mawaqif', 'versionLine', 'amiri', 'amiriQuran', 'hafs', 'sizeNow', 'juzN', 'hizbN'])
// a proper name or title in capitals (al-Muyassar, Ibn Kathir, Muslim {n}): the same in every language
const CITE = /^[A-Za-z'’ -]+ \d+$/
const PROPER_NAME = /^(al-)?[A-Z{«][^\s]*( (al-)?[A-Z{«][^\s]*){0,3}$/
const sameOk = (k: string, e: string) => (PROPER_NAME.test(e) || CITE.test(e)) || /^sources\.[^.]+\.(name|prepared|publisher)$/.test(k) || SAME_OK.has(k) || /^(prayers|methods|compass|events)\./.test(k) || ['tools.qibla', 'tools.adhkar', 'qiblaTitle', 'iftar', 'fatwaOf', 'dayLabel', 'appleMapsLink', 'sunan.comma', 'names.ctlCount.name', 'dir', 'ltr', 'listSep', 'sourceVersion', '9a6293e9', '90c7e39f'].includes(k)
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'))

describe('static UI packs (1.3.1)', () => {
  for (const f of files) {
    const code = f.slice(0, -5)
    const pack = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Record<string, Record<string, string>>
    it(`${code}: every line passes the gate`, () => {
      expect(isEnglishUi(code)).toBe(true)
      for (const [t, r] of Object.entries(pack)) {
        if (t === '_meta') continue
        for (const [k, v] of Object.entries(r)) {
          const e = en.get(`${t}\t${k}`)
          expect(e, `${code} ${t}#${k} known`).toBeDefined()
          expect(v.trim(), `${code} ${k} empty`).not.toBe('')
          expect(slots(v), `${code} ${k} slots`).toBe(slots(e!))
          // Fulfulde keeps English for the add241/add242 strings by Talal's ruling (no native reader has reviewed it)
          const ffPending = code === 'ff' && t === 'web/src/v2/pending/strings.ts#PENDING_TR'
          if (!sameOk(k, e) && !ffPending) expect(v, `${code} ${k} same as English`).not.toBe(e)
        }
      }
    })
  }
  it('a language is listed complete only with every key', () => {
    for (const code of STATIC_UI_COMPLETE) {
      const pack = JSON.parse(fs.readFileSync(path.join(dir, `${code}.json`), 'utf8')) as Record<string, Record<string, string>>
      for (const r of rows) expect(pack[r.t]?.[r.k], `${code} ${r.t}#${r.k}`).toBeTruthy()
    }
  })
  it('an unfinished language keeps the English interface and stays out of the paid path', () => {
    for (const code of ['yao', 'mos', 'luy', 'ilp', 'mdh', 'kbd', 'nqo']) {
      expect(hasStaticUi(code)).toBe(false)
      expect(usesEnglishUi(code)).toBe(true)
      expect(isPaidWorldLang(code)).toBe(false)
      expect(activateWorld(code)).toBeNull()
    }
  })
  it('a complete language leaves English: its layout and its pack are served, outside the paid path', async () => {
    for (const code of STATIC_UI_COMPLETE) {
      expect(hasStaticUi(code)).toBe(true)
      expect(usesEnglishUi(code)).toBe(false)
      expect(isPaidWorldLang(code)).toBe(false)
      const layout = activateWorld(code)
      expect(layout, code).not.toBeNull()
      expect(overlayLang()).toBe(code)
      expect(await loadStaticUi(code)).toBe(true)
      expect(packTable(code, 'web/src/i18n#STRINGS')?.appName).toBeTruthy()
      expect(packTable(code, 'web/src/i18n#STRINGS')?.send).not.toBe('Send')
      activateWorld(null)
    }
  })
})
