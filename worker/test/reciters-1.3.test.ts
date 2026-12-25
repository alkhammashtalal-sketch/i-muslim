// The reciters the reader lacked (add-on 0072-add160 §ب3; decision rule 0072-add163), from mp3quran.net (source و):
// web/src/config/recitation-more.json and its timing files, built by scripts/ingest/recitation-more.mjs from what
// scripts/ingest/recitation-more-fetch.mjs kept of mp3quran's API. The 87 of recitation.json and the default stay.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { READING } from '../../web/src/v2/reading/strings'
import { RECITATION } from '../../web/src/quran/recitation-strings'
// @ts-expect-error a plain module of the scripts, with no types
import { ARABIC_LETTERS, cleanName, isName, sameArabicName } from '../../scripts/ingest/reciter-name-rule.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
type R = { read: number; name: { ar: string; en: string | null }; server: string; suras: number[]; whole?: number[]; riwaya?: string; style?: string; like?: number }
const config = JSON.parse(read('web/src/config/recitation.json')) as { reciters: R[] }
const more = JSON.parse(read('web/src/config/recitation-more.json')) as { reciters: R[]; origins: string[]; site: string }
const meta = JSON.parse(read('web/src/v2/reading/quran-meta.json')) as { suraAyat: number[] }
const names = JSON.parse(read('web/src/config/reciter-names.json')).names as Record<string, Record<string, string>>
const timed = more.reciters.filter((r) => r.suras.length)
const SHURAIM = 31
const MINSHAWI = 112

describe('the default and the 86 stay as they were', () => {
  it('al-Sudais first, the six of command 20, the same 86 reads; none of them again in the new list', () => {
    expect(config.reciters[0].read).toBe(54)
    expect(config.reciters.slice(0, 6).map((r) => r.read)).toEqual([54, 123, 53, 5, 86, 92])
    expect(config.reciters).toHaveLength(86)
    const ids = new Set(config.reciters.map((r) => r.read))
    for (const r of more.reciters) expect(ids.has(r.read), String(r.read)).toBe(false)
    expect(new Set(more.reciters.map((r) => r.read)).size).toBe(more.reciters.length)
  })
  it('the lists put recitation.json first and the added ones after (the default is RECITERS[0])', () => {
    const ts = read('web/src/quran/recitation.ts')
    expect(ts).toContain('export const RECITERS = [...(config.reciters as Reciter[]), ...(more.reciters as Reciter[])]')
    expect(ts).toContain('?? RECITERS[0]')
  })
})

