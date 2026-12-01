// Add-on 0072-add177 §3د (Talal): under the Arabic name, its pronunciation in the reader's script. One phonemic form per
// name, written by hand, and one fixed scheme per script (scripts/names/pron.mjs): these tests hold the file to the
// table and the schemes, every name the screens write to a pronunciation, and each script to its own letters.
import { describe, expect, it } from 'vitest'
import pronFile from '../../data/names-pron.json'
import daily from '../../data/names-daily.json'
import book from '../../data/names.json'
import { build, formFaults, NAMES, SCRIPT_OF, latn, cyrl, cyrlUz, deva, beng, hani, kana, thai, taml, mlym, ethi } from '../../scripts/names/pron.mjs'
import { LANG_REGISTRY } from '../../shared/langs'

type PronFile = { review: Record<string, { status: string; reviewer: string | null }>; names: Record<string, Record<string, string>> }
const file = pronFile as unknown as PronFile
const strip = (s: string) => s.replace(/[ً-ْٰ]/g, '').replace(/ٱ/g, 'ا')

describe('the names’ pronunciation (add-on 0072-add177 §3د)', () => {
  it('the file is what the table and the schemes give now (run node scripts/names/pron.mjs)', () => {
    expect(JSON.parse(JSON.stringify(build(file)))).toEqual(file)
  })

  it('every phonemic form keeps its own rules (the article assimilated before a sun letter, and only there)', () => {
    expect(NAMES.flatMap((e: { ar: string; ph: string }) => formFaults(e.ph).map((f: string) => `${e.ar}: ${f}`))).toEqual([])
  })

  it('every name the screens write has its pronunciation: the cards, a pair’s halves, the book’s spellings, the appendix', () => {
    const shown = new Set<string>()
    for (const e of daily.entries) {
      shown.add(e.name)
      for (const b of (e as { names?: string[] }).names ?? []) shown.add(b)
      if (e.name.includes(' ')) for (const w of e.name.split(' ')) shown.add(w)
    }
    for (const a of daily.appendix) shown.add(a.name)
    for (const n of book.names) shown.add(n.name)
    expect([...shown].filter((n) => !file.names[n])).toEqual([])
  })

  it('every language but Arabic reads one script, and the registry’s languages are all there', () => {
    expect(Object.keys(SCRIPT_OF).sort()).toEqual(LANG_REGISTRY.map((l) => l.code).filter((c) => c !== 'ar').sort())
  })

  it('in Arabic script the pronunciation is the name itself with its vowel marks', () => {
    for (const [ar, e] of Object.entries(file.names)) expect(strip(e.Arab).replace(/^اَ?ل/, 'ال'), ar).toBe(strip(ar).replace(/ُ$/, ''))
  })

  it('each script writes only its own letters (and the hyphen, the space, the middle dot)', () => {
    const only: Record<string, RegExp> = {
      Latn: /^[A-Za-zāīūĀĪŪʿʾ\- ]+$/u,
      Cyrl: /^[А-Яа-яЁё‘’\- ]+$/u, // ‘ ʿayn, ’ a hamza (decision 410)
      CyrlUz: /^[А-Яа-яЁёҲҳҚқҒғЎў\- ]+$/u,
      Deva: /^[ऀ-ॿ\- ]+$/u,
      Beng: /^[ঀ-৿’\- ]+$/u,
      Hani: /^[一-鿿·]+$/u,
      Kana: /^[゠-ヿ・]+$/u,
      Thai: /^[฀-๿\- ]+$/u,
      Taml: /^[஀-௿\- ]+$/u,
      Mlym: /^[ഀ-ൿ\- ]+$/u,
      Ethi: /^[ሀ-፿\- ]+$/u,
    }
    for (const [ar, e] of Object.entries(file.names)) for (const [sc, re] of Object.entries(only)) expect(e[sc], `${ar} ${sc}`).toMatch(re)
  })

  it('the schemes spell the names as the books of each script do', () => {
    expect(latn('ar-raḥmān')).toBe('Ar-Rahmān')
    expect(latn('al-ʿalīm')).toBe('Al-ʿAlīm')
    expect(latn('mālik al-mulk')).toBe('Mālik al-Mulk')
    expect(latn('ḏul-jalāli wal-ʾikrām')).toBe('Dhul-Jalāli wal-Ikrām')
    expect(cyrl('ar-raḥmān')).toBe('Ар-Рахман')
    expect(cyrl('allāh')).toBe('Аллах')
    expect(cyrl('al-qayyūm')).toBe('Аль-Кайюм')
    expect(cyrlUz('ar-raḥmān')).toBe('Ар-Раҳмон')
    expect(cyrlUz('al-qādir')).toBe('Ал-Қодир')
    expect(cyrlUz('al-ġaffār')).toBe('Ал-Ғаффор')
    expect(cyrlUz('al-jabbār')).toBe('Ал-Жаббор')
    expect(cyrlUz('allāh')).toBe('Аллоҳ')
    expect(deva('al-jabbār')).toBe('अल-जब्बार')
    // decision 410: the hasanta on every consonant with no vowel inside a word, the Names too (a bare হ is read «ô»)
    expect(beng('ar-raḥmān')).toBe('আর-রাহ্মান')
    expect(hani('ar-raḥmān')).toBe('阿尔·拉赫曼')
    expect(hani('allāh')).toBe('安拉')
    expect(kana('ar-raḥmān')).toBe('アッ・ラフマーン')
    expect(kana('al-jabbār')).toBe('アル・ジャッバール')
    expect(beng('al-ʿaliyy')).toBe('আল-আলী')
    expect(beng('al-muʾmin')).toBe('আল-মু’মিন')
    expect(beng('al-muṣawwir')).toBe('আল-মুসাওয়্যির')
    expect(taml('ar-raḥmān')).toBe('அர்-ரஹ்மான்')
    expect(taml('al-ḥayy')).toBe('அல்-ஹய்')
    expect(taml('al-ḫabīr')).not.toBe(taml('al-kabīr'))
    expect(taml('ḏul-jalāli wal-ʾikrām')).toBe('துல்-ஜலாலி வல்-இக்ராம்')
    // decision 410: the phinthu, as Hisn al-Muslim's Thai prints «เราะหฺมาน» (the thanthakhat silences its letter)
    expect(thai('ar-raḥmān')).toBe('อัร-เราะหฺมาน')
    expect(thai('aṣ-ṣamad')).toBe('อัศ-เศาะมัด')
    expect(thai('al-muʾmin')).toBe('อัล-มุอ์มิน')
    expect(thai('as-samīʿ')).toBe('อัส-สะมีอฺ')
    expect(thai('al-ʾaʿlā')).toBe('อัล-อะอฺลา')
    expect(thai('al-ġaffār')).toBe('อัล-ฆ็อฟฟาร')
    expect(mlym('ar-raḥmān')).toBe('അർ-റഹ്മാൻ')
    expect(ethi('ar-raḥmān')).toBe('አር-ረሕማን')
  })

  it('nothing is shown before an independent review reads a script’s column', () => {
    for (const [sc, r] of Object.entries(file.review)) {
      expect(['draft', 'reviewed'], sc).toContain(r.status)
      expect(r.status === 'reviewed' ? !!r.reviewer : r.reviewer === null, sc).toBe(true)
    }
  })
})
