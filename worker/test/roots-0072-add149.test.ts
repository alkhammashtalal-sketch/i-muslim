// Search by root, add-on 0072-add149 §2: the 300-word sample checked against «المفردات في غريب القرآن» (al-Raghib,
// shamela.ws 23636) and, where it does not settle a word, «لسان العرب» (shamela.ws 1687); the two words found in
// conflict, «مدين» and «أولات», are listed in scripts/ingest/roots-decisions.json `exclude` and left out of roots.json in
// all their places (10 and 2); and «أولو / أولي», which «لسان العرب» covers in the same sentence as «أولات», in all
// its 43 places (the coordinator's follow-up): 55 places in all.
// And the licence: QUL's credits page gives its morphology's origin as the Quranic Arabic Corpus, so QUL's row in
// «المصادر والشكر» states the corpus's terms and links its licence (GNU GPL v3), and the data's notice names the corpus.
// The sheet in web/e2e/v2-0033-sources.spec.ts; the sample and its report in relay prep-147 roots/ (outside git).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import registry from '../../data/sources.json'

const ROOT = path.resolve(__dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const { placeOf, rootKey } = await import('../../web/src/quran/mushaf/roots')
const build = await import('../../scripts/ingest/roots-build.mjs')

const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const
type Excl = { loc: string; word: string; qulRoot: string; refEntry: string; by: string; refPage: string; refUrl: string; raghib: string; why: string }
const decisions = JSON.parse(read('scripts/ingest/roots-decisions.json')) as { decisions: unknown[]; exclude: Excl[] }

/** Keys repeated inside one JSON object (JSON.parse keeps the last silently): a small reader of the file itself. */
function duplicateKeys(text: string): string[] {
  const dups: string[] = []
  let i = 0
  const ws = () => {
    while (/\s/.test(text[i])) i++
  }
  const str = () => {
    const start = i++
    while (text[i] !== '"') i += text[i] === '\\' ? 2 : 1
    i++
    return JSON.parse(text.slice(start, i)) as string
  }
  const value = (where: string): void => {
    ws()
    if (text[i] === '{') {
      i++
      const seen = new Set<string>()
      ws()
      if (text[i] === '}') return void i++
      for (;;) {
        ws()
        const k = str()
        if (seen.has(k)) dups.push(`${where}.${k}`)
        seen.add(k)
        ws()
        i++ // :
        value(`${where}.${k}`)
        ws()
        if (text[i++] === '}') return
      }
    }
    if (text[i] === '[') {
      i++
      ws()
      if (text[i] === ']') return void i++
      for (let n = 0; ; n++) {
        value(`${where}[${n}]`)
        ws()
        if (text[i++] === ']') return
      }
    }
    if (text[i] === '"') return void str()
    while (i < text.length && !/[,}\]\s]/.test(text[i])) i++
  }
  value('$')
  return dups
}

describe('the conflict found in the sample is never published (add148, add149 §2)', () => {
  const MADYAN = ['7:85:2', '9:70:14', '11:84:2', '11:95:7', '20:40:29', '22:44:2', '28:22:4', '28:23:4', '28:45:12', '29:36:2']
  const ULAT = ['65:4:15', '65:6:13']
  const key = (l: string) => l.split(':').map(Number).reduce((n, v) => n * 1000 + v, 0)
  const ULU = (l: string) => !MADYAN.includes(l) && !ULAT.includes(l)
  it('`exclude` lists «مدين», «أولات» and «أولو / أولي» in all their places, each with QUL\'s root, the reference\'s entry (head word only), book, page and link', () => {
    expect(decisions.decisions).toEqual([])
    const locs = decisions.exclude.map((x) => x.loc)
    expect(locs).toHaveLength(55)
    expect([...locs].sort((a, b) => key(a) - key(b))).toEqual(locs)
    expect(locs.filter((l) => MADYAN.includes(l) || ULAT.includes(l))).toEqual([...MADYAN, ...ULAT])
    expect(locs.filter(ULU)).toHaveLength(43)
    for (const x of decisions.exclude) {
      expect(x.loc).toMatch(/^\d+:\d+:\d+$/)
      expect(x.by).toBe('لسان العرب، ابن منظور، دار صادر، الطبعة الثالثة ١٤١٤هـ (shamela.ws 1687)')
      expect(x.raghib).toContain('shamela.ws 23636')
      expect(x.why).toContain('A conflict: not published (add148).')
      const madyan = MADYAN.includes(x.loc)
      expect(x.qulRoot).toBe(madyan ? 'م د ن' : 'ا و ل')
      expect(x.refEntry).toBe(madyan ? 'مدن' : 'ألا / إلى (باب الألف اللينة)')
      expect(x.refPage).toBe(madyan ? 'ج ١٣ ص ٤٠٣' : 'ج ١٥ ص ٤٣٦')
      expect(x.refUrl).toBe(madyan ? 'https://shamela.ws/book/1687/6964' : 'https://shamela.ws/book/1687/8043')
      expect(x.word.replace(/[\u064B-\u0652\u0670\u06D6-\u06ED]/g, ''), x.loc).toMatch(madyan ? /^ل?مدين$/ : ULU(x.loc) ? /^(و|ل|يٓ)?أول(وا|يٓ?)$/ : /^و?أولت$/)
    }
    // The sampled words say so; the others point to them.
    expect(decisions.exclude.filter((x) => x.why.startsWith('Sample word')).map((x) => x.loc)).toEqual(['29:36:2', '65:6:13'])
  })

  it('each excluded place is that word in the Complex\'s text, and QUL roots it so (when the data is here)', () => {
    const hafsFile = path.join(ROOT, 'web/public/uthmani/hafs.json')
    const qulDir = path.join(path.dirname(build.CORPUS_FILE), '../qul-roots')
    if (!fs.existsSync(hafsFile) || !fs.existsSync(path.join(qulDir, '114.json'))) return
    const hafs = JSON.parse(fs.readFileSync(hafsFile, 'utf8')) as { suras: { sura: number; ayat: { aya: number; words: string[] }[] }[] }
    const qul = build.readQul(qulDir)!
    for (const x of decisions.exclude) {
      const [s, a, w] = x.loc.split(':').map(Number)
      expect(hafs.suras[s - 1].ayat[a - 1].words[w - 1], x.loc).toBe(x.word)
      expect(rootKey(qul.get(`${s}:${a}`)![w - 1].root!), x.loc).toBe(rootKey(x.qulRoot))
    }
    // The build leaves them out: under QUL's root without the list, under no root with it; nothing else moves.
    const orderOf = (s: number, a: number) => hafs.suras.slice(0, s - 1).reduce((n, x) => n + x.ayat.length, 0) + a - 1
    const places = decisions.exclude.map((x) => {
      const [s, a, w] = x.loc.split(':').map(Number)
      return placeOf(orderOf(s, a), w)
    })
    const without = build.buildRoots(hafs.suras, qul, null, [], [])
    const withList = build.buildRoots(hafs.suras, qul, null, [], decisions.exclude)
    decisions.exclude.forEach((x, k) => expect(without.roots.get(rootKey(x.qulRoot))).toContain(places[k]))
    for (const p of places) for (const ps of withList.roots.values()) expect(ps).not.toContain(p)
    expect(withList.report.excluded.map((e: { loc: string }) => e.loc)).toEqual(decisions.exclude.map((x) => x.loc))
    const count = (r: Map<string, number[]>) => [...r.values()].reduce((n, ps) => n + ps.length, 0)
    expect(count(without.roots) - count(withList.roots)).toBe(55)
    expect(withList.roots.size).toBe(without.roots.size)
  }, 60_000)
})

