// «خط الأردو: نسخ / نستعليق» in the cards sheet (add-on 0072-add165 §٣, Talal's word): naskh by default, Nastaliq a
// choice; the switch reads «خط الأردو» with «نسخ» first, and a choice kept before reads as it was.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

describe('the Urdu face of the cards (add165 §٣)', () => {
  it('naskh by default; Nastaliq the other choice', async () => {
    const { DEFAULT_OPTS } = await import('../../web/src/v2/cards/model')
    expect(DEFAULT_OPTS.urdu).toBe('naskh')
    const draw = await import('../../web/src/v2/cards/draw')
    // a spec made with no options takes the default
    expect(draw.spec('manuscript', 'post').opt.urdu).toBe('naskh')
  })

  it('the switch: «خط الأردو», «نسخ» then «نستعليق»; the saved choice read from both values, naskh when none', async () => {
    const { CARDS } = await import('../../web/src/v2/cards/strings')
    expect([CARDS.ar.urduFace, CARDS.ar.urduNaskh, CARDS.ar.urduNastaliq]).toEqual(['خط الأردو', 'نسخ', 'نستعليق'])
    const sheet = read('web/src/v2/cards/CardsSheet.tsx')
    expect(sheet).toContain("const URDU_OF: UrduFace[] = ['naskh', 'nastaliq']")
    expect(sheet).toContain('saved(URDU_KEY, URDU_OF, DEFAULT_OPTS.urdu)')
    const tabs = sheet.slice(sheet.indexOf('data-testid="cards-urdu"'))
    expect(tabs.indexOf("value: 'naskh'")).toBeGreaterThan(0)
    expect(tabs.indexOf("value: 'naskh'")).toBeLessThan(tabs.indexOf("value: 'nastaliq'"))
  })
})
