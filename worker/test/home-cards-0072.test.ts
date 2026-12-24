// «يومك» as cards (add-on 0072-add161 §2; 0072-add163 §1): the layout model (web/src/v2/home/yourday/model.ts). The
// default is the page as it was; hide, show, move, size, reset; the device's storage round trip; a later build's
// cards kept and never drawn; a card this build adds put at its default place.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  CARD_IDS,
  defaultLayout,
  isDefault,
  knownCards,
  LAYOUT_KEY,
  loadLayout,
  moveBy,
  moveTo,
  NEW_CARDS,
  normalizeLayout,
  resetLayout,
  saveLayout,
  setAllSizes,
  setOn,
  setSize,
  setTile,
  type Layout,
} from '../../web/src/v2/home/yourday/model'
import { CLOUD_KEYS } from '../../web/src/storage/cloud'
import { HOME_CARDS } from '../../web/src/v2/home/yourday/strings'

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

class Mem {
  m = new Map<string, string>()
  refuse = false
  getItem(k: string) {
    if (this.refuse) throw new Error('SecurityError')
    return this.m.get(k) ?? null
  }
  setItem(k: string, v: string) {
    if (this.refuse) throw new Error('QuotaExceededError')
    this.m.set(k, v)
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
}

const ids = (l: Layout) => l.cards.map((c) => c.id)
const shown = (l: Layout) => knownCards(l).filter((c) => c.on).map((c) => c.id)

describe('the default is the page as it was (add-on 0072-add163 §1.1–§1.2)', () => {
  it('the sections in Talal’s order (add-on 0072-add220 §2), every one compact (add-on 0072-add177 §0); «وِردي اليوم» first after the date card; «شاركهم الأجر» after the day’s texts; the six new cards hidden', () => {
    const d = defaultLayout()
    // the grid under the date card; then «اسم الله لليوم» → «الحديث القدسي لليوم» → «آية اليوم» → «حديث اليوم» → «من
    // أقوال السلف» → «أذكار» (add-on 0072-add220 §2, decision 250); then «رمضان» (in its season) and «شاركهم الأجر»
    // (add-on 0072-add179 §2), shown; then «أهدافي» (add-on 0072-add286 §5, drawn in the iPhone and Android app only)
    expect(shown(d)).toEqual(['wird', 'shortcuts', 'name', 'qudsi', 'ayah', 'hadith', 'salaf', 'mawaqif', 'ramadan', 'shareAjr', 'goals'])
    // Talal's decision of 15 November 20:44 (add-on 0072-add177 §0): every card of «يومك» compact by default
    for (const c of d.cards) expect(c.size).toBe('compact')
    expect(d.v).toBe(3)
    expect(NEW_CARDS).toEqual(['nextPrayer', 'prayerLesson', 'wuduLesson', 'fasting', 'qibla', 'weather'])
    for (const id of NEW_CARDS) expect(d.cards.find((c) => c.id === id)).toEqual({ id, on: false, size: 'compact' })
    expect(d.tilesOff).toEqual([])
    expect(isDefault(d)).toBe(true)
  })

  it('a reader who never arranges stores nothing', () => {
    const s = new Mem()
    saveLayout(defaultLayout(), s)
    expect(s.m.size).toBe(0)
    expect(loadLayout(s)).toEqual(defaultLayout())
    // and a layout put back to the default removes what was kept
    saveLayout(setOn(defaultLayout(), 'qibla', true), s)
    expect(s.m.has(LAYOUT_KEY)).toBe(true)
    saveLayout(setOn(setOn(defaultLayout(), 'qibla', true), 'qibla', false), s)
    expect(s.m.has(LAYOUT_KEY)).toBe(false)
  })

  it('Home.tsx draws YourDay where the day’s cards and TodayGrid were, and «أضف بطاقة» at the end before the foot line', () => {
    const home = read('web/src/v2/home/Home.tsx')
    expect(home).not.toMatch(/TodayGrid/)
    const at = (s: string) => home.indexOf(s)
    expect(at('<DayCards />')).toBeLessThan(at('<YourDay />'))
    expect(at('<YourDay />')).toBeLessThan(at('home-sections'))
    expect(at('home-sections')).toBeLessThan(at('<YourDayFoot />'))
    expect(at('<YourDayFoot />')).toBeLessThan(at('home-footer'))
  })
})

describe('hide, show, move, size, reset', () => {
  it('hide and show keep the place; nothing is deleted', () => {
    let l = setOn(defaultLayout(), 'hadith', false)
    expect(shown(l)).not.toContain('hadith')
    expect(ids(l)).toEqual([...CARD_IDS])
    l = setOn(l, 'hadith', true)
    expect(l).toEqual(defaultLayout())
    l = setOn(l, 'weather', true)
    expect(shown(l).at(-1)).toBe('weather')
  })

  it('«أعلى» and «أسفل» within the list the reader sees: the cards outside it keep their places', () => {
    const view = ['shortcuts', 'name', 'ayah', 'hadith', 'salaf', 'mawaqif', 'ramadan']
    let l = moveBy(defaultLayout(), 'hadith', -1, view)
    expect(shown(l)).toEqual(['wird', 'shortcuts', 'name', 'qudsi', 'hadith', 'ayah', 'salaf', 'mawaqif', 'ramadan', 'shareAjr', 'goals'])
    // at the top it stays
    l = moveBy(l, 'shortcuts', -5, ['shortcuts', 'name', 'hadith', 'ayah', 'salaf', 'mawaqif', 'ramadan'])
    expect(shown(l)[1]).toBe('shortcuts')
    // to the end in one step (End)
    l = moveBy(l, 'ayah', 99, ['shortcuts', 'name', 'hadith', 'ayah', 'salaf', 'mawaqif', 'ramadan'])
    // (after the last card of the view, so before «شاركهم الأجر», outside it)
    expect(shown(l)).toEqual(['wird', 'shortcuts', 'name', 'qudsi', 'hadith', 'salaf', 'mawaqif', 'ramadan', 'ayah', 'shareAjr', 'goals'])
    // the hidden cards did not move among themselves
    expect(knownCards(l).filter((c) => !c.on).map((c) => c.id)).toEqual([...NEW_CARDS])
    // a card not in the view, or no step: unchanged
    expect(moveBy(l, 'qibla', 1, view)).toBe(l)
    expect(moveBy(l, 'ayah', 0, view)).toBe(l)
  })

  it('a drag drops a card before or after another', () => {
    const l = moveTo(defaultLayout(), 'salaf', 'shortcuts', 'before')
    expect(shown(l).slice(0, 3)).toEqual(['wird', 'salaf', 'shortcuts'])
    expect(moveTo(l, 'salaf', 'salaf', 'after')).toBe(l)
    expect(moveTo(l, 'salaf', 'nothing', 'after')).toBe(l)
  })

  it('size per card, and «اختصر الكل / وسّع الكل» over the cards named', () => {
    let l = setSize(defaultLayout(), 'ayah', 'compact')
    expect(l.cards.find((c) => c.id === 'ayah')!.size).toBe('compact')
    l = setAllSizes(l, 'compact')
    expect(l.cards.every((c) => c.size === 'compact')).toBe(true)
    l = setAllSizes(l, 'expanded', ['ayah', 'hadith'])
    expect(l.cards.filter((c) => c.size === 'expanded').map((c) => c.id)).toEqual(['ayah', 'hadith'])
  })

  it('the tiles of the grid hide and show (their order stays the grid’s own)', () => {
    let l = setTile(defaultLayout(), 'mosques', false)
    l = setTile(l, 'mosques', false)
    expect(l.tilesOff).toEqual(['mosques'])
    expect(isDefault(l)).toBe(false)
    expect(setTile(l, 'mosques', true)).toEqual(defaultLayout())
  })

  it('«إعادة الترتيب الافتراضي» brings back the page as it was', () => {
    let l = moveTo(setOn(setSize(defaultLayout(), 'name', 'compact'), 'qibla', true), 'qibla', 'wird', 'before')
    l = setTile(l, 'ask', false)
    expect(isDefault(l)).toBe(false)
    expect(resetLayout(l)).toEqual(defaultLayout())
  })
})

describe('storage: the device and iCloud', () => {
  it('a round trip keeps the order, the switches, the sizes and the hidden tiles', () => {
    const s = new Mem()
    let l = setOn(defaultLayout(), 'nextPrayer', true)
    l = moveTo(l, 'nextPrayer', 'shortcuts', 'before')
    l = setSize(l, 'hadith', 'compact')
    l = setOn(l, 'salaf', false)
    l = setTile(l, 'goals', false)
    saveLayout(l, s)
    expect(JSON.parse(s.m.get(LAYOUT_KEY)!)).toEqual(l)
    expect(loadLayout(s)).toEqual(l)
  })

  it('storage missing, refusing or holding nonsense: the default', () => {
    const s = new Mem()
    s.refuse = true
    expect(loadLayout(s)).toEqual(defaultLayout())
    expect(() => saveLayout(setOn(defaultLayout(), 'qibla', true), s)).not.toThrow()
    const t = new Mem()
    for (const bad of ['{', 'null', '[]', '"x"', '{"cards":7}', '{"cards":[null,1,{"id":3},{"id":"a b"}]}']) {
      t.m.set(LAYOUT_KEY, bad)
      expect(loadLayout(t)).toEqual(defaultLayout())
    }
  })

  it('is copied to iCloud with the other settings, newest wins', () => {
    expect(CLOUD_KEYS[LAYOUT_KEY as keyof typeof CLOUD_KEYS]).toBe('newest')
  })
})

describe('cards of another build', () => {
  it('a later build’s card is kept in its place and written back, never drawn; bad sizes and repeats are mended', () => {
    const later = {
      cards: [
        { id: 'hifzTest', on: true, size: 'compact' },
        { id: 'salaf', on: false, size: 'huge' },
        { id: 'salaf', on: true, size: 'compact' },
        { id: 'ayah', on: true, size: 'compact' },
      ],
      tilesOff: ['quran', 'quran', 'newTile'],
    }
    const l = normalizeLayout(later)
    // the absent «وِردي اليوم», the grid, the name and the qudsi card at their default places, then the later build's
    // card in its place
    expect(ids(l).slice(0, 6)).toEqual(['wird', 'shortcuts', 'name', 'qudsi', 'hifzTest', 'salaf'])
    // stored by an earlier build (no `v`): its sizes give way to compact (add-on 0072-add177 §0)
    expect(l.cards.find((c) => c.id === 'salaf')).toEqual({ id: 'salaf', on: false, size: 'compact' })
    expect(knownCards(l).map((c) => c.id)).not.toContain('hifzTest')
    expect(l.tilesOff).toEqual(['quran', 'newTile'])
    // every card this build knows is there once
    for (const id of CARD_IDS) expect(ids(l).filter((x) => x === id)).toHaveLength(1)
    const s = new Mem()
    saveLayout(l, s)
    expect(JSON.parse(s.m.get(LAYOUT_KEY)!).cards[4].id).toBe('hifzTest')
    // reset keeps it too (this build does not erase what a later one stored)
    expect(ids(resetLayout(l))).toContain('hifzTest')
  })

  it('a card this build adds that an older layout lacks goes in at its default place with its defaults', () => {
    // a layout stored before the six new cards and «وِردي اليوم», with the hadith moved first
    const older = { cards: ['hadith', 'shortcuts', 'ayah', 'mawaqif', 'ramadan', 'name', 'salaf'].map((id) => ({ id, on: true, size: 'expanded' })) }
    const l = normalizeLayout(older)
    // (the qudsi card after the name card, add-on 0072-add220 §2; «شاركهم الأجر» after «من أقوال السلف», as before)
    expect(ids(l)).toEqual(['wird', 'hadith', 'shortcuts', 'ayah', 'mawaqif', 'ramadan', 'name', 'qudsi', 'salaf', 'shareAjr', 'goals', ...NEW_CARDS])
    // «شاركهم الأجر» (add-on 0072-add179 §2) comes to a layout of an earlier build shown, after «من أقوال السلف»
    expect(l.cards.find((c) => c.id === 'shareAjr')).toEqual({ id: 'shareAjr', on: true, size: 'compact' })
    expect(l.cards.find((c) => c.id === 'wird')).toEqual({ id: 'wird', on: true, size: 'compact' })
    for (const id of NEW_CARDS) expect(l.cards.find((c) => c.id === id)!.on).toBe(false)
  })
})

describe('add-on 0072-add220 §2: the day’s texts in Talal’s order; a saved order kept, the qudsi card after the name card', () => {
  const OLD = ['wird', 'shortcuts', 'ayah', 'hadith', 'mawaqif', 'ramadan', 'name', 'salaf', 'shareAjr', 'goals', ...NEW_CARDS]
  it('a 1.2 reader’s saved order (no `v`): the qudsi card enters right after the name card, nothing else moves', () => {
    const cards = ['name', 'shortcuts', 'ayah', 'hadith', 'mawaqif', 'ramadan', 'salaf'].map((id) => ({ id, on: id !== 'salaf', size: 'expanded' }))
    const l = normalizeLayout({ cards, tilesOff: ['ask'] })
    // the reader's own order, «وِردي اليوم» first, «شاركهم الأجر» after «من أقوال السلف»
    expect(ids(l)).toEqual(['wird', 'name', 'qudsi', 'shortcuts', 'ayah', 'hadith', 'mawaqif', 'ramadan', 'salaf', 'shareAjr', 'goals', ...NEW_CARDS])
    expect(l.cards.find((c) => c.id === 'qudsi')).toEqual({ id: 'qudsi', on: true, size: 'compact' })
    expect(l.cards.find((c) => c.id === 'salaf')!.on).toBe(false)
    expect(l.tilesOff).toEqual(['ask'])
    expect(l.v).toBe(3)
  })

  it('a 1.3 test build’s saved order (`v` 2, the qudsi card after «حديث اليوم»): moved once after the name card, its switch and size kept', () => {
    const cards = OLD.map((id) => ({ id, on: !NEW_CARDS.includes(id as never), size: id === 'ayah' ? 'expanded' : 'compact' }))
    cards.splice(4, 0, { id: 'qudsi', on: false, size: 'expanded' })
    const l = normalizeLayout({ cards, tilesOff: [], v: 2 })
    expect(ids(l)).toEqual(['wird', 'shortcuts', 'ayah', 'hadith', 'mawaqif', 'ramadan', 'name', 'qudsi', 'salaf', 'shareAjr', 'goals', ...NEW_CARDS])
    expect(l.cards.find((c) => c.id === 'qudsi')).toEqual({ id: 'qudsi', on: false, size: 'expanded' })
    // `v` 2 is not folded again: the reader's own sizes stay
    expect(l.cards.find((c) => c.id === 'ayah')!.size).toBe('expanded')
    // once: written back as `v` 3, the reader's later move of the card is kept
    const s = new Mem()
    saveLayout(l, s)
    expect(JSON.parse(s.m.get(LAYOUT_KEY)!).v).toBe(3)
    const moved = moveTo(loadLayout(s), 'qudsi', 'shareAjr', 'after')
    saveLayout(moved, s)
    expect(ids(loadLayout(s)).indexOf('qudsi')).toBe(ids(loadLayout(s)).indexOf('shareAjr') + 1)
  })

  it('the name card hidden: the qudsi card still takes its place right after it in the order', () => {
    const cards = OLD.map((id) => ({ id, on: id !== 'name' && !NEW_CARDS.includes(id as never), size: 'compact' }))
    const l = normalizeLayout({ cards, tilesOff: [], v: 2 })
    expect(ids(l).indexOf('qudsi')).toBe(ids(l).indexOf('name') + 1)
    expect(shown(l)).toEqual(['wird', 'shortcuts', 'ayah', 'hadith', 'mawaqif', 'ramadan', 'qudsi', 'salaf', 'shareAjr', 'goals'])
  })

  it('a reader who never arranged gets the new order (nothing was stored); «إعادة الترتيب الافتراضي» gives it too', () => {
    expect(loadLayout(new Mem())).toEqual(defaultLayout())
    const l = normalizeLayout({ cards: OLD.map((id) => ({ id, on: true, size: 'compact' })), tilesOff: [], v: 2 })
    expect(ids(resetLayout(l)).slice(0, 8)).toEqual(['wird', 'shortcuts', 'name', 'qudsi', 'ayah', 'hadith', 'salaf', 'mawaqif'])
  })
})

describe('the words', () => {
  it('in the ten built-in languages, no exclamation mark, «{name}» kept, no Latin letters inside the Arabic', () => {
    const keys = Object.keys(HOME_CARDS.en)
    for (const lang of ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const) {
      const s = HOME_CARDS[lang] as Record<string, string>
      expect(Object.keys(s)).toEqual(keys)
      for (const k of keys) {
        expect(s[k], `${lang}.${k}`).not.toMatch(/[!！¡]/)
        for (const v of ['{name}', '{n}', '{deg}']) if ((HOME_CARDS.en as Record<string, string>)[k].includes(v)) expect(s[k], `${lang}.${k}`).toContain(v)
      }
    }
    for (const v of Object.values(HOME_CARDS.ar)) expect(v.replace(/\{\w+\}/g, '')).not.toMatch(/[A-Za-z]/)
  })
})