describe('the reciters added', () => {
  it('al-Shuraim and al-Minshawi first, heard ayah by ayah in most suras', () => {
    expect(more.reciters.slice(0, 2).map((r) => r.read)).toEqual([SHURAIM, MINSHAWI])
    for (const id of [SHURAIM, MINSHAWI]) {
      const r = more.reciters.find((x) => x.read === id)!
      expect(r.suras.length, String(id)).toBeGreaterThanOrEqual(110)
      expect([...r.suras, ...(r.whole ?? [])].sort((a, b) => a - b), String(id)).toEqual(Array.from({ length: 114 }, (_, i) => i + 1))
    }
  })
  it('al-Husary is not added while «الحصري محجوز حتى جواب QF» is recorded', () => {
    for (const r of more.reciters) expect(r.name.ar, String(r.read)).not.toContain('الحصري')
  })
  it('every one in Hafs as mp3quran labels it, his audio on mp3quran’s one origin, a sura in `suras` or `whole` never both', () => {
    expect(more.site).toBe('https://www.mp3quran.net')
    expect(more.origins).toEqual(['https://cdn.mp3quran.net'])
    for (const r of more.reciters) {
      expect(r.riwaya, String(r.read)).toBe('حفص عن عاصم')
      expect(r.server, String(r.read)).toMatch(/^https:\/\/cdn\.mp3quran\.net\/.+\/$/)
      expect(r.suras.filter((s) => r.whole?.includes(s)), String(r.read)).toEqual([])
      for (const s of [...r.suras, ...(r.whole ?? [])]) expect(s >= 1 && s <= 114, `${r.read}:${s}`).toBe(true)
      expect(r.name.ar.trim(), String(r.read)).not.toBe('')
      expect(r.name.en?.trim(), String(r.read)).toBeTruthy()
    }
  })
  it('a recording with no timing at all is offered as the 114 suras whole', () => {
    for (const r of more.reciters.filter((x) => !x.suras.length)) expect(r.whole, String(r.read)).toHaveLength(114)
  })
  it('each timed sura: its file, as many ayat as the sura has, in order, start < end, starts rising, no negative gap', () => {
    for (const r of timed) {
      const dir = path.join(ROOT, 'web/public/recitation', String(r.read))
      expect(fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).map((f) => Number(f.slice(0, -5))).sort((a, b) => a - b), String(r.read)).toEqual(r.suras)
      const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'))
      expect(index.suras, String(r.read)).toEqual(r.suras)
      for (const n of r.suras) {
        const t = JSON.parse(fs.readFileSync(path.join(dir, `${n}.json`), 'utf8')) as { sura: number; read: number; audio: string; ayat: [number, number, number][] }
        const at = `${r.read}:${n}`
        expect(t.sura, at).toBe(n)
        expect(t.read, at).toBe(r.read)
        expect(t.audio, at).toBe(`${r.server}${String(n).padStart(3, '0')}.mp3`)
        expect(t.ayat.length, at).toBe(meta.suraAyat[n])
        t.ayat.forEach(([a, s, e], i) => {
          expect(a, at).toBe(i + 1)
          expect(s < e, `${at}:${a}`).toBe(true)
          if (i) {
            expect(s >= t.ayat[i - 1][1], `${at}:${a}`).toBe(true)
            expect(s >= t.ayat[i - 1][2], `${at}:${a}`).toBe(true)
          }
        })
      }
    }
  })
  it('no timing folder of a read not offered', () => {
    const dirs = fs.readdirSync(path.join(ROOT, 'web/public/recitation')).filter((d) => /^\d+$/.test(d)).map(Number).sort((a, b) => a - b)
    expect(dirs).toEqual([...config.reciters, ...timed].map((r) => r.read).sort((a, b) => a - b))
  })
  it('the source kept: every file of the fetch with its URL, date and SHA-256 (when data/sources is here)', () => {
    const dir = path.join(ROOT, 'data/sources/mp3quran/reciters-1.3')
    if (!fs.existsSync(path.join(dir, 'MANIFEST.jsonl'))) return
    const lines = fs.readFileSync(path.join(dir, 'MANIFEST.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { file: string; url: string; fetched: string; sha256: string })
    for (const m of lines) {
      expect(m.url, m.file).toMatch(/^https:\/\/www\.mp3quran\.net\/api\/v3\//)
      expect(m.fetched, m.file).toMatch(/^2026-/)
      expect(crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, m.file))).digest('hex'), m.file).toBe(m.sha256)
    }
    for (const r of timed) for (const n of r.suras) expect(lines.some((m) => m.file === `timing/t-${r.read}-${n}.json`), `${r.read}:${n}`).toBe(true)
  })
  it('another recording of a reciter already offered points to it (his photo), by mp3quran’s reciter id', () => {
    const all = new Set([...config.reciters, ...more.reciters].map((r) => r.read))
    for (const r of more.reciters.filter((x) => x.like)) {
      expect(all.has(r.like!), String(r.read)).toBe(true)
      expect([...config.reciters, ...more.reciters].find((x) => x.read === r.like)!.name.ar.trim(), String(r.read)).toBe(r.name.ar.trim())
    }
  })
})

