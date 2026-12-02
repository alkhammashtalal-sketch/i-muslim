// 1.3.2 item 2.1 (decision 443): Chinese and Japanese Umm al-Qura dates named the month by number («6 1448» on the
// day card's disc, «伊斯兰历1448年6月22日» in the label). The month now takes the app's own names (the zh and ja packs'
// entry for hijri-names.ts), inside the engine's parts; every other language is the engine's.
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { registerPack, type Pack } from '../../web/src/i18n/pack-core'
import { hijriWritten } from '../../web/src/v2/daily/format'
import { hijriDisc } from '../../web/src/v2/home/hijri-disc'
import { hijriText } from '../../web/src/daily/hijri'

const at = new Date('2026-12-02T09:00:00Z') // 22 Jumada II 1448
const pack = (l: string) => JSON.parse(fs.readFileSync(path.join(__dirname, '../../web/src/i18n/packs', `${l}.json`), 'utf8')) as Pack

beforeAll(() => {
  registerPack('zh', pack('zh'))
  registerPack('ja', pack('ja'))
})

describe('zh and ja Hijri month names', () => {
  it('the disc carries the named month', () => {
    expect(hijriDisc('zh', at, 'Asia/Riyadh')).toMatchObject({ day: '22', month: '主马达·阿赫尔月', year: '1448' })
    expect(hijriDisc('ja', at, 'Asia/Riyadh')).toMatchObject({ day: '22', month: 'ジュマーダー・アル＝アーヒラ', year: '1448' })
  })
  it('the written date: no bare month number, no doubled 月, no Latin era', () => {
    const zh = hijriWritten(at, 'zh', { day: 'numeric', month: 'long', year: 'numeric' }, 'Asia/Riyadh')!
    expect(zh).toBe('伊斯兰历1448年主马达·阿赫尔月22日')
    const ja = hijriWritten(at, 'ja', { day: 'numeric', month: 'long', year: 'numeric' }, 'Asia/Riyadh')!
    expect(ja).toBe('ヒジュラ暦1448年ジュマーダー・アル＝アーヒラ月22日')
    const zhW = hijriWritten(at, 'zh', { weekday: 'long', day: 'numeric', month: 'long' }, 'Asia/Riyadh')!
    expect(zhW).toContain('主马达·阿赫尔月22日')
    expect(zhW).not.toMatch(/\d月/)
    const jaM = hijriWritten(at, 'ja', { month: 'long', year: 'numeric' }, 'Asia/Riyadh')!
    expect(jaM).not.toMatch(/\d月|AH/)
    expect(hijriText(at, 'zh', 0, 'Asia/Riyadh')).toBe(zh)
  })
  it('every month of the year is named, in both languages', () => {
    for (let m = 0; m < 12; m++) {
      const d = new Date(Date.UTC(2026, 5, 20) + m * 29.5 * 86_400_000)
      for (const l of ['zh', 'ja'] as const) expect(hijriDisc(l, d, 'UTC')!.month).not.toMatch(/^\d+$/)
    }
  })
  it('other languages stay as the engine writes them', () => {
    const f = (l: string) => new Intl.DateTimeFormat(`${l}-u-ca-islamic-umalqura`, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' }).format(at)
    expect(hijriWritten(at, 'en', { day: 'numeric', month: 'long', year: 'numeric' }, 'Asia/Riyadh')).toBe(f('en'))
    expect(hijriWritten(at, 'ru' as never, { day: 'numeric', month: 'long', year: 'numeric' }, 'Asia/Riyadh')).toBe(f('ru'))
  })
})
