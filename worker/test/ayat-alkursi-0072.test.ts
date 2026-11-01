// Add-on 0072-add76 §3: ayat al-kursi in «أذكار الصباح» and «أذكار المساء», under a «في المسألة خلاف» box (CLAUDE.md §3
// rule 11). Its data is data/ayat-alkursi.json; nothing shows until the coordinator has reviewed it and every text in it
// is complete; a Dorar row carries its link only (CLAUDE.md §2: no grade copied from its pages); the ayah is the
// reader's, letter for letter the source's (أ); every new UI string is in the ten languages; no person's name of ours.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { Env } from '../src/index'
import { handleReader } from '../src/reader'
import { buildDb, hasFullData } from './d1-sqlite'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
vi.stubGlobal('localStorage', new MemStorage())

const { KURSI, evidenceComplete, kursiIndex, kursiShown } = await import('../../web/src/v2/daily/adhkar/kursi-model')
type KursiData = typeof KURSI
const { KURSI_S } = await import('../../web/src/v2/daily/adhkar/strings-kursi')
const { STRINGS } = await import('../../web/src/i18n')

const ROOT = path.resolve(import.meta.dirname, '../..')
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const
const QURAN = path.join(ROOT, 'data/processed/quran.jsonl')
const night = (id: string) => id === '6274' || id === '65260'

const reviewed = (evidence: KursiData['evidence'], over: Partial<KursiData> = {}): KursiData => ({ ...KURSI, status: 'reviewed', evidence, ...over })
const ENC = { key: 'a', src: 'hadeethenc' as const, id: '1234' }
const DORAR = { key: 'b', src: 'dorar' as const, link: 'https://dorar.net/h/abc' }
const SUNNAH = { key: 'c', src: 'sunnah' as const, text: 'نص', narrator: 'راو', takhrij: 'كتاب 1', grade: 'صحيح (فلان)', link: 'https://sunnah.com/x:1' }

describe('the data as committed', () => {
  it('is ayat al-kursi, 2:255, in the morning and the evening, before the three Quls', () => {
    expect(KURSI.ayah).toEqual({ s: 2, from: 255, to: 255 })
    expect(KURSI.parts).toEqual(['morning', 'evening'])
    expect(KURSI.before).toBe('6082')
  })
  it('is not shown: its two hadiths could not be gathered from our sources on 1 November (pending), no scholar approved', () => {
    expect(KURSI.status).toBe('pending')
    expect(kursiShown()).toBe(false)
    expect(KURSI.evidence.map((e) => e.src)).toEqual(['dorar', 'hadeethenc'])
    for (const e of KURSI.evidence) expect(e.pending).toBeTruthy()
    expect(KURSI.scholar).toBeNull()
  })
})

describe('when it is shown (rule 11 and CLAUDE.md §2)', () => {
  it('only reviewed, with at least two texts shown with their grades, every row complete', () => {
    expect(kursiShown(reviewed([ENC, SUNNAH]))).toBe(true)
    expect(kursiShown(reviewed([ENC, SUNNAH, DORAR]))).toBe(true)
    expect(kursiShown({ ...reviewed([ENC, SUNNAH]), status: 'pending' })).toBe(false)
    expect(kursiShown(reviewed([ENC]))).toBe(false)
    expect(kursiShown(reviewed([ENC, SUNNAH, { ...DORAR, link: null }]))).toBe(false)
    expect(kursiShown(reviewed([{ ...ENC, id: null }, SUNNAH]))).toBe(false)
    expect(kursiShown(reviewed([ENC, { ...SUNNAH, pending: 'x' }]))).toBe(false)
  })
  it('a Dorar link never counts as one of the two sides: it shows no text and no grade (rules 10, 11; review finding 1)', () => {
    expect(kursiShown(reviewed([ENC, DORAR]))).toBe(false)
    expect(kursiShown(reviewed([SUNNAH, DORAR]))).toBe(false)
  })
  it('a Dorar row is its link only: a grade or a text copied from its pages makes it incomplete', () => {
    expect(evidenceComplete(DORAR)).toBe(true)
    expect(evidenceComplete({ ...DORAR, grade: 'صحيح' } as never)).toBe(false)
    expect(evidenceComplete({ ...DORAR, text: 'نص' } as never)).toBe(false)
    expect(evidenceComplete({ ...DORAR, link: 'https://example.com/x' })).toBe(false)
  })
  it('a sunnah.com row needs its text, narrator, source, grade with who graded, and its sunnah.com link', () => {
    expect(evidenceComplete(SUNNAH)).toBe(true)
    for (const k of ['text', 'narrator', 'takhrij', 'grade', 'link'] as const) expect(evidenceComplete({ ...SUNNAH, [k]: null })).toBe(false)
  })
})