describe('names in the reader’s language', () => {
  it('mp3quran’s own name per language where it lists the reciter; Pashto and Kurdish the Arabic one', () => {
    for (const r of more.reciters) {
      expect(names.ps[String(r.read)], String(r.read)).toBe(r.name.ar)
      expect(names.ku[String(r.read)], String(r.read)).toBe(r.name.ar)
      for (const l of ['hi', 'uz', 'am', 'ta', 'ja']) expect(names[l][String(r.read)], `${l}:${r.read}`).toBeTruthy()
      // Uzbek (decision 14, decisions-1.3): mp3quran's Russian name where it is a name in Cyrillic, else its English one
      const ru = names.ru[String(r.read)]
      expect(names.uz[String(r.read)], `uz:${r.read}`).toBe(ru && !/[,،]/.test(ru) && (ru.match(/[\u0400-\u04FF]/g) ?? []).length > (ru.match(/[A-Za-z]/g) ?? []).length ? ru : names.hi[String(r.read)])
    }
    // al-Shuraim and al-Minshawi in every list mp3quran has
    for (const l of ['fr', 'ru', 'de', 'es', 'tr', 'zh', 'th', 'ur', 'bn', 'bs', 'fa', 'ml', 'tl', 'id', 'pt', 'ha', 'sw'])
      for (const id of [SHURAIM, MINSHAWI]) expect(names[l][String(id)], `${l}:${id}`).toBeTruthy()
  })
  // 25 December 2026: mp3quran's lists hold search words in a name's place, slips of the keys, and in Urdu and Persian
  // names put into the language by their meaning (scripts/ingest/reciter-name-rule.mjs).
  it('every one of them a name, in every language: no search words, no digit, no stray sign', () => {
    const bad: string[] = []
    for (const [l, m] of Object.entries(names)) for (const [id, n] of Object.entries(m)) if (!isName(n) || cleanName(n) !== n) bad.push(`${l}:${id} «${n}»`)
    expect(bad).toEqual([])
    for (const n of ['Coran,Audio,Library,MP3,Coran,Omar,Al,Darweez', 'قرآن,کریم,آڈیو,لائبریری,MP3,قرآن,عبدالرشید,صوفی', 'Mustafa Ra1d al-Azzawi', 'Yusuf asy syuwai;iy', ''])
      expect(isName(n), n).toBe(false)
    for (const n of ["Akram al 'alaaqmiy", 'Nâssir Al Usfûr', '艾哈迈德·阿米尔', 'محمد عثمان‌خان', 'ഹയ്സം ദഖീന്\u200d', 'Аhmed b. Ali El-Dzemi']) expect(isName(n), n).toBe(true)
  })
  it('Urdu and Persian: the reciter’s own name, never what its words mean, nor another’s', () => {
    const all = [...config.reciters, ...more.reciters]
    for (const l of ARABIC_LETTERS) for (const r of all) expect(sameArabicName(names[l][String(r.read)], r.name.ar), `${l}:${r.read} «${names[l][String(r.read)]}», ${r.name.ar}`).toBe(true)
    // What the lists of November 2026 hold, and one written as Urdu writes it
    for (const [n, ar] of [['رات کو بندر', 'بندر بليله'], ['بندر در شب', 'بندر بليله'], ['احسان کی نعمت', 'نعمة الحسان'], ['عبداللہ گھائل', 'عبدالله غيلان'], ['عبد اللہ بن عون', 'عبدالإله بن عون'], ['عبدالعزیرزہرانى', 'عبدالعزيز الزهراني']])
      expect(sameArabicName(n, ar), n).toBe(false)
    for (const [n, ar] of [['عماد زہیر حافظ', 'عماد زهير حافظ'], ['عبد الباسط عبدالصمد', 'عبدالباسط عبدالصمد'], ['ناصرقطامی', 'ناصر القطامي'], ['هانی بن عبدالرحمن الرفاعی', 'هاني الرفاعي']])
      expect(sameArabicName(n, ar), n).toBe(true)
  })
  it('one name for one reciter: no two of them called the same in any language', () => {
    const who = new Map([...config.reciters, ...more.reciters].map((r) => [String(r.read), r.name.ar.trim()]))
    for (const [l, m] of Object.entries(names)) {
      const by = new Map<string, Set<string>>()
      for (const [id, n] of Object.entries(m)) by.set(n, (by.get(n) ?? new Set()).add(who.get(id)!))
      expect([...by].filter(([, s]) => s.size > 1).map(([n, s]) => `${l} «${n}»: ${[...s].join(' / ')}`)).toEqual([])
    }
  })
})

