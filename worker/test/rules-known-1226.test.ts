// The known answers of the rules' walk (web/e2e/rules-screens-1225.spec.ts) let off what each row names and nothing beside it. The walk
// itself needs a browser; here, the findings are written as it writes them (helpers/rules-scan.ts).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { letsOff, type Known } from '../../web/e2e/helpers/rules-known'

const KNOWN: Known[] = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../web/e2e/rules-screens-1225-known.json'), 'utf8'))
const known = (page: string, f: string, style = 'ornate') => KNOWN.some((k) => letsOff(k, page, style, f))

describe('a row of the known answers', () => {
  it('lets off the source’s box in its page’s card, and no card inside that box', () => {
    expect(known('hadith', 'card: div.hd-frame «إنما الأعمال بالنيات» inside section.hd-part «نص الحديث»')).toBe(true)
    expect(known('hadith', 'card: div.hd-new «بطاقة» inside div.hd-frame «إنما الأعمال بالنيات»')).toBe(false)
    expect(known('tasbih', 'card: section.tool-card «بطاقة» inside div.tool-text «سبحان الله»')).toBe(false)
    expect(known('ward', 'card: div.wd-new «بطاقة» inside figure.dt-hadith «لَمْ يَفْقَهْ»')).toBe(false)
  })
  it('lets off the words marked in a text, and no box whose class ends so', () => {
    expect(known('arafah', 'card: mark «يوم عرفة» inside section.tp-card.op-card «عرفة»')).toBe(true)
    expect(known('arafah', 'card: div.book.mark «يوم عرفة» inside section.tp-card.op-card «عرفة»')).toBe(false)
  })
  it('lets off a day by a day and a book by a book, not one by another control', () => {
    expect(known('calendar', 'glue: button.cp-day.is-past «١» and button.cp-day «٢» 3.0 px apart')).toBe(true)
    expect(known('calendar', 'glue: button.cp-next «التالي» and button.cp-day «٢» 3.0 px apart')).toBe(false)
    expect(known('books', 'near: button.lbp-sp[library-spine] and button.lbp-sp[library-spine] 2.0 px apart')).toBe(true)
    expect(known('books', 'near: button.lbp-sp[library-spine] and button.lbp-all 2.0 px apart')).toBe(false)
  })
  it('lets off a day’s number as far as the days stand, 3 px up in every cell, and no further', () => {
    const day = (off: string) => `390×844 centre: button.dt-cal-day «12 20: above/under ${off} px in 52`.slice('390×844 '.length)
    expect(known('calendar', day('7.0/13.8'))).toBe(true)
    expect(known('calendar', day('5.0/20.0'))).toBe(false)
    expect(known('calendar', 'centre: button.dt-chip «12 20: above/under 7.0/13.8 px in 52')).toBe(false)
  })
  it('lets off a point or two of a title’s face on its spine, not a title cut', () => {
    expect(known('books', 'clip: «رياض الصالحين» (span) cut 1.8 px by span.lbp-spt.is-more')).toBe(true)
    expect(known('books', 'clip: «رياض الصالحين» (span) cut 9.4 px by span.lbp-spt.is-more')).toBe(false)
  })
  it('each says why', () => {
    expect(KNOWN.length).toBeGreaterThan(40)
    for (const k of KNOWN) expect(k.why.length, k.has).toBeGreaterThan(20)
  })
})