describe('its place in the list', () => {
  const ids = ['3008', '5490', '6082', '6093', '6274', '65260']
  it('before the three Quls in the morning and the evening', () => {
    expect(kursiIndex(ids, 'morning', night)).toBe(2)
    expect(kursiIndex(ids, 'evening', night)).toBe(2)
  })
  it('without them, at the end of the day’s adhkar, before the night’s; nowhere in another list', () => {
    expect(kursiIndex(['3008', '6274', '65260'], 'evening', night)).toBe(1)
    expect(kursiIndex(['3008', '5490'], 'morning', night)).toBe(2)
    expect(kursiIndex(ids, null, night)).toBe(-1)
    // An empty list gives 0, its end; Adhkar.tsx shows the card at the end only when the list has items.
    expect(kursiIndex([], 'morning', night)).toBe(0)
    expect(fs.readFileSync(path.join(ROOT, 'web/src/v2/daily/adhkar/Adhkar.tsx'), 'utf8')).toContain('state.items.length > 0 && !section && kursiAt === state.items.length')
    expect(kursiIndex(ids, 'evening', night, { ...KURSI, parts: ['morning'] })).toBe(-1)
  })
})

describe('the words', () => {
  it('every new string in the ten languages, none empty', () => {
    for (const l of LANGS) for (const [k, v] of Object.entries(KURSI_S[l])) expect(v, `${l}.${k}`).toBeTruthy()
  })
  it('the box title is Talal’s wording, and the fixed sentence is rule 11’s', () => {
    expect(KURSI_S.ar.badge).toBe('في المسألة خلاف')
    expect(STRINGS.ar.disputedText).toBe('هذه المسألة فيها أكثر من قول عند أهل العلم')
    for (const l of LANGS) for (const k of ['disputedText', 'referralBody', 'referralButton', 'referralFatwaLink'] as const) expect(STRINGS[l][k], `${l}.${k}`).toBeTruthy()
  })
  it('no person’s name in our words (CLAUDE.md §14)', () => {
    const ours = JSON.stringify(KURSI_S) + fs.readFileSync(path.join(ROOT, 'web/src/v2/daily/adhkar/KursiCard.tsx'), 'utf8').replace(/^\s*(\/\/|\/\*\*|\*).*$/gm, '')
    for (const n of ['أبي', 'أُبي', 'كعب', 'هريرة', 'باز', 'Ubayy', 'Hurayra', 'Baz']) expect(ours.includes(n), n).toBe(false)
  })
})

describe.skipIf(!fs.existsSync(QURAN) || !hasFullData)('the ayah, from the source (أ), letter for letter', () => {
  it('2:255 as the reader serves it (the QuranBox reads /api/sura/2) is the source\'s text exactly', async () => {
    const row = fs
      .readFileSync(QURAN, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l) as { sura: number; aya: number; text: string })
      .find((r) => r.sura === 2 && r.aya === 255)!
    const bare = row.text.replace(/[\u064B-\u0652\u0670\u06D6-\u06ED]/g, '').replace(/\s+/g, ' ').trim()
    expect(bare.startsWith('الله لا إله إلا هو الحي القيوم')).toBe(true)
    expect(bare.endsWith('وهو العلي العظيم')).toBe(true)
    const env = { DB: buildDb() } as unknown as Env
    const url = new URL('https://i-muslim.test/api/sura/2')
    const body = (await (await handleReader(new Request(url), env, url))!.json()) as { ayat: { aya: number; text: string }[] }
    expect(body.ayat.find((a) => a.aya === 255)!.text).toBe(row.text)
  })
})