describe('the whole-sura mode', () => {
  it('labelled in every language of the ten, the reading strings unchanged', () => {
    for (const l of ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const) {
      expect(RECITATION[l].wholeOnly, l).toBeTruthy()
      expect(RECITATION[l].wholeGroup, l).toBeTruthy()
      expect(READING[l].allReciters, l).toBeTruthy()
    }
    expect(RECITATION.ar.wholeOnly).toBe('السورة كاملة، بلا تتبّع الآيات')
    expect(RECITATION.ar.wholeOnly).not.toMatch(/[A-Za-z!]/)
  })
  it('no ayah is lit or timed for a whole sura, and nothing is made up: no timing file is fetched for it', () => {
    const ts = read('web/src/quran/recitation.ts')
    expect(ts).toContain("const t: Timing = { sura, read: reciter.read, audio: '', ayat: [], whole: true }")
    expect(ts).toContain('if (state.whole) return // a whole sura with no timing')
    expect(ts).toContain('if (r.from !== 1 || r.to !== suraAyatCount(r.sura)) return set({ ...r, status: \'error\' })')
    // hasRecitation (ayah by ayah: the ayah sheet, the answers, the voice) stays the timed suras only.
    expect(ts).toContain('export const hasRecitation = (sura: number) => reciter.suras.includes(sura)')
    // the player at the foot of the reading (24 December 2026, reader-1224) says it in the bar's place
    const bar = read('web/src/quran/read/ReaderParts.tsx')
    expect(bar).toContain("data-testid={p.line.kind === 'whole' ? 'listen-whole' : 'reading-line'}")
  })
  it('no download offered for an added reciter yet (no sizes, no timing for a whole sura)', () => {
    const page = read('web/src/v2/reading/Downloads.tsx')
    expect(page.match(/if \(isAddedReciter\(reciter\)\) return null/g)).toHaveLength(2)
  })
})

describe('the photo', () => {
  it('al-Minshawi from Commons, public domain as its page states, credited; the others the initial', () => {
    const avatar = read('web/src/v2/reading/ReciterAvatar.tsx')
    expect(avatar).toContain("import minshawi from './photos/muhammad-alminshawi.jpg'")
    expect(avatar).toContain('112: minshawi,')
    const src = JSON.parse(read('data/sources.json')).sources as { id: string; group: string; licence: { name: string; url: string }; credit: Record<string, string>; site: string }[]
    const row = src.find((s) => s.id === 'photo-minshawi')!
    expect(row.group).toBe('recitation')
    expect(row.licence.name).toBe('Public domain')
    expect(row.site).toBe('https://commons.wikimedia.org/wiki/File:Elminshwey.jpg')
    expect(row.credit.ar).toBe('مؤلف غير معروف، ملكية عامة (مصر)، عبر ويكيميديا كومنز')
    expect(row.credit.en).toBe('Unknown author, public domain (Egypt), via Wikimedia Commons')
    expect(Object.keys(row.credit).sort()).toEqual(['ar', 'bn', 'en', 'es', 'fr', 'hi', 'id', 'ms', 'tr', 'ur'])
    const csv = read('docs/COMPONENTS.csv').split('\n').find((l) => l.includes('web/src/v2/reading/photos/muhammad-alminshawi.jpg;'))
    expect(csv).toContain('https://commons.wikimedia.org/wiki/File:Elminshwey.jpg')
    expect(csv).toContain('PD-Egypt')
  })
})