describe('QUL\'s row states the Quranic Arabic Corpus\'s terms and links its licence (add149 §2)', () => {
  type Src = { id: string; terms: Record<string, string>; termsUrl?: string; licence?: { name: string; url: string }; termsWithLicence?: boolean; site?: string }
  const rows = registry.sources as unknown as Src[]
  const qul = rows.find((s) => s.id === 'qul-roots')!

  it('the licence (GNU GPL v3, its text on the corpus\'s site) and QUL\'s own terms, both shown', () => {
    expect(qul.licence).toEqual({ name: 'GNU GPL v3', url: 'https://corpus.quran.com/license.jsp' })
    expect(qul.termsWithLicence).toBe(true)
    expect(qul.termsUrl).toBe('https://qul.tarteel.ai/faq')
    // Every other row keeps one or the other, as before.
    expect(rows.filter((s) => s.termsWithLicence).map((s) => s.id)).toEqual(['qul-roots'])
    const sheet = read('web/src/v2/sources/SourceInfoSheet.tsx')
    expect(sheet).toContain('if (source.terms && (!source.licence || source.termsWithLicence))')
  })

  it('the terms, in the ten languages: QUL\'s FAQ, the credits page, and the corpus\'s conditions; no person\'s name', () => {
    expect(qul.terms.ar).toContain('صفحة الشكر')
    expect(qul.terms.ar).toContain('«المدوّنة القرآنية العربية»')
    expect(qul.terms.ar).toContain('رخصة جنو العمومية، الإصدار الثالث')
    expect(qul.terms.ar).toContain('يُذكر مصدرها بوضوح مع رابط إلى موقعها')
    expect(qul.terms.ar).toContain('لا يُغيَّر ملفها')
    expect(qul.terms.ar).toContain('إشعار حقوقها في كل عمل مشتق منه')
    expect(qul.terms.en).toContain('the original digitized Quran morphology data')
    expect(qul.terms.en).toContain('the GNU General Public License, version 3')
    for (const l of LANGS) {
      expect(qul.terms[l], l).toMatch(/3|٣|৩|تیسرا|الثالث/)
      expect(qul.terms[l], l).not.toMatch(/Dukes|Kais|Leeds/)
    }
    for (const l of ['ar', 'ur'] as const) expect(/[A-Za-z]/.test(qul.terms[l]), l).toBe(false)
    for (const l of LANGS) expect(qul.terms[l], l).not.toContain('!')
  })

  it('the data\'s notice names the corpus, its link and its licence, without a person\'s name', () => {
    expect(build.QUL_NOTICE).toMatch(/^Word roots: QUL \(Quranic Universal Library\), Tarteel, /)
    expect(build.QUL_NOTICE).toContain('per QUL\'s credits (https://qul.tarteel.ai/credits): the Quranic Arabic Corpus, http://corpus.quran.com')
    expect(build.QUL_NOTICE).toContain('GNU General Public License, version 3 (https://corpus.quran.com/license.jsp)')
    expect(build.QUL_NOTICE).not.toMatch(/Copyright|Dukes|Kais/)
  })

  it('data/sources.json has no key twice in any object', () => {
    expect(duplicateKeys(read('data/sources.json'))).toEqual([])
    // The reader finds one when there is one.
    expect(duplicateKeys('{"a":1,"b":{"c":[{"d":1,"d":2}]},"a":3}')).toEqual(['$.b.c[0].d', '$.a'])
  })
})
